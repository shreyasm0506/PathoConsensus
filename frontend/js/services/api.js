import { API_BASE } from '../config.js';
import { url } from '../utils/dom.js';
// Backend errors are { error: "text" } or { error: { formErrors: [], fieldErrors: { field: [msgs] } } } (zod).
function errorText(data, status) {
  const e = data?.error;
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object') {
    const parts = [...(e.formErrors || []), ...Object.entries(e.fieldErrors || {}).map(([k, v]) => `${k}: ${v.join(', ')}`)];
    if (parts.length) return parts.join(' · ');
  }
  return `Request failed (${status})`;
}
export async function http(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('pc_token');
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: { ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error(`Cannot reach the server at ${API_BASE}. Is the backend running? Check the terminal for [backend] errors (usually a missing backend/.env).`);
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && token) { // token expired -> back to login
    localStorage.removeItem('pc_token'); localStorage.removeItem('pc_user');
    location.href = url('/pages/auth/login.html'); throw new Error('Session expired. Please log in again.');
  }
  if (!res.ok) { const err = new Error(errorText(data, res.status)); err.status = res.status; throw err; }
  return data;
}
