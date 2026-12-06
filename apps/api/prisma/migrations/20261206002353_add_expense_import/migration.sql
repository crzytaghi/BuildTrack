-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "importId" TEXT,
ADD COLUMN     "invoiceNumber" TEXT;

-- CreateTable
CREATE TABLE "ExpenseImport" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "createdAt" TEXT NOT NULL,

    CONSTRAINT "ExpenseImport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExpenseImport_projectId_idx" ON "ExpenseImport"("projectId");

-- CreateIndex
CREATE INDEX "Expense_importId_idx" ON "Expense"("importId");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_importId_fkey" FOREIGN KEY ("importId") REFERENCES "ExpenseImport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseImport" ADD CONSTRAINT "ExpenseImport_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseImport" ADD CONSTRAINT "ExpenseImport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
