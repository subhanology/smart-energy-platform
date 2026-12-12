import { request } from './../lib/http.js';
export const alertsApi = {
    rules: () => request('/alerts/rules'),
    createRule: (input) => request('/alerts/rules', { method: 'POST', body: input }),
    updateRule: (id, input) => request(`/alerts/rules/${id}`, { method: 'PATCH', body: input }),
    list: (status, signal) => request('/alerts', { query: { status }, signal }),
    evaluate: () => request('/alerts/evaluate', { method: 'POST' }),
    update: (id, input) => request(`/alerts/${id}`, { method: 'PATCH', body: input }),
    notifications: (signal) => request('/notifications', { signal }),
    markRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
};
