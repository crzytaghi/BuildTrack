import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { CATEGORY_TEMPLATE, createTemplateCategories } from '../lib/categoryTemplate.js';
import { categoryUsage } from '../lib/categoryRules.js';
import { MANAGERS, type Role } from '../lib/permissions.js';

type CategoryPluginOptions = {
  prisma: PrismaClient;
  requireAuth: (req: any, reply: any) => Promise<void>;
  authorize: (roles: readonly Role[]) => (req: any, reply: any) => Promise<void>;
};

const keywordsSchema = z.array(z.string().trim().min(1).max(80)).max(50);
const norm = (s: string) => s.trim().toLowerCase();

const categoryRoutes = async (app: FastifyInstance, options: CategoryPluginOptions) => {
  const { requireAuth, authorize, prisma } = options;
  // Anyone signed in can list categories (field users pick them on expenses); only owners and managers change them.
  const requireManager = authorize(MANAGERS);

  const listCategories = (companyId: string) =>
    prisma.category.findMany({ where: { companyId }, orderBy: { name: 'asc' } });

  /** Returns an error response tuple if `parentId` can't hold subcategories, otherwise null. */
  const parentError = async (companyId: string, parentId: string, selfId?: string) => {
    if (parentId === selfId) return [400, { error: 'A category cannot be its own parent' }] as const;
    const parent = await prisma.category.findFirst({ where: { id: parentId, companyId } });
    if (!parent) return [404, { error: 'Parent category not found' }] as const;
    if (parent.parentId) return [400, { error: 'Subcategories cannot have their own subcategories' }] as const;
    const usage = await categoryUsage(prisma, parentId);
    if (usage.expenseCount > 0 || usage.lineItemCount > 0) {
      return [409, { error: 'That main category has expenses or budget lines assigned directly. Move them first.', ...usage }] as const;
    }
    return null;
  };

  const nameTaken = async (companyId: string, name: string, parentId: string | null, selfId?: string) => {
    const siblings = await prisma.category.findMany({ where: { companyId, parentId } });
    return siblings.some((c) => c.id !== selfId && norm(c.name) === norm(name));
  };

  app.get('/categories', { preHandler: requireAuth }, async (req) => {
    const { companyId } = (req as any).auth.user;
    return { data: await listCategories(companyId) };
  });

  app.post('/categories', { preHandler: requireManager }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const body = z
      .object({ name: z.string().trim().min(1), parentId: z.string().optional(), keywords: keywordsSchema.optional() })
      .parse(req.body);

    if (body.parentId) {
      const err = await parentError(companyId, body.parentId);
      if (err) return reply.code(err[0]).send(err[1]);
    }
    if (await nameTaken(companyId, body.name, body.parentId ?? null)) {
      return reply.code(409).send({ error: 'A category with that name already exists here' });
    }

    const category = await prisma.category.create({
      data: { id: `cat_${randomUUID()}`, companyId, name: body.name, parentId: body.parentId, keywords: body.keywords ?? [] },
    });
    return reply.code(201).send({ data: category });
  });

  app.patch('/categories/:id', { preHandler: requireManager }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const { id } = req.params as { id: string };
    const body = z
      .object({ name: z.string().trim().min(1).optional(), parentId: z.string().nullable().optional(), keywords: keywordsSchema.optional() })
      .parse(req.body);

    const existing = await prisma.category.findFirst({
      where: { id, companyId },
      include: { _count: { select: { children: true } } },
    });
    if (!existing) return reply.code(404).send({ error: 'Not found' });

    if (body.parentId) {
      if (existing._count.children > 0) {
        return reply.code(400).send({ error: 'A main category with subcategories cannot be moved under another category' });
      }
      const err = await parentError(companyId, body.parentId, id);
      if (err) return reply.code(err[0]).send(err[1]);
    }

    const targetParent = body.parentId === undefined ? existing.parentId : body.parentId;
    const targetName = body.name ?? existing.name;
    if (await nameTaken(companyId, targetName, targetParent, id)) {
      return reply.code(409).send({ error: 'A category with that name already exists here' });
    }

    const updated = await prisma.category.update({
      where: { id },
      data: { name: body.name, parentId: body.parentId, keywords: body.keywords },
    });
    return { data: updated };
  });

  app.delete('/categories/:id', { preHandler: requireManager }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const { id } = req.params as { id: string };
    const existing = await prisma.category.findFirst({
      where: { id, companyId },
      include: { _count: { select: { children: true } } },
    });
    if (!existing) return reply.code(404).send({ error: 'Not found' });
    if (existing._count.children > 0) {
      return reply.code(409).send({ error: 'Category has subcategories', subcategoryCount: existing._count.children, expenseCount: 0, lineItemCount: 0 });
    }
    const usage = await categoryUsage(prisma, id);
    if (usage.expenseCount > 0 || usage.lineItemCount > 0) {
      return reply.code(409).send({ error: 'Category is in use', ...usage });
    }
    await prisma.category.delete({ where: { id } });
    return reply.code(204).send();
  });

  /** Replaces unused flat categories with the recommended main/sub structure. Categories in use are kept. */
  app.post('/categories/apply-template', { preHandler: requireManager }, async (req) => {
    const { companyId } = (req as any).auth.user;
    const templateMains = new Set(CATEGORY_TEMPLATE.map((m) => norm(m.name)));
    await prisma.$transaction(async (tx) => {
      const removable = await tx.category.findMany({
        where: { companyId, parentId: null, children: { none: {} }, expenses: { none: {} }, lineItems: { none: {} } },
      });
      const ids = removable.filter((c) => !templateMains.has(norm(c.name))).map((c) => c.id);
      if (ids.length > 0) await tx.category.deleteMany({ where: { id: { in: ids } } });
      await createTemplateCategories(tx, companyId);
    });
    return { data: await listCategories(companyId) };
  });
};

export default categoryRoutes;
