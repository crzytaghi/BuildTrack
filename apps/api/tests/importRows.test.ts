import { describe, it, expect } from 'vitest';
import { cleanInvoiceNumber, isDuplicate, parseAmount, parseDate, resolveDates } from '../src/lib/importRows.js';

describe('parseAmount', () => {
  it.each([
    ['$2,800.00', 2800],
    ['$600.00', 600],
    ['1234', 1234],
    ['-$215.97', -215.97],
    ['($77.84)', -77.84],
    [' $1,757,054.43 ', 1757054.43],
    ['.5', 0.5],
  ])('parses %s', (raw, expected) => {
    expect(parseAmount(raw)).toBe(expected);
  });

  it.each(['', 'abc', '$1.2.3', 'TBD'])('rejects %j', (raw) => {
    expect(parseAmount(raw)).toBeNull();
  });
});

describe('parseDate', () => {
  it('reads M/D/YYYY, M/D/YY and ISO dates', () => {
    expect(parseDate('8/20/2024').iso).toBe('2024-08-20');
    expect(parseDate('1/5/25').iso).toBe('2025-01-05');
    expect(parseDate('2026-12-04').iso).toBe('2026-12-04');
  });

  it('flags missing and impossible dates', () => {
    expect(parseDate('').error).toMatch(/Missing date/);
    expect(parseDate('2/30/2025').error).toMatch(/isn't a real date/);
    expect(parseDate('March 3').error).toMatch(/M\/D\/YYYY/);
  });

  it('returns month and day when the year is missing', () => {
    expect(parseDate('1/31')).toEqual({ month: 1, day: 31 });
  });
});

describe('resolveDates', () => {
  it('fills a missing year from the row above, with a warning', () => {
    const result = resolveDates([
      { line: 222, date: '1/31/2026' },
      { line: 223, date: '1/31' },
      { line: 224, date: '2/2/2026' },
    ]);
    expect(result[1].iso).toBe('2026-01-31');
    expect(result[1].issue?.level).toBe('warning');
    expect(result[1].issue?.message).toMatch(/2026 was assumed/);
  });

  it('picks the year that fits between the rows around it', () => {
    const result = resolveDates([
      { line: 2, date: '10/13/2025' },
      { line: 3, date: '1/31' },
      { line: 4, date: '2/2/2026' },
    ]);
    expect(result[1].iso).toBe('2026-01-31');
  });

  it('assumes the following year when only an earlier row is dated and that fits better', () => {
    const result = resolveDates([{ line: 2, date: '12/20/2025' }, { line: 3, date: '1/3' }]);
    expect(result[1].iso).toBe('2026-01-03');
  });

  it('looks below when nothing above has a year', () => {
    const result = resolveDates([{ line: 2, date: '4/1' }, { line: 3, date: '4/6/2026' }]);
    expect(result[0].iso).toBe('2026-04-01');
  });

  it('errors when no row has a year to borrow', () => {
    const result = resolveDates([{ line: 2, date: '4/1' }]);
    expect(result[0].issue?.level).toBe('error');
  });
});

describe('cleanInvoiceNumber', () => {
  it('blanks placeholders and keeps real numbers', () => {
    expect(cleanInvoiceNumber('Receipt')).toBeUndefined();
    expect(cleanInvoiceNumber(' n/a ')).toBeUndefined();
    expect(cleanInvoiceNumber('QT2025-38346 ')).toBe('QT2025-38346');
  });
});

describe('isDuplicate', () => {
  const base = { vendor: 'houston permitting center', cents: 16835, date: '2025-03-27' };

  it('compares invoice numbers when both rows have one', () => {
    expect(isDuplicate({ ...base, invoice: '9150171' }, { ...base, invoice: '9150175' })).toBe(false);
    expect(isDuplicate({ ...base, invoice: '9150171' }, { ...base, date: '2025-04-01', invoice: '9150171' })).toBe(true);
  });

  it('falls back to the date when either row has no invoice number', () => {
    expect(isDuplicate(base, { ...base })).toBe(true);
    expect(isDuplicate(base, { ...base, invoice: '1' })).toBe(true);
    expect(isDuplicate(base, { ...base, date: '2025-03-28' })).toBe(false);
  });
});
