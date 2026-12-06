import { useState } from 'react';
import type { Category } from '../../types/projects';
import type { CategoryResolution } from '../../lib/expenseImportApi';
import CategoryPicker from '../CategoryPicker';

type Props = {
  resolutions: CategoryResolution[];
  categories: Category[];
  onChange: (sheetName: string, categoryId: string) => void;
  onCreateCategory: (name: string, parentId: string) => Promise<Category | null>;
};

const VIA_LABEL: Record<NonNullable<CategoryResolution['via']>, string> = {
  name: 'same name',
  keyword: 'keyword',
  mapping: 'your choice, remembered for next time',
};

const MatchRow = ({ res, categories, onChange, onCreateCategory }: { res: CategoryResolution } & Omit<Props, 'resolutions'>) => (
  <div className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_1.4fr]">
    <div className="min-w-0">
      <div className="truncate text-sm text-slate-100">{res.name}</div>
      <div className="text-xs text-slate-500">
        {res.rows} row{res.rows === 1 ? '' : 's'}
        {res.via ? ` · matched by ${VIA_LABEL[res.via]}` : ''}
      </div>
    </div>
    <CategoryPicker
      categories={categories}
      value={res.categoryId ?? ''}
      onChange={(id) => onChange(res.name, id)}
      invalid={!res.categoryId}
      placeholder="Choose a subcategory"
      onCreate={onCreateCategory}
    />
  </div>
);

/** The sheet's category names and the BuildTrack subcategory each one imports into. Unmatched names come first. */
const CategoryMatchList = ({ resolutions, ...rest }: Props) => {
  const [showMatched, setShowMatched] = useState(false);
  const unmatched = resolutions.filter((r) => !r.categoryId);
  const matched = resolutions.filter((r) => r.categoryId);

  return (
    <div className="rounded-xl ring-1 ring-slate-800">
      <div className="border-b border-slate-800 px-4 py-3">
        <div className="text-sm font-semibold text-slate-200">Categories</div>
        <div className="text-xs text-slate-500">
          {unmatched.length > 0
            ? `${unmatched.length} of ${resolutions.length} sheet categories need a BuildTrack subcategory.`
            : `All ${resolutions.length} sheet categories are matched.`}
        </div>
      </div>
      <div className="divide-y divide-slate-800/70 px-4">
        {unmatched.map((res) => <MatchRow key={res.name} res={res} {...rest} />)}
        {matched.length > 0 && (
          <button className="w-full py-2 text-left text-xs text-accent hover:opacity-80" onClick={() => setShowMatched((s) => !s)}>
            {showMatched ? 'Hide' : 'Review'} {matched.length} matched categor{matched.length === 1 ? 'y' : 'ies'}
          </button>
        )}
        {showMatched && matched.map((res) => <MatchRow key={res.name} res={res} {...rest} />)}
      </div>
    </div>
  );
};

export default CategoryMatchList;
