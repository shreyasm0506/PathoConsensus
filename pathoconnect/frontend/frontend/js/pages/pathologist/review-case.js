import { mountPage } from '../../components/layout.js';
import { caseInfo, consensusHtml } from '../../components/ui.js';
import { viewerHtml, initViewer } from '../../components/caseViewer.js';
import { getCase } from '../../services/caseService.js';
import { submitDiagnosis, myDiagnosis, getConsensus } from '../../services/diagnosisService.js';
import { DIAGNOSIS_SUGGESTIONS } from '../../utils/constants.js';
import { esc, param, toast } from '../../utils/dom.js';

const id = param('id');
let c, mine;
const CONF = ['very unsure', 'unsure', 'moderate', 'confident', 'very confident'];

mountPage({
  roles: ['pathologist'],
  async render() {
    c = await getCase(id);
    mine = await myDiagnosis(id);
    const cons = await getConsensus(id);
    const open = c.status === 'open';
    const dis = open ? '' : 'disabled';
    const form = `<div class="card"><h3>${mine ? 'Your diagnosis (you can update it)' : 'Your diagnosis'}</h3>
      ${open ? '' : '<div class="info">This case is closed. Opinions can no longer be submitted.</div>'}
      <form id="f"><label>Diagnosis</label>
        <input name="diagnosis" list="dx" required minlength="2" placeholder="Type or pick below" value="${esc(mine?.diagnosis || '')}" ${dis}>
        <datalist id="dx">${DIAGNOSIS_SUGGESTIONS.map((d) => `<option value="${esc(d)}">`).join('')}</datalist>
        <div class="chips">${DIAGNOSIS_SUGGESTIONS.slice(0, 4).map((d) => `<button type="button" class="chip" data-dx="${esc(d)}" ${dis}>${esc(d)}</button>`).join('')}</div>
        <label>Confidence</label>
        <select name="confidence" ${dis}>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${(mine?.confidence || 3) === n ? 'selected' : ''}>${n} — ${CONF[n - 1]}</option>`).join('')}</select>
        <label>Findings / notes (optional)</label>
        <textarea name="notes" rows="4" placeholder="e.g. nuclear pleomorphism, loss of gland architecture..." ${dis}>${esc(mine?.notes || '')}</textarea>
        <button class="btn" ${dis}>${mine ? 'Update diagnosis' : 'Submit diagnosis'}</button>
      </form></div>`;
    return `${caseInfo(c)}<div class="review"><div class="rv-main">${viewerHtml(c.images)}</div>
      <div class="rv-side">${form}<div id="cons">${consensusHtml(cons, { mine: mine?.diagnosis, closed: !open })}</div></div></div>`;
  },
  mount(r) {
    initViewer(c.images, r);
    r.querySelectorAll('[data-dx]').forEach((b) => (b.onclick = () => { r.querySelector('[name=diagnosis]').value = b.dataset.dx; }));
    r.querySelector('#f').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const body = { case_id: id, diagnosis: f.diagnosis.trim(), confidence: Number(f.confidence) };
      if (f.notes) body.notes = f.notes;
      const btn = e.submitter; btn.disabled = true;
      try {
        await submitDiagnosis(body);
        toast('Diagnosis submitted');
        r.querySelector('#cons').innerHTML = consensusHtml(await getConsensus(id), { mine: body.diagnosis, closed: c.status === 'closed' });
        r.querySelector('#cons').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (x) { toast(x.message); }
      btn.disabled = false;
    };
  },
});
