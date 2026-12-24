// poe.ninja gives the week's change in the currency an item trades most against (an Arcanist's Etcher in Exalted Orbs, say), not in Divine.
// These work out the change in the unit that is shown, from the market state `s` (the Prices object: { primaryId, refRows, … }). They change nothing.
import { uid } from './rates.js';

// the week's change in the chosen unit: an item's change in Divine, divided by that unit's own change in Divine (1 + a) / (1 + b)
export function adjustChange(s, r) {
  const p = adjustBase(s, r), u = uid(s), U = u !== s.primaryId ? s.refRows[u] : null;
  if (!U) return p;
  if (r.id === u) return { ch: 0, data: (p.data || []).map(() => 0) };
  const ud = adjustBase(s, U).data;
  if (!ud || !p.data || ud.length !== p.data.length || !ud.length) return p;
  const data = p.data.map((x, i) => (x == null || ud[i] == null || 1 + ud[i] / 100 <= 0 ? null : ((1 + x / 100) / (1 + ud[i] / 100) - 1) * 100));
  const last = data[data.length - 1];
  return { ch: last == null ? p.ch : last, data };
}
export function adjustBase(s, r, depth = 0) {
  const ref = r.mvc && r.mvc !== s.primaryId && depth < 3 ? s.refRows[r.mvc] : null;
  if (!ref || ref === r) return { ch: r.chRaw, data: r.sparkRaw };
  const rd = adjustBase(s, ref, depth + 1).data;
  if (!rd || !r.sparkRaw || rd.length !== r.sparkRaw.length || !rd.length) return { ch: r.chRaw, data: r.sparkRaw };
  const data = r.sparkRaw.map((p, i) => (p == null || rd[i] == null ? null : ((1 + p / 100) * (1 + rd[i] / 100) - 1) * 100));
  const last = data[data.length - 1];
  return { ch: last == null ? r.chRaw : last, data };
}
