import { esc } from '../utils/dom.js';
// Slide viewer built on OpenSeadragon (the <script> tag must be on the page).
// Zoom/pan with mouse or touch, fullscreen, mini-map, rotate/flip, and display filters
// (brightness / contrast / saturation / grayscale) to help the pathologist inspect the slide.
// Images use the backend's signed URLs.
const ZOOMS = [['Fit', 0], ['50%', 0.5], ['100%', 1], ['200%', 2], ['400%', 4]];
export const viewerHtml = (images = []) => {
  const ok = images.filter((i) => i.url);
  if (!ok.length) return '<div class="card muted">No images uploaded yet.</div>';
  const slider = (id, label, min, max) => `<label class="vs">${label}<input type="range" id="${id}" min="${min}" max="${max}" value="100"></label>`;
  return `<div class="card viewer">
    <div class="vtools">
      <div class="vgroup" title="Zoom (100% = actual image pixels)">${ZOOMS.map(([l, z]) => `<button class="btn secondary sm" data-zoom="${z}">${l}</button>`).join('')}</div>
      <div class="vgroup"><button class="btn secondary sm" data-act="rl" title="Rotate left">⟲</button><button class="btn secondary sm" data-act="rr" title="Rotate right">⟳</button><button class="btn secondary sm" data-act="flip" title="Flip horizontally">⇋</button></div>
      <div class="vgroup">${slider('v-bright', 'Brightness', 50, 180)}${slider('v-contrast', 'Contrast', 50, 220)}${slider('v-sat', 'Stain', 0, 250)}<button class="btn secondary sm" data-act="gray" title="Grayscale">Gray</button><button class="btn secondary sm" data-act="reset" title="Reset view and filters">Reset</button></div>
    </div>
    <div class="vwrap"><div id="osd"></div><div class="vhud" id="vhud">—</div></div>
    ${ok.length > 1 ? `<div class="row" style="margin-top:.6rem">${ok.map((i, k) => `<button class="btn secondary sm ${k ? '' : 'active'}" data-img="${k}">${esc(i.file_name || 'Image ' + (k + 1))}</button>`).join('')}</div>` : ''}
    <p class="muted small" style="margin:.5rem 0 0">Scroll or pinch to zoom · drag to pan · double-click to zoom in · fullscreen button top-left of the viewer</p></div>`;
};
export function initViewer(images = [], root = document) {
  const ok = images.filter((i) => i.url); const el = document.getElementById('osd');
  if (!ok.length || !el) return null;
  if (!window.OpenSeadragon) { el.innerHTML = '<div class="alert" style="margin:1rem">The OpenSeadragon viewer could not load (check your internet connection / CDN access).</div>'; return null; }
  const viewer = OpenSeadragon({
    id: 'osd', prefixUrl: 'https://cdnjs.cloudflare.com/ajax/libs/openseadragon/4.1.0/images/',
    tileSources: { type: 'image', url: ok[0].url },
    showNavigationControl: true, showFullPageControl: true, showRotationControl: false,
    showNavigator: true, navigatorPosition: 'BOTTOM_RIGHT', navigatorSizeRatio: 0.16, navigatorAutoFade: false,
    minZoomLevel: 0.3, maxZoomPixelRatio: 8, zoomPerScroll: 1.4, animationTime: 0.4,
    visibilityRatio: 0.5, constrainDuringPan: false, gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
  });
  const q = (s) => root.querySelector(s);
  const hud = q('#vhud');
  const updateHud = () => { try { const r = viewer.viewport.viewportToImageZoom(viewer.viewport.getZoom(true)); hud.textContent = `Zoom ${Math.round(r * 100)}%`; } catch { /* not ready yet */ } };
  ['open', 'zoom', 'animation', 'animation-finish'].forEach((ev) => viewer.addHandler(ev, updateHud));
  viewer.addHandler('open-failed', () => el.insertAdjacentHTML('beforebegin', '<div class="alert">Could not load this image (the link may have expired, refresh the page).</div>'));

  // display filters (CSS filters on the canvas: view-only, the stored image is never changed)
  const st = { b: 100, c: 100, s: 100, gray: false, flip: false, rot: 0 };
  const applyFilter = () => { viewer.canvas.style.filter = `brightness(${st.b}%) contrast(${st.c}%) saturate(${st.s}%)${st.gray ? ' grayscale(1)' : ''}`; };
  q('#v-bright').oninput = (e) => { st.b = +e.target.value; applyFilter(); };
  q('#v-contrast').oninput = (e) => { st.c = +e.target.value; applyFilter(); };
  q('#v-sat').oninput = (e) => { st.s = +e.target.value; applyFilter(); };
  root.querySelectorAll('[data-zoom]').forEach((b) => (b.onclick = () => {
    const z = +b.dataset.zoom; if (!z) return viewer.viewport.goHome();
    viewer.viewport.zoomTo(viewer.viewport.imageToViewportZoom(z)); viewer.viewport.applyConstraints();
  }));
  root.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'rl' || a === 'rr') { st.rot = (st.rot + (a === 'rr' ? 90 : -90) + 360) % 360; viewer.viewport.setRotation(st.rot); }
    else if (a === 'flip') { st.flip = !st.flip; viewer.viewport.setFlip(st.flip); }
    else if (a === 'gray') { st.gray = !st.gray; b.classList.toggle('active', st.gray); applyFilter(); }
    else if (a === 'reset') {
      Object.assign(st, { b: 100, c: 100, s: 100, gray: false, flip: false, rot: 0 });
      ['#v-bright', '#v-contrast', '#v-sat'].forEach((id) => (q(id).value = 100));
      q('[data-act="gray"]').classList.remove('active'); viewer.viewport.setRotation(0); viewer.viewport.setFlip(false); applyFilter(); viewer.viewport.goHome();
    }
  }));
  root.querySelectorAll('[data-img]').forEach((b) => (b.onclick = () => {
    viewer.open({ type: 'image', url: ok[+b.dataset.img].url });
    root.querySelectorAll('[data-img]').forEach((x) => x.classList.toggle('active', x === b));
  }));
  return viewer;
}
