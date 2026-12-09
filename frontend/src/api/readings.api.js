import { localUtcOffsetMinutes } from './../lib/format.js';
import { request } from './../lib/http.js';
function uploadForm(file) {
    const form = new FormData();
    form.append('file', file);
    // Lets the server read zone-less timestamps in the file as the uploader's local time.
    form.append('utcOffsetMinutes', String(localUtcOffsetMinutes()));
    return form;
}
export const readingsApi = {
    list: (filters = {}, signal) => request('/readings', { query: { ...filters }, signal }),
    create: (input) => request('/readings', { method: 'POST', body: input }),
    correct: (id, input) => request(`/readings/${id}/correct`, { method: 'PATCH', body: input }),
    review: (id, decision) => request(`/readings/${id}/review`, { method: 'PATCH', body: { decision } }),
    corrections: (id, signal) => request(`/readings/${id}/corrections`, { signal }),
    previewImport: (file) => request('/readings/imports/preview', { method: 'POST', body: uploadForm(file) }),
    importFile: (file) => request('/readings/imports', { method: 'POST', body: uploadForm(file) }),
};
