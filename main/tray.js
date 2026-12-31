'use strict';
// The tray icon and its menu. The menu reflects the overlay's state, so it is made again whenever that changes.
// Everything it touches is handed in, so it runs on its own in tests with a fake `Tray` and `Menu`.

// Tray, Menu: Electron's. icon: the icon file. settings(): the saved settings (hotkeys and the pinned icon).
// overlay: main/overlay.js (its state and what the menu does to it). hud: main/hud.js (the on-screen layer). actions: { toggle(), economy(), quit() }
function createTray({ Tray, Menu, icon, settings, overlay, hud = null, actions }) {
  let tray = null;
  const refresh = () => { if (tray) build(); }; // the menu is made again when something it shows changed, but only if there is a tray yet
  function build() {
    if (!tray) { tray = new Tray(icon); tray.setToolTip('PoE2 Trailguide'); tray.on('click', () => actions.toggle()); }
    const s = settings();
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show / Hide  (' + s.hotkeys.toggle + ')', click: () => actions.toggle() },
      { label: overlay.collapsed() ? 'Expand overlay' : 'Collapse to icon', click: () => overlay.setCollapsed(!overlay.collapsed()) },
      { label: 'Compact mode  (' + s.hotkeys.compact + ')', type: 'checkbox', checked: overlay.compact(), click: () => overlay.setCompact(!overlay.compact()) },
      { label: 'Pin icon in place', type: 'checkbox', checked: !!s.orbPin, enabled: overlay.collapsed() || !!s.orbPin, click: () => overlay.setOrbPinned(!settings().orbPin) },
      { label: 'Economy tracker  (' + s.hotkeys.economy + ')', click: () => actions.economy() },
      { label: 'Click-through', type: 'checkbox', checked: overlay.clickThrough(), click: () => overlay.setClickThrough(!overlay.clickThrough()) },
      ...(hud ? [
        { label: 'On-screen widgets  (' + s.hotkeys.hud + ')', type: 'checkbox', checked: hud.status().on, click: () => { hud.toggle(); refresh(); } },
        { label: 'Arrange the widgets  (' + s.hotkeys.hudEdit + ')', click: () => { hud.toggleEdit(); refresh(); } },
      ] : []),
      { type: 'separator' },
      { label: 'Quit', click: () => actions.quit() },
    ]));
  }
  return {
    build,
    // the menu is made again when something it shows changed, but only if there is a tray yet
    refresh,
    // the tooltip when a newer version is found; nothing if there is no tray yet
    setToolTip: (text) => { if (tray) tray.setToolTip(text); },
  };
}

module.exports = { createTray };
