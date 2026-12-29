'use strict';
// Backup and restore: one file with what the page remembers (characters, progress, times, portfolio, price history...) and the settings that
// make sense on another PC. The trade site sign-in is kept elsewhere, by the browser, and is never part of it.
//
// createBackup({ fs, settings, version, saveDialog, openDialog, now }) → { save(storage), open() }
const APP = 'poe2-trailguide', FORMAT = 1, MAX_BYTES = 100e6;

const isText = (v) => typeof v === 'string';
const isBool = (v) => typeof v === 'boolean';
const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const allText = (v) => isPlain(v) && Object.values(v).every(isText);

// the settings that travel, and what each may be. What belongs to this PC (where the game log is, where the windows were left) stays out.
const SETTINGS = {
  league: isText, leaguePinned: isBool, tradeLeague: isText,
  ninjaBase: (v) => isText(v) && v.startsWith('https://'),
  opacity: Number.isFinite, hotkeys: allText,
  alerts: (v) => Array.isArray(v) && v.every((a) => isPlain(a) && isPlain(a.query)),
  alertMinutes: Number.isFinite, alertSound: isBool,
  tradeInApp: isBool, ninjaInApp: isBool, pcCloseOnBlur: isBool, pcRemember: isBool, gemDirect: isBool,
};
const portable = (settings) => Object.fromEntries(Object.entries(SETTINGS).filter(([k, ok]) => ok(settings[k])).map(([k]) => [k, settings[k]]));

// what goes in the file. `alerts` is always there, so restoring a backup made without any removes the ones added since
function make(settings, storage, version, made) {
  return { app: APP, format: FORMAT, version, made, settings: { alerts: [], ...portable(settings) }, storage };
}

// the text of a file -> { ok: true, made, settings, storage }, or { ok: false, error } with words for the person
function read(text) {
  const not = { ok: false, error: 'That file is not a Trailguide backup.' };
  let b; try { b = JSON.parse(text); } catch { return not; }
  if (!isPlain(b) || b.app !== APP) return not;
  if (b.format !== FORMAT) return { ok: false, error: 'This backup was made by a newer version of the app. Update the app, then restore it.' };
  if (!allText(b.storage)) return not;
  return { ok: true, made: b.made, settings: portable(isPlain(b.settings) ? b.settings : {}), storage: b.storage };
}

function createBackup({ fs, settings, version, saveDialog, openDialog, now = () => new Date() }) {
  const filters = [{ name: 'Trailguide backup', extensions: ['json'] }];

  async function save(storage) {
    const made = now().toISOString();
    const r = await saveDialog({ title: 'Save a backup', defaultPath: `trailguide-backup-${made.slice(0, 10)}.json`, filters });
    if (r.canceled || !r.filePath) return { ok: false };
    try { fs.writeFileSync(r.filePath, JSON.stringify(make(settings(), storage, version, made))); } catch (e) { return { ok: false, error: e.message }; }
    return { ok: true, path: r.filePath };
  }

  async function open() {
    const r = await openDialog({ title: 'Choose a backup', filters, properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return { ok: false };
    try {
      if (fs.statSync(r.filePaths[0]).size > MAX_BYTES) return { ok: false, error: 'That file is too large to be a backup.' };
      return read(fs.readFileSync(r.filePaths[0], 'utf8'));
    } catch (e) { return { ok: false, error: e.message }; }
  }

  return { save, open };
}

module.exports = { createBackup, make, read };
