import CategoryPicker from '../CategoryPicker';
import type { BudgetLineItem, Category } from '../../types/projects';

const errorClass = 'ring-1 ring-red-500/60 border border-red-500/60';

export type ExpenseFormValues = { vendorId: string; description: string; amount: string; categoryId: string; expenseDate: string; lineItemId: string; invoiceNumber: string };
export const emptyExpenseForm: ExpenseFormValues = { vendorId: '', description: '', amount: '', categoryId: '', expenseDate: '', lineItemId: '', invoiceNumber: '' };

type FormProps = {
  form:               ExpenseFormValues;
  setForm:            React.Dispatch<React.SetStateAction<ExpenseFormValues>>;
  submitAttempted:    boolean;
  error:              string | null;
  isEditing:          boolean;
  deletingId:         string | null;
  vendors:            { id: string; name: string }[];
  categories:         Category[];
  lineItems:          BudgetLineItem[];
<<<<<<< HEAD
  canManage:          boolean;
=======
>>>>>>> origin/main
  onManageCategories: () => void;
  onCreateCategory:   (name: string, parentId: string) => Promise<Category | null>;
  onSubmit:           () => void;
  onCancel:           () => void;
  onRequestDelete:    () => void;
  onCancelDelete:     () => void;
  onConfirmDelete:    () => void;
};

<<<<<<< HEAD
const ExpenseForm = ({ form, setForm, submitAttempted, error, isEditing, deletingId, vendors, categories, lineItems, canManage, onManageCategories, onCreateCategory, onSubmit, onCancel, onRequestDelete, onCancelDelete, onConfirmDelete }: FormProps) => (
=======
const ExpenseForm = ({ form, setForm, submitAttempted, error, isEditing, deletingId, vendors, categories, lineItems, onManageCategories, onCreateCategory, onSubmit, onCancel, onRequestDelete, onCancelDelete, onConfirmDelete }: FormProps) => (
>>>>>>> origin/main
  <div className="rounded-2xl border border-slate-800 bg-surface/60 p-5">
    <div className="flex items-center justify-between">
      <div className="text-sm font-semibold text-slate-200">{isEditing ? 'Edit Expense' : 'New Expense'}</div>
      <button className="text-xs uppercase tracking-wide text-slate-400" onClick={onCancel}>Cancel</button>
    </div>
    {error && (
      <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</div>
    )}
    <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <select
        value={form.vendorId}
        onChange={(e) => setForm((p) => ({ ...p, vendorId: e.target.value }))}
        className={`rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800 ${submitAttempted && !form.vendorId ? errorClass : ''}`}
      >
        <option value="">Select vendor</option>
        {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
      <input
        value={form.description}
        onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
        placeholder="Description"
        className={`rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800 ${submitAttempted && !form.description.trim() ? errorClass : ''}`}
      />
      <input
        type="number"
        value={form.amount}
        onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
        placeholder="Amount ($)"
        min="0" step="0.01"
        className={`rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800 ${submitAttempted && !form.amount ? errorClass : ''}`}
      />
      <CategoryPicker
        categories={categories}
        value={form.categoryId}
        onChange={(categoryId) => setForm((p) => ({ ...p, categoryId }))}
        invalid={submitAttempted && !form.categoryId}
<<<<<<< HEAD
        onCreate={canManage ? onCreateCategory : undefined}
      />
      {canManage && (
=======
        onCreate={onCreateCategory}
      />
>>>>>>> origin/main
      <select
        value={form.lineItemId}
        onChange={(e) => setForm((p) => ({ ...p, lineItemId: e.target.value }))}
        className="rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800"
      >
        <option value="">No line item (optional)</option>
        {lineItems.map((li) => <option key={li.id} value={li.id}>{li.description}</option>)}
      </select>
<<<<<<< HEAD
      )}
=======
>>>>>>> origin/main
      <input
        type="date"
        value={form.expenseDate}
        onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
        className={`rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800 ${submitAttempted && !form.expenseDate ? errorClass : ''}`}
      />
      <input
        value={form.invoiceNumber}
        onChange={(e) => setForm((p) => ({ ...p, invoiceNumber: e.target.value }))}
        placeholder="Invoice # (optional)"
        maxLength={100}
        className="rounded-xl bg-surface px-4 py-3 text-slate-100 outline-none ring-1 ring-slate-800"
      />
    </div>
<<<<<<< HEAD
    {canManage && (
      <button
        type="button"
        onClick={onManageCategories}
        className="mt-3 text-xs text-slate-500 hover:text-slate-300"
      >
        Manage categories
      </button>
    )}
=======
    <button
      type="button"
      onClick={onManageCategories}
      className="mt-3 text-xs text-slate-500 hover:text-slate-300"
    >
      Manage categories
    </button>
>>>>>>> origin/main
    <div className="mt-4 flex items-center gap-4">
      <button className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-slate-950" onClick={onSubmit}>
        {isEditing ? 'Update Expense' : 'Add Expense'}
      </button>
      {isEditing && (
        <div className="ml-auto">
          {deletingId ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Are you sure?</span>
              <button className="text-xs text-red-300" onClick={onConfirmDelete}>Confirm</button>
              <button className="text-xs text-slate-400" onClick={onCancelDelete}>Cancel</button>
            </div>
          ) : (
            <button className="text-xs text-red-400 hover:text-red-300" onClick={onRequestDelete}>
              Delete expense
            </button>
          )}
        </div>
      )}
    </div>
  </div>
);

export default ExpenseForm;
