import { mountPage } from '../components/layout.js';
import { BRAND } from '../config.js';
import { esc, url } from '../utils/dom.js';

const steps = [
  ['A hospital posts a biopsy', 'Upload high-resolution slide images together with the clinical context.'],
  ['Pathologists examine it', 'Each expert zooms and pans the slide in the HD viewer, then records a diagnosis and a confidence score.'],
  ['Commit, then compare', 'Consensus stays hidden until you submit your own opinion, so nobody is swayed by the crowd.'],
  ['The hospital gets the result', 'Agreement level, confidence-weighted score and a final result when the case is closed.'],
];
const features = [
  ['HD slide viewer', 'OpenSeadragon zoom up to 800%, a mini-map, rotate and flip, and brightness, contrast and stain controls.'],
  ['Transparent consensus', 'Majority vote, confidence weighting, tie detection and a plain-language verdict.'],
  ['Global second opinions', 'Reach pathologists in other countries when local expertise is scarce.'],
  ['Role-based access', 'Hospitals, pathologists and patients each see only what they should.'],
];

// A decorative H&E-style field of view: pink cytoplasm, purple nuclei, a gland lumen.
// Seeded so the picture is the same on every load.
function slideSvg() {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const C = 200, R = 186; let cyto = '', nuclei = '';
  for (let i = 0; i < 46; i++) {
    const r = R * Math.sqrt(rnd()), t = rnd() * 6.2832, s = 14 + rnd() * 16;
    cyto += `<ellipse cx="${(C + r * Math.cos(t)).toFixed(1)}" cy="${(C + r * Math.sin(t)).toFixed(1)}" rx="${s.toFixed(1)}" ry="${(s * (0.6 + rnd() * 0.4)).toFixed(1)}" transform="rotate(${Math.round(rnd() * 180)} ${(C + r * Math.cos(t)).toFixed(1)} ${(C + r * Math.sin(t)).toFixed(1)})" fill="#e58bb0" fill-opacity="${(0.18 + rnd() * 0.22).toFixed(2)}"/>`;
  }
  const nucleus = (x, y, rx, ry, rot, op) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${rnd() > 0.5 ? '#4a3a9a' : '#352a7a'}" fill-opacity="${op.toFixed(2)}"/>`;
  for (let i = 0; i < 150; i++) {
    const r = R * Math.sqrt(rnd()), t = rnd() * 6.2832, rx = 3.5 + rnd() * 5;
    nuclei += nucleus(C + r * Math.cos(t), C + r * Math.sin(t), rx, rx * (0.6 + rnd() * 0.4), Math.round(rnd() * 180), 0.5 + rnd() * 0.4);
  }
  // gland: a pale lumen ringed by nuclei
  const gx = 145, gy = 235; let gland = `<circle cx="${gx}" cy="${gy}" r="32" fill="#fbeaf1"/>`;
  for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.2832; gland += nucleus(gx + 41 * Math.cos(t), gy + 41 * Math.sin(t), 5.5, 3.6, Math.round((t * 180) / Math.PI + 90), 0.85); }
  return `<svg viewBox="0 0 400 424" role="img" aria-label="Illustration of a stained tissue slide under a microscope">
    <defs><clipPath id="fov"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath>
    <radialGradient id="wash" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#f8d9e6"/><stop offset="1" stop-color="#eeb3cd"/></radialGradient></defs>
    <circle cx="${C}" cy="${C}" r="${R + 8}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="6"/>
    <g clip-path="url(#fov)"><rect width="400" height="400" fill="url(#wash)"/>${cyto}${gland}${nuclei}
      <g stroke="#1e1b3a" stroke-opacity=".35" stroke-width="1"><line x1="${C}" y1="14" x2="${C}" y2="${C - 14}"/><line x1="${C}" y1="${C + 14}" x2="${C}" y2="386"/><line x1="14" y1="${C}" x2="${C - 14}" y2="${C}"/><line x1="${C + 14}" y1="${C}" x2="386" y2="${C}"/></g>
    </g>
    <g stroke="#cfcbe6" stroke-width="2"><line x1="262" y1="412" x2="342" y2="412"/><line x1="262" y1="407" x2="262" y2="417"/><line x1="342" y1="407" x2="342" y2="417"/></g>
    <text x="352" y="416" fill="#cfcbe6" font-size="12" font-family="IBM Plex Sans, sans-serif">100 µm</text></svg>`;
}

mountPage({ render: async () => `<section class="hero"><div class="hero-inner"><div>
  <h1>Independent second opinions on every biopsy</h1>
  <p>Pathologists examine the slide on their own and commit to a diagnosis. Only then do they see what everyone else concluded.</p>
  <div class="hero-actions"><a class="btn" href="${url('/pages/auth/register.html')}">Create account</a><a class="btn ghost" href="${url('/pages/auth/login.html')}">Log in or try the demo</a></div></div>
  <div class="hero-art">${slideSvg()}
    <div class="hero-chip"><div class="chip-label">Sample consensus</div><div class="chip-main">Malignant</div><div class="chip-sub">3 of 4 pathologists agree</div><div class="pips"><i class="on"></i><i class="on"></i><i class="on"></i><i></i></div></div></div></div></section>
  <div class="container"><div class="section-head"><h2>How a case moves through ${esc(BRAND)}</h2></div>
  <ol class="steps">${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
  <div class="section-head"><h2>Built for careful review</h2></div>
  <div class="features">${features.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
  <p class="muted small disclaimer">Decision-support and education prototype. Not a medical device. Never upload identifiable patient data.</p></div>` });
