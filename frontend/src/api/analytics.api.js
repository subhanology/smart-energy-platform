import { request } from './../lib/http.js';
export const analyticsApi = {
    benchmark: (from, to, dimension, signal) => request('/consumption/benchmark', { query: { from, to, dimension }, signal }),
    compare: (from, to, buildingId, departmentId, signal) => request('/consumption/compare', { query: { from, to, buildingId, departmentId }, signal }),
};
