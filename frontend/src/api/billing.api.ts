import { request } from '../lib/http';

export interface InvoicePayment {
  id: string; amount: number; paymentDate: string; reference: string | null; method: string | null; notes: string | null;
}
export interface UtilityInvoice {
  id: string; invoiceNumber: string; provider: string; billingPeriodStart: string; billingPeriodEnd: string;
  billedUnits: number; unit: string; energyCharges: number; taxes: number; otherCharges: number;
  totalAmount: number; currency: string; issueDate: string | null; dueDate: string; notes: string | null;
  building: { id: string; name: string; code: string } | null; buildingId: string | null; meterId: string | null;
  attachmentOriginalName: string | null; reconciliationStatus: 'NOT_RECONCILED' | 'MATCHED' | 'DISCREPANCY' | 'REVIEWED';
  recordedConsumption: number | null; consumptionDifference: number | null; reconciliationNotes: string | null;
  paidAmount: number; outstandingAmount: number; paymentStatus: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE'; payments: InvoicePayment[];
}
export interface InvoiceInput {
  invoiceNumber: string; provider: string; billingPeriodStart: string; billingPeriodEnd: string; billedUnits: number;
  unit: string; energyCharges: number; taxes: number; otherCharges: number; currency: string; issueDate?: string;
  dueDate: string; buildingId?: string; meterId?: string; notes?: string;
}
export interface PaymentInput { amount: number; paymentDate: string; reference?: string; method?: string; notes?: string; }
export interface BillingSummary { invoiceCount: number; totalInvoiced: number | null; totalPaid: number | null; outstanding: number | null; totalsByCurrency: { currency: string; totalInvoiced: number; totalPaid: number; outstanding: number }[]; overdueCount: number; pendingCount: number; currency: string; }
export const billingApi = {
  summary: (signal?: AbortSignal) => request<BillingSummary>('/billing/summary', { signal }),
  list: (signal?: AbortSignal) => request<UtilityInvoice[]>('/billing/invoices', { signal }),
  create: (input: InvoiceInput) => request<UtilityInvoice>('/billing/invoices', { method: 'POST', body: input }),
  reconcile: (id: string, status?: 'REVIEWED', notes?: string) => request<UtilityInvoice & { reconciliation?: { billedUnits: number; recordedConsumption: number; difference: number; intervalCount: number; note: string } }>(`/billing/invoices/${id}/reconcile`, { method: 'POST', body: { status, notes } }),
  addPayment: (id: string, input: PaymentInput) => request<UtilityInvoice>(`/billing/invoices/${id}/payments`, { method: 'POST', body: input }),
  upload: (id: string, file: File) => { const data = new FormData(); data.append('file', file); return request<UtilityInvoice>(`/billing/invoices/${id}/attachment`, { method: 'POST', body: data }); },
  downloadUrl: (id: string) => `/api/v1/billing/invoices/${id}/attachment`,
};
