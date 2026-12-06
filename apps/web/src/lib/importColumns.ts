export type ImportField = 'date' | 'amount' | 'category' | 'vendor' | 'description' | 'invoiceNumber';

export type ColumnMapping = Record<ImportField, number | null>;

export type RawImportRow = { line: number } & Partial<Record<ImportField, string>>;

export const IMPORT_FIELDS: { field: ImportField; label: string; required: boolean }[] = [
  { field: 'date', label: 'Date', required: true },
  { field: 'amount', label: 'Amount', required: true },
  { field: 'category', label: 'Category', required: true },
  { field: 'vendor', label: 'Vendor', required: true },
  { field: 'description', label: 'Description', required: false },
  { field: 'invoiceNumber', label: 'Invoice #', required: false },
];

const SYNONYMS: Record<ImportField, string[]> = {
  date: ['date', 'expense date', 'transaction date', 'paid date', 'invoice date'],
  amount: ['amount', 'cost', 'total', 'price', 'amount paid'],
  category: ['category', 'cost code', 'cost category', 'type', 'trade'],
  vendor: ['vendor', 'sub contractor', 'subcontractor', 'contractor', 'supplier', 'payee', 'paid to'],
  description: ['description', 'memo', 'notes', 'note', 'item', 'details'],
  invoiceNumber: ['invoice', 'invoice number', 'invoice no', 'inv', 'inv no', 'receipt number'],
};

/** Mirrors the API's name normalization so category keys line up. */
export const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const guessColumns = (headers: string[]): ColumnMapping => {
  const normalized = headers.map(normalizeName);
  const used = new Set<number>();
  const mapping = {} as ColumnMapping;
  for (const { field } of IMPORT_FIELDS) {
    const index = normalized.findIndex((h, i) => !used.has(i) && SYNONYMS[field].includes(h));
    mapping[field] = index >= 0 ? index : null;
    if (index >= 0) used.add(index);
  }
  return mapping;
};

export const missingRequired = (mapping: ColumnMapping) =>
  IMPORT_FIELDS.filter((f) => f.required && mapping[f.field] === null).map((f) => f.label);

/**
 * Turns CSV records (header first) into import rows numbered like spreadsheet lines, dropping
 * rows where every mapped column is blank (such as rows that only have a checkbox filled in).
 */
export const buildImportRows = (records: string[][], mapping: ColumnMapping): RawImportRow[] => {
  const rows: RawImportRow[] = [];
  records.slice(1).forEach((record, i) => {
    const row: RawImportRow = { line: i + 2 };
    let hasValue = false;
    for (const { field } of IMPORT_FIELDS) {
      const index = mapping[field];
      if (index === null) continue;
      const value = (record[index] ?? '').trim();
      if (value) hasValue = true;
      row[field] = value;
    }
    if (hasValue) rows.push(row);
  });
  return rows;
};
