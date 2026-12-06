import { IMPORT_FIELDS, missingRequired, type ColumnMapping, type ImportField } from '../../lib/importColumns';

type Props = {
  headers: string[];
  mapping: ColumnMapping;
  onChange: (field: ImportField, index: number | null) => void;
  onContinue: () => void;
};

const ColumnStep = ({ headers, mapping, onChange, onContinue }: Props) => {
  const missing = missingRequired(mapping);
  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-300">
        Choose which column in your sheet holds each field. Columns you don't pick, such as payment method, are ignored.
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {IMPORT_FIELDS.map(({ field, label, required }) => {
          const value = mapping[field];
          return (
            <label key={field} className="space-y-1 text-xs text-slate-400">
              <span>{label}{required ? '' : ' (optional)'}</span>
              <select
                aria-label={label}
                value={value ?? ''}
                onChange={(e) => onChange(field, e.target.value === '' ? null : Number(e.target.value))}
                className={`w-full rounded-xl bg-surface px-3 py-2 text-sm text-slate-100 outline-none ring-1 ${required && value === null ? 'ring-red-500' : 'ring-slate-800'}`}
              >
                <option value="">{required ? 'Choose a column' : 'Not in this sheet'}</option>
                {headers.map((h, i) => (
                  <option key={i} value={i}>{h.trim() || `Column ${i + 1} (no header)`}</option>
                ))}
              </select>
            </label>
          );
        })}
      </div>
      {missing.length > 0 && <div className="text-xs text-red-400">Still needed: {missing.join(', ')}.</div>}
      <div className="flex justify-end">
        <button
          disabled={missing.length > 0}
          onClick={onContinue}
          className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
        >
          Check rows
        </button>
      </div>
    </div>
  );
};

export default ColumnStep;
