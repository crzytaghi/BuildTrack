import { describe, it, expect } from 'vitest';
import { parseCsv } from '../csv';
import { buildImportRows, guessColumns, missingRequired } from '../importColumns';

const sheet = [
  '﻿,Date,Category,Amount,Sub-Contractor,Description,Payment Method,Invoice #,Paid,Paid Method',
  ',8/20/2024,Architect,"$2,800.00",JD - Bartell,,Check,,FALSE,',
  ',3/17/2025,Surveying,$390.24,South Texas Surveying,"Metes & Bounds, Utility Easement",Mass - Amex,959942,FALSE,Check 1148',
  ',,,,,,,,FALSE,',
  ',6/1/2025,Misc/Materials,$10.00,"Bob ""The Builder""",Odd,,,FALSE,',
].join('\r\n');

describe('parseCsv', () => {
  it('handles quoted commas, doubled quotes, CRLF and a byte-order mark', () => {
    const rows = parseCsv(sheet);
    expect(rows).toHaveLength(5);
    expect(rows[0][1]).toBe('Date');
    expect(rows[1][3]).toBe('$2,800.00');
    expect(rows[2][5]).toBe('Metes & Bounds, Utility Easement');
    expect(rows[4][4]).toBe('Bob "The Builder"');
  });

  it('handles a trailing newline and quoted line breaks', () => {
    expect(parseCsv('a,b\n"x\ny",z\n')).toEqual([['a', 'b'], ['x\ny', 'z']]);
  });
});

describe('guessColumns', () => {
  it('maps the 1248 W Bell headers, including Sub-Contractor and Invoice #', () => {
    const mapping = guessColumns(parseCsv(sheet)[0]);
    expect(mapping).toEqual({ date: 1, category: 2, amount: 3, vendor: 4, description: 5, invoiceNumber: 7 });
    expect(missingRequired(mapping)).toEqual([]);
  });

  it('reports required columns it could not find', () => {
    const mapping = guessColumns(['When', 'Amount', 'Category', 'Vendor']);
    expect(missingRequired(mapping)).toEqual(['Date']);
  });
});

describe('buildImportRows', () => {
  it('numbers rows like spreadsheet lines and drops rows with nothing in the mapped columns', () => {
    const records = parseCsv(sheet);
    const rows = buildImportRows(records, guessColumns(records[0]));
    expect(rows.map((r) => r.line)).toEqual([2, 3, 5]);
    expect(rows[0]).toEqual({
      line: 2, date: '8/20/2024', category: 'Architect', amount: '$2,800.00', vendor: 'JD - Bartell', description: '', invoiceNumber: '',
    });
  });
});
