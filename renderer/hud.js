// The on-screen layer's page: draws the widgets where the layout says (renderer/features/hud/model.js has what each says), and lets you arrange them in edit mode.
import { WIDGETS, widgetHtml, SAMPLE, placeStyle, moved, scaled } from './features/hud/model.js';

const api = window.api;
const field = document.getElementById('field'), bar = document.getElementById('bar');
let layout = {}, snap = null, edit = false;
const els = {};

for (const [id, label] of WIDGETS) {
  const el = document.createElement('div');
  el.className = 'hw'; el.dataset.id = id; el.dataset.label = label;
  field.appendChild(el); els[id] = el;
}
document.getElementById('toggles').innerHTML = WIDGETS.map(([id, label]) => '<label><input type="checkbox" data-w="' + id + '"> ' + label + '</label>').join('');

// a widget that would run off the right or bottom edge of the screen (a wide one placed far right) is drawn where it fits, whatever the saved place says
function fit(el) {
  const r = el.getBoundingClientRect(); if (!r.width) return;
  if (r.right > innerWidth) el.style.left = Math.max(0, el.offsetLeft - (r.right - innerWidth)) + 'px';
  if (r.bottom > innerHeight) el.style.top = Math.max(0, el.offsetTop - (r.bottom - innerHeight)) + 'px';
}
function place() {
  for (const [id] of WIDGETS) {
    const w = layout[id]; if (!w) continue;
    els[id].style.cssText = placeStyle(w);
    els[id].classList.toggle('off', !w.on);
    fit(els[id]);
  }
  bar.querySelectorAll('input[data-w]').forEach((c) => { c.checked = !!layout[c.dataset.w]?.on; });
}

// each widget says what it should for the newest snapshot; while arranging, one with nothing to say shows a sample so you can see its size
function paint() {
  const now = Date.now();
  for (const [id] of WIDGETS) {
    const el = els[id], real = widgetHtml(id, snap, now), html = real || (edit ? widgetHtml(id, SAMPLE, now) : '');
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; if (layout[id]) { el.style.cssText = placeStyle(layout[id]); fit(el); } }
    el.style.visibility = html && (edit || layout[id]?.on) ? 'visible' : 'hidden';
  }
}

// the plate behind the widgets: 0 is only the text
const plateEl = document.getElementById('plate');
function setPlate(v) { const a = Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : 0; document.documentElement.style.setProperty('--plate', String(a)); plateEl.value = String(a); }
plateEl.addEventListener('input', () => { setPlate(plateEl.value); clearTimeout(plateEl.t); plateEl.t = setTimeout(() => api.hudOpacity(+plateEl.value), 200); });
const save = async () => { const l = await api.hudSave(layout); if (l) { layout = l; place(); } };
function setEdit(on) {
  edit = !!on; document.body.classList.toggle('edit', edit); bar.classList.toggle('hidden', !edit); place(); paint();
}

// dragging a widget, and the wheel over it
let drag = null;
field.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.hw'); if (!edit || !el) return;
  const id = el.dataset.id; drag = { id, x: e.clientX, y: e.clientY, from: { ...layout[id] } };
  try { el.setPointerCapture(e.pointerId); } catch { /* the move events still come while the pointer is over the layer */ }
  e.preventDefault();
});
field.addEventListener('pointermove', (e) => {
  if (!drag) return;
  layout[drag.id] = moved(drag.from, e.clientX - drag.x, e.clientY - drag.y, innerWidth, innerHeight); place();
});
const drop = () => { if (drag) { drag = null; save(); } };
field.addEventListener('pointerup', drop); field.addEventListener('pointercancel', drop);
field.addEventListener('wheel', (e) => {
  const el = e.target.closest('.hw'); if (!edit || !el) return;
  e.preventDefault(); layout[el.dataset.id] = scaled(layout[el.dataset.id], e.deltaY); place(); clearTimeout(save.t); save.t = setTimeout(save, 250);
}, { passive: false });

bar.addEventListener('change', (e) => { const c = e.target.closest('input[data-w]'); if (c) { layout[c.dataset.w].on = c.checked; place(); paint(); save(); } });
document.getElementById('done').onclick = () => api.hudEdit(false);
document.getElementById('reset').onclick = async () => { layout = await api.hudReset(); place(); paint(); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && edit) api.hudEdit(false); });

api.onHudState((s) => { snap = s; paint(); });
api.onHudLayout((l) => { layout = l; place(); paint(); });
api.onHudEdit(setEdit);
api.onHudOpacity(setPlate);
api.hudHello().then((h) => { if (!h) return; layout = h.layout; snap = h.state; setPlate(h.opacity); place(); setEdit(h.edit); });
setInterval(paint, 500);
