import { mountPage } from '../../components/layout.js';
import { createCase, uploadImages } from '../../services/caseService.js';
import { esc, toast, url } from '../../utils/dom.js';
const MAX_FILES = 10, MAX_MB = 25;
mountPage({ roles: ['hospital'],
  render: async () => `<h1>New Case</h1><div id="err"></div><form id="f" class="card"><label>Title *</label><input name="title" required minlength="3"><div class="two"><div><label>Tissue type</label><input name="tissue_type" placeholder="e.g. Breast"></div><div><label>Patient age</label><input name="patient_age" type="number" min="0" max="120"></div></div><label>Patient sex</label><select name="patient_sex"><option value="">—</option><option>male</option><option>female</option><option>other</option></select><label>Description</label><textarea name="description" rows="4"></textarea><label>Biopsy images (up to ${MAX_FILES}, ${MAX_MB} MB each)</label><input name="images" type="file" accept="image/*" multiple><p class="muted">Use sample or de-identified images only.</p><button class="btn">Create case</button></form>`,
  mount: (r) => (r.querySelector('#f').onsubmit = async (e) => { e.preventDefault(); const err = r.querySelector('#err'); err.innerHTML = '';
    const form = new FormData(e.target); const files = [...e.target.images.files];
    if (files.length > MAX_FILES || files.some((f) => f.size > MAX_MB * 1048576 || !f.type.startsWith('image/'))) return (err.innerHTML = `<div class="alert">Max ${MAX_FILES} image files, ${MAX_MB} MB each.</div>`);
    const body = {}; for (const k of ['title', 'tissue_type', 'patient_sex', 'description']) if (form.get(k)) body[k] = form.get(k);
    if (form.get('patient_age') !== '') body.patient_age = Number(form.get('patient_age'));
    const btn = e.submitter; btn.disabled = true;
    try { const c = await createCase(body);
      if (files.length) { try { await uploadImages(c.id, files); } catch (x) { toast('Case created, but image upload failed: ' + x.message); } }
      location.href = `${url('/pages/hospital/case-details.html')}?id=${encodeURIComponent(c.id)}`;
    } catch (x) { err.innerHTML = `<div class="alert">${esc(x.message)}</div>`; btn.disabled = false; } }) });
