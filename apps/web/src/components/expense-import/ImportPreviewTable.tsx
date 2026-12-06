import { useState } from 'react';
import type { AnalyzedRow, ImportSummary, RowStatus } from '../../lib/expenseImportApi';

type Filter = 'all' | RowStatus;

const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const STATUS_STYLE: Record<RowStatus, string> = {
  ready: 'text-emerald-400',
  warning: 'text-amber-300',
  error: 'text-red-400',
  duplicate: 'text-slate-400',
  skipped: 'text-slate-500',
};

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'error', label: 'Errors' },
  { key: 'warning', label: 'Warnings' },
  { key: 'duplicate', label: 'Already imported' },
  { key: 'skipped', label: 'Skipped' },
  { key: 'ready', label: 'Ready' },
  { key: 'all', label: 'All' },
];

const defaultFilter = (s: ImportSummary): Filter => (s.error ? 'error' : s.warning ? 'warning' : 'all');

type Props = { rows: AnalyzedRow[]; summary: ImportSummary; onToggleSkip: (line: number) => void };

const ImportPreviewTable = ({ rows, summary, onToggleSkip }: Props) => {
  const [filter, setFilter] = useState<Filter>(() => defaultFilter(summary));
  const counts: Record<Filter, number> = { ...summary, all: rows.length };
  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  return (
    <div className="rounded-xl ring-1 ring-slate-800">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 px-4 py-3">
        {FILTERS.filter((f) => f.key === 'all' || counts[f.key] > 0).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3 py-1 text-xs ${filter === f.key ? 'bg-accent text-slate-950' : 'bg-surface text-slate-300 ring-1 ring-slate-800'}`}
          >
            {f.label} ({counts[f.key]})
          </button>
        ))}
      </div>
      {filter === 'error' && (
        <div className="border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
          These rows won't be imported. Fix them in your sheet, then import the file again: rows already imported are recognized and left alone.
        </div>
      )}
      <div className="max-h-80 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-panel text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Skip</th>
              <th className="px-2 py-2 font-medium">Line</th>
              <th className="px-2 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Vendor</th>
              <th className="px-2 py-2 font-medium">Category</th>
              <th className="px-2 py-2 font-medium">Description</th>
              <th className="px-2 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-slate-200">
            {visible.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-4 text-slate-500">No rows here.</td></tr>
            )}
            {visible.map((row) => (
              <tr key={row.line} className={row.status === 'skipped' ? 'opacity-50' : ''}>
                <td className="px-3 py-2 align-top">
                  <input
                    type="checkbox"
                    aria-label={`Skip line ${row.line}`}
                    checked={row.status === 'skipped'}
                    disabled={row.status === 'error' || row.status === 'duplicate'}
                    onChange={() => onToggleSkip(row.line)}
                  />
                </td>
                <td className={`px-2 py-2 align-top font-semibold ${STATUS_STYLE[row.status]}`}>{row.line}</td>
                <td className="whitespace-nowrap px-2 py-2 align-top">{row.expenseDate ?? '—'}</td>
                <td className="px-2 py-2 align-top">
                  {row.vendorName ?? '—'}
                  {row.vendorIsNew && <span className="ml-1 rounded bg-accent/15 px-1 text-[10px] text-accent">new</span>}
                </td>
                <td className="px-2 py-2 align-top">{row.categoryLabel ?? '—'}</td>
                <td className="px-2 py-2 align-top">
                  <div>{row.description ?? '—'}{row.invoiceNumber && <span className="text-slate-500"> · Inv #{row.invoiceNumber}</span>}</div>
                  {row.issues.map((issue, i) => (
                    <div key={i} className={issue.level === 'error' ? 'text-red-400' : 'text-amber-300'}>{issue.message}</div>
                  ))}
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right align-top">{row.amount !== undefined ? fmt.format(row.amount) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ImportPreviewTable;
