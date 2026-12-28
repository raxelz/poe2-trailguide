// The Market's own price history. poe.ninja sends 7 days with every price, so the app writes down every price it sees, once a day, and a change over 14 days, a month or
// the season can be worked out from what it has saved. Nothing here touches the page or the disk: it takes the saved history in and gives plain data out.
//
// A history (one per league) is { k: ['id|name', …], d: { [day]: { [index into k]: price in Divine } } }, a day being the days since 1970. It is kept small on purpose: a price
// is stored to 4 significant digits and an item's name only once.

const DAY = 864e5, KEEP_DAYS = 400; // (a season is about 90 days; 400 is more than any league lasts)

export const emptyHistory = () => ({ k: [], d: {} });
export const dayOf = (ms) => Math.floor(ms / DAY);
export const keyOf = (r) => r.id + '|' + r.name;

// what came out of a saved file: a history, or an empty one when it is not
export function revive(x) {
  return x && Array.isArray(x.k) && x.d && typeof x.d === 'object' ? x : emptyHistory();
}

const indexes = new WeakMap(); // history → Map(key → index); not saved, built when first needed
function index(h) {
  let m = indexes.get(h);
  if (!m || m.size !== h.k.length) { m = new Map(h.k.map((k, i) => [k, i])); indexes.set(h, m); }
  return m;
}

// Write down the prices of some rows (a row is { id, name, v: the price in Divine }) for a day. A second go at the same day replaces that day's price.
export function record(h, rows, day) {
  const m = index(h), cur = h.d[day] || (h.d[day] = {});
  for (const r of rows) {
    if (!(r.v > 0) || !Number.isFinite(r.v)) continue;
    const k = keyOf(r); let i = m.get(k);
    if (i === undefined) { i = h.k.length; h.k.push(k); m.set(k, i); }
    cur[i] = +r.v.toPrecision(4);
  }
  for (const d of Object.keys(h.d)) if (+d < day - KEEP_DAYS) delete h.d[d];
  return h;
}

// how many days there are prices for
export const daysSaved = (h) => Object.keys(h.d).length;

// The change of one item over the last `days` days, from the saved prices: { ch: the change in % from the first price there is, data: the % at each day from then on (null where
// there is no price), span: the days from the first price to the last }, or null when there are not two prices to compare.
// unitKey: the currency the change is wanted in (its key), or none for Divine; each day's price is then divided by that currency's price on the same day.
export function look(h, key, unitKey, days, nowDay) {
  const m = index(h), i = m.get(key), u = unitKey ? m.get(unitKey) : null;
  if (i === undefined || (unitKey && u === undefined)) return null;
  const vals = [], span = Math.min(Math.max(1, Math.floor(+days || 7)), KEEP_DAYS);
  for (let d = nowDay - span; d <= nowDay; d++) {
    const row = h.d[d]; let v = row ? row[i] : undefined;
    if (v != null && unitKey) { const uv = row[u]; v = uv > 0 ? v / uv : undefined; }
    vals.push(v != null && Number.isFinite(v) ? v : null);
  }
  const first = vals.findIndex((v) => v != null);
  if (first < 0) return null;
  const cut = vals.slice(first), p0 = cut[0];
  if (cut.filter((v) => v != null).length < 2) return null;
  const data = cut.map((v) => (v == null ? null : (v / p0 - 1) * 100));
  let last = null, lastAt = 0;
  data.forEach((x, j) => { if (x != null) { last = x; lastAt = j; } });
  return { ch: last, data, span: lastAt };
}
