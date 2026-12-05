import { mountPage } from '../../components/layout.js';
import { caseInfo, consensusHtml } from '../../components/ui.js';
import { viewerHtml, initViewer } from '../../components/caseViewer.js';
import { getCase, updateCase, uploadImages } from '../../services/caseService.js';
import { getConsensus } from '../../services/diagnosisService.js';
import { param, toast } from '../../utils/dom.js';

const id = param('id');
let c;
mountPage({
  roles: ['hospital'],
  async render() {
    c = await getCase(id);
    const cons = await getConsensus(id);
    const open = c.status === 'open';
    const manage = open
      ? '<div class="card no-print"><h3>Manage case</h3><div class="row"><input id="more" type="file" accept="image/*" multiple style="width:auto;margin:0"><button class="btn secondary" id="add">Add images</button><button class="btn danger" id="close">Close case &amp; finalize result</button></div><p class="muted small" style="margin:0">Consensus updates live as pathologists submit.</p></div>'
      : '<div class="info no-print">This case is closed. The result below is final. <button class="btn secondary sm" id="print">🖨 Print / save report as PDF</button></div>';
    return `${caseInfo(c)}${manage}<div class="review"><div class="rv-main no-print">${viewerHtml(c.images)}</div><div class="rv-side"><div id="cons">${consensusHtml(cons, { closed: !open })}</div></div></div>`;
  },
  mount(r) {
    initViewer(c.images, r);
    r.querySelector('#print')?.addEventListener('click', () => window.print());
    r.querySelector('#add')?.addEventListener('click', async () => {
      const files = [...r.querySelector('#more').files];
      if (!files.length) return toast('Choose images first.');
      try { await uploadImages(id, files); location.reload(); } catch (x) { toast(x.message); }
    });
    r.querySelector('#close')?.addEventListener('click', async () => {
      if (!confirm('Close this case? Pathologists will no longer be able to submit opinions.')) return;
      try { await updateCase(id, { status: 'closed' }); location.reload(); } catch (x) { toast(x.message); }
    });
    // live refresh while the case is open (handy for demos: watch the majority change)
    if (c.status === 'open') {
      let last = '';
      setInterval(async () => {
        if (document.hidden) return;
        try {
          const cons = await getConsensus(id); const key = JSON.stringify(cons);
          if (key !== last) { if (last) toast('Consensus updated'); last = key; r.querySelector('#cons').innerHTML = consensusHtml(cons); }
        } catch { /* ignore transient errors */ }
      }, 8000);
    }
  },
});
