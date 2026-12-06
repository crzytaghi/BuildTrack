import { useState } from 'react';
import type { ExpenseImportRecord } from '../../lib/expenseImportApi';

const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

type Props = {
  imports: ExpenseImportRecord[];
  error: string | null;
  onUndo: (importId: string) => Promise<boolean>;
};

const ImportHistory = ({ imports, error, onUndo }: Props) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  if (imports.length === 0) return null;

  const undo = async (id: string) => {
    setBusyId(id);
    await onUndo(id);
    setBusyId(null);
    setConfirmId(null);
  };

  return (
    <div className="rounded-2xl bg-panel p-6 shadow-lg">
      <div className="text-sm font-semibold text-slate-200">Import history</div>
      <div className="text-xs text-slate-500">Undo removes every expense that import added, including any you edited since, and the vendors it added unless you've used them elsewhere.</div>
      {error && <div className="mt-2 text-xs text-red-400">{error}</div>}
      <div className="mt-3 divide-y divide-slate-800 text-sm">
        {imports.map((imp) => (
          <div key={imp.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0">
              <div className="truncate text-slate-100">{imp.fileName}</div>
              <div className="text-xs text-slate-400">
                {when(imp.createdAt)} • {imp.rowCount} expenses • {fmt.format(imp.total)}
                {imp.remaining !== undefined && imp.remaining < imp.rowCount && ` • ${imp.remaining} still here`}
              </div>
            </div>
            {confirmId === imp.id ? (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-300">Delete {imp.remaining ?? imp.rowCount} expenses?</span>
                <button disabled={busyId === imp.id} onClick={() => undo(imp.id)} className="font-semibold text-red-400 disabled:opacity-50">
                  {busyId === imp.id ? 'Undoing…' : 'Undo import'}
                </button>
                <button onClick={() => setConfirmId(null)} className="text-slate-400">Cancel</button>
              </div>
            ) : (
              <button onClick={() => setConfirmId(imp.id)} className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200">
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ImportHistory;
