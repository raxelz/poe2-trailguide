// The currency everything is shown in. These take the market state `s` (the Prices object: { primaryId, rates, unitId, nm, unit }) and give answers;
// they change nothing. A price is kept in Divine; it is converted when shown.
// the currency everything is shown in: the one picked at the top (Divine, Exalted, Chaos), else poe.ninja's own (Divine)
export function rateOf(s, id) { return id === s.primaryId ? 1 : (s.rates && s.rates[id]) || (id === 'mirror' ? mirrorRate(s) : 0); }
// poe.ninja gives the rates of Exalted and Chaos only: a Mirror of Kalandra is worth what its own price in the currency list says
function mirrorRate(s) { const row = s.refRows && s.refRows.mirror, d = row && row.v > 0 ? divOf(s, row.v) : 0; return d > 0 ? 1 / d : 0; }
export function uid(s) { return s.unitId && rateOf(s, s.unitId) ? s.unitId : s.primaryId; }
export function uname(s) { return s.nm[uid(s)] || (uid(s) === s.primaryId ? s.unit : uid(s)); }
export function units(s) { return [s.primaryId, ...Object.keys(s.rates || {}), 'mirror'].filter((id, i, a) => id && rateOf(s, id) && a.indexOf(id) === i); }
export function val(s, v) { return v * (rateOf(s, uid(s)) || 1); }
export function divOf(s, v) { // a price in Divine, whatever unit poe.ninja uses
  if (s.primaryId === 'divine') return v;
  const k = s.rates && s.rates.divine; return k ? v * k : v;
}
