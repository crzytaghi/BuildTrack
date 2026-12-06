import { useCallback, useEffect, useState } from 'react';
import { listImports, undoImport, type ExpenseImportRecord } from '../lib/expenseImportApi';

/** A project's CSV imports, with undo. `onChanged` runs after an undo so the expense list can reload. */
export const useImportHistory = (token: string, projectId: string, onChanged: () => void) => {
  const [imports, setImports] = useState<ExpenseImportRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const res = await listImports(token, projectId);
    if (res.data) setImports(res.data);
  }, [token, projectId]);

  useEffect(() => { reload(); }, [reload]);

  const undo = async (importId: string) => {
    const res = await undoImport(token, importId);
    if (res.error) { setError(res.error); return false; }
    setError(null);
    await reload();
    onChanged();
    return true;
  };

  return { imports, error, reload, undo };
};
