// Which log line belongs to which route step. The rules are plain functions: the ones that need what the player has done and where they are
// take the Campaign state as their first argument `s` ({ flat, cur, done, hint, dismissed, visited, zoneIds, alias, replaying, the step indexes, … }
// and its methods maxReach() and earned()), and change nothing in it.

// English only: spoken log lines ("Speaker: text") that show a step was probably done, e.g. a boss's after-the-kill line.
// We only suggest it (pulsing tick); the player confirms by ticking.
export function sayNorm(s) { return String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); }

export function plain(s) { return String(s).replace(/\{\w+:([^}]+)\}/g, '$1'); }

// "+10% to [Resistances|Cold Resistance]" and "+10% Cold Resistance" both become "+10% cold resistance"
export function recvKey(s) { return sayNorm(String(s).replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1').replace(/^(\+?\d+%?) to /, '$1 ')); }

// a log time ("2026/12/09 23:43:48") as ms; 0 when unknown
export function ts(time) { return Date.parse(String(time || '').replace(/\//g, '-').replace(' ', 'T')) || 0; }

// Called many thousands of times when the log is replayed at start-up, always with the same few hundred names: each name is worked out once.
const NORMED = new Map();
export function rawNorm(n) {
  const key = String(n);
  let r = NORMED.get(key);
  if (r === undefined) {
    r = key.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*—.*$/, '').replace(/^the\s+/, '').replace(/[^a-z0-9' ]/g, '').trim();
    if (NORMED.size > 5000) NORMED.clear(); // names come from the route and the log's zone names: far fewer than this
    NORMED.set(key, r);
  }
  return r;
}

// a zone's name as the route knows it: an area listed under "also" in route.json is the zone it belongs to
export function norm(s, n) { const r = rawNorm(n); return s.alias[r] || r; }

// the game logs permanent rewards ("You have received 2 Passive Skill Points."); route.json says which step each belongs to
// where a log line happened: its zone and the act(s) that zone belongs to. No zone given = where you are now.
export function logCtx(s, zoneName) {
  if (zoneName == null) { const z = s.flat[s.cur]; return { zone: norm(s, z?.name || ''), acts: new Set(z ? [z.act] : []) }; }
  // while the log is replayed at start-up the same few dozen zone names come up thousands of times: each is worked out once (the route does not change meanwhile)
  const memo = s.replaying ? (s.ctxMemo ||= new Map()) : null;
  let c = memo && memo.get(zoneName);
  if (!c) {
    const n = norm(s, zoneName);
    c = { zone: n, acts: new Set(s.flat.filter((z) => norm(s, z.name) === n).map((z) => z.act)) };
    if (memo) memo.set(zoneName, c);
  }
  return c;
}

// a step can be suggested only while the player has not decided about it (ticked it, or dismissed the suggestion)
export function open(s, id) { return !s.done[id] && !s.hint[id] && !s.dismissed[id]; }

// when a step was unticked / its suggestion dismissed (ms); saves from older versions held a plain true, i.e. "a while ago"
export function dtime(s, id) { const v = s.dismissed[id]; return typeof v === 'number' ? v : v ? 1 : 0; }

export function didFirst(s, h) { return !h.after || h.after.every((id) => s.done[id] || s.hint[id]); }

// Have you been in the zone this step belongs to? A zone the route uses twice (Ziggurat Encampment, Infested Barrens,
// Kingsmarch) shares one name in the log, so its later stop only counts once you have really got that far.
export function ownZoneReached(s, id) {
  const gi = s.flat.findIndex((z) => z.id === id);
  if (gi < 0) return true;
  const twice = (s.zoneIds[norm(s, s.flat[gi].name)] || []).length > 1;
  // while replaying the log, where you are NOW says nothing about the older line being looked at
  return (s.visited['z:' + id] || (!s.replaying && s.cur === gi)) && (!twice || (s.maxReach() >= gi && s.earned(gi)));
}

export function matchReward(s, text, zoneName, time, now) {
  const key = recvKey(text), c = logCtx(s, zoneName), t = ts(time) || now;
  // a step that only has the older "suggestion" state can still be ticked; one you ticked, unticked or dismissed cannot
  return s.recvIdx.find((h) => c.acts.has(h.act) && h.key === key && (!h.zone || h.zone === c.zone) && !s.done[h.id] && (!s.dismissed[h.id] || t > dtime(s, h.id))); // a reward received AFTER you unticked the step ticks it again
}

export function matchSay(s, who, text, zoneName) {
  const w = sayNorm(who), t = sayNorm(text), c = logCtx(s, zoneName);
  // one line can belong to several steps (Lachlann's "It's open!" means both Key Pieces were handed in)
  const hits = s.sayIdx.filter((h) => c.acts.has(h.act) && h.who === w && t.startsWith(h.say) && !s.done[h.id] && !s.dismissed[h.id]);
  return hits.length ? hits : s.talkIdx.filter((h) => c.acts.has(h.act) && h.who === w && h.zone === c.zone && open(s, h.id) && h.after.every((id) => s.done[id]) && (!h.own || s.visited['z:' + h.own]) // an errand is only listened for once you have been to the zone it follows from
    && (!h.via || s.visited['z:' + h.via] || (!s.replaying && s.cur === h.stop)));
}

// the log says you entered a zone: tick the "Enter X" steps for it (or suggest them when more steps follow)
export function matchEnter(s, zoneName) {
  const c = logCtx(s, zoneName);
  // a place the route has no stop of its own for (The Temple of Chaos) is in no act: its name is enough
  return s.enterIdx.filter((h) => h.zone === c.zone && (!c.acts.size || c.acts.has(h.act)) &&!s.done[h.id] && !s.dismissed[h.id] && (!h.from || ownZoneReached(s, h.from)) // only after you were in the step's own zone
    && didFirst(s, h));
}

// steps whose zone you visited before entering the one named in their "reached" log entry
export function matchReached(s, zoneName) { return s.reachIdx.filter((h) => h.to === norm(s, zoneName) && s.visited['z:' + h.from] && !s.done[h.id] && !s.dismissed[h.id]); }

export function matchArea(s, areaId) { return s.areaIdx.filter((h) => (h.whole ? String(areaId) === h.area : String(areaId).startsWith(h.area)) && !s.done[h.id] && !s.dismissed[h.id]); }
