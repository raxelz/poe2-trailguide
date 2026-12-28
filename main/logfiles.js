// Where Client.txt is. Several PoE2 installs can exist (Steam libraries on different drives, standalone): the app looks in the usual
// places (drives C to H on Windows; the Steam libraries and the like on Linux and macOS, see main/platform.js) and uses the Client.txt the game wrote most recently.
//
// createLogFinder({ fs, now }) → { find(), autodetect(), choose(current) }
//   find()          every Client.txt that exists, newest first: [{ p, t }]
//   autodetect()    the newest one's path, or ''
//   choose(current) at startup: should the saved log path (current) be swapped for a newer install's log? Gives
//                   { path, switchedFrom } to switch (switchedFrom is the old path, or null if there was none), or null to keep what is saved.
//                   It switches when nothing is saved, or when the saved log is more than an hour older than the newest one AND was last
//                   written more than a day ago (a character on another install, not a second window).
const nodeFs = require('fs');
const { unixLogPaths } = require('./platform.js');

const HOUR = 60 * 60 * 1000, DAY = 24 * HOUR;

function candidateLogPaths({ platform = process.platform, home, fs } = {}) {
  if (platform !== 'win32') return unixLogPaths({ platform, home, fs });
  const out = [];
  for (const d of 'CDEFGH') {
    for (const p of [
      'Program Files (x86)/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Program Files/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Games/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Games/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Steam Library/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Program Files/Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Games/Path of Exile 2/logs/Client.txt'
    ]) out.push(d + ':/' + p);
  }
  return out;
}

function createLogFinder({ fs = nodeFs, now = () => Date.now(), platform = process.platform, home } = {}) {
  // several PoE2 installs can exist (Steam libraries on different drives, standalone):
  // use the Client.txt the game wrote most recently
  function find() {
    return candidateLogPaths({ platform, home, fs }).map((p) => { try { const st = fs.statSync(p); return st.isFile() ? { p, t: st.mtimeMs } : null; } catch { return null; } })
      .filter(Boolean).sort((a, b) => b.t - a.t);
  }
  function autodetect() { return find()[0]?.p || ''; }

  function choose(current) {
    const logs = find(), saved = logs.find((l) => l.p.toLowerCase() === (current || '').replace(/\\/g, '/').toLowerCase());
    let savedT = saved?.t; if (current && !saved) { try { savedT = fs.statSync(current).mtimeMs; } catch { savedT = 0; } }
    if (logs[0] && (!current || (logs[0].t - (savedT || 0) > HOUR && now() - (savedT || 0) > DAY))) {
      return { path: logs[0].p, switchedFrom: current && current !== logs[0].p ? current : null };
    }
    return null;
  }

  return { find, autodetect, choose };
}

module.exports = { createLogFinder, candidateLogPaths };
