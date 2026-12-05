import { mountPage } from '../../components/layout.js';
import { casesTable, opinionCount } from '../../components/ui.js';
import { listCases } from '../../services/caseService.js';
import { url } from '../../utils/dom.js';
mountPage({ roles: ['hospital'], render: async () => { const c = await listCases();
  const stat = (t, v) => `<div class="card"><div class="muted">${t}</div><div class="stat">${v}</div></div>`;
  return `<div class="row"><h1 style="flex:1">My Cases</h1><a class="btn" href="${url('/pages/hospital/new-case.html')}">➕ New case</a></div><div class="grid">${stat('Total cases', c.length)}${stat('Open', c.filter((x) => x.status === 'open').length)}${stat('Closed', c.filter((x) => x.status === 'closed').length)}${stat('Opinions received', c.reduce((n, x) => n + opinionCount(x), 0))}</div>${casesTable(c, 'hospital')}`; } });
