import { request } from './../lib/http.js';
export const alertsApi = {
    rules: () => request('/alerts/rules'),
    createRule: (input) => request('/alerts/rules', { method: 'POST', body: input }),
    updateRule: (id, input) => request(`/alerts/rules/${id}`, { method: 'PATCH', body: input }),
    list: (status) => request('/alerts', { query: { status } }),
    evaluate: () => request('/alerts/evaluate', { method: 'POST' }),
    update: (id, input) => request(`/alerts/${id}`, { method: 'PATCH', body: input }),
    notifications: () => request('/notifications'),
    markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
};
