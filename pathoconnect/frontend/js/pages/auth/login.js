import { mountPage } from '../../components/layout.js';
import { login } from '../../services/authService.js';
import { HOME_BY_ROLE } from '../../utils/constants.js';
import { DEMO_MODE } from '../../config.js';
import { esc, url } from '../../utils/dom.js';

const DEMOS = [
  ['🏥 Hospital', 'hospital@demo-patho.com'],
  ['🧑‍⚕️ Pathologist 1', 'path1@demo-patho.com'],
  ['🧑‍⚕️ Pathologist 2', 'path2@demo-patho.com'],
  ['🧑‍⚕️ Pathologist 3 (hasn\'t voted yet)', 'path3@demo-patho.com'],
  ['🧑 Patient', 'patient@demo-patho.com'],
];
const DEMO_PASSWORD = 'Demo@12345';

mountPage({
  render: async () => `<div class="container" style="max-width:420px"><h1>Login</h1><div id="err"></div>
    <form id="f" class="card"><label>Email</label><input name="email" type="email" required><label>Password</label><input name="password" type="password" required><button class="btn">Login</button><p>No account? <a href="${url('/pages/auth/register.html')}">Register</a></p></form>
    ${DEMO_MODE ? `<div class="card"><h3>Demo accounts</h3><p class="muted small">Run <code>npm run seed</code> once to create them. Click to fill the form.</p><div class="chips">${DEMOS.map(([l, e]) => `<button type="button" class="chip" data-demo="${esc(e)}">${esc(l)}</button>`).join('')}</div></div>` : ''}</div>`,
  mount: (r) => {
    r.querySelectorAll('[data-demo]').forEach((b) => (b.onclick = () => { const f = r.querySelector('#f'); f.email.value = b.dataset.demo; f.password.value = DEMO_PASSWORD; }));
    r.querySelector('#f').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)); const btn = e.submitter; btn.disabled = true;
      try { const u = await login(f.email, f.password); location.href = url(HOME_BY_ROLE[u.role]); }
      catch (x) { r.querySelector('#err').innerHTML = `<div class="alert">${esc(x.message)}</div>`; btn.disabled = false; }
    };
  },
});
