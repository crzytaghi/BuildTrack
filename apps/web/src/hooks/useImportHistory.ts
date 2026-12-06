import { useCallback, useEffect, useState } from 'react';
import { listImports, undoImport, type ExpenseImportRecord } from '../lib/expenseImportApi';

<<<<<<< HEAD
/**
 * A project's CSV imports, with undo. `onChanged` runs after an undo so the expense list can reload.
 * Pass `enabled: false` for users who can't import (field users) so it doesn't request history at all.
 */
export const useImportHistory = (token: string, projectId: string, onChanged: () => void, enabled = true) => {
=======
/** A project's CSV imports, with undo. `onChanged` runs after an undo so the expense list can reload. */
export const useImportHistory = (token: string, projectId: string, onChanged: () => void) => {
>>>>>>> origin/main
  const [imports, setImports] = useState<ExpenseImportRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
<<<<<<< HEAD
    if (!enabled) return;
    const res = await listImports(token, projectId);
    if (res.data) setImports(res.data);
  }, [token, projectId, enabled]);
=======
    const res = await listImports(token, projectId);
    if (res.data) setImports(res.data);
  }, [token, projectId]);
>>>>>>> origin/main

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
