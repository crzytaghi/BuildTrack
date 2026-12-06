import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildApp } from '../src/app.js';
import { resetDb, seed } from '../src/store.js';

type App = Awaited<ReturnType<typeof buildApp>>;
type Row = { line: number; date?: string; category?: string; amount?: string; vendor?: string; description?: string; invoiceNumber?: string };

let app: App;
let token: string;
let projectId: string;

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, as = token) =>
  app.inject({ method, url: `/api/v1${url}`, headers: { Authorization: `Bearer ${as}` }, payload });

const signup = async (email: string) =>
  (await app.inject({
    method: 'POST',
    url: '/api/v1/auth/signup',
    payload: { name: 'Builder', email, password: 'Securepass1!', companyName: 'Bell Builders', address: '1 Main St', phone: '555-0000' },
  })).json().token as string;

const runImport = (rows: Row[], extra: object = {}) =>
  call('POST', `/projects/${projectId}/expenses/import`, { fileName: 'bell.csv', rows, ...extra });

const sheet: Row[] = [
  { line: 2, date: '8/20/2024', category: 'Architect', amount: '$2,800.00', vendor: 'JD - Bartell', description: '', invoiceNumber: '' },
  { line: 3, date: '4/15/2025', category: 'Port-A-Can', amount: '$122.59', vendor: 'Viking Rental', description: 'Port-O-Potty Initial Payment', invoiceNumber: 'QT2025-38300' },
  { line: 4, date: '6/3/2025', category: 'Framing Materials/Lumber (Including Siding)', amount: '$164.51', vendor: 'Home Depot', description: 'Nuts/Bolts for steel', invoiceNumber: 'Receipt' },
  { line: 5, date: '10/13/2025', category: 'Framing Materials/Lumber (Including Siding)', amount: '-$215.97', vendor: 'Grogan Building Supply', description: 'Return for unused materials', invoiceNumber: '' },
  { line: 6, date: '1/31', category: 'Framing Labor', amount: '$3,900.00', vendor: 'Gabriel Vazques', description: 'Deck Install', invoiceNumber: '' },
  { line: 7, date: '', category: 'Paint/Labor & Materials', amount: '$3,000.00', vendor: 'Marcos Professional Painters', description: 'Initial payment', invoiceNumber: '' },
  { line: 8, date: '2/2/2026', category: 'Mystery Bucket', amount: '$10.00', vendor: 'Home Depot', description: 'Odd thing', invoiceNumber: '' },
];

beforeEach(async () => {
  await resetDb();
  await seed();
  app = await buildApp();
  await app.ready();
  token = await signup('bell@builder.com');
  projectId = (await call('POST', '/projects', { name: '1248 W Bell' })).json().data.id;
});

afterEach(async () => {
  await app.close();
});

describe('expense import preview', () => {
  it('matches sheet categories by name and keyword and reports what is left', async () => {
    const res = await runImport(sheet);
    expect(res.statusCode).toBe(200);
    const { categories, summary, rows } = res.json().data;

    const byName = Object.fromEntries(categories.map((c: { name: string; via: string | null }) => [c.name, c.via]));
    expect(byName['Port-A-Can']).toBe('keyword');
    expect(byName['Framing Labor']).toBe('name');
    expect(byName['Mystery Bucket']).toBeNull();
    expect(categories[0].name).toBe('Mystery Bucket');

    expect(summary).toMatchObject({ error: 2, importCount: 5 });
    expect(rows.find((r: { line: number }) => r.line === 3).categoryLabel).toBe('Site & General Conditions › Temporary Facilities');

    const list = await call('GET', `/projects/${projectId}/expenses`);
    expect(list.json().data).toHaveLength(0);
  });

  it('explains each problem row', async () => {
    const rows = (await runImport(sheet)).json().data.rows as { line: number; status: string; issues: { message: string }[]; [k: string]: unknown }[];
    const line = (n: number) => rows.find((r) => r.line === n)!;

    expect(line(2)).toMatchObject({ status: 'warning', description: 'Architect & Design' });
    expect(line(4).invoiceNumber).toBeUndefined();
    expect(line(4).issues[0].message).toMatch(/"Receipt" isn't an invoice number/);
    expect(line(5)).toMatchObject({ amount: -215.97, status: 'ready' });
    expect(line(6)).toMatchObject({ status: 'warning', expenseDate: '2026-01-31' });
    expect(line(7).status).toBe('error');
    expect(line(7).issues[0].message).toMatch(/Missing date/);
    expect(line(8).issues[0].message).toMatch(/Match it above/);
  });

  it('warns about identical rows within the file but keeps rows with different invoice numbers', async () => {
    const res = await runImport([
      { line: 2, date: '3/27/2025', category: 'Permits', amount: '$168.35', vendor: 'Houston Permitting Center', description: 'Expedited Review', invoiceNumber: '9150171' },
      { line: 3, date: '3/27/2025', category: 'Permits', amount: '$168.35', vendor: 'Houston Permitting Center', description: 'Expedited Review', invoiceNumber: '9150175' },
      { line: 4, date: '1/9/2026', category: 'Trim Labor', amount: '$5,000.00', vendor: 'Oscar Sosa', description: 'Carpentry Labor' },
      { line: 5, date: '1/9/2026', category: 'Trim Labor', amount: '$5,000.00', vendor: 'Oscar Sosa', description: 'Carpentry Labor' },
    ]);
    const rows = res.json().data.rows as { line: number; status: string; issues: { message: string }[] }[];
    expect(rows.map((r) => r.status)).toEqual(['ready', 'ready', 'ready', 'warning']);
    expect(rows[3].issues[0].message).toMatch(/same as line 4/);
  });

  it('rejects projects from another company', async () => {
    const other = await signup('other@builder.com');
    const res = await call('POST', `/projects/${projectId}/expenses/import`, { fileName: 'x.csv', rows: sheet }, other);
    expect(res.statusCode).toBe(404);
  });
});

describe('expense import commit', () => {
  it('saves importable rows, creates vendors, and skips chosen lines', async () => {
    const res = await runImport(sheet, { commit: true, skipLines: [5] });
    expect(res.statusCode).toBe(201);
    const { import: record, summary } = res.json().data;
    expect(summary).toMatchObject({ importCount: 4, skipped: 1 });
    expect(record).toMatchObject({ fileName: 'bell.csv', rowCount: 4, total: 2800 + 122.59 + 164.51 + 3900 });

    const expenses = (await call('GET', `/projects/${projectId}/expenses`)).json().data as { importId: string; invoiceNumber?: string; expenseDate: string }[];
    expect(expenses).toHaveLength(4);
    expect(expenses.every((e) => e.importId === record.id)).toBe(true);
    expect(expenses.find((e) => e.expenseDate === '2025-04-15')?.invoiceNumber).toBe('QT2025-38300');

    const vendors = (await call('GET', '/vendors')).json().data as { name: string }[];
    expect(vendors.map((v) => v.name).sort()).toEqual(['Gabriel Vazques', 'Home Depot', 'JD - Bartell', 'Viking Rental']);
  });

  it('marks rows already imported as duplicates on a second upload', async () => {
    await runImport(sheet, { commit: true });
    const again = await runImport(sheet);
    const { summary } = again.json().data;
    expect(summary).toMatchObject({ duplicate: 5, importCount: 0 });

    const commit = await runImport(sheet, { commit: true });
    expect(commit.statusCode).toBe(400);
  });

  it('remembers a manual category match for the next import', async () => {
    const cats = (await call('GET', '/categories')).json().data as { id: string; name: string }[];
    const misc = cats.find((c) => c.name === 'Misc Materials')!;
    const row = sheet.filter((r) => r.line === 8);

    await runImport(row, { commit: true, categoryMap: { 'mystery bucket': misc.id } });

    const preview = (await runImport([{ ...row[0], amount: '$20.00' }])).json().data;
    expect(preview.categories[0]).toMatchObject({ name: 'Mystery Bucket', categoryId: misc.id, via: 'keyword' });
  });

  it('links an expense to the only budget line in its category', async () => {
    const cats = (await call('GET', '/categories')).json().data as { id: string; name: string }[];
    const framingLabor = cats.find((c) => c.name === 'Framing Labor')!;
    const line = (await call('POST', `/projects/${projectId}/budget-line-items`, {
      categoryId: framingLabor.id, description: 'Framing crew', budgetedAmount: 140000,
    })).json().data;

    const rows = (await runImport(sheet)).json().data.rows as { line: number; lineItemId?: string }[];
    expect(rows.find((r) => r.line === 6)?.lineItemId).toBe(line.id);
    expect(rows.find((r) => r.line === 2)?.lineItemId).toBeUndefined();
  });
});

describe('import history and undo', () => {
  it('lists imports and undo removes only that import\'s expenses', async () => {
    await call('POST', `/projects/${projectId}/expenses/import`, { fileName: 'first.csv', rows: sheet.slice(0, 2), commit: true });
    const second = (await call('POST', `/projects/${projectId}/expenses/import`, { fileName: 'second.csv', rows: sheet.slice(2, 4), commit: true })).json().data.import;

    const history = (await call('GET', `/projects/${projectId}/expense-imports`)).json().data as { id: string; fileName: string; remaining: number }[];
    expect(history.map((h) => h.fileName).sort()).toEqual(['first.csv', 'second.csv']);
    expect(history.every((h) => h.remaining === 2)).toBe(true);

    const undo = await call('DELETE', `/expense-imports/${second.id}`);
    expect(undo.json().data.deletedCount).toBe(2);

    const expenses = (await call('GET', `/projects/${projectId}/expenses`)).json().data;
    expect(expenses).toHaveLength(2);
    expect((await call('GET', `/projects/${projectId}/expense-imports`)).json().data).toHaveLength(1);
  });

  it('undo removes vendors the import created unless something else now uses them', async () => {
    const record = (await runImport(sheet.slice(2, 4), { commit: true })).json().data.import;
    const vendors = (await call('GET', '/vendors')).json().data as { id: string; name: string }[];
    const homeDepot = vendors.find((v) => v.name === 'Home Depot')!;
    const categoryId = (await call('GET', `/projects/${projectId}/expenses`)).json().data[0].categoryId;
    await call('POST', `/projects/${projectId}/expenses`, {
      vendorId: homeDepot.id, categoryId, amount: 12, description: 'Added by hand', expenseDate: '2026-01-05',
    });

    const undo = (await call('DELETE', `/expense-imports/${record.id}`)).json().data;
    expect(undo).toEqual({ deletedCount: 2, deletedVendorCount: 1 });
    const names = ((await call('GET', '/vendors')).json().data as { name: string }[]).map((v) => v.name);
    expect(names).toContain('Home Depot');
    expect(names).not.toContain('Grogan Building Supply');
  });

  it('will not undo another company\'s import', async () => {
    const record = (await runImport(sheet.slice(0, 2), { commit: true })).json().data.import;
    const other = await signup('other@builder.com');
    expect((await call('DELETE', `/expense-imports/${record.id}`, undefined, other)).statusCode).toBe(404);
  });
});
