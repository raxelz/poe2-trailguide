'use strict';
// The saved settings: what a setting is when nothing is saved, reading settings.json, writing it back, and changing it.
// Everything it touches is handed in, so it runs on its own in tests with a fake disk.

const DEFAULTS = {
  logPath: '',
  league: '',
  ninjaBase: 'https://poe.ninja/poe2/api/economy', // swap for your own proxy later
  opacity: 0.94,
  bounds: { width: 480, height: 760 },
  hotkeys: { priceCheck: 'Control+Shift+C', portfolio: 'Control+Shift+Z', timerPause: 'Control+Shift+P', timerFinish: '', timerSplit: '', timerReset: '', economy: 'Control+Shift+E', toggle: 'Control+Shift+Space', clickThrough: 'Control+Shift+X', compact: 'Control+Shift+Down', next: 'Control+Shift+Right', prev: 'Control+Shift+Left', hud: 'Control+Shift+H', hudEdit: 'Control+Shift+L', waystoneCheck: 'Control+Shift+W' },
  hud: { on: false, widgets: {} }, // the on-screen layer (main/hud.js): is it on, and where each widget is
};

// file(): where settings.json is. defaults: what a setting is when nothing is saved.
// The settings object is the one place the whole app reads from: get() always returns the current one, and update() replaces it,
// so ask get() each time instead of keeping the object.
function createSettings({ fs, path, file, defaults = DEFAULTS }) {
  // (until load() is called these are the defaults, so asking early gets an answer instead of an error)
  let current = JSON.parse(JSON.stringify(defaults));

  // read the file; anything missing is filled from the defaults, and a missing or unreadable file means all defaults
  function load() {
    try {
      const s = JSON.parse(fs.readFileSync(file(), 'utf8'));
      current = { ...defaults, ...s, hotkeys: { ...defaults.hotkeys, ...(s.hotkeys || {}) }, ...(defaults.hud ? { hud: { ...defaults.hud, ...(s.hud || {}) } } : {}) };
    } catch { current = JSON.parse(JSON.stringify(defaults)); }
    return current;
  }

  // write the current settings (a failure is logged, never thrown: a setting that cannot be saved must not stop the app)
  function save() {
    try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(current, null, 2)); } catch (e) { console.error(e); }
  }

  // the page changed some settings: they replace the ones with the same name, and are saved
  function update(patch) {
    current = { ...current, ...patch };
    save();
    return current;
  }

  return { get: () => current, load, save, update };
}

module.exports = { createSettings, DEFAULTS };
