import { request } from './../lib/http.js';
export const consumptionApi = {
    overview: (filters, signal) => request('/consumption/overview', { query: { ...filters }, signal }),
};
