'use strict';
// What differs between Windows, Linux and macOS outside the windows themselves: where Steam and the game keep their files, the key
// press that copies the hovered item, and the icon files. Everything it touches is handed in, so it runs on its own in tests.
const nodeFs = require('fs'), nodePath = require('path'), nodeOs = require('os'), { execFile: nodeExecFile } = require('child_process');

const APP_ID = '2694490'; // Path of Exile 2 on Steam
const GAME = 'steamapps/common/Path of Exile 2';

// every Steam library of this user (Linux: native, Flatpak and Snap Steam; macOS), as listed in libraryfolders.vdf
function steamLibraries({ platform, home, fs = nodeFs, path = nodePath.posix }) {
  const roots = platform === 'darwin'
    ? [path.join(home, 'Library/Application Support/Steam')]
    : ['.local/share/Steam', '.steam/steam', '.steam/root', '.var/app/com.valvesoftware.Steam/.local/share/Steam', 'snap/steam/common/.local/share/Steam'].map((r) => path.join(home, r));
  const libs = new Set(platform === 'darwin' ? ['/Users/Shared/SteamLibrary'] : []);
  const real = (p) => { try { return fs.realpathSync(p); } catch { return p; } }; // ~/.steam/steam is usually a link to the first one
  for (const root of roots) {
    libs.add(real(root));
    try {
      for (const m of fs.readFileSync(path.join(root, 'steamapps/libraryfolders.vdf'), 'utf8').matchAll(/"path"\s+"(\/[^"]*)"/g)) libs.add(real(m[1]));
    } catch { /* no Steam there */ }
  }
  return [...libs];
}

// CrossOver runs the Windows game on macOS inside a "bottle"
function crossOverDrives({ home, fs = nodeFs, path = nodePath.posix }) {
  const bottles = path.join(home, 'Library/Application Support/CrossOver/Bottles');
  try { return fs.readdirSync(bottles).map((b) => path.join(bottles, b, 'drive_c')); } catch { return []; }
}

// where Client.txt can be on Linux and macOS (the Windows places are in main/logfiles.js)
function unixLogPaths({ platform, home = nodeOs.homedir(), fs = nodeFs, path = nodePath.posix }) {
  const dirs = steamLibraries({ platform, home, fs, path }).map((l) => path.join(l, GAME));
  if (platform === 'darwin') {
    dirs.push(path.join(home, 'Library/Application Support/Path of Exile 2'), path.join(home, 'Library/Caches/com.GGG.PathOfExile2'));
    for (const drive of crossOverDrives({ home, fs, path })) {
      dirs.push(path.join(drive, 'Program Files (x86)/Steam', GAME), path.join(drive, 'Program Files (x86)/Grinding Gear Games/Path of Exile 2'));
    }
  }
  const names = platform === 'darwin' ? ['logs', 'Logs', 'Cache/Logs'] : ['logs'];
  return dirs.flatMap((d) => names.map((n) => path.join(d, n, 'Client.txt')));
}

// the game's own folder ("My Games/Path of Exile 2", with BuildPlanner in it) on Linux and macOS. On Linux it is inside Steam's Proton folder.
function unixGameDirs({ platform, home = nodeOs.homedir(), fs = nodeFs, path = nodePath.posix }) {
  if (platform === 'win32') return [];
  const mine = 'My Games/Path of Exile 2';
  if (platform === 'darwin') {
    return [path.join(home, 'Library/Application Support/Path of Exile 2'),
      ...crossOverDrives({ home, fs, path }).map((d) => path.join(d, 'users/crossover/Documents', mine))];
  }
  return steamLibraries({ platform, home, fs, path }).map((l) => path.join(l, 'steamapps/compatdata', APP_ID, 'pfx/drive_c/users/steamuser/Documents', mine));
}

// The ways to press "copy" over the game on Linux and macOS, tried in turn until one puts an item on the clipboard
// (Windows uses PowerShell, in pricecheck.js). The game under Proton is an X11 window, so xdotool reaches it; ydotool works without X.
const mac = (mod) => ['osascript', ['-e', `tell application "System Events" to keystroke "c" using {${mod} down}`]];
const COPY = {
  linux: [['xdotool', ['key', '--clearmodifiers', 'ctrl+c']], ['ydotool', ['key', '29:1', '46:1', '46:0', '29:0']]],
  darwin: [mac('control'), mac('command')],
};
const copyKeys = (platform, execFile = nodeExecFile) => (COPY[platform] || []).map(([cmd, args]) => () => new Promise((done) => {
  execFile(cmd, args, { timeout: 2000 }, (err, _out, stderr) => done(err ? { ok: false, error: `${cmd}: ${String(stderr || err.message).trim()}` } : { ok: true }));
}));

// press copy with each way in turn until an item shows up (waitForItem), and then round again: on Linux the app has the keyboard for as
// long as its hotkey is held, so a copy pressed at once never reaches the game.
async function copyUntilFound(keys, waitForItem, rounds = 3) {
  const errors = [];
  for (let round = 0; round < rounds; round++) {
    errors.length = 0;
    for (const press of keys) {
      const r = await press();
      if (!r.ok) { errors.push(r.error); continue; }
      const text = await waitForItem();
      if (text) return { text, errors };
    }
    if (errors.length === keys.length) break; // nothing here can press a key
  }
  return { text: null, errors };
}

// what to tell the person when the key could not be pressed or nothing was copied
function copyHint(platform, errors) {
  const failed = errors.length > 0;
  if (platform === 'linux' && failed) return 'Price check needs xdotool (or ydotool with ydotoold running) to press Ctrl+C';
  if (platform === 'darwin' && failed) return 'Allow PoE2 Trailguide in System Settings → Privacy & Security → Accessibility, then try again';
  return 'No item under the mouse — hover an item in the game and press the price-check key';
}

// Windows reads .ico; Linux and macOS need a picture file
const iconFile = (platform) => (platform === 'win32' ? 'icon.ico' : 'icon.png');
const trayIconFile = (platform) => (platform === 'darwin' ? 'icon-tray.png' : iconFile(platform));

module.exports = { steamLibraries, unixLogPaths, unixGameDirs, copyKeys, copyUntilFound, copyHint, iconFile, trayIconFile };
