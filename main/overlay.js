'use strict';
// The overlay window's form and place: the full window, the compact form (just the zone and the next step), the collapsed form
// (a small draggable icon, or a small speedrun timer), pinning that icon, dragging it, and click-through with the header's "hot zone".
// Everything it touches is handed in, so it runs in tests with a fake window and screen. Making the window, the tray and the
// menus stay in main.js.

const MINI = { orb: { w: 68, h: 68 }, timer: { w: 318, h: 76 } }; // collapsed form: the app icon, or a small speedrun timer when collapsed from the Timer tab

// Dragging the collapsed icon. The renderer only calls start once the pointer has really moved,
// so a plain click never touches the window. Each step sets the full bounds (fixed size),
// which stops Windows display scaling from growing the window, and skips unchanged positions.
// collapsed() / pinned(): the icon is collapsed / pinned in place. orbBounds(x, y), clamp(x, y, w, h), size(): the icon's bounds, keeping a point on screen, its size.
function createOrbDrag({ win, screen, timers, now, collapsed, pinned, orbBounds, clamp, size }) {
  let drag = null;
  function start() {
    if (!collapsed() || pinned()) return;
    end();
    const c = screen.getCursorScreenPoint(), [wx, wy] = win().getPosition();
    drag = { c, wx, wy, last: '', started: now() };
    drag.timer = timers.setInterval(() => {
      if (!win() || win().isDestroyed() || !collapsed() || now() - drag.started > 20000) return end(); // safety stop
      const p = screen.getCursorScreenPoint(), x = drag.wx + p.x - drag.c.x, y = drag.wy + p.y - drag.c.y, key = x + ',' + y;
      if (key === drag.last) return;
      drag.last = key;
      win().setBounds(orbBounds(x, y));
    }, 16);
  }
  function end() {
    if (!drag) return;
    timers.clearInterval(drag.timer); drag = null;
    if (win() && !win().isDestroyed() && collapsed()) { const [x, y] = win().getPosition(); const p = clamp(x, y, size().w, size().h); win().setBounds(orbBounds(p.x, p.y)); }
  }
  return { start, end };
}

// Click-through. While it is on, the header buttons stay clickable: we poll the cursor and
// switch mouse input back on only while it's over that area (reported by the renderer).
function createClickThrough({ win, screen, timers, buildTray, collapsed }) {
  let on = false, hotRect = null, hotTimer = null, hotOn = false;
  function set(value) {
    if (value && collapsed()) return; // the icon must always stay grabbable
    on = value;
    win().setIgnoreMouseEvents(value, { forward: true });
    if (value) startHotZone(); else stopHotZone();
    win().webContents.send('clickthrough', value);
    buildTray();
  }
  function startHotZone() {
    stopHotZone();
    hotTimer = timers.setInterval(() => {
      if (!on || !win() || win().isDestroyed() || !win().isVisible() || !hotRect) return;
      const p = screen.getCursorScreenPoint(), b = win().getContentBounds();
      const x = p.x - b.x, y = p.y - b.y;
      const over = x >= hotRect.x && x <= hotRect.x + hotRect.w && y >= hotRect.y && y <= hotRect.y + hotRect.h;
      if (over !== hotOn) { hotOn = over; win().setIgnoreMouseEvents(!over, { forward: true }); }
    }, 120);
  }
  function stopHotZone() { if (hotTimer) timers.clearInterval(hotTimer); hotTimer = null; hotOn = false; }
  return { set, on: () => on, setHotRect: (r) => { hotRect = r; }, stop: stopHotZone };
}

// keep a point on a visible screen
function clampToScreen(screen, x, y, w, h) {
  const wa = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea;
  return { x: Math.min(Math.max(wa.x, x), wa.x + wa.width - w), y: Math.min(Math.max(wa.y, y), wa.y + wa.height - h) };
}

// Compact mode: a small window with just the zone and the next step.
// It remembers its own position and width; its height follows what it shows (reported by the renderer).
// clamp(x, y, w, h): keeps a point on screen. collapsed(): the overlay is collapsed to the icon.
function createCompactSizer({ win, settings, screen, clamp, defaultBounds, collapsed }) {
  let on = false, height = 180, width = 360, applying = false;
  function bounds() {
    const s = settings(), c = s.compactBounds || s.bounds, w = width = s.compactBounds?.width || 360;
    return { ...clamp(c.x, c.y, w, height), width: w, height };
  }
  function fullBounds() {
    const n = settings().bounds || defaultBounds;
    return { ...clamp(n.x, n.y, n.width, n.height), width: n.width, height: n.height };
  }
  // resize, then set the limits for the form the overlay is in (compact can be made wider, but not taller than its content)
  function apply(b) {
    applying = true; // the window's own resize events below are not the user dragging an edge
    try {
      win().setMinimumSize(100, 50); win().setMaximumSize(10000, 10000);
      win().setBounds(b);
      win().setMinimumSize(on ? 280 : 320, on ? height : 220);
      if (on) win().setMaximumSize(10000, height);
    } finally { applying = false; }
  }
  function fit(h) {
    if (!on || collapsed() || !win() || win().isDestroyed() || win().isMinimized()) return;
    const room = screen.getDisplayMatching(win().getBounds()).workAreaSize.height; // tall enough for the setup checklist
    height = Math.round(Math.min(Math.max(h, 50), 900, room));
    const b = win().getBounds();
    // Only the height follows the content. The width is the one you chose (kept in width), never read back from the window: on
    // screens with fractional scaling (125%, 150%) the window can come back a pixel off, and feeding that in again made it
    // grow a little with every fit. A pixel of difference is not worth another resize.
    if (Math.abs(b.height - height) > 1) apply({ x: b.x, y: b.y, width, height });
  }
  const edgeDragged = () => { if (on && !collapsed() && !applying && !win().isMinimized()) width = win().getBounds().width; }; // you dragged an edge
  return { on: () => on, set: (v) => { on = v; }, bounds, fullBounds, apply, fit, edgeDragged };
}

// win(): the overlay window. settings(): the saved settings (the object can be replaced, so it is asked each time).
// screen: Electron's screen. defaultBounds: the full window's size and place when none is saved.
// refreshTray(): the tray menu changed, if there is a tray. buildTray(): make or remake it.
// timers / now: setInterval, clearInterval and Date.now.
function createOverlay({ win, settings, saveSettings, screen, defaultBounds, refreshTray = () => {}, buildTray = () => {}, timers = { setInterval, clearInterval }, now = () => Date.now() }) {
  let collapsed = false, collapseKind = 'orb';
  const mini = () => MINI[collapseKind] || MINI.orb;
  const ORB_BOUNDS = (x, y) => ({ x: Math.round(x), y: Math.round(y), width: mini().w, height: mini().h });
  const clampTo = (x, y, w, h) => clampToScreen(screen, x, y, w, h);
  const size = createCompactSizer({ win, settings, screen, clamp: clampTo, defaultBounds, collapsed: () => collapsed });
  const click = createClickThrough({ win, screen, timers, buildTray, collapsed: () => collapsed });
  const orbDrag = createOrbDrag({ win, screen, timers, now, collapsed: () => collapsed, pinned: () => settings().orbPin, orbBounds: ORB_BOUNDS, clamp: clampTo, size: mini });
  const dragEnd = () => orbDrag.end(), setClickThrough = (on) => click.set(on);

  function setCompact(on) {
    if (!win() || win().isDestroyed()) return;
    if (collapsed) setCollapsed(false);
    if (on === size.on()) return;
    if (on) settings().bounds = win().getBounds(); else settings().compactBounds = win().getBounds();
    size.set(on);
    size.apply(on ? size.bounds() : size.fullBounds());
    settings().compact = on; saveSettings();
    sendState();
    refreshTray();
  }

  // ── collapse to a small draggable icon ────────────────────────────────────
  // corner: the icon goes to the top-left of the screen it is on (unless it is pinned somewhere), instead of where the window was
  const cornerOf = (b) => { const wa = screen.getDisplayNearestPoint({ x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }).workArea; return { x: wa.x + 8, y: wa.y + 8 }; };
  function setCollapsed(on, kind, corner) {
    if (!win() || win().isDestroyed()) return;
    if (on === collapsed) { if (on && corner && !settings().orbPin) { const p = cornerOf(win().getBounds()); win().setBounds(ORB_BOUNDS(p.x, p.y)); } return; } // (already the icon: only moved)
    if (on) collapseKind = MINI[kind] ? kind : 'orb';
    dragEnd();
    if (on) {
      if (click.on()) setClickThrough(false);
      const from = win().getBounds();
      if (size.on()) settings().compactBounds = from; else settings().bounds = from;
      collapsed = true;
      // pinned orb → its fixed spot; otherwise → the overlay's top-left corner
      const target = settings().orbPin || (corner ? cornerOf(from) : { x: from.x, y: from.y });
      const p = clampTo(target.x, target.y, mini().w, mini().h);
      win().setResizable(false);
      win().setMinimumSize(mini().w, mini().h); win().setMaximumSize(mini().w, mini().h); // the collapsed form can never grow
      win().setBounds(ORB_BOUNDS(p.x, p.y));
    } else {
      collapsed = false;
      const n = size.on() ? size.bounds() : settings().bounds || defaultBounds;
      // the overlay opens with its top-left corner where the orb is
      const [bx, by] = win().getPosition(), p = clampTo(bx, by, n.width, n.height);
      win().setResizable(true);
      size.apply({ x: p.x, y: p.y, width: n.width, height: n.height });
    }
    settings().collapsed = collapsed; settings().collapseKind = collapseKind; saveSettings();
    sendState();
    refreshTray();
  }
  function sendState() { if (win() && !win().isDestroyed()) { win().webContents.send('collapsed', { on: collapsed, kind: collapseKind, compact: size.on() }); win().webContents.send('orb-pinned', !!settings().orbPin); } }
  function setOrbPinned(on) {
    if (on) { const [x, y] = win().getPosition(); settings().orbPin = { x, y }; } else delete settings().orbPin;
    saveSettings(); sendState(); refreshTray();
  }

  // ── what the window's events lead to ───────────────────────────────────────
  // the window was moved or resized (main.js waits a moment first, since moving fires many events): remember where it is
  function rememberBounds() {
    if (win().isDestroyed() || win().isMinimized()) return; // a minimised window reports a position off screen
    const s = settings();
    if (collapsed) { const [x, y] = win().getPosition(); s.bubble = { x, y }; } else if (size.on()) s.compactBounds = win().getBounds(); else s.bounds = win().getBounds();
    saveSettings();
  }
  function resized() {
    size.edgeDragged();
    if (collapsed && !win().isMinimized()) { const b = win().getBounds(); if (b.width !== mini().w || b.height !== mini().h) win().setBounds(ORB_BOUNDS(b.x, b.y)); } // the icon stays its size
  }
  // the page has loaded: go back to the form it was left in
  function restore() {
    const s = settings();
    if (s.compact) setCompact(true);
    if (s.collapsed) setCollapsed(true, s.collapseKind);
    sendState();
  }

  return {
    setCollapsed, setCompact, fitCompact: size.fit, setOrbPinned, dragStart: orbDrag.start, dragEnd, setClickThrough, stopHotZone: click.stop,
    setHotRect: click.setHotRect,
    rememberBounds, resized, restore, sendState,
    state: () => ({ on: collapsed, kind: collapseKind, compact: size.on() }),
    collapsed: () => collapsed, compact: size.on, clickThrough: click.on,
  };
}

module.exports = { createOverlay, MINI };
