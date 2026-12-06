-- AlterTable
ALTER TABLE "ExpenseImport" ADD COLUMN     "vendorIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
