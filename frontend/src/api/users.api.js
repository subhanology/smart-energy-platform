import { request } from './../lib/http.js';
export const usersApi = {
    list: (signal) => request('/users', { signal }),
    update: (id, input) => request(`/users/${id}`, { method: 'PATCH', body: input }),
    setActive: (id, active) => request(`/users/${id}/${active ? 'reactivate' : 'deactivate'}`, { method: 'PATCH' }),
};
