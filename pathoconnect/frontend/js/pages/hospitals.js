import { mountPage } from '../components/layout.js';
import { listHospitals } from '../services/hospitalService.js';
import { esc } from '../utils/dom.js';
mountPage({ render: async () => { const h = await listHospitals(); return `<div class="container"><h1>Participating hospitals</h1><p class="muted" style="margin-bottom:1.4rem">Hospitals that post biopsy cases for independent review.</p><div class="grid">${h.map((x) => `<div class="card"><h3>${esc(x.organization || x.full_name)}</h3><p class="muted">${esc(x.full_name)}${x.country ? ' · ' + esc(x.country) : ''}</p></div>`).join('') || '<p class="muted">No hospitals registered yet.</p>'}</div></div>`; } });
