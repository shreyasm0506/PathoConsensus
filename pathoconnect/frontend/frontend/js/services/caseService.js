import { http } from './api.js';
const enc = encodeURIComponent;
export const listCases = () => http('/cases');
export const getCase = (id) => http(`/cases/${enc(id)}`);
export const createCase = (body) => http('/cases', { method: 'POST', body });
export const updateCase = (id, patch) => http(`/cases/${enc(id)}`, { method: 'PATCH', body: patch });
export function uploadImages(id, files) {
  const fd = new FormData(); files.forEach((f) => fd.append('images', f));
  return http(`/cases/${enc(id)}/images`, { method: 'POST', body: fd });
}
