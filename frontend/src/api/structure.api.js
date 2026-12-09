import { request } from './../lib/http.js';
export const structureApi = {
    listBuildings: (signal) => request('/buildings', { signal }),
    createBuilding: (input) => request('/buildings', { method: 'POST', body: input }),
    updateBuilding: (id, input) => request(`/buildings/${id}`, { method: 'PATCH', body: input }),
    deleteBuilding: (id) => request(`/buildings/${id}`, { method: 'DELETE' }),
    setBuildingActive: (id, active) => request(`/buildings/${id}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
    listDepartments: (signal) => request('/departments', { signal }),
    createDepartment: (input) => request('/departments', { method: 'POST', body: input }),
    updateDepartment: (id, input) => request(`/departments/${id}`, { method: 'PATCH', body: input }),
    deleteDepartment: (id) => request(`/departments/${id}`, { method: 'DELETE' }),
    setDepartmentActive: (id, active) => request(`/departments/${id}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
};
