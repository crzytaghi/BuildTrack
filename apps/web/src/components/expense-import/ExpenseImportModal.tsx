import { useRef } from 'react';
import type { Category } from '../../types/projects';
import { useExpenseImport } from '../../hooks/useExpenseImport';
import ColumnStep from './ColumnStep';
import CategoryMatchList from './CategoryMatchList';
import ImportPreviewTable from './ImportPreviewTable';

const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

type Props = {
  token: string;
  projectId: string;
  categories: Category[];
  onCreateCategory: (name: string, parentId: string) => Promise<Category | null>;
  onImported: () => void;
  onUndo: (importId: string) => Promise<boolean>;
  onClose: () => void;
};

const ExpenseImportModal = ({ token, projectId, categories, onCreateCategory, onImported, onUndo, onClose }: Props) => {
  const imp = useExpenseImport(token, projectId, onImported);
  const fileInput = useRef<HTMLInputElement>(null);
  const summary = imp.analysis?.summary;

  const undo = async () => {
    if (imp.result && (await onUndo(imp.result.record.id))) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-panel shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <div className="text-sm font-semibold text-slate-200">Import expenses from CSV</div>
            {imp.fileName && imp.step !== 'upload' && <div className="text-xs text-slate-500">{imp.fileName}</div>}
          </div>
          <button className="text-slate-400 hover:text-slate-200" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {imp.error && <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{imp.error}</div>}

          {imp.step === 'upload' && (
            <div className="space-y-3 text-sm text-slate-300">
              <p>In Google Sheets, choose File › Download › Comma-separated values (.csv), then pick that file here.</p>
              <p className="text-xs text-slate-500">
                Needs a header row with date, amount, category and vendor columns. Description and invoice # are optional; other columns are ignored.
              </p>
              <input
                ref={fileInput}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) imp.loadFile(f); e.target.value = ''; }}
              />
              <button onClick={() => fileInput.current?.click()} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-slate-950">
                Choose CSV file
              </button>
            </div>
          )}

          {imp.step === 'columns' && imp.mapping && (
            <ColumnStep headers={imp.headers} mapping={imp.mapping} onChange={imp.setColumn} onContinue={() => imp.setStep('review')} />
          )}

          {imp.step === 'review' && !imp.analysis && imp.busy && (
            <div className="text-sm text-slate-400">Checking {imp.rows.length} rows…</div>
          )}

          {imp.step === 'review' && imp.analysis && summary && (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                <span><span className="font-semibold text-slate-100">{summary.importCount}</span> to import ({fmt.format(summary.importTotal)})</span>
                {summary.warning > 0 && <span className="text-amber-300">{summary.warning} with warnings</span>}
                {summary.error > 0 && <span className="text-red-400">{summary.error} with errors</span>}
                {summary.duplicate > 0 && <span>{summary.duplicate} already imported</span>}
                {imp.analysis.newVendors.length > 0 && <span>{imp.analysis.newVendors.length} new vendor{imp.analysis.newVendors.length === 1 ? '' : 's'}</span>}
                {summary.unlinked > 0 && <span>{summary.unlinked} not linked to a budget line</span>}
                {imp.busy && <span className="text-slate-500">Updating…</span>}
              </div>
              <CategoryMatchList
                resolutions={imp.analysis.categories}
                categories={categories}
                onChange={imp.setCategory}
                onCreateCategory={onCreateCategory}
              />
              <ImportPreviewTable rows={imp.analysis.rows} summary={summary} onToggleSkip={imp.toggleSkip} />
            </>
          )}

          {imp.step === 'done' && imp.result && (
            <div className="space-y-2 text-sm text-slate-300">
              <div className="text-base font-semibold text-slate-100">
                Imported {imp.result.record.rowCount} expenses ({fmt.format(imp.result.record.total)})
              </div>
              {imp.result.newVendorCount > 0 && <div>Added {imp.result.newVendorCount} new vendor{imp.result.newVendorCount === 1 ? '' : 's'}.</div>}
              <div className="text-xs text-slate-500">You can undo this import from Import history on the Expenses tab.</div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-6 py-4">
          <div>
            {imp.step === 'review' && (
              <button onClick={imp.startOver} className="text-xs text-slate-400 hover:text-slate-200">Upload a fixed file</button>
            )}
            {imp.step === 'done' && (
              <button onClick={undo} className="text-xs text-red-400 hover:text-red-300">Undo this import</button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="text-xs text-slate-400 hover:text-slate-200">{imp.step === 'done' ? 'Close' : 'Cancel'}</button>
            {imp.step === 'review' && summary && (
              <button
                disabled={imp.busy || summary.importCount === 0}
                onClick={imp.commit}
                className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
              >
                Import {summary.importCount} expense{summary.importCount === 1 ? '' : 's'} ({fmt.format(summary.importTotal)})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExpenseImportModal;
