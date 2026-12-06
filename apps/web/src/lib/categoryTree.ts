import type { Category } from '../types/projects';

export type CategoryNode = { main: Category; subs: Category[] };

export type CategoryMatch = { category: Category; label: string; matchedKeyword?: string };

const byName = (a: Category, b: Category) => a.name.localeCompare(b.name);

export const buildCategoryTree = (categories: Category[]): CategoryNode[] =>
  categories
    .filter((c) => !c.parentId)
    .sort(byName)
    .map((main) => ({ main, subs: categories.filter((c) => c.parentId === main.id).sort(byName) }));

/** Expenses and budget lines can only use a category that has no subcategories. */
export const isAssignable = (category: Category, categories: Category[]) =>
  !categories.some((c) => c.parentId === category.id);

export const mainCategoryId = (categoryId: string, categories: Category[]) =>
  categories.find((c) => c.id === categoryId)?.parentId ?? categoryId;

export const categoryLabel = (categoryId: string, categories: Category[]) => {
  const category = categories.find((c) => c.id === categoryId);
  if (!category) return categoryId;
  const parent = category.parentId ? categories.find((c) => c.id === category.parentId) : undefined;
  return parent ? `${parent.name} › ${category.name}` : category.name;
};

const fieldScore = (field: string, token: string, weights: [number, number, number]) => {
  if (field === token) return weights[0];
  if (field.startsWith(token) || field.split(/[\s/&,()-]+/).some((w) => w.startsWith(token))) return weights[1];
  if (field.includes(token)) return weights[2];
  return 0;
};

/**
 * Ranks assignable categories against a free-text query, matching the category name, its main
 * category's name, and its keywords. Every word in the query must match something; keywords and
 * main names only match from the start of a word, so "lumber" doesn't hit "Plumber".
 */
export const searchCategories = (query: string, categories: Category[]): CategoryMatch[] => {
  const q = query.trim().toLowerCase();
  const assignable = categories.filter((c) => isAssignable(c, categories));
  const toMatch = (category: Category, matchedKeyword?: string): CategoryMatch => ({
    category,
    label: categoryLabel(category.id, categories),
    matchedKeyword,
  });
  if (!q) return assignable.map((c) => toMatch(c)).sort((a, b) => a.label.localeCompare(b.label));

  const tokens = q.split(/\s+/);
  const scored: { match: CategoryMatch; score: number }[] = [];

  for (const category of assignable) {
    const name = category.name.toLowerCase();
    const mainName = (categories.find((c) => c.id === category.parentId)?.name ?? '').toLowerCase();
    const keywords = (category.keywords ?? []).map((k) => k.toLowerCase());

    let total = 0;
    let matchedKeyword: string | undefined;
    let allTokensMatch = true;
    for (const token of tokens) {
      const nameScore = fieldScore(name, token, [100, 80, 50]);
      const mainScore = fieldScore(mainName, token, [40, 30, 0]);
      let keywordScore = 0;
      keywords.forEach((k, i) => {
        const s = fieldScore(k, token, [70, 45, 0]);
        if (s > keywordScore) {
          keywordScore = s;
          if (s > nameScore) matchedKeyword = category.keywords?.[i];
        }
      });
      const best = Math.max(nameScore, mainScore, keywordScore);
      if (best === 0) { allTokensMatch = false; break; }
      total += best;
    }
    if (!allTokensMatch) continue;

    const phraseKeyword = category.keywords?.find((k) => k.toLowerCase() === q);
    if (phraseKeyword) { total += 50; matchedKeyword = phraseKeyword; }
    if (name === q) total += 50;

    scored.push({ match: toMatch(category, name.includes(q) ? undefined : matchedKeyword), score: total });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.match.label.localeCompare(b.match.label))
    .map((s) => s.match);
};
