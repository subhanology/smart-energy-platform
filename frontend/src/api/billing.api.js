import { request } from './../lib/http.js';
export const billingApi = {
    summary: (signal) => request('/billing/summary', { signal }),
    list: (signal) => request('/billing/invoices', { signal }),
    create: (input) => request('/billing/invoices', { method: 'POST', body: input }),
    reconcile: (id, status, notes) => request(`/billing/invoices/${id}/reconcile`, { method: 'POST', body: { status, notes } }),
    addPayment: (id, input) => request(`/billing/invoices/${id}/payments`, { method: 'POST', body: input }),
    upload: (id, file) => { const data = new FormData(); data.append('file', file); return request(`/billing/invoices/${id}/attachment`, { method: 'POST', body: data }); },
    downloadUrl: (id) => `/api/v1/billing/invoices/${id}/attachment`,
};
