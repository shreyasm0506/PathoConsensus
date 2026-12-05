import { http } from './api.js';
export const getUser = () => JSON.parse(localStorage.getItem('pc_user') || 'null');
export const logout = () => { localStorage.removeItem('pc_token'); localStorage.removeItem('pc_user'); };
export async function login(email, password) {
  const { access_token, user } = await http('/auth/login', { method: 'POST', body: { email, password } });
  localStorage.setItem('pc_token', access_token); localStorage.setItem('pc_user', JSON.stringify(user));
  return user;
}
export const register = (data) => http('/auth/register', { method: 'POST', body: data });
