import { mountPage } from '../components/layout.js';
import { url } from '../utils/dom.js';
const steps = [
  ['1', '🏥 Hospital uploads a biopsy', 'A hospital posts a case with high-resolution slide images and clinical context.'],
  ['2', '🔬 Pathologists examine it', 'Experts zoom and pan the slide in an HD viewer, then record an independent diagnosis and confidence.'],
  ['3', '🔒 Commit, then compare', 'Consensus stays hidden until you submit your own opinion, so nobody is swayed by the crowd.'],
  ['4', '🤝 Majority result', 'The hospital sees the agreement level, confidence-weighted score and a final result when it closes the case.'],
];
const features = [
  ['🔍 HD slide viewer', 'OpenSeadragon zoom up to 800%, mini-map, rotate/flip and brightness, contrast and stain controls.'],
  ['📊 Transparent consensus', 'Majority vote, confidence weighting, tie detection and a plain-language verdict.'],
  ['🌍 Global second opinions', 'Reach pathologists across countries when local expertise is scarce.'],
  ['🛡️ Role-based access', 'Hospitals, pathologists and patients each see only what they should.'],
];
mountPage({ render: async () => `<section class="hero"><h1>Global second opinions for biopsy diagnosis</h1><p>Pathologists review independently in an HD slide viewer. Consensus reveals itself only after you commit to your own opinion.</p><a class="btn" href="${url('/pages/auth/register.html')}">Get started</a><a class="btn" href="${url('/pages/auth/login.html')}">Login / try the demo</a></section>
  <div class="container"><h2 style="text-align:center">How it works</h2><div class="grid">${steps.map(([n, t, d]) => `<div class="card"><div class="stat">${n}</div><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
  <h2 style="text-align:center;margin-top:1.5rem">Features</h2><div class="grid">${features.map(([t, d]) => `<div class="card"><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
  <p class="muted small" style="text-align:center">Decision-support and education prototype. Not a medical device; never upload identifiable patient data.</p></div>` });
