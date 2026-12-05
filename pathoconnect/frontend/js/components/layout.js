import { getUser, logout } from '../services/authService.js';
import { HOME_BY_ROLE, SIDEBAR } from '../utils/constants.js';
import { BRAND } from '../config.js';
import { esc, url } from '../utils/dom.js';

// Two overlapping circles: independent opinions that overlap into a consensus.
export const brandMark = '<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="12" cy="16" r="9" fill="#c2417a" fill-opacity=".92"/><circle cx="20" cy="16" r="9" fill="#7a70e0" fill-opacity=".85"/><path d="M16 8.6a9 9 0 0 1 0 14.8 9 9 0 0 1 0-14.8z" fill="#fff" fill-opacity=".9"/></svg>';

const navbar = (u) => `<nav class="navbar"><a href="${url('/index.html')}" class="brand">${brandMark}${esc(BRAND)}</a><div class="nav-links"><a href="${url('/hospitals.html')}">Hospitals</a>${u ? `<a href="${url(HOME_BY_ROLE[u.role])}">Dashboard</a><span class="nav-user">${esc(u.full_name)} <em>(${esc(u.role)})</em></span><a href="#" id="logout">Log out</a>` : `<a href="${url('/pages/auth/login.html')}">Log in</a><a href="${url('/pages/auth/register.html')}">Create account</a>`}</div></nav>`;
const footer = `<footer class="footer">© 2026 ${esc(BRAND)} · Independent pathologist opinions, shared consensus</footer>`;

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
