import { useState } from 'react';
import type { Category } from '../types/projects';
import { buildCategoryTree } from '../lib/categoryTree';
import { applyCategoryTemplate, createCategory, deleteCategory, updateCategory } from '../lib/categoryApi';
import CategoryRow from './categories/CategoryRow';

type Props = {
  open: boolean;
  onClose: () => void;
  token: string;
  categories: Category[];
  onCategoriesChange: (cats: Category[]) => void;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const deleteMessage = (body: Record<string, unknown> = {}) => {
  const subs = Number(body.subcategoryCount ?? 0);
  if (subs > 0) return `Has ${subs} ${subs === 1 ? 'subcategory' : 'subcategories'}. Delete or move them first.`;
  const parts: string[] = [];
  const expenses = Number(body.expenseCount ?? 0);
  const lines = Number(body.lineItemCount ?? 0);
  if (expenses > 0) parts.push(plural(expenses, 'expense'));
  if (lines > 0) parts.push(plural(lines, 'budget line item'));
  return parts.length ? `Used by ${parts.join(' and ')}. Update those before deleting.` : 'Unable to delete.';
};

const CategoryModal = ({ open, onClose, token, categories, onCategoriesChange }: Props) => {
  const [newMain, setNewMain] = useState('');
  const [filter, setFilter] = useState('');
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmTemplate, setConfirmTemplate] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const setMessage = (id: string, message?: string) =>
    setMessages((prev) => { const next = { ...prev }; if (message) next[id] = message; else delete next[id]; return next; });

  const replace = (updated: Category) => onCategoriesChange(categories.map((c) => (c.id === updated.id ? updated : c)));

  const patch = async (id: string, payload: Parameters<typeof updateCategory>[2]) => {
    const res = await updateCategory(token, id, payload);
    setMessage(id, res.error);
    if (res.data) replace(res.data);
  };

  const add = async (name: string, parentId?: string) => {
    const res = await createCategory(token, { name, parentId });
    if (res.error) { if (parentId) setMessage(parentId, res.error); else setError(res.error); return; }
    setError(null);
    if (parentId) setMessage(parentId);
    onCategoriesChange([...categories, res.data!]);
  };

  const remove = async (id: string) => {
    const res = await deleteCategory(token, id);
    if (res.error) { setMessage(id, deleteMessage(res.body)); return; }
    onCategoriesChange(categories.filter((c) => c.id !== id));
  };

  const useTemplate = async () => {
    setBusy(true);
    const res = await applyCategoryTemplate(token);
    setBusy(false);
    setConfirmTemplate(false);
    if (res.error || !res.data) { setError(res.error ?? 'Unable to apply the recommended categories'); return; }
    onCategoriesChange(res.data);
  };

  const q = filter.trim().toLowerCase();
  const matches = (c: Category) => !q || c.name.toLowerCase().includes(q) || (c.keywords ?? []).some((k) => k.toLowerCase().includes(q));
  const tree = buildCategoryTree(categories)
    .map(({ main, subs }) => ({ main, subs: matches(main) ? subs : subs.filter(matches) }))
    .filter(({ main, subs }) => matches(main) || subs.length > 0);
  const mains = categories.filter((c) => !c.parentId).sort((a, b) => a.name.localeCompare(b.name));
  const hasHierarchy = categories.some((c) => c.parentId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4" onClick={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-panel shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="text-sm font-semibold text-slate-200">Manage Categories</div>
          <button className="text-slate-400 hover:text-slate-200" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {!hasHierarchy && (
          <div className="border-b border-slate-800 bg-accent/5 px-6 py-3 text-xs text-slate-300">
            {confirmTemplate ? (
              <div className="space-y-2">
                <div>Adds 9 main categories with 45 subcategories and removes unused categories. Categories that have expenses or budget lines are kept.</div>
                <div className="flex gap-3">
                  <button disabled={busy} onClick={useTemplate} className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-slate-950 disabled:opacity-50">
                    {busy ? 'Applying…' : 'Apply'}
                  </button>
                  <button onClick={() => setConfirmTemplate(false)} className="text-slate-400 hover:text-slate-200">Cancel</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirmTemplate(true)} className="text-left text-accent hover:opacity-80">
                Switch to the recommended main categories and subcategories →
              </button>
            )}
          </div>
        )}

        <div className="px-6 pt-4">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter categories or keywords"
            className="w-full rounded-xl bg-surface px-3 py-2 text-sm text-slate-100 outline-none ring-1 ring-slate-800 focus:ring-accent"
          />
        </div>

        <div className="mt-2 flex-1 overflow-y-auto pb-2">
          {tree.length === 0 ? (
            <div className="px-6 py-6 text-sm text-slate-400">{q ? 'No categories match.' : 'No categories yet. Add one below.'}</div>
          ) : (
            tree.map(({ main, subs }) => (
              <div key={main.id} className="border-b border-slate-800/70 pb-2">
                <CategoryRow
                  category={main}
                  isMain
                  mains={mains}
                  message={messages[main.id]}
                  onRename={(name) => patch(main.id, { name })}
                  onKeywords={(keywords) => patch(main.id, { keywords })}
                  onAddSub={(name) => add(name, main.id)}
                  onDelete={() => remove(main.id)}
                />
                {subs.map((sub) => (
                  <CategoryRow
                    key={sub.id}
                    category={sub}
                    isMain={false}
                    mains={mains}
                    message={messages[sub.id]}
                    onRename={(name) => patch(sub.id, { name })}
                    onKeywords={(keywords) => patch(sub.id, { keywords })}
                    onMove={(parentId) => patch(sub.id, { parentId })}
                    onDelete={() => remove(sub.id)}
                  />
                ))}
              </div>
            ))
          )}
        </div>

        <div className="border-t border-slate-800 px-6 py-4">
          {error && (
            <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</div>
          )}
          <div className="flex gap-2">
            <input
              value={newMain}
              onChange={(e) => setNewMain(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && newMain.trim()) { add(newMain.trim()); setNewMain(''); } }}
              placeholder="New main category"
              className="flex-1 rounded-xl bg-surface px-3 py-2 text-sm text-slate-100 outline-none ring-1 ring-slate-800 focus:ring-accent"
            />
            <button
              onClick={() => { add(newMain.trim()); setNewMain(''); }}
              disabled={!newMain.trim()}
              className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryModal;
