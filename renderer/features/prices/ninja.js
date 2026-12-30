// poe.ninja: what to ask for and how to read the answer. Nothing here fetches or touches the page: it takes the answer in and gives plain data out.

// the address of one list (kind "ex" is the currency exchange, anything else is an item list)
export function overviewUrl(kind, t, league) {
  const base = kind === 'ex' ? '/exchange/current/overview' : '/stash/current/item/overview';
  return `${base}?league=${encodeURIComponent(league)}&type=${encodeURIComponent(t)}`;
}

// The answer for one list → { nm: id → name, icons: [[id, image]…], info: the unit and rates poe.ninja measures in (or null), rows }.
// img: a picture address → the one the app loads; label: a list type → its readable name; adj: a row → { ch, data }, the week's change in the shown unit.
export function parseOverview(kind, t, d, { img, label, adj }) {
  // poe.ninja lists item names/icons in d.items (and the reference currencies in core.items)
  const core = d.core || {}, all = [...(core.items || []), ...(d.items || [])], names = new Map(all.map((i) => [i.id, i]));
  const nm = {}, icons = [];
  for (const it of all) nm[it.id] = it.name;
  for (const it of all) if (it.image) icons.push([it.id, it.image]);
  const info = core.primary ? { unit: names.get(core.primary)?.name || core.primary, primaryId: core.primary, secondaryId: core.secondary, unit2: core.secondary ? names.get(core.secondary)?.name || core.secondary : '', rate2: core.rates?.[core.secondary] || 0, rates: core.rates || {} } : null;
  const rows = (d.lines || []).map((l) => {
    const ci = names.get(l.id) || {}, sp = l.sparkline || l.sparkLine || {};
    return { cat: label(t), id: l.id, name: l.name || ci.name || l.id, sub: l.baseType || label(t), icon: img(l.icon || ci.image), v: l.primaryValue ?? l.divineValue ?? 0,
      chRaw: sp.totalChange, sparkRaw: Array.isArray(sp.data) ? sp.data : [], get ch() { return adj(this).ch; }, get spark() { return adj(this).data; }, n: l.listingCount, vol: l.volumePrimaryValue || 0, mvc: l.maxVolumeCurrency, mvr: l.maxVolumeRate, det: ci.detailsId, ty: kind === 'ex' ? t : '' };
  });
  return { nm, icons, info, rows };
}

// The answer for one item's history → its price series, one per currency it trades against: [{ id, pts: [{ t, v, vol }] }], oldest first.
export function parseHistory(data) {
  return (data.pairs || []).map((p) => ({ id: p.id, pts: (p.history || []).map((h) => ({ t: Date.parse(h.timestamp), v: h.rate, vol: h.volumePrimaryValue || 0 })).filter((x) => x.t > 0 && x.v > 0).sort((a, b) => a.t - b.t) })).filter((p) => p.pts.length);
}

// A cheap currency whose price comes from a thin Divine market: poe.ninja prices an item from the pair it trades most in, and for something worth a fraction of a Divine that
// can be a handful of items sold in one trade (7 Regal Shards, a day: 33 Exalted each, when they trade for under 1 Exalted). Such a row is checked against the Exalted market.
export const isThin = (r, rates) => !!r.det && r.ty === 'Currency' && r.mvc === 'divine' && r.v > 0 && r.v < 0.5 && r.vol / r.v < 40 && rates?.exalted > 0;

// The price (in Divine) to use for a thin row instead of its own, from the answer for its details: the middle one of the last 7 daily prices in Exalted, over the Exalted per Divine.
// Only a price that is far lower (5 times and more) replaces it: a thin Divine market is never right by being too low. null: keep the row as it is.
export function steadyPrice(row, data, rates) {
  const ex = parseHistory(data).find((p) => p.id === 'exalted'), recent = ex ? ex.pts.slice(-7).map((p) => p.v).sort((a, b) => a - b) : [];
  if (recent.length < 3 || !(rates?.exalted > 0)) return null;
  const mid = recent[Math.floor(recent.length / 2)] / rates.exalted;
  return mid > 0 && mid < row.v / 5 ? mid : null;
}

// Look at the thin rows (at most 8, one answer each, which the app keeps for a day) and put the steadier price in. ask: a row → the answer for its details, or null.
// Its week of change is poe.ninja's for the thin market, so it goes too: nothing is better than a change that is not true.
export async function steadyRows(rows, rates, ask) {
  for (const r of rows.filter((x) => isThin(x, rates)).slice(0, 8)) {
    let data = null; try { data = await ask(r); } catch {}
    const v = data ? steadyPrice(r, data, rates) : null;
    if (v) { r.v = v; r.chRaw = null; r.sparkRaw = []; r.steady = true; }
  }
  return rows;
}

// the price series in the unit you chose (falls back to the currency it trades most against)
export function seriesFor(h, wantId) {
  return h.find((p) => p.id === wantId) || h.slice().sort((a, b) => b.pts.length - a.pts.length || b.pts.reduce((x, y) => x + y.vol, 0) - a.pts.reduce((x, y) => x + y.vol, 0))[0] || null;
}
