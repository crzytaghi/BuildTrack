export type Role = 'owner' | 'manager' | 'field';

export type User = { id: string; email: string; name: string; role: Role };

export type Member = { id: string; name: string; email: string; role: Role; createdAt: string };

export type PendingInvite = { id: string; email: string; role: Role; createdAt: string; expiresAt: string };

export type Company = {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  companySetupComplete: boolean;
};

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export type InvoiceLineItem = {
  id: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type InvoiceItem = {
  id: string;
  companyId: string;
  projectId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  clientName: string;
  clientEmail: string;
  clientAddress?: string | null;
  dueDate?: string | null;
  sentAt?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  lineItems: InvoiceLineItem[];
  project?: { id: string; name: string };
};

export type InvoiceLineItemFormState = {
  description: string;
  quantity: string;
  unitPrice: string;
};

export type InvoiceFormState = {
  projectId: string;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  dueDate: string;
  notes: string;
  lineItems: InvoiceLineItemFormState[];
};

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';

export type ProjectItem = {
  id: string;
  name: string;
  status: ProjectStatus;
  startDate?: string;
  endDate?: string;
  budgetTotal?: number;
  notes?: string;
};

export type ProjectFormState = {
  name: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  budgetTotal: string;
  notes: string;
};

export type TaskItem = {
  id: string;
  projectId: string;
  title: string;
  status: 'todo' | 'in_progress' | 'blocked' | 'done';
  dueDate?: string;
};

export type VendorItem = {
  id: string;
  name: string;
  trade?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  notes?: string;
};

export type VendorFormState = {
  name: string;
  trade: string;
  contactName: string;
  phone: string;
  email: string;
  notes: string;
};

export type ExpenseItem = {
  id: string;
  projectId: string;
  amount: number;
  categoryId: string;
  vendorId: string;
  description: string;
  expenseDate: string;
  lineItemId?: string;
  receiptFileKey?: string;
  receiptFileName?: string;
  receiptMimeType?: string;
  invoiceNumber?: string;
  importId?: string;
};

export type Category = {
  id: string;
  name: string;
  parentId?: string | null;
  keywords?: string[];
};

export type ExpenseFormState = {
  projectId: string;
  vendorId: string;
  description: string;
  amount: string;
  categoryId: string;
  expenseDate: string;
  lineItemId: string;
  invoiceNumber: string;
};

export type BudgetLineItem = {
  id: string;
  projectId: string;
  categoryId: string;
  description: string;
  budgetedAmount: number;
  notes?: string;
};

export type BudgetLineItemFormState = {
  projectId: string;
  categoryId: string;
  description: string;
  budgetedAmount: string;
  notes: string;
};

export type QuoteStatus = 'pending' | 'awarded' | 'rejected';

export type QuoteItem = {
  id: string;
  lineItemId: string;
  projectId: string;
  vendorId: string;
  amount: number;
  status: QuoteStatus;
  description?: string;
  expiresAt?: string;
  submittedAt: string;
};

export type QuoteFormState = {
  vendorId: string;
  amount: string;
  description: string;
  expiresAt: string;
  submittedAt: string;
};

export type DocumentType = 'contract' | 'permit' | 'drawing' | 'invoice' | 'photo' | 'report' | 'other';

export type DocumentItem = {
  id: string;
  companyId: string;
  projectId?: string;
  title: string;
  type: DocumentType;
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  notes?: string;
  createdAt: string;
};
