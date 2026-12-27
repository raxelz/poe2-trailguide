// poe.ninja, asked politely. Every answer is kept for 24 hours (and on disk, so it survives a restart): the app refreshes a price list at most once a day,
// asks the server "has it changed?" first (ETag), sends one request at a time per address, and the manual refresh buttons may go to the server at most every 15 minutes.
//
// createNinjaCache({ file, base, version, fetch, now, later, fs }) → { get(rel, force) }
//   file()   where the answers are kept on disk (looked up when needed, because the folder is only known once the app is ready)
//   base()   the address the price lists live under (a setting)
//   fetch, now, later, fs   what to ask the network, the clock, the timer and the disk: the real ones unless a test hands in others
const nodeFs = require('fs');
const path = require('path');

const TTL = 24 * 60 * 60 * 1000, FORCE_MIN = 15 * 60 * 1000, KEEP = 7 * 24 * 60 * 60 * 1000, SAVE_AFTER = 3000, MAX_ENTRIES = 500; // (500: the portfolio needs the history of every position it holds, about 4 KB each, next to the price lists; a cap of 80 pushed them out as fast as they came in, and every opening fetched them again)

// keep a cache small: drop entries older than maxAge and cap the count (oldest first)
function prune(map, max = 40, maxAge = 2 * 60 * 60 * 1000, now = Date.now()) {
  for (const [k, v] of map) if (now - v.at > maxAge) map.delete(k);
  while (map.size > max) map.delete(map.keys().next().value);
}

function createNinjaCache({
  file, base, version,
  fetch = (...a) => globalThis.fetch(...a), // looked up when called, so a test can swap globalThis.fetch after this is made
  now = () => Date.now(),
  later = (fn, ms) => setTimeout(fn, ms),
  fs = nodeFs,
}) {
  const cache = new Map(); // url -> { at, etag, data }
  const pending = new Map(); // url -> the request in flight
  let loaded = false, saveTimer = null;

  function load() {
    if (loaded) return; loaded = true;
    try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(file(), 'utf8')))) if (v && v.data && now() - v.at < KEEP) cache.set(k, v); } catch {}
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = later(() => { try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(Object.fromEntries(cache))); } catch {} }, SAVE_AFTER);
  }

  async function ask(url, hit) {
    const headers = { 'User-Agent': `PoE2Trailguide/${version}`, Accept: 'application/json' };
    if (hit && hit.etag) headers['If-None-Match'] = hit.etag;
    try {
      const res = await fetch(url, { headers });
      if (res.status === 304 && hit) { hit.at = now(); save(); return { ok: true, data: hit.data, cached: true, at: hit.at }; }
      if (!res.ok) return hit ? { ok: true, data: hit.data, cached: true, stale: true, at: hit.at } : { ok: false, error: `poe.ninja HTTP ${res.status}` };
      const data = await res.json();
      cache.delete(url); cache.set(url, { at: now(), etag: res.headers.get('etag'), data }); prune(cache, MAX_ENTRIES, KEEP, now()); save();
      return { ok: true, data, at: now() };
    } catch (e) {
      if (hit) return { ok: true, data: hit.data, cached: true, stale: true, at: hit.at };
      return { ok: false, error: String(e.message || e) };
    }
  }

  async function get(rel, force) {
    load();
    const url = base().replace(/\/$/, '') + rel;
    const hit = cache.get(url), age = hit ? now() - hit.at : Infinity;
    if (hit && age < (force ? FORCE_MIN : TTL)) return { ok: true, data: hit.data, cached: true, at: hit.at };
    if (pending.has(url)) return pending.get(url);
    const p = ask(url, hit).finally(() => pending.delete(url));
    pending.set(url, p);
    return p;
  }

  return { get };
}

module.exports = { createNinjaCache, prune, TTL, FORCE_MIN, KEEP, MAX_ENTRIES };
