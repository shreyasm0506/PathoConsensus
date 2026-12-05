import { getUser, logout } from '../services/authService.js';
import { HOME_BY_ROLE, SIDEBAR } from '../utils/constants.js';
import { esc, url } from '../utils/dom.js';
const navbar = (u) => `<nav class="navbar"><a href="${url('/index.html')}" class="brand">🔬 PathoConnect</a><div><a href="${url('/hospitals.html')}">Hospitals</a>${u ? `<span>${esc(u.full_name)} (${esc(u.role)})</span><a href="${url(HOME_BY_ROLE[u.role])}">Dashboard</a><a href="#" id="logout">Logout</a>` : `<a href="${url('/pages/auth/login.html')}">Login</a><a href="${url('/pages/auth/register.html')}">Register</a>`}</div></nav>`;
const footer = '<footer class="footer">© 2026 PathoConnect · Independent pathologist opinions, shared consensus</footer>';
// roles = null for public pages; an array of allowed roles for protected pages (adds sidebar + guard).
export async function mountPage({ roles = null, render, mount }) {
  const app = document.getElementById('app'); const u = getUser();
  if (roles && !u) return location.replace(url('/pages/auth/login.html'));
  if (roles && !roles.includes(u.role)) return location.replace(url(HOME_BY_ROLE[u.role]));
  app.innerHTML = navbar(u) + '<div class="spinner"></div>';
  let html; try { html = await render(); } catch (e) { html = `<div class="${roles ? '' : 'container'}"><div class="alert">${esc(e.message)}</div></div>`; }
  const side = roles ? `<aside class="sidebar">${SIDEBAR[u.role].map(([p, l]) => `<a href="${url(p)}" class="${location.pathname.endsWith(p) ? 'active' : ''}">${l}</a>`).join('')}</aside>` : '';
  app.innerHTML = navbar(u) + (roles ? `<div class="shell">${side}<main class="content">${html}</main></div>` : html + footer);
  document.getElementById('logout')?.addEventListener('click', (e) => { e.preventDefault(); logout(); location.href = url('/index.html'); });
  mount?.(app);
}
