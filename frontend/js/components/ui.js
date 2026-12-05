import { CASE_PAGE } from '../utils/constants.js';
import { esc, url } from '../utils/dom.js';
import { formatDate } from '../utils/formatDate.js';
export const badge = (s) => `<span class="badge ${esc(s)}">${esc(s)}</span>`;
export const opinionCount = (c) => c.diagnoses?.[0]?.count ?? 0;
export const casesTable = (cases, role) => `<div class="card"><table><thead><tr><th>Title</th><th>Tissue</th><th>Status</th><th>Opinions</th><th>Created</th></tr></thead><tbody>${cases.map((c) => `<tr><td><a href="${url(CASE_PAGE[role])}?id=${encodeURIComponent(c.id)}">${esc(c.title)}</a></td><td>${esc(c.tissue_type || '—')}</td><td>${badge(c.status)}</td><td>${opinionCount(c)}</td><td>${formatDate(c.created_at)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No cases yet.</td></tr>'}</tbody></table></div>`;
export const caseInfo = (c) => `<div class="card"><h2>${esc(c.title)} ${badge(c.status)}</h2><p class="muted">${esc(c.hospital?.organization || c.hospital?.full_name || '')}${c.hospital?.country ? ' · ' + esc(c.hospital.country) : ''} · Created ${formatDate(c.created_at)}</p><p>Tissue: <b>${esc(c.tissue_type || '—')}</b> · Patient age: <b>${esc(c.patient_age ?? '—')}</b> · Sex: <b>${esc(c.patient_sex || '—')}</b></p>${c.description ? `<p>${esc(c.description)}</p>` : ''}</div>`;
export const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const normDx = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const LEVEL_LABEL = { strong: 'Strong consensus', moderate: 'Majority', split: 'No clear majority', none: 'No opinions' };
// mine = the viewing pathologist's own diagnosis (shows whether it agrees with the majority).
// closed = the case is closed, so this is the final result.
export function consensusHtml(r, { mine = '', closed = false } = {}) {
  const head = closed ? 'Final result' : 'Consensus';
  if (r.locked) return '<div class="card"><h3>Consensus</h3><div class="info">Submit your own diagnosis first to see the consensus. This keeps every opinion independent.</div></div>';
  const { consensus: c, opinions } = r;
  if (!c.total_opinions) return `<div class="card"><h3>${head}</h3><p class="muted">No opinions submitted yet.</p></div>`;
  let agree = '';
  if (mine) {
    const same = c.breakdown.length && normDx(mine) === normDx(c.top_diagnosis);
    const inTie = c.is_tie && c.tied_diagnoses.some((d) => normDx(d) === normDx(mine));
    agree = same ? '<div class="agree yes">Your diagnosis matches the majority</div>' : inTie ? '<div class="agree mid">Your diagnosis is one of the tied options</div>' : '<div class="agree no">Your diagnosis differs from the leading diagnosis</div>';
  }
  const num = (n) => Number(n) || 0;
  return `<div class="card verdict ${esc(c.level)}">
    <div class="row" style="margin:0"><span class="muted small" style="flex:1">${head}</span><span class="badge ${esc(c.level)}">${LEVEL_LABEL[c.level]}</span></div>
    <div class="vd-main">${esc(c.is_tie ? 'No majority' : c.top_diagnosis)}</div>
    <div class="vd-sub">${esc(c.verdict)}</div>${agree}
    <div class="stats3"><div><b>${num(c.total_opinions)}</b><span>opinions</span></div><div><b>${num(c.agreement_percent)}%</b><span>agreement</span></div><div><b>${num(c.weighted_percent)}%</b><span>confidence-weighted</span></div><div><b>${num(c.average_confidence)}/5</b><span>avg confidence</span></div></div>
    ${c.breakdown.map((b) => `<div class="brow"><span>${esc(b.diagnosis)}</span><span class="muted">${num(b.votes)} vote${b.votes === 1 ? '' : 's'} · ${num(b.percent)}% · conf ${num(b.avg_confidence)}</span></div><div class="track"><div class="bar" style="width:${num(b.percent)}%"></div></div>`).join('')}</div>
    <h3>Opinions</h3>${opinions.map((o) => `<div class="card"><b>${esc(o.pathologist?.full_name || 'Pathologist')}</b>${o.pathologist?.country ? ' · ' + esc(o.pathologist.country) : ''} — <span class="badge">${esc(o.diagnosis)}</span> <span class="stars" title="Confidence ${num(o.confidence)}/5">${stars(num(o.confidence))}</span>${o.notes ? `<p class="muted">${esc(o.notes)}</p>` : ''}</div>`).join('')}`;
}
