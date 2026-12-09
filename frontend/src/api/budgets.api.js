import { request } from './../lib/http.js';
export const budgetsApi = {
    list: (signal) => request('/budgets', { signal }),
    create: (input) => request('/budgets', { method: 'POST', body: input }),
    update: (id, input) => request(`/budgets/${id}`, { method: 'PATCH', body: input }),
    revisions: (id, signal) => request(`/budgets/${id}/revisions`, { signal }),
};
