import { request } from './../lib/http.js';
export const authApi = {
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
    register: (input) => request('/auth/register', { method: 'POST', body: input, auth: false }),
    logout: () => request('/auth/logout', { method: 'POST', auth: false }),
    forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
    resetPassword: (token, newPassword) => request('/auth/reset-password', { method: 'POST', body: { token, newPassword }, auth: false }),
};
