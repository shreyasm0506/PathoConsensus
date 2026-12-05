import { mountPage } from '../../components/layout.js';
import { register, login } from '../../services/authService.js';
import { HOME_BY_ROLE } from '../../utils/constants.js';
import { esc, url } from '../../utils/dom.js';
import { BRAND } from '../../config.js';
mountPage({ render: async () => `<div class="auth"><h1>Create account</h1><p class="muted">Join ${esc(BRAND)} as a hospital, pathologist or patient.</p><div id="err"></div><form id="f" class="card"><label>I am a</label><select name="role"><option value="hospital">Hospital</option><option value="pathologist">Pathologist</option><option value="patient">Patient</option></select><label>Full name</label><input name="full_name" required minlength="2"><label>Email</label><input name="email" type="email" required><label>Password (min 8 characters)</label><input name="password" type="password" required minlength="8"><label>Country (optional)</label><input name="country"><label>Hospital / lab name (optional)</label><input name="organization"><button class="btn">Create account</button></form></div>`,
  mount: (r) => (r.querySelector('#f').onsubmit = async (e) => { e.preventDefault(); const btn = e.submitter; btn.disabled = true;
    const f = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v !== ''));
    try { await register(f); const u = await login(f.email, f.password); location.href = url(HOME_BY_ROLE[u.role]); } catch (x) { r.querySelector('#err').innerHTML = `<div class="alert">${esc(x.message)}</div>`; btn.disabled = false; } }) });
