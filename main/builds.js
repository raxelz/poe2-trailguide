// The game's build planner: <Documents>\My Games\Path of Exile 2\BuildPlanner\*.build, which build each character has picked, importing a build file
// into that folder, and build files that land in the Downloads folder.
//
// createBuilds({ fs, path, os, dataDir, documentsDir, downloadsDir, gameDirs = () => [], now, send }) → { read(), importGiven(given, pick), recentDownloads(), watchDownloads() }
//   dataDir()/documentsDir()/downloadsDir()   the folders (the app's data, Documents, Downloads), looked up when needed
//   send(type, data)   tells the page (build-found: a build file just arrived in Downloads)
//   pick()             asks the person for a file (the open dialog): the path, or nothing
// importBuildFile and looksLikeBuild are pure and are exported on their own.
const nodeFs = require('fs');
const nodePath = require('path');
const nodeOs = require('os');

// import a build file (.build, as Maxroll and Mobalytics export it) into the game's BuildPlanner folder, where the game and this app both read it.
// Pure on purpose (the folders and the file system come in as arguments), so it can be tried without the app.
const looksLikeBuild = (j) => !!(j && typeof j === 'object' && !Array.isArray(j) && (Array.isArray(j.skills) || Array.isArray(j.inventory_slots) || Array.isArray(j.passives)) && (j.ascendancy || j.name));
function importBuildFile(roots, fileName, text, fs, path) {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (text.length > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: 'That is not a build file: it could not be read.' }; }
  if (!looksLikeBuild(j)) return { ok: false, error: 'That does not look like a Path of Exile 2 build file (no skills, gear or passives in it).' };
  const dir = roots.find((d) => fs.existsSync(path.join(d, 'BuildPlanner')) || fs.existsSync(d));
  if (!dir) return { ok: false, error: 'The game\u2019s folder was not found (Documents\\My Games\\Path of Exile 2). Start the game once, then try again.' };
  const planner = path.join(dir, 'BuildPlanner');
  const stem = (String(fileName || '').replace(/^.*[\\/]/, '').replace(/\.(build|json)$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || String(j.name || 'Imported build').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'Imported build').slice(0, 80);
  const safe = (s) => (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s) ? 'Build ' + s : s).replace(/[. ]+$/, '') || 'Imported build'; // Windows does not allow these names
  fs.mkdirSync(planner, { recursive: true });
  for (let n = 1; n < 100; n++) {
    const file = n === 1 ? safe(stem) : safe(stem) + ' (' + n + ')', p = path.join(planner, file + '.build');
    if (fs.existsSync(p)) { let same = false; try { same = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '') === text; } catch {} if (same) return { ok: true, file, name: String(j.name || file).slice(0, 120), existed: true }; continue; }
    fs.writeFileSync(p, text, 'utf8');
    return { ok: true, file, name: String(j.name || file).slice(0, 120) };
  }
  return { ok: false, error: 'Too many builds with this name already.' };
}

// What a build's item and gem names turn into, from data/item-art.json (name -> picture path, base item -> level needed, gem id -> name and picture)
function createItemInfo({ fs, path, dataDir }) {
  // the picture of an item named in a build (data/item-art.json: name -> picture path), or '' when the name is not known
  const GENERIC_GEAR = new Set(['ring', 'belt', 'amulet', 'helm', 'helmet', 'gloves', 'boots', 'body armour', 'weapon', 'shield', 'bow', 'staff', 'wand', 'quiver', 'focus', 'flask', 'charm', 'jewel']);
  let itemArt = null;
  function artFor(name, unique) {
    if (!itemArt) { try { itemArt = JSON.parse(fs.readFileSync(path.join(dataDir(), 'item-art.json'), 'utf8')); } catch { itemArt = { bases: {}, uniques: {} }; } }
    const n = String(name || '').toLowerCase().trim(); if (!n || GENERIC_GEAR.has(n)) return ''; // a bare "Ring" or "Boots" says nothing about which one
    let p = (unique && itemArt.uniques[n]) || itemArt.bases[n] || itemArt.uniques[n];
    if (!p) { let best = ''; for (const k in itemArt.bases) if (k.length > best.length && k.length >= 8 && n.includes(k)) best = k; if (best) p = itemArt.bases[best]; } // "Keen Greatsword of the Whale": its base type
    return p ? 'https://cdn.poe2db.tw/image/Art/2DItems/' + p.split('/').map(encodeURIComponent).join('/') + '.webp' : '';
  }
  // the level a base item needs (data/item-art.json "req"), found like its picture: by its name, or the base type inside a longer name
  function reqFor(name) {
    artFor('', false);
    const n = String(name || '').toLowerCase().trim(), r = itemArt.req || {};
    if (!n || GENERIC_GEAR.has(n)) return 0;
    if (r[n]) return r[n];
    let best = ''; for (const k in r) if (k.length > best.length && k.length >= 8 && n.includes(k)) best = k;
    return best ? r[best] : 0;
  }
  // a skill or support gem named in a build ("Metadata/Items/Gems/SupportGemBrutalityTwo"): its name and picture
  function gemOf(id) {
    artFor('', false); // loads the data
    const k = String(id || '').split('/').pop().toLowerCase(), g = (itemArt.gems || {})[k];
    const name = g ? g[0] : String(id || '').split('/').pop().replace(/^(?:Unique)?(?:SkillGem|SupportGem)/, '').replace(/([a-z])([A-Z])/g, '$1 $2').slice(0, 60);
    return { name, art: g ? 'https://cdn.poe2db.tw/image/Art/2DItems/' + g[1].split('/').map(encodeURIComponent).join('/') + '.webp' : '' };
  }
  return { artFor, reqFor, gemOf };
}

// the lines under an item's name in a build ("1. +140 to maximum Life"): what the build's author wants on it
function modsOf(t) { return String(t || '').split(/\r?\n/).slice(1).map((l) => l.replace(/^\s*\d+\.?\s*/, '').trim().slice(0, 120)).filter(Boolean).slice(0, 12); }

function createBuilds({ fs = nodeFs, path = nodePath, os = nodeOs, dataDir, documentsDir, downloadsDir, gameDirs = () => [], now = () => Date.now(), send = () => {} }) {
  // where the game keeps its files (the folder in Documents, which OneDrive sometimes moves)
  const buildRoots = () => [path.join(documentsDir(), 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'OneDrive', 'Documents', 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'Documents', 'My Games', 'Path of Exile 2'), ...gameDirs()];

  // The game's build planner: <Documents>\\My Games\\Path of Exile 2\\BuildPlanner\\*.build (JSON, made by the game or imported from a guide site),
  // and which build each character has picked: poe2_production_Config.ini, "active_builds=[{"character":…,"path":"file:…x.build"}]".
  // Everything in a .build file is somebody else's text: the renderer escapes it.
  const { artFor, reqFor, gemOf } = createItemInfo({ fs, path, dataDir });

  // Gives the rest of the main process a turn between one build file and the next (many builds with long gear lists add up to tens of milliseconds).
  async function readBuilds() {
    const roots = buildRoots();
    const dir = roots.find((d) => fs.existsSync(path.join(d, 'BuildPlanner')) || fs.existsSync(path.join(d, 'poe2_production_Config.ini')));
    if (!dir) return { dir: '', builds: [], active: [] };
    const builds = [];
    try {
      for (const f of fs.readdirSync(path.join(dir, 'BuildPlanner'))) {
        if (!/\.build$/i.test(f)) continue;
        await new Promise((r) => setImmediate(r));
        try {
          const p = path.join(dir, 'BuildPlanner', f), st = fs.statSync(p);
          if (st.size > 2e6) continue;
          const j = JSON.parse(fs.readFileSync(p, 'utf8'));
          const gear = (Array.isArray(j.inventory_slots) ? j.inventory_slots : []).map((x) => { const item = (String(x.additional_text || '').split('\n')[0] || String(x.unique_name || '')).slice(0, 80); return ({ slot: String(x.inventory_id || ''), item, art: artFor(item, !!x.unique_name), req: reqFor(item), mods: modsOf(x.additional_text), from: +(x.level_interval || [])[0] || 0, to: +(x.level_interval || [])[1] || 100 }); });
          const skills = (Array.isArray(j.skills) ? j.skills : []).slice(0, 40).map((x) => ({ ...gemOf(x.id), from: +(x.level_interval || [])[0] || 0, to: +(x.level_interval || [])[1] || 100, supports: (Array.isArray(x.support_skills) ? x.support_skills : []).slice(0, 12).map((y) => gemOf(y.id)) }));
          builds.push({ file: f.replace(/\.build$/i, ''), name: String(j.name || f.replace(/\.build$/i, '')).trim().slice(0, 120), author: String(j.author || '').slice(0, 60), link: /^https:\/\//.test(j.link || '') ? j.link : '', asc: String(j.ascendancy || '').slice(0, 40), passives: Array.isArray(j.passives) ? j.passives.length : 0, gear, skills, time: st.mtimeMs });
        } catch {}
      }
    } catch {}
    let active = [];
    try {
      const m = /^active_builds=(.*)$/m.exec(fs.readFileSync(path.join(dir, 'poe2_production_Config.ini'), 'utf8'));
      if (m) active = JSON.parse(m[1].trim()).map((a) => ({ character: String(a.character || ''), file: decodeURIComponent(path.posix.basename(String(a.path || '').replace(/\\/g, '/'))).replace(/\.build$/i, '') })).filter((a) => a.character);
    } catch {}
    builds.sort((a, b) => b.time - a.time);
    return { dir, builds, active };
  }

  // build files that land in the Downloads folder (Mobalytics' "Download Build File", for example): listed in the Build card, and announced when one arrives
  function peekBuild(p) {
    try {
      const st = fs.statSync(p); if (!st.isFile() || st.size > 2e6) return null;
      const j = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); if (!looksLikeBuild(j)) return null;
      return { file: path.basename(p), name: String(j.name || path.basename(p, '.build')).slice(0, 120), asc: String(j.ascendancy || '').slice(0, 40), time: st.mtimeMs };
    } catch { return null; }
  }

  async function importGiven(given, pick) {
    try {
      let name, text;
      if (given && typeof given.text === 'string') { name = String(given.name || ''); text = given.text; }
      else if (given && typeof given.download === 'string') { // a file in the Downloads folder, by its name only
        const f = path.basename(given.download); if (!/\.build$/i.test(f)) return { ok: false, error: 'That is not a build file.' };
        const p = path.join(downloadsDir(), f); if (fs.statSync(p).size > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
        name = f; text = fs.readFileSync(p, 'utf8');
      } else {
        const p = await pick(); // the path the person chose, or nothing
        if (!p) return { ok: false, canceled: true };
        if (fs.statSync(p).size > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
        name = path.basename(p); text = fs.readFileSync(p, 'utf8');
      }
      return importBuildFile(buildRoots(), name, text, fs, path);
    } catch (e) { return { ok: false, error: String(e.message || e) }; }
  }

  function recentDownloads() {
    try {
      const dir = downloadsDir(), out = [];
      for (const f of fs.readdirSync(dir)) { if (!/\.build$/i.test(f)) continue; const b = peekBuild(path.join(dir, f)); if (b && now() - b.time < 14 * 864e5) out.push(b); }
      return out.sort((a, b) => b.time - a.time).slice(0, 5);
    } catch { return []; }
  }

  function watchDownloads() {
    const dir = downloadsDir(), timers = {}, told = new Set();
    try {
      const w = fs.watch(dir, (_e, name) => {
        if (!name || !/\.build$/i.test(name)) return; // a browser writes a temporary name first and renames it when the download is done
        clearTimeout(timers[name]);
        timers[name] = setTimeout(() => {
          const b = peekBuild(path.join(dir, name)), key = b && b.file + b.time;
          if (b && now() - b.time < 60000 && !told.has(key)) { told.add(key); send('build-found', b); }
        }, 1200);
      });
      w.on('error', () => {});
    } catch {}
  }

  return { read: readBuilds, importGiven, recentDownloads, watchDownloads };
}

module.exports = { createBuilds, importBuildFile, looksLikeBuild };
