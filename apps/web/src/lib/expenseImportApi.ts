import { apiRequest } from './api';
import type { RawImportRow } from './importColumns';

export type RowStatus = 'ready' | 'warning' | 'error' | 'duplicate' | 'skipped';

export type ImportIssue = { level: 'error' | 'warning'; message: string };

export type AnalyzedRow = {
  line: number;
  status: RowStatus;
  issues: ImportIssue[];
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

export type CategoryResolution = {
  name: string;
  rows: number;
  categoryId: string | null;
  via: 'name' | 'keyword' | 'mapping' | null;
};

export type ImportSummary = {
  ready: number;
  warning: number;
  error: number;
  duplicate: number;
  skipped: number;
  importCount: number;
  importTotal: number;
  unlinked: number;
};

export type ImportAnalysis = {
  rows: AnalyzedRow[];
  summary: ImportSummary;
  newVendors: string[];
  categories: CategoryResolution[];
};

export type ExpenseImportRecord = {
  id: string;
  projectId: string;
  fileName: string;
  rowCount: number;
  total: number;
  createdAt: string;
  remaining?: number;
};

export type ImportRequest = {
  fileName: string;
  rows: RawImportRow[];
  categoryMap: Record<string, string>;
  skipLines: number[];
};

export const MAX_IMPORT_ROWS = 2000;

export const analyzeImport = (token: string, projectId: string, req: ImportRequest) =>
  apiRequest<ImportAnalysis>(token, 'POST', `/projects/${projectId}/expenses/import`, { ...req, commit: false });

export const commitImport = (token: string, projectId: string, req: ImportRequest) =>
  apiRequest<ImportAnalysis & { import: ExpenseImportRecord }>(token, 'POST', `/projects/${projectId}/expenses/import`, { ...req, commit: true });

export const listImports = (token: string, projectId: string) =>
  apiRequest<ExpenseImportRecord[]>(token, 'GET', `/projects/${projectId}/expense-imports`);

export const undoImport = (token: string, importId: string) =>
  apiRequest<{ deletedCount: number; deletedVendorCount: number }>(token, 'DELETE', `/expense-imports/${importId}`);
