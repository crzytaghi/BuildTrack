import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ExpenseImportModal from '../expense-import/ExpenseImportModal';
import type { Category } from '../../types/projects';
import type { ImportAnalysis } from '../../lib/expenseImportApi';

const categories: Category[] = [
  { id: 'design', name: 'Design & Permits' },
  { id: 'arch', name: 'Architect', parentId: 'design' },
  { id: 'survey', name: 'Survey', parentId: 'design' },
];

const csv = 'Date,Category,Amount,Sub-Contractor,Description,Payment Method\n8/20/2024,Architect,"$2,800.00",JD - Bartell,Plans,Check\n3/17/2025,Surveyor,$390.24,STS,Survey,Amex\n';

const analysis = (surveyMatched: boolean): ImportAnalysis => ({
  rows: [
    { line: 2, status: 'ready', issues: [], expenseDate: '2024-08-20', amount: 2800, categoryId: 'arch', categoryLabel: 'Design & Permits › Architect', vendorName: 'JD - Bartell', vendorIsNew: true, description: 'Plans' },
    surveyMatched
      ? { line: 3, status: 'ready', issues: [], expenseDate: '2025-03-17', amount: 390.24, categoryId: 'survey', categoryLabel: 'Design & Permits › Survey', vendorName: 'STS', vendorIsNew: true, description: 'Survey' }
      : { line: 3, status: 'error', issues: [{ level: 'error', message: 'Category "Surveyor" isn\'t matched to a BuildTrack category yet. Match it above.' }], expenseDate: '2025-03-17', amount: 390.24, vendorName: 'STS', vendorIsNew: true, description: 'Survey' },
  ],
  summary: {
    ready: surveyMatched ? 2 : 1, warning: 0, error: surveyMatched ? 0 : 1, duplicate: 0, skipped: 0,
    importCount: surveyMatched ? 2 : 1, importTotal: surveyMatched ? 3190.24 : 2800, unlinked: surveyMatched ? 2 : 1,
  },
  newVendors: surveyMatched ? ['JD - Bartell', 'STS'] : ['JD - Bartell'],
  categories: [
    { name: 'Surveyor', rows: 1, categoryId: surveyMatched ? 'survey' : null, via: surveyMatched ? 'mapping' : null },
    { name: 'Architect', rows: 1, categoryId: 'arch', via: 'name' },
  ],
});

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    const matched = Boolean(body.categoryMap?.surveyor);
    if (body.commit) {
      return json({ data: { ...analysis(matched), import: { id: 'import_1', projectId: 'p1', fileName: body.fileName, rowCount: 2, total: 3190.24, createdAt: '2026-12-05T00:00:00Z' } } }, 201);
    }
    return json({ data: analysis(matched) });
  });
  vi.stubGlobal('fetch', fetchMock);
});

const renderModal = (onImported = vi.fn()) => {
  render(
    <ExpenseImportModal
      token="t" projectId="p1" categories={categories}
      onCreateCategory={async () => null} onImported={onImported} onUndo={async () => true} onClose={() => {}}
    />,
  );
  return onImported;
};

const upload = () => {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File([csv], 'bell.csv', { type: 'text/csv' })] } });
};

describe('ExpenseImportModal', () => {
  it('sends only the mapped columns and shows errors with their fix', async () => {
    renderModal();
    upload();
    expect(await screen.findByText(/isn't matched to a BuildTrack category yet/)).toBeInTheDocument();
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent.commit).toBe(false);
    expect(sent.rows[0]).toEqual({ line: 2, date: '8/20/2024', amount: '$2,800.00', category: 'Architect', vendor: 'JD - Bartell', description: 'Plans' });
    expect(screen.getByRole('button', { name: /Import 1 expense \(\$2,800\.00\)/ })).toBeEnabled();
  });

  it('re-checks after matching a category, then imports', async () => {
    const onImported = renderModal();
    upload();
    await screen.findByText('1 of 2 sheet categories need a BuildTrack subcategory.');
    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'Survey' }));
    const importButton = await screen.findByRole('button', { name: /Import 2 expenses \(\$3,190\.24\)/ });
    const recheck = JSON.parse(String(fetchMock.mock.calls.at(-1)![1].body));
    expect(recheck.categoryMap).toEqual({ surveyor: 'survey' });

    fireEvent.click(importButton);
    expect(await screen.findByText(/Imported 2 expenses/)).toBeInTheDocument();
    expect(onImported).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(JSON.parse(String(fetchMock.mock.calls.at(-1)![1].body)).commit).toBe(true));
  });
});
