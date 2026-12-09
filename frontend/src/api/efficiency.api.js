import { request } from './../lib/http.js';
export const efficiencyApi = {
    report: (from, to, buildingId, departmentId, signal) => request('/consumption/efficiency-report', { query: { from, to, buildingId, departmentId }, signal }),
};
