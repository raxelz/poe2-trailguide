'use strict';
// The data files (route, mods, vendor, item pictures...): a copy in the user's own data folder wins over the one shipped with the app,
// which lets you update the route for a new patch. Also the hover-card list (item-info.json): when an item turns up that the shipped list
// does not know (a new league) it is downloaded once and kept in the user's data folder. Everything it touches is handed in, so it runs
// on its own in tests with a fake disk and a fake network.

const MONTH = 30 * 24 * 60 * 60 * 1000;

// fs, path: node's. userDir(): the user's data folder (<userData>/data). bundledDir(): the one shipped with the app.
// iteminfo(): the module that turns the game data into the hover-card list ({ compact, SOURCE, AUGMENTS }), loaded only when it is needed.
// version: this app's, for the user agent. fetch: the network. now: Date.now.
function createDataFiles({ fs, path, userDir, bundledDir, iteminfo, version, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  // data/<name>.json: the user's copy first, then the shipped one; null when there is none or it is not readable JSON
  function get(name) {
    if (!/^[a-z-]+$/.test(name)) return null; // letters and dashes only (item-art), so a name cannot point outside the folder
    for (const dir of [userDir(), bundledDir()]) {
      try { return JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8')); } catch {}
    }
    return null;
  }

  // the user's data folder, made if it is not there yet (for the "open the data folder" button)
  function folder() {
    const d = userDir();
    fs.mkdirSync(d, { recursive: true });
    return d;
  }

  // a newer list shipped with an update replaces an older downloaded copy
  function dropStaleItemInfo() {
    try {
      const mine = path.join(userDir(), 'item-info.json');
      if (fs.statSync(mine).mtimeMs < fs.statSync(path.join(bundledDir(), 'item-info.json')).mtimeMs) fs.unlinkSync(mine);
    } catch {}
  }

  // Download the game data and keep the hover-card list made from it. It asks at most once a month, so nothing is fetched while you hover.
  // Answers true when a new list was saved.
  async function refreshItemInfo() {
    const dir = userDir(), stamp = path.join(dir, 'item-info.at');
    try { if (now() - Number(fs.readFileSync(stamp, 'utf8')) < MONTH) return false; } catch {}
    try {
      fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(stamp, String(now())); // marked first, so a failed try is not repeated until next month
      const { compact, SOURCE, AUGMENTS } = iteminfo();
      const headers = { 'User-Agent': `PoE2Trailguide/${version}` };
      const res = await fetch(SOURCE, { headers });
      if (!res.ok) return false;
      let aug = null; try { const ar = await fetch(AUGMENTS, { headers }); if (ar.ok) aug = await ar.json(); } catch {} // without it the cards just lack the socket effects
      const out = compact(await res.json(), aug);
      if (Object.keys(out).length < 200) return false; // not the list we expected
      fs.writeFileSync(path.join(dir, 'item-info.json'), JSON.stringify(out));
      return true;
    } catch { return false; }
  }

  return { get, folder, dropStaleItemInfo, refreshItemInfo };
}

module.exports = { createDataFiles };
