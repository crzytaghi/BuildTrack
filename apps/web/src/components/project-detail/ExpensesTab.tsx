import { useState } from 'react';
import { getApiBase } from '../../lib/api';
import { useRole } from '../../context/CurrentUserContext';
import { canManage } from '../../lib/permissions';
import type { BudgetLineItem, Category, ExpenseItem } from '../../types/projects';
import ExpenseForm, { emptyExpenseForm, type ExpenseFormValues } from './ExpenseForm';
import { categoryLabel } from '../../lib/categoryTree';
import { useImportHistory } from '../../hooks/useImportHistory';
import ExpenseImportModal from '../expense-import/ExpenseImportModal';
import ImportHistory from '../expense-import/ImportHistory';

const API_BASE = getApiBase();
const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Props = {
  expenses:           ExpenseItem[];
  setExpenses:        React.Dispatch<React.SetStateAction<ExpenseItem[]>>;
  lineItems:          BudgetLineItem[];
  vendors:            { id: string; name: string }[];
  categories:         Category[];
  projectId:          string;
  token:              string;
  onManageCategories: () => void;
  onCreateCategory:   (name: string, parentId: string) => Promise<Category | null>;
  onExpenseDataChanged: () => void;
};

const ExpensesTab = ({ expenses, setExpenses, lineItems, vendors, categories, projectId, token, onManageCategories, onCreateCategory, onExpenseDataChanged }: Props) => {
<<<<<<< HEAD
  // Field users can add expenses but not edit/delete them, link budget lines, manage categories or import.
  const manager = canManage(useRole());
=======
>>>>>>> origin/main
  const [createOpen,       setCreateOpen]       = useState(false);
  const [submitAttempted,  setSubmitAttempted]  = useState(false);
  const [editingId,        setEditingId]        = useState<string | null>(null);
  const [form,             setForm]             = useState<ExpenseFormValues>(emptyExpenseForm);
  const [error,            setError]            = useState<string | null>(null);
  const [deletingId,       setDeletingId]       = useState<string | null>(null);
  const [importOpen,       setImportOpen]       = useState(false);
<<<<<<< HEAD
  const history = useImportHistory(token, projectId, onExpenseDataChanged, manager);
=======
  const history = useImportHistory(token, projectId, onExpenseDataChanged);
>>>>>>> origin/main

  const closeForm = () => {
    setCreateOpen(false);
    setEditingId(null);
    setSubmitAttempted(false);
    setForm(emptyExpenseForm);
    setError(null);
    setDeletingId(null);
  };

  const handleSubmit = async () => {
    setSubmitAttempted(true);
    if (!form.vendorId || !form.description.trim() || !form.amount || !form.categoryId || !form.expenseDate) return;
    const method = editingId ? 'PATCH' : 'POST';
    const url    = editingId ? `${API_BASE}/expenses/${editingId}` : `${API_BASE}/projects/${projectId}/expenses`;
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vendorId:    form.vendorId,
        description: form.description.trim(),
        amount:      Number(form.amount),
        categoryId:  form.categoryId,
        expenseDate: form.expenseDate,
        lineItemId:  form.lineItemId || undefined,
        invoiceNumber: editingId ? form.invoiceNumber.trim() : form.invoiceNumber.trim() || undefined,
        projectId,
      }),
    });
    if (!res.ok) { setError('Unable to save expense'); return; }
    const data = (await res.json()) as { data: ExpenseItem };
    setExpenses((prev) =>
      editingId ? prev.map((e) => (e.id === data.data.id ? data.data : e)) : [data.data, ...prev]
    );
    closeForm();
  };

  const handleDelete = async (id: string) => {
    await fetch(`${API_BASE}/expenses/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    closeForm();
  };

  const openEdit = (expense: ExpenseItem) => {
    setEditingId(expense.id);
    setCreateOpen(false);
    setSubmitAttempted(false);
    setForm({ vendorId: expense.vendorId, description: expense.description, amount: expense.amount.toString(), categoryId: expense.categoryId, expenseDate: expense.expenseDate, lineItemId: expense.lineItemId ?? '', invoiceNumber: expense.invoiceNumber ?? '' });
    setError(null);
    setDeletingId(null);
  };

  const totalSpend = expenses.reduce((sum, e) => sum + e.amount, 0);

  const sharedFormProps = {
    form, setForm, submitAttempted, error,
    vendors, categories, lineItems,
    canManage: manager,
    onManageCategories,
    onCreateCategory,
    onSubmit: handleSubmit,
    onCancel: closeForm,
    onRequestDelete: () => setDeletingId(editingId),
    onCancelDelete:  () => setDeletingId(null),
    onConfirmDelete: () => editingId && handleDelete(editingId),
  };

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-2xl bg-panel p-6 shadow-lg">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-200">Expenses</div>
            <div className="text-xs text-slate-500">Record and track costs for this project.</div>
          </div>
          <div className="flex items-center gap-4">
            {expenses.length > 0 && (
              <div className="text-sm text-slate-400">
                Total: <span className="font-semibold text-slate-100">{fmt.format(totalSpend)}</span>
              </div>
            )}
            {manager && !createOpen && !editingId && (
              <button
                className="rounded-full border border-slate-700 px-4 py-2 text-xs text-slate-200"
                onClick={() => setImportOpen(true)}
              >
                Import CSV
              </button>
            )}
            {!createOpen && !editingId && (
              <button
                className="rounded-full border border-slate-700 px-4 py-2 text-xs text-slate-200"
                onClick={() => setImportOpen(true)}
              >
                Import CSV
              </button>
            )}
            {!createOpen && !editingId && (
              <button
                className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-slate-950"
                onClick={() => { setCreateOpen(true); setEditingId(null); }}
              >
                Add Expense
              </button>
            )}
          </div>
        </div>

        {/* New expense form — top of list */}
        {createOpen && !editingId && (
          <div className="mt-4">
            <ExpenseForm {...sharedFormProps} isEditing={false} deletingId={null} />
          </div>
        )}

        {/* Expense list */}
        <div className="mt-4">
          {expenses.length === 0 && !createOpen ? (
            <div className="text-sm text-slate-400">No expenses yet.</div>
          ) : (
            <>
              <div className="divide-y divide-slate-800 text-sm">
                {expenses.slice().sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)).map((expense) => {
                  if (editingId === expense.id) {
                    return (
                      <div key={expense.id} className="py-3">
                        <ExpenseForm
                          {...sharedFormProps}
                          isEditing={true}
                          deletingId={deletingId}
                        />
                      </div>
                    );
                  }
                  const categoryName = categoryLabel(expense.categoryId, categories);
                  const vendorName   = vendors.find((v) => v.id === expense.vendorId)?.name ?? expense.vendorId;
                  const lineItemDesc = expense.lineItemId ? lineItems.find((li) => li.id === expense.lineItemId)?.description : undefined;
                  return (
                    <div key={expense.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium text-slate-100">{vendorName}</div>
                        <div className="text-xs text-slate-400">
                          {expense.description} • {categoryName} • {expense.expenseDate}
                          {lineItemDesc && ` • ${lineItemDesc}`}
                          {expense.invoiceNumber && ` • Inv #${expense.invoiceNumber}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-sm font-semibold text-slate-100">{fmt.format(expense.amount)}</div>
                        {manager && (
                          <button
                            className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200"
                            onClick={() => openEdit(expense)}
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

<<<<<<< HEAD
      {manager && <ImportHistory imports={history.imports} error={history.error} onUndo={history.undo} />}
=======
      <ImportHistory imports={history.imports} error={history.error} onUndo={history.undo} />
>>>>>>> origin/main

      {importOpen && (
        <ExpenseImportModal
          token={token}
          projectId={projectId}
          categories={categories}
          onCreateCategory={onCreateCategory}
          onImported={() => { history.reload(); onExpenseDataChanged(); }}
          onUndo={history.undo}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
};

export default ExpensesTab;
