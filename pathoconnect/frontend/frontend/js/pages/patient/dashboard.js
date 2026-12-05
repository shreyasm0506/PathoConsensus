import { mountPage } from '../../components/layout.js';
import { getUser } from '../../services/authService.js';
import { esc, url } from '../../utils/dom.js';
mountPage({ roles: ['patient'], render: async () => { const u = getUser(); return `<h1>Welcome, ${esc(u.full_name)}</h1><div class="card"><p>Patient accounts can't view biopsy cases. Hospitals post cases and pathologists review them.</p><a class="btn" href="${url('/hospitals.html')}">Browse participating hospitals</a></div>`; } });
