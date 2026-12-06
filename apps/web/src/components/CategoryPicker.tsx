import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category } from '../types/projects';
import { buildCategoryTree, categoryLabel, isAssignable, searchCategories, type CategoryMatch } from '../lib/categoryTree';

const RECENT_KEY = 'buildtrack:recentCategoryIds';
const RECENT_LIMIT = 5;

const readRecent = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

const rememberRecent = (id: string) => {
  const next = [id, ...readRecent().filter((r) => r !== id)].slice(0, RECENT_LIMIT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
};

type Props = {
  categories: Category[];
  value: string;
  onChange: (categoryId: string) => void;
  invalid?: boolean;
  placeholder?: string;
  onCreate?: (name: string, parentId: string) => Promise<Category | null>;
};

type Section = { title: string; items: CategoryMatch[] };

const CategoryPicker = ({ categories, value, onChange, invalid, placeholder = 'Select category', onCreate }: Props) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newParentId, setNewParentId] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const mains = useMemo(() => categories.filter((c) => !c.parentId).sort((a, b) => a.name.localeCompare(b.name)), [categories]);

  const sections: Section[] = useMemo(() => {
    const toMatch = (c: Category): CategoryMatch => ({ category: c, label: categoryLabel(c.id, categories) });
    if (query.trim()) return [{ title: '', items: searchCategories(query, categories) }];
    const recent = readRecent()
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c) && isAssignable(c!, categories))
      .map(toMatch);
    const grouped = buildCategoryTree(categories).map((node) => ({
      title: node.subs.length > 0 ? node.main.name : '',
      items: (node.subs.length > 0 ? node.subs : [node.main]).map((c) => ({ category: c, label: c.name })),
    }));
    return [...(recent.length > 0 ? [{ title: 'Recent', items: recent }] : []), ...grouped];
  }, [query, categories, open]); // `open` re-reads recents each time the list opens

  const flat = useMemo(() => sections.flatMap((s) => s.items), [sections]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const close = () => {
    setOpen(false);
    setQuery('');
    setActive(0);
    setAdding(false);
    setAddError(null);
  };

  const select = (id: string) => {
    rememberRecent(id);
    onChange(id);
    close();
  };

  const startAdding = () => {
    setAdding(true);
    setNewName(query.trim());
    setNewParentId(mains[0]?.id ?? '');
    setAddError(null);
  };

  const submitNew = async () => {
    if (!onCreate || !newName.trim() || !newParentId) return;
    const created = await onCreate(newName.trim(), newParentId);
    if (!created) { setAddError('Could not add that subcategory. It may already exist.'); return; }
    select(created.id);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { close(); return; }
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) { e.preventDefault(); setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, flat.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && flat[active]) { e.preventDefault(); select(flat[active].category.id); }
  };

  const selectedLabel = value ? categoryLabel(value, categories) : '';
  let index = -1;

  return (
    <div ref={rootRef} className="relative">
      <input
        role="combobox"
        aria-expanded={open}
        aria-label="Category"
        value={open ? query : selectedLabel}
        placeholder={open ? 'Search categories or keywords…' : placeholder}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onKeyDown={onKeyDown}
        className={`w-full rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800 focus:ring-accent ${invalid ? 'ring-1 ring-red-500/60 border border-red-500/60' : ''}`}
      />
      {open && (
        <div className="absolute z-40 mt-1 w-full min-w-[16rem] overflow-hidden rounded-xl border border-slate-700 bg-panel shadow-2xl">
          {!adding && (
            <div ref={listRef} role="listbox" className="max-h-72 overflow-y-auto py-1">
              {flat.length === 0 && (
                <div className="px-4 py-3 text-xs text-slate-400">No category matches “{query}”.</div>
              )}
              {sections.map((section, si) => (
                <div key={`${section.title}-${si}`}>
                  {section.title && (
                    <div className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{section.title}</div>
                  )}
                  {section.items.map((item) => {
                    index += 1;
                    const i = index;
                    return (
                      <button
                        key={`${section.title}-${item.category.id}`}
                        type="button"
                        role="option"
                        aria-selected={item.category.id === value}
                        data-index={i}
                        onMouseEnter={() => setActive(i)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => select(item.category.id)}
                        className={`block w-full px-4 py-2 text-left text-sm ${i === active ? 'bg-slate-800 text-slate-100' : 'text-slate-300'} ${section.title && section.title !== 'Recent' ? 'pl-6' : ''}`}
                      >
                        {item.label}
                        {item.matchedKeyword && (
                          <span className="ml-2 text-xs text-slate-500">matches “{item.matchedKeyword}”</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          {onCreate && !adding && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={startAdding}
              className="block w-full border-t border-slate-800 px-4 py-2 text-left text-xs text-accent hover:bg-slate-800"
            >
              + Add subcategory{query.trim() ? ` “${query.trim()}”` : ''}
            </button>
          )}
          {adding && (
            <div className="space-y-2 p-3">
              <div className="text-xs font-semibold text-slate-300">New subcategory</div>
              <select
                aria-label="Main category"
                value={newParentId}
                onChange={(e) => setNewParentId(e.target.value)}
                className="w-full rounded-lg bg-surface px-3 py-2 text-sm text-slate-100 outline-none ring-1 ring-slate-700"
              >
                {mains.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <input
                autoFocus
                aria-label="Subcategory name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitNew(); } if (e.key === 'Escape') setAdding(false); }}
                placeholder="Subcategory name"
                className="w-full rounded-lg bg-surface px-3 py-2 text-sm text-slate-100 outline-none ring-1 ring-slate-700"
              />
              {addError && <div className="text-xs text-red-300">{addError}</div>}
              <div className="flex gap-2">
                <button type="button" onClick={submitNew} disabled={!newName.trim() || !newParentId} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-slate-950 disabled:opacity-50">
                  Add
                </button>
                <button type="button" onClick={() => setAdding(false)} className="px-2 text-xs text-slate-400 hover:text-slate-200">
                  Back
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CategoryPicker;
