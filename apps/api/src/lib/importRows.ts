export type RawImportRow = {
  line: number;
  date?: string;
  category?: string;
  amount?: string;
  vendor?: string;
  description?: string;
  invoiceNumber?: string;
};

export type Issue = { level: 'error' | 'warning'; message: string };

const PLACEHOLDER_INVOICES = new Set(['receipt', 'n/a', 'na', 'none', '-', '--', 'tbd', '?']);

export const normalizeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Parses "$1,234.50", "-$215.97", "(215.97)" or "1234". Returns null when it isn't a number. */
export const parseAmount = (raw: string | undefined): number | null => {
  const s = (raw ?? '').trim();
  if (!s) return null;
  const negative = /^\(.*\)$/.test(s) || s.includes('-');
  const digits = s.replace(/[$,()\s-]/g, '');
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(digits)) return null;
  const value = Math.round(Number(digits) * 100) / 100;
  return negative ? -value : value;
};

export const cleanInvoiceNumber = (raw: string | undefined) => {
  const s = (raw ?? '').trim();
  return s && !PLACEHOLDER_INVOICES.has(s.toLowerCase()) ? s : undefined;
};

type ParsedDate = { iso?: string; month?: number; day?: number; error?: string };

const pad = (n: number) => String(n).padStart(2, '0');

const validDate = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

/** Accepts M/D/YYYY, M/D/YY, YYYY-MM-DD, or M/D with no year (returned without iso so the caller can infer it). */
export const parseDate = (raw: string | undefined): ParsedDate => {
  const s = (raw ?? '').trim();
  if (!s) return { error: 'Missing date. Add it in the sheet.' };
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validDate(y, mo, d) ? { iso: `${y}-${pad(mo)}-${pad(d)}` } : { error: `"${s}" isn't a real date.` };
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/);
  if (!m) return { error: `"${s}" isn't a date this import understands. Use M/D/YYYY.` };
  const [mo, d] = [Number(m[1]), Number(m[2])];
  if (!m[3]) {
    return validDate(2000, mo, d) ? { month: mo, day: d } : { error: `"${s}" isn't a real date.` };
  }
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return validDate(y, mo, d) ? { iso: `${y}-${pad(mo)}-${pad(d)}` } : { error: `"${s}" isn't a real date.` };
};

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/**
 * Resolves dates for every row. A date with no year gets the year (from the nearest dated rows
 * above and below, or the year after the one above) that puts it closest to those neighbors, so a
 * "1/31" between Oct 2025 and Feb 2026 lands in 2026.
 */
export const resolveDates = (rows: RawImportRow[]) => {
  const parsed = rows.map((r) => parseDate(r.date));
  const isoAt = (i: number) => parsed[i]?.iso;
  return parsed.map((p, i) => {
    if (p.iso) return { iso: p.iso };
    if (p.error) return { issue: { level: 'error', message: p.error } as Issue };
    let before: string | undefined;
    let after: string | undefined;
    for (let j = i - 1; j >= 0 && !before; j--) before = isoAt(j);
    for (let j = i + 1; j < rows.length && !after; j++) after = isoAt(j);
    const neighbors = [before, after].filter((d): d is string => Boolean(d));
    const years = new Set(neighbors.map((d) => Number(d.slice(0, 4))));
    if (before) years.add(Number(before.slice(0, 4)) + 1);
    const candidates = [...years]
      .filter((y) => validDate(y, p.month!, p.day!))
      .map((y) => `${y}-${pad(p.month!)}-${pad(p.day!)}`);
    if (candidates.length === 0) {
      return { issue: { level: 'error', message: `"${rows[i].date}" has no year. Add the year in the sheet.` } as Issue };
    }
    const distance = (iso: string) => neighbors.reduce((sum, d) => sum + Math.abs(dayNumber(iso) - dayNumber(d)), 0);
    const iso = candidates.sort((a, b) => distance(a) - distance(b))[0];
    return {
      iso,
      issue: { level: 'warning', message: `"${rows[i].date}" has no year, so ${iso.slice(0, 4)} was assumed from nearby rows. Add the year in the sheet to be sure.` } as Issue,
    };
  });
};

export type DupKey = { vendor: string; cents: number; date: string; invoice?: string };

/** Same vendor and amount, plus the same invoice # when both have one, otherwise the same date. */
export const isDuplicate = (a: DupKey, b: DupKey) =>
  a.vendor === b.vendor && a.cents === b.cents && (a.invoice && b.invoice ? a.invoice === b.invoice : a.date === b.date);
