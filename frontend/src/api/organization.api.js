import { request } from './../lib/http.js';
export const organizationApi = {
    get: (signal) => request('/organization', { signal }),
    update: (input) => request('/organization', { method: 'PATCH', body: input }),
};
