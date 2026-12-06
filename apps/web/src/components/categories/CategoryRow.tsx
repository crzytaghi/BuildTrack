import { useState } from 'react';
import type { Category } from '../../types/projects';

type Editor = 'rename' | 'keywords' | 'add-sub' | null;

type Props = {
  category: Category;
  isMain: boolean;
  mains: Category[];
  message?: string;
  onRename: (name: string) => Promise<void>;
  onKeywords: (keywords: string[]) => Promise<void>;
  onMove?: (parentId: string) => Promise<void>;
  onAddSub?: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
};

const inputClass = 'w-full rounded-lg bg-surface px-3 py-1.5 text-sm text-slate-100 outline-none ring-1 ring-slate-700 focus:ring-accent';
const linkClass = 'text-xs text-slate-400 hover:text-slate-200';

const CategoryRow = ({ category, isMain, mains, message, onRename, onKeywords, onMove, onAddSub, onDelete }: Props) => {
  const [editor, setEditor] = useState<Editor>(null);
  const [value, setValue] = useState('');

  const open = (next: Editor) => {
    setEditor(next);
    if (next === 'rename') setValue(category.name);
    if (next === 'keywords') setValue((category.keywords ?? []).join(', '));
    if (next === 'add-sub') setValue('');
  };

  const save = async () => {
    const current = editor;
    setEditor(null);
    if (current === 'rename' && value.trim() && value.trim() !== category.name) await onRename(value.trim());
    if (current === 'keywords') await onKeywords(value.split(',').map((k) => k.trim()).filter(Boolean));
    if (current === 'add-sub' && value.trim() && onAddSub) await onAddSub(value.trim());
  };

  const placeholder = editor === 'keywords' ? 'Comma-separated, e.g. porta potty, temp fence' : editor === 'add-sub' ? 'Subcategory name' : '';

  return (
    <div className={isMain ? 'px-5 pb-1 pt-3' : 'py-2 pl-9 pr-5'}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className={isMain ? 'text-sm font-semibold text-slate-100' : 'text-sm text-slate-200'}>{category.name}</div>
          {!isMain && (category.keywords?.length ?? 0) > 0 && editor !== 'keywords' && (
            <div className="mt-0.5 truncate text-[11px] text-slate-500">{category.keywords!.join(', ')}</div>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
          {onAddSub && <button className="text-xs text-accent hover:opacity-80" onClick={() => open('add-sub')}>+ Sub</button>}
          <button className={linkClass} onClick={() => open('rename')}>Rename</button>
          {!isMain && <button className={linkClass} onClick={() => open('keywords')}>Keywords</button>}
          {onMove && mains.length > 1 && (
            <select
              aria-label={`Move ${category.name}`}
              value=""
              onChange={(e) => onMove(e.target.value)}
              className="max-w-[6rem] rounded bg-transparent text-xs text-slate-400 outline-none hover:text-slate-200"
            >
              <option value="" disabled>Move…</option>
              {mains.filter((m) => m.id !== category.parentId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          )}
          <button className="text-xs text-red-400 hover:text-red-300" onClick={onDelete}>Delete</button>
        </div>
      </div>
      {editor && (
        <input
          autoFocus
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditor(null); }}
          onBlur={save}
          className={`mt-2 ${inputClass}`}
        />
      )}
      {message && <div className="mt-1 text-xs text-amber-300">{message}</div>}
    </div>
  );
};

export default CategoryRow;
