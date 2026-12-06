import type { Prisma, PrismaClient } from '@prisma/client';

type Db = PrismaClient | Prisma.TransactionClient;

/** Expenses and budget lines may only use a category with no subcategories (a subcategory, or a legacy flat category). */
export const assignableCategoryError = async (db: Db, companyId: string, categoryId: string) => {
  const category = await db.category.findFirst({
    where: { id: categoryId, companyId },
    include: { _count: { select: { children: true } } },
  });
  if (!category) return 'Category not found';
  if (category._count.children > 0) return 'Choose a subcategory, not a main category';
  return null;
};

export const categoryUsage = async (db: Db, categoryId: string) => ({
  expenseCount: await db.expense.count({ where: { categoryId } }),
  lineItemCount: await db.budgetLineItem.count({ where: { categoryId } }),
});
