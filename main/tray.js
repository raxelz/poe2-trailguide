'use strict';
// The tray icon and its menu. The menu reflects the overlay's state, so it is made again whenever that changes.
// Everything it touches is handed in, so it runs on its own in tests with a fake `Tray` and `Menu`.

// Tray, Menu: Electron's. icon: the icon file. settings(): the saved settings (hotkeys and the pinned icon).
// overlay: main/overlay.js (its state and what the menu does to it). actions: { toggle(), economy(), quit() }
function createTray({ Tray, Menu, icon, settings, overlay, actions }) {
  let tray = null;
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
      { type: 'separator' },
      { label: 'Quit', click: () => actions.quit() },
    ]));
  }
  return {
    build,
    // the menu is made again when something it shows changed, but only if there is a tray yet
    refresh: () => { if (tray) build(); },
    // the tooltip when a newer version is found; nothing if there is no tray yet
    setToolTip: (text) => { if (tray) tray.setToolTip(text); },
  };
}

module.exports = { createTray };
