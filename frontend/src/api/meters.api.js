import { request } from './../lib/http.js';
export const metersApi = {
    list: (filters = {}, signal) => request('/meters', { query: { ...filters }, signal }),
    create: (input) => request('/meters', { method: 'POST', body: input }),
    update: (id, input) => request(`/meters/${id}`, { method: 'PATCH', body: input }),
    delete: (id) => request(`/meters/${id}`, { method: 'DELETE' }),
    setStatus: (id, status) => request(`/meters/${id}/status`, { method: 'PATCH', body: { status } }),
};
