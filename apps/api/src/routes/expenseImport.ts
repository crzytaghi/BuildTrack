import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Category, PrismaClient } from '@prisma/client';
import {
  cleanInvoiceNumber, isDuplicate, normalizeName, parseAmount, resolveDates,
  type DupKey, type Issue, type RawImportRow,
} from '../lib/importRows.js';
import { MANAGERS, type Role } from '../lib/permissions.js';

type PluginOptions = {
  prisma: PrismaClient;
  authorize: (roles: readonly Role[]) => (req: any, reply: any) => Promise<void>;
};

const MAX_ROWS = 2000;
const cell = z.string().max(500).optional();

const importSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  commit: z.boolean().default(false),
  rows: z
    .array(z.object({ line: z.number().int().positive(), date: cell, category: cell, amount: cell, vendor: cell, description: cell, invoiceNumber: cell }))
    .min(1)
    .max(MAX_ROWS),
  categoryMap: z.record(z.string(), z.string()).default({}),
  skipLines: z.array(z.number().int()).default([]),
});

type RowStatus = 'ready' | 'warning' | 'error' | 'duplicate' | 'skipped';

type AnalyzedRow = {
  line: number;
  status: RowStatus;
  issues: Issue[];
  expenseDate?: string;
  amount?: number;
  categoryId?: string;
  categoryLabel?: string;
  vendorName?: string;
  vendorIsNew?: boolean;
  description?: string;
  invoiceNumber?: string;
  lineItemId?: string;
};

type CategoryResolution = { name: string; rows: number; categoryId: string | null; via: 'name' | 'keyword' | 'mapping' | null };

const cents = (n: number) => Math.round(n * 100);

const expenseImportRoutes = async (app: FastifyInstance, options: PluginOptions) => {
  const { authorize, prisma } = options;
  // Importing creates vendors and category keywords and undo deletes expenses, so like those actions it's owners and managers only.
  const requireManager = authorize(MANAGERS);

  const findProject = (id: string, companyId: string) => prisma.project.findFirst({ where: { id, companyId } });

  app.post('/projects/:id/expenses/import', { preHandler: requireManager, bodyLimit: 5 * 1024 * 1024 }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const projectId = (req.params as { id: string }).id;
    if (!(await findProject(projectId, companyId))) return reply.code(404).send({ error: 'Not found' });

    const body = importSchema.parse(req.body);
    const rows: RawImportRow[] = body.rows;
    const skip = new Set(body.skipLines);

    const [categories, vendors, lineItems, existing] = await Promise.all([
      prisma.category.findMany({ where: { companyId } }),
      prisma.vendor.findMany({ where: { companyId } }),
      prisma.budgetLineItem.findMany({ where: { projectId } }),
      prisma.expense.findMany({ where: { projectId }, include: { vendor: true } }),
    ]);

    // ── Categories: explicit mapping, then exact name, then a keyword only one category uses ──
    const assignable = categories.filter((c) => !categories.some((child) => child.parentId === c.id));
    const byId = new Map(categories.map((c) => [c.id, c]));
    const label = (c: Category) => (c.parentId ? `${byId.get(c.parentId)?.name} › ${c.name}` : c.name);
    const byName = new Map<string, string | null>();
    const byKeyword = new Map<string, string | null>();
    const claim = (map: Map<string, string | null>, key: string, id: string) =>
      map.set(key, map.has(key) && map.get(key) !== id ? null : id);
    for (const c of assignable) {
      claim(byName, normalizeName(c.name), c.id);
      for (const k of c.keywords) claim(byKeyword, normalizeName(k), c.id);
    }
    const assignableIds = new Set(assignable.map((c) => c.id));

    const resolutions = new Map<string, CategoryResolution>();
    for (const r of rows) {
      const raw = (r.category ?? '').trim();
      if (!raw || skip.has(r.line)) continue;
      const key = normalizeName(raw);
      const existingRes = resolutions.get(key);
      if (existingRes) { existingRes.rows += 1; continue; }
      const mapped = body.categoryMap[key];
      let res: CategoryResolution = { name: raw, rows: 1, categoryId: null, via: null };
      if (mapped && assignableIds.has(mapped)) res = { ...res, categoryId: mapped, via: 'mapping' };
      else if (byName.get(key)) res = { ...res, categoryId: byName.get(key)!, via: 'name' };
      else if (byKeyword.get(key)) res = { ...res, categoryId: byKeyword.get(key)!, via: 'keyword' };
      resolutions.set(key, res);
    }

    // ── Vendors: match by normalized name, otherwise create ──
    const vendorByName = new Map(vendors.map((v) => [normalizeName(v.name), v]));
    const existingKeys: DupKey[] = existing.map((e) => ({
      vendor: normalizeName(e.vendor.name),
      cents: cents(e.amount),
      date: e.expenseDate,
      invoice: e.invoiceNumber ?? undefined,
    }));

    const dates = resolveDates(rows);
    const seen: { line: number; key: DupKey }[] = [];

    const analyzed: AnalyzedRow[] = rows.map((r, i) => {
      if (skip.has(r.line)) return { line: r.line, status: 'skipped', issues: [] };
      const issues: Issue[] = [];
      const out: AnalyzedRow = { line: r.line, status: 'ready', issues };

      const amountRaw = (r.amount ?? '').trim();
      const amount = parseAmount(amountRaw);
      if (amount === null) issues.push({ level: 'error', message: amountRaw ? `Amount "${amountRaw}" isn't a number.` : 'Missing amount. Add it in the sheet.' });
      else {
        out.amount = amount;
        if (amount === 0) issues.push({ level: 'warning', message: 'Amount is $0.00.' });
      }

      const date = dates[i];
      if (date.iso) out.expenseDate = date.iso;
      if (date.issue) issues.push(date.issue);

      const categoryRaw = (r.category ?? '').trim();
      if (!categoryRaw) issues.push({ level: 'error', message: 'Missing category. Add it in the sheet.' });
      else {
        const res = resolutions.get(normalizeName(categoryRaw))!;
        if (res.categoryId) {
          out.categoryId = res.categoryId;
          out.categoryLabel = label(byId.get(res.categoryId)!);
        } else {
          issues.push({ level: 'error', message: `Category "${categoryRaw}" isn't matched to a BuildTrack category yet. Match it above.` });
        }
      }

      const vendorRaw = (r.vendor ?? '').trim();
      if (!vendorRaw) issues.push({ level: 'error', message: 'Missing vendor. Add it in the sheet.' });
      else {
        const match = vendorByName.get(normalizeName(vendorRaw));
        out.vendorName = match?.name ?? vendorRaw;
        out.vendorIsNew = !match;
      }

      const description = (r.description ?? '').trim();
      if (description) out.description = description;
      else if (out.categoryId) {
        out.description = byId.get(out.categoryId)!.name;
        issues.push({ level: 'warning', message: `No description, so "${out.description}" was used.` });
      }

      const invoiceRaw = (r.invoiceNumber ?? '').trim();
      out.invoiceNumber = cleanInvoiceNumber(invoiceRaw);
      if (invoiceRaw && !out.invoiceNumber) {
        issues.push({ level: 'warning', message: `Invoice # "${invoiceRaw}" isn't an invoice number, so it was left blank.` });
      }

      if (out.categoryId) {
        const candidates = lineItems.filter((li) => li.categoryId === out.categoryId);
        if (candidates.length === 1) out.lineItemId = candidates[0].id;
        else if (candidates.length > 1) issues.push({ level: 'warning', message: 'Several budget lines use this category, so it wasn\'t linked to one.' });
      }

      if (issues.some((x) => x.level === 'error')) {
        out.status = 'error';
        return out;
      }

      const key: DupKey = { vendor: normalizeName(vendorRaw), cents: cents(amount!), date: out.expenseDate!, invoice: out.invoiceNumber };
      if (existingKeys.some((k) => isDuplicate(k, key))) {
        out.status = 'duplicate';
        issues.push({ level: 'warning', message: 'Already in this project (same vendor, amount and invoice # or date), so it won\'t be imported again.' });
        return out;
      }
      const twin = seen.find((s) => isDuplicate(s.key, key));
      if (twin) issues.push({ level: 'warning', message: `Looks the same as line ${twin.line}. Skip one of them if it's a duplicate.` });
      seen.push({ line: r.line, key });

      out.status = issues.length > 0 ? 'warning' : 'ready';
      return out;
    });

    const importable = analyzed.filter((r) => r.status === 'ready' || r.status === 'warning');
    const count = (s: RowStatus) => analyzed.filter((r) => r.status === s).length;
    const newVendorNames = [...new Map(
      importable.filter((r) => r.vendorIsNew).map((r) => [normalizeName(r.vendorName!), r.vendorName!]),
    ).values()];
    const summary = {
      ready: count('ready'),
      warning: count('warning'),
      error: count('error'),
      duplicate: count('duplicate'),
      skipped: count('skipped'),
      importCount: importable.length,
      importTotal: cents(importable.reduce((sum, r) => sum + r.amount!, 0)) / 100,
      unlinked: importable.filter((r) => !r.lineItemId).length,
    };
    const result = {
      rows: analyzed,
      summary,
      newVendors: newVendorNames,
      categories: [...resolutions.values()].sort((a, b) => Number(Boolean(a.categoryId)) - Number(Boolean(b.categoryId)) || b.rows - a.rows),
    };

    if (!body.commit) return { data: result };
    if (importable.length === 0) return reply.code(400).send({ error: 'No rows are ready to import', data: result });

    const batch = await prisma.$transaction(async (tx) => {
      const vendorIds = new Map(vendors.map((v) => [normalizeName(v.name), v.id]));
      const createdVendorIds: string[] = [];
      for (const name of newVendorNames) {
        const vendor = await tx.vendor.create({ data: { id: `vendor_${randomUUID()}`, companyId, name } });
        vendorIds.set(normalizeName(name), vendor.id);
        createdVendorIds.push(vendor.id);
      }

      // Remember each manual match as a keyword so the next import maps it automatically.
      for (const res of resolutions.values()) {
        if (res.via !== 'mapping' || !res.categoryId) continue;
        const category = byId.get(res.categoryId)!;
        const known = [category.name, ...category.keywords].map(normalizeName);
        if (!known.includes(normalizeName(res.name))) {
          await tx.category.update({ where: { id: category.id }, data: { keywords: [...category.keywords, res.name] } });
        }
      }

      const record = await tx.expenseImport.create({
        data: {
          id: `import_${randomUUID()}`,
          companyId,
          projectId,
          fileName: body.fileName,
          rowCount: importable.length,
          total: summary.importTotal,
          createdAt: new Date().toISOString(),
          vendorIds: createdVendorIds,
        },
      });
      await tx.expense.createMany({
        data: importable.map((r) => ({
          id: `exp_${randomUUID()}`,
          projectId,
          importId: record.id,
          amount: r.amount!,
          categoryId: r.categoryId!,
          vendorId: vendorIds.get(normalizeName(r.vendorName!))!,
          description: r.description!,
          expenseDate: r.expenseDate!,
          invoiceNumber: r.invoiceNumber,
          lineItemId: r.lineItemId,
        })),
      });
      return record;
    }, { timeout: 30000 });

    return reply.code(201).send({ data: { ...result, import: batch } });
  });

  app.get('/projects/:id/expense-imports', { preHandler: requireManager }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const projectId = (req.params as { id: string }).id;
    if (!(await findProject(projectId, companyId))) return reply.code(404).send({ error: 'Not found' });
    const imports = await prisma.expenseImport.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { expenses: true } } },
    });
    return { data: imports.map(({ _count, ...rest }) => ({ ...rest, remaining: _count.expenses })) };
  });

  app.delete('/expense-imports/:id', { preHandler: requireManager }, async (req, reply) => {
    const { companyId } = (req as any).auth.user;
    const { id } = req.params as { id: string };
    const record = await prisma.expenseImport.findFirst({ where: { id, companyId } });
    if (!record) return reply.code(404).send({ error: 'Not found' });
    const result = await prisma.$transaction(async (tx) => {
      const { count } = await tx.expense.deleteMany({ where: { importId: id } });
      await tx.expenseImport.delete({ where: { id } });
      // Remove vendors this import created, unless something else now uses them.
      const vendors = await tx.vendor.deleteMany({
        where: { id: { in: record.vendorIds }, companyId, expenses: { none: {} }, quotes: { none: {} } },
      });
      return { deletedCount: count, deletedVendorCount: vendors.count };
    });
    return { data: result };
  });
};

export default expenseImportRoutes;
