// The title bar and the orb: the buttons in the header (click-through, hide, fold, quit), the part of the header that stays clickable in click-through mode,
// the orb you get when the window is folded (click to open, drag to move, right-click for the menu), and the way the badges lead back into the full window.
// The code below is moved from app.js as it was; only the connection to the game (api) and the other objects of the page (peers) is handed in.
import { $, $$, toast } from '../../lib/dom.js';

export function createTitleBar({ api, peers }) {
  let ct = false;
  // Hot zone: tell the main process where the header buttons are, so they stay clickable in click-through mode.
  function sendHotRect() {
    const pad = 6, rs = [$('#bar .ctrl'), $('#btnRx')].filter((e) => !e.classList.contains('hidden')).map((e) => e.getBoundingClientRect()); // the copy-regex button too, while it shows
    const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
    api.setHotRect({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 });
  }
  window.addEventListener('resize', sendHotRect);
  $('#btnCT').onclick = () => api.setClickThrough(!ct);
  $('#btnHide').onclick = () => api.minimize(); // the hotkey (Ctrl+Shift+Space) and the tray icon still show/hide it without the taskbar
  // timer view when a run is going (running or paused) from any tab, or when collapsing from the timer tab
  $('#btnMin').onclick = () => { const timer = !!(peers.Timer.run && peers.Timer.run.end == null); /* the small timer only while a campaign run is going; the Timer tab being open (maps live there now) does not count */ api.collapse(true, timer ? 'timer' : 'orb'); };
  // The orb: click = open the overlay; press and move = drag (unless pinned); right-click = menu (pin/unpin).
  const bubble = $('#bubble');
  let orbPress = null, orbPinned = false;
  function orbRelease(open) {
    if (!orbPress) return;
    const { dragging, moved } = orbPress; orbPress = null;
    if (dragging) api.dragEnd(); else if (open && !moved) api.collapse(false);
  }
  for (const el of $$('.mini')) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      orbPress = { x: e.screenX, y: e.screenY, dragging: false, id: e.pointerId };
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!orbPress || orbPress.moved) return;
      if (Math.abs(e.screenX - orbPress.x) + Math.abs(e.screenY - orbPress.y) > 5) {
        orbPress.moved = true; // a press that moved is never a click
        if (!orbPinned) { orbPress.dragging = true; api.dragStart(); }
      }
    });
    el.addEventListener('pointerup', () => orbRelease(true));
    el.addEventListener('pointercancel', () => orbRelease(false));
    el.addEventListener('lostpointercapture', () => orbRelease(false));
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); orbRelease(false); api.orbMenu(); });
  }
  window.addEventListener('blur', () => orbRelease(false));
  $('#btnQuit').onclick = () => api.quit();
  // the main process says click-through changed (the button, the hotkey) / the orb was pinned or unpinned
  const onClickThrough = (on) => { ct = on; sendHotRect(); $('#btnCT').classList.toggle('on', on); document.body.classList.toggle('ct', on); toast(on ? 'Click-through ON — click ⇱ again or press Ctrl+Shift+X to turn off' : 'Click-through OFF'); };
  const onOrbPinned = (on) => { orbPinned = on; $$('.mini').forEach((m) => m.classList.toggle('pinned', on)); bubble.title = on ? 'Click to open · right-click to unpin' : 'Click to open · drag to move · right-click to pin'; };
  // The badges in the title bar (level, XP, buffs, copy regex) take you to their place in the app. Compact mode has no tabs,
  // so that means the full window first.
  async function openInFull(go) {
    if (peers.Compact.on) { await api.compact(false); for (let i = 0; i < 20 && peers.Compact.on; i++) await new Promise((r) => setTimeout(r, 50)); }
    go();
  }
  return { sendHotRect, openInFull, TitleBar: { onClickThrough, onOrbPinned } };
}
