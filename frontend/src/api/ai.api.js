import { request } from './../lib/http.js';

export const aiApi = {
  forecast: (input) => request('/consumption/ai/forecast', { method: 'POST', body: input }),
  anomalies: (input) => request('/consumption/ai/anomalies', { method: 'POST', body: input }),
};
