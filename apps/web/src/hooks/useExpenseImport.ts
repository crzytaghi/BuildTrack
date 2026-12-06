import { useEffect, useMemo, useRef, useState } from 'react';
import { parseCsv, readFileText } from '../lib/csv';
import { buildImportRows, guessColumns, missingRequired, normalizeName, type ColumnMapping, type ImportField } from '../lib/importColumns';
import {
  analyzeImport, commitImport, MAX_IMPORT_ROWS,
  type ExpenseImportRecord, type ImportAnalysis,
} from '../lib/expenseImportApi';

export type ImportStep = 'upload' | 'columns' | 'review' | 'done';

export type ImportResult = { record: ExpenseImportRecord; newVendorCount: number };

/** Drives the CSV import: read the file, match columns, preview with the API, then save. */
export const useExpenseImport = (token: string, projectId: string, onImported: () => void) => {
  const [step, setStep] = useState<ImportStep>('upload');
  const [fileName, setFileName] = useState('');
  const [records, setRecords] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});
  const [skipLines, setSkipLines] = useState<number[]>([]);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const requestId = useRef(0);

  const rows = useMemo(() => (mapping ? buildImportRows(records, mapping) : []), [records, mapping]);
  const request = { fileName, rows, categoryMap, skipLines };

  useEffect(() => {
    if (step !== 'review' || rows.length === 0) return;
    const id = ++requestId.current;
    setBusy(true);
    analyzeImport(token, projectId, { fileName, rows, categoryMap, skipLines }).then((res) => {
      if (id !== requestId.current) return;
      setBusy(false);
      if (res.data) { setAnalysis(res.data); setError(null); }
      else setError(res.error ?? 'Could not check the file');
    });
  }, [step, rows, categoryMap, skipLines, token, projectId, fileName]);

  const loadFile = async (file: File) => {
    setError(null);
    setAnalysis(null);
    setSkipLines([]);
    let parsed: string[][];
    try {
      parsed = parseCsv(await readFileText(file));
    } catch {
      setError('Could not read that file. Export the sheet as CSV and try again.');
      return;
    }
    if (parsed.length < 2) { setError('That file has no rows under the header. Export the sheet as CSV and try again.'); return; }
    const guessed = guessColumns(parsed[0]);
    const count = buildImportRows(parsed, guessed).length;
    if (count > MAX_IMPORT_ROWS) {
      setError(`That file has ${count} rows. Import up to ${MAX_IMPORT_ROWS} at a time by splitting the sheet.`);
      return;
    }
    setFileName(file.name);
    setRecords(parsed);
    setMapping(guessed);
    setStep(missingRequired(guessed).length > 0 ? 'columns' : 'review');
  };

  const setColumn = (field: ImportField, index: number | null) =>
    setMapping((prev) => (prev ? { ...prev, [field]: index } : prev));

  const setCategory = (sheetName: string, categoryId: string) =>
    setCategoryMap((prev) => ({ ...prev, [normalizeName(sheetName)]: categoryId }));

  const toggleSkip = (line: number) =>
    setSkipLines((prev) => (prev.includes(line) ? prev.filter((l) => l !== line) : [...prev, line]));

  const commit = async () => {
    setBusy(true);
    const res = await commitImport(token, projectId, request);
    setBusy(false);
    if (!res.data) { setError(res.error ?? 'Import failed'); return; }
    setResult({ record: res.data.import, newVendorCount: res.data.newVendors.length });
    setStep('done');
    onImported();
  };

  /** Back to the upload step for a fixed file. Category matches carry over; skipped lines don't, since line numbers may shift. */
  const startOver = () => {
    setStep('upload');
    setAnalysis(null);
    setSkipLines([]);
    setError(null);
    setResult(null);
  };

  return {
    step, setStep, fileName, headers: records[0] ?? [], mapping, rows, analysis, categoryMap, skipLines, busy, error, result,
    loadFile, setColumn, setCategory, toggleSkip, commit, startOver,
  };
};

export type ExpenseImportState = ReturnType<typeof useExpenseImport>;
