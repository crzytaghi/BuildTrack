import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildApp } from '../src/app.js';
import { resetDb, seed } from '../src/store.js';
import { CATEGORY_TEMPLATE } from '../src/lib/categoryTemplate.js';

type App = Awaited<ReturnType<typeof buildApp>>;
type Cat = { id: string; name: string; parentId?: string | null; keywords: string[] };

let app: App;

const login = async () => {
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'seed@buildtrack.dev', password: 'securepass1' } });
  return res.json().token as string;
};

const signup = async (email = 'new@builder.com') => {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/signup',
    payload: { name: 'New Builder', email, password: 'Securepass1!', companyName: 'New Co', address: '1 Main St', phone: '555-0000' },
  });
  return res.json().token as string;
};

const call = (token: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
  app.inject({ method, url: `/api/v1${url}`, headers: { Authorization: `Bearer ${token}` }, payload });

const listCats = async (token: string) => (await call(token, 'GET', '/categories')).json().data as Cat[];

const createCat = async (token: string, payload: object) => call(token, 'POST', '/categories', payload);

beforeEach(async () => {
  await resetDb();
  await seed();
  app = await buildApp();
  await app.ready();
});

afterEach(async () => {
  await app.close();
});

describe('category template', () => {
  it('gives new companies the main/sub template with keywords', async () => {
    const token = await signup();
    const cats = await listCats(token);
    const mains = cats.filter((c) => !c.parentId);
    const subs = cats.filter((c) => c.parentId);

    expect(mains).toHaveLength(CATEGORY_TEMPLATE.length);
    expect(subs).toHaveLength(CATEGORY_TEMPLATE.reduce((n, m) => n + m.subs.length, 0));
    const temp = subs.find((c) => c.name === 'Temporary Facilities');
    expect(temp?.keywords).toContain('Port-A-Can');
    expect(mains.find((m) => m.id === temp?.parentId)?.name).toBe('Site & General Conditions');
  });

  it('apply-template keeps categories in use and removes unused flat ones', async () => {
    const token = await login();
    const flat = await createCat(token, { name: 'Unused Flat' });
    expect(flat.statusCode).toBe(201);

    const res = await call(token, 'POST', '/categories/apply-template');
    expect(res.statusCode).toBe(200);
    const cats = res.json().data as Cat[];

    expect(cats.some((c) => c.name === 'Unused Flat')).toBe(false);
    for (const id of ['cat_1', 'cat_2', 'cat_3', 'cat_4', 'cat_5', 'cat_6']) {
      expect(cats.some((c) => c.id === id)).toBe(true);
    }
    expect(cats.filter((c) => c.name === 'Framing' && !c.parentId)).toHaveLength(1);

    const again = (await call(token, 'POST', '/categories/apply-template')).json().data as Cat[];
    expect(again).toHaveLength(cats.length);
  });
});

describe('two-level rules', () => {
  it('creates a subcategory under a main category', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    const res = await createCat(token, { name: 'Pool', parentId: main.id, keywords: ['spa'] });

    expect(res.statusCode).toBe(201);
    expect(res.json().data).toMatchObject({ name: 'Pool', parentId: main.id, keywords: ['spa'] });
  });

  it('rejects a third level', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    const sub = (await createCat(token, { name: 'Pool', parentId: main.id })).json().data as Cat;

    const res = await createCat(token, { name: 'Pool Tile', parentId: sub.id });
    expect(res.statusCode).toBe(400);
  });

  it('rejects adding a subcategory under a category that has expenses', async () => {
    const token = await login();
    const res = await createCat(token, { name: 'Lumber', parentId: 'cat_1' });
    expect(res.statusCode).toBe(409);
  });

  it('rejects duplicate names under the same parent, ignoring case', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    await createCat(token, { name: 'Pool', parentId: main.id });

    const res = await createCat(token, { name: '  pool ', parentId: main.id });
    expect(res.statusCode).toBe(409);
  });

  it('will not move a main category that has subcategories under another', async () => {
    const token = await login();
    const a = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    const b = (await createCat(token, { name: 'Indoor' })).json().data as Cat;
    await createCat(token, { name: 'Pool', parentId: a.id });

    const res = await call(token, 'PATCH', `/categories/${a.id}`, { parentId: b.id });
    expect(res.statusCode).toBe(400);
  });

  it('moves a subcategory to another main category', async () => {
    const token = await login();
    const a = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    const b = (await createCat(token, { name: 'Indoor' })).json().data as Cat;
    const sub = (await createCat(token, { name: 'Pool', parentId: a.id })).json().data as Cat;

    const res = await call(token, 'PATCH', `/categories/${sub.id}`, { parentId: b.id });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.parentId).toBe(b.id);
  });

  it('will not delete a main category that has subcategories', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    await createCat(token, { name: 'Pool', parentId: main.id });

    const res = await call(token, 'DELETE', `/categories/${main.id}`);
    expect(res.statusCode).toBe(409);
    expect(res.json().subcategoryCount).toBe(1);
  });

  it('cannot use another company\'s category as a parent', async () => {
    const other = await signup();
    const res = await createCat(other, { name: 'Sneaky', parentId: 'cat_6' });
    expect(res.statusCode).toBe(404);
  });
});

describe('assigning categories', () => {
  const expense = (categoryId: string) => ({
    amount: 100, categoryId, vendorId: 'vendor_1', description: 'Test', expenseDate: '2026-01-01',
  });

  it('rejects an expense on a main category that has subcategories', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    await createCat(token, { name: 'Pool', parentId: main.id });

    const res = await call(token, 'POST', '/projects/proj_1/expenses', expense(main.id));
    expect(res.statusCode).toBe(400);
  });

  it('accepts an expense on a subcategory and filters by its main category', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    const sub = (await createCat(token, { name: 'Pool', parentId: main.id })).json().data as Cat;

    const created = await call(token, 'POST', '/projects/proj_1/expenses', expense(sub.id));
    expect(created.statusCode).toBe(201);

    const filtered = (await call(token, 'GET', `/expenses?categoryId=${main.id}`)).json().data as { id: string }[];
    expect(filtered.map((e) => e.id)).toEqual([created.json().data.id]);
  });

  it('rejects another company\'s category on an expense', async () => {
    const other = await signup();
    const project = (await call(other, 'POST', '/projects', { name: 'P' })).json().data as { id: string };
    const res = await call(other, 'POST', `/projects/${project.id}/expenses`, expense('cat_1'));
    expect(res.statusCode).toBe(400);
  });

  it('rejects a budget line on a main category that has subcategories', async () => {
    const token = await login();
    const main = (await createCat(token, { name: 'Outdoor' })).json().data as Cat;
    await createCat(token, { name: 'Pool', parentId: main.id });

    const res = await call(token, 'POST', '/projects/proj_1/budget-line-items', {
      categoryId: main.id, description: 'Pool', budgetedAmount: 5000,
    });
    expect(res.statusCode).toBe(400);
  });
});
