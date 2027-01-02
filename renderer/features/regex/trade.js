// The Waystones page's marks as a search on the trade site: mods marked − are left out, mods marked + are required, a picked minimum
// (drop chance, pack size…) is a minimum on the site's own filter. Pure: the trade site's stat list comes in, a query goes out.
import { OUT } from './picks.js';

// the page's "At least" groups → the trade site's Endgame filters
const MINIMUMS = {
  'Waystone drop chance': 'map_bonus', 'Item rarity': 'map_iir', 'Pack size': 'map_packsize',
  'Monster rarity': 'map_rare_monsters', 'Monster effectiveness': 'map_magic_monsters', 'Revives left': 'map_revives',
};
// The most filters the site takes from someone who is not logged in (found by asking it: 12 mods pass, 14 are refused; a picked minimum or Corrupted counts
// as one like a mod does). Logged in it takes more.
export const FREE_FILTERS = 12;
// marked, but not something the site can search: no filter for it
const NOT_SEARCHABLE = ['Slower cooldowns', 'Delirious'];

// how many of the site's filters what is marked on the Waystones page uses: a line of a mod each (a mod of two lines is two), a minimum, Corrupted
export function filterCount(groups, sel) {
  let n = 0;
  groups.forEach((g, gi) => g.options.forEach((o, oi) => {
    if (!sel[gi + ':' + oi]) return;
    if (g.use === 'min') n += MINIMUMS[g.name] ? 1 : 0;
    else if (g.use === 'avoid' && !NOT_SEARCHABLE.includes(o.label)) n += g.name === 'State' ? 1 : String(o.text || '').split('\n').filter(Boolean).length;
  }));
  return n;
}

// what the site keeps when it says "too complex" and a search has to lose mods: the ones you require, then the red ones, then the amber ones, then the rest
const RANK = { want: 0, bad: 1, warn: 2 };

// explicit: the trade site's explicit stats ([{ id, text }]). limit: at most that many mods in the search (the site refuses a search with too many).
// Returns { query, left, asked, total }: left is what the site cannot search or what did not fit (said to the user); total is how many mods
// the search would hold without a limit.
export function tradeQuery(groups, sel, explicit, limit = Infinity) {
  const ids = new Map((explicit || []).map((e) => [e.text, e.id]));
  const mods = [], left = [], unsent = [], minimums = {}, misc = {}; // unsent: the keys of the buttons ("group:option") that are marked but not in the search
  groups.forEach((g, gi) => g.options.forEach((o, oi) => {
    const key = gi + ':' + oi, state = sel[key];
    if (!state) return;
    if (g.use === 'min') {
      const field = MINIMUMS[g.name], value = parseInt(o.label, 10);
      if (field && value) minimums[field] = { min: value }; else { left.push(g.name + ' ' + o.label); unsent.push(key); }
      return;
    }
    if (g.use !== 'avoid') return;
    if (g.name === 'State') { // Corrupted is a filter of the site; Delirious has none
      if (o.label === 'Corrupted') misc.corrupted = { option: state === OUT ? 'false' : 'true' }; else { left.push(o.label); unsent.push(key); }
      return;
    }
    const found = String(o.text || '').split('\n').map((line) => ids.get(line)).filter(Boolean);
    if (!found.length) { left.push(o.label); unsent.push(key); return; }
    const out = state === OUT;
    mods.push({ label: o.label, key, out, ids: found, rank: out ? (RANK[o.tone] ?? 3) : RANK.want });
  }));
  if ((sel.custom || '').trim() || (sel.excl || '').trim()) left.push('your own terms');
  const ranked = mods.map((m, i) => ({ ...m, i })).sort((a, b) => a.rank - b.rank || a.i - b.i);
  const count = (list) => list.reduce((n, m) => n + m.ids.length, 0);
  const total = count(ranked);
  const kept = [];
  let used = 0;
  for (const m of ranked) {
    if (used + m.ids.length > limit) { left.push(m.label + ' (too many for the site)'); unsent.push(m.key); continue; }
    kept.push(m); used += m.ids.length;
  }
  const filters = (out) => kept.filter((m) => m.out === out).flatMap((m) => m.ids.map((id) => ({ id, disabled: false })));
  const stats = [{ type: 'and', filters: filters(false) }, ...(filters(true).length ? [{ type: 'not', filters: filters(true) }] : [])];
  const site = { type_filters: { filters: { category: { option: 'map.waystone' } } } };
  if (Object.keys(minimums).length) site.map_filters = { filters: minimums };
  if (Object.keys(misc).length) site.misc_filters = { filters: misc };
  const asked = mods.length + Object.keys(minimums).length + Object.keys(misc).length;
  return { query: { query: { status: { option: 'securable' }, stats, filters: site }, sort: { price: 'asc' } }, left, unsent, asked, total };
}

// The site refuses a search with too many mods ("Query is too complex", less so when not logged in, and it does not say how many it takes).
// Asks with them all; when refused, finds by halving how many fit (the ones that matter most stay: see RANK). build(n) is a tradeQuery with
// limit n, ask(query) the search ({ ok, error, … }). Returns { found: { answer, built } | null, error }; at most `tries` searches are made.
export async function fitSearch(total, build, ask, tries = 6) {
  let lo = 0, hi = total, n = total, found = null, error = '';
  for (let i = 0; i < tries; i++) {
    const built = build(n), answer = await ask(built.query);
    if (answer.ok) { found = { answer, built }; lo = n; } else if (/too complex/i.test(answer.error || '')) { hi = n - 1; error = answer.error; } else return { found, error: answer.error };
    if (lo >= hi) break;
    n = Math.ceil((lo + hi) / 2);
  }
  return { found, error };
}
