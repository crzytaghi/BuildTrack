import { describe, it, expect } from 'vitest';
import { buildCategoryTree, categoryLabel, isAssignable, mainCategoryId, searchCategories } from '../categoryTree';
import type { Category } from '../../types/projects';

const categories: Category[] = [
  { id: 'site', name: 'Site & General Conditions' },
  { id: 'temp', name: 'Temporary Facilities', parentId: 'site', keywords: ['Port-A-Can', 'Porta Potty', 'Jobsite Camera'] },
  { id: 'waste', name: 'Waste & Cleanup', parentId: 'site', keywords: ['Dumpster', 'Cleaning'] },
  { id: 'interior', name: 'Interior Finishes' },
  { id: 'paint', name: 'Paint', parentId: 'interior', keywords: ['Paint Materials', 'Painter'] },
  { id: 'trim', name: 'Trim Labor', parentId: 'interior', keywords: ['Trim', 'Carpentry'] },
  { id: 'legacy', name: 'Other' },
];

describe('category tree helpers', () => {
  it('groups subcategories under their main category, alphabetically', () => {
    const tree = buildCategoryTree(categories);
    expect(tree.map((n) => n.main.name)).toEqual(['Interior Finishes', 'Other', 'Site & General Conditions']);
    expect(tree[2].subs.map((c) => c.name)).toEqual(['Temporary Facilities', 'Waste & Cleanup']);
    expect(tree[1].subs).toEqual([]);
  });

  it('only allows categories without subcategories to be assigned', () => {
    expect(isAssignable(categories[0], categories)).toBe(false);
    expect(isAssignable(categories[1], categories)).toBe(true);
    expect(isAssignable(categories[6], categories)).toBe(true);
  });

  it('labels a subcategory with its main category', () => {
    expect(categoryLabel('paint', categories)).toBe('Interior Finishes › Paint');
    expect(categoryLabel('legacy', categories)).toBe('Other');
    expect(categoryLabel('missing', categories)).toBe('missing');
  });

  it('finds the main category of a subcategory', () => {
    expect(mainCategoryId('trim', categories)).toBe('interior');
    expect(mainCategoryId('legacy', categories)).toBe('legacy');
  });
});

describe('searchCategories', () => {
  const ids = (q: string) => searchCategories(q, categories).map((m) => m.category.id);

  it('lists every assignable category when the query is empty', () => {
    expect(ids('')).toEqual(['paint', 'trim', 'legacy', 'temp', 'waste']);
  });

  it('finds a subcategory by an everyday keyword and says which keyword matched', () => {
    const [first] = searchCategories('porta potty', categories);
    expect(first.category.id).toBe('temp');
    expect(first.matchedKeyword).toBe('Porta Potty');
  });

  it('ranks a name match above a keyword match', () => {
    expect(ids('trim')[0]).toBe('trim');
    expect(ids('paint')[0]).toBe('paint');
  });

  it('matches through the main category name', () => {
    expect(ids('interior')).toEqual(expect.arrayContaining(['paint', 'trim']));
  });

  it('requires every word to match something', () => {
    expect(ids('dumpster camera')).toEqual([]);
    expect(ids('site dumpster')).toEqual(['waste']);
  });

  it('never suggests a main category that has subcategories', () => {
    expect(ids('site')).not.toContain('site');
  });
});

describe('searchCategories keyword matching', () => {
  it('does not match a keyword in the middle of a word', () => {
    const cats: Category[] = [
      { id: 'mep', name: 'MEP' },
      { id: 'plumbing', name: 'Plumbing Labor', parentId: 'mep', keywords: ['Plumber'] },
      { id: 'framing', name: 'Framing' },
      { id: 'lumber', name: 'Lumber & Siding', parentId: 'framing' },
    ];
    expect(searchCategories('lumber', cats).map((m) => m.category.id)).toEqual(['lumber']);
  });
});
