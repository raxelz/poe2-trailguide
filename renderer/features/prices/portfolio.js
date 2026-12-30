// The Market's portfolio: the things you hold, kept with how many, and valued with poe.ninja's prices. Nothing here touches the page or the
// network: the item text of the game comes in, plain data goes out. prices.js keeps the list, draws it, and says where the prices come from.
//
// An entry: { id ("p1", "p2"…), name, base, rarity, cls, qty, text, at }.
//   text   the item as the game copied it (the last time it was added), so the price check can look at it
// A price row is a row of the Market (see ninja.js): { id, name, icon, v (the price in Divine), ch (the 7-day change in %), n (listings) }.

const MAX_ENTRIES = 300, MAX_QTY = 1e9;
const clean = (s) => String(s).replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').trim(); // "[Resistances|Cold Resistance]" -> "Cold Resistance"
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export const keyOf = (name, base) => norm(name) + '|' + norm(base);

// The kind of a position (poe.ninja's category) and a colour for it, the same everywhere so that the eye finds a kind: the ones everybody has get a hue of their own, any other gets one from its name.
const KIND_HUES = { currency: 48, omens: 285, forgemarks: 14, fragments: 200, runes: 168, essences: 322, waystones: 96, uniques: 28, abyss: 132, ritual: 350, expedition: 70, delirium: 245, breach: 262 };
export function kindHue(name) {
  const k = norm(name);
  if (Object.hasOwn(KIND_HUES, k)) return KIND_HUES[k];
  let x = 7;
  for (const c of k) x = (x * 31 + c.charCodeAt(0)) % 360;
  return x;
}
export const kindStyle = (name) => `--k:${kindHue(name)}${norm(name) === 'no price' ? ';--ks:0%' : ''}`;
export const kindOf = (l) => (l.value == null ? 'No price' : (l.row && l.row.cat) || 'Other');
// what is written under a position's name: its kind as a coloured tag (what has no price shows its base type, plain)
const kindTag = (l, h) => `<i${l.row ? ` class="kd" style="${kindStyle(l.row.cat || 'Other')}"` : ''}>${h.esc((l.row && l.row.cat) || l.entry.base || '')}</i>`;

// the rows of a table, or with `o.group` set to "kind" the rows under a header for each kind (the kind with the most worth first, what has no price last)
function groupRows(lines, o, h, rowFn, cols, meta) {
  if (o.group !== 'kind') return lines.map(rowFn).join('');
  const groups = new Map(), worth = (g) => g.reduce((a, l) => a + (l.value || 0), 0);
  for (const l of lines) { const k = kindOf(l); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(l); }
  return [...groups].sort((a, b) => (a[0] === 'No price') - (b[0] === 'No price') || worth(b[1]) - worth(a[1]))
    .map(([k, g]) => { const shut = folded(o, 'kind:' + k); return `<tr class="pfgh" data-fold="kind:${h.esc(k)}" title="${shut ? 'Show' : 'Hide'} these positions"><td colspan="${cols}">${caret(shut)}<span class="kd" style="${kindStyle(k)}">${h.esc(k)}</span><small>${meta(g)}</small></td></tr>${shut ? '' : g.map(rowFn).join('')}`; }).join('');
}
// what is folded away (the overview, the currency on hand, a kind of the grouped table): a map of what was pressed, kept with the other choices
const folded = (o, key) => !!(o.fold && o.fold[key]);
// A section with a title that folds: the caret and the title (with a short note beside it while it is folded), then its body while it is open.
const section = (o, key, title, note, body) => {
  const shut = folded(o, key);
  return `<div class="pfsec" data-fold="${key}" title="${shut ? 'Show' : 'Fold away'} the ${title.toLowerCase()}">${caret(shut)}${title}${shut ? note : ''}</div>${shut ? '' : body}`;
};
const caret = (shut) => `<b class="pfcar">${shut ? '▸' : '▾'}</b>`;
const countOf = (g) => `${g.length} ${g.length === 1 ? 'position' : 'positions'}`;

// The text PoE2 copies (Ctrl+C over an item) -> what it is and how many, or null when the text is not an item.
// A stack of currency says "Stack Size: 12/20"; anything else counts as one.
export function readItem(text) {
  const raw = String(text || '').replace(/\r/g, '');
  if (!/^(Item Class|Rarity):/m.test(raw)) return null;
  const secs = raw.split(/\n-{4,}\n?/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean));
  const head = secs[0] || [];
  const field = (re) => (head.find((l) => re.test(l)) || '').replace(re, '').trim();
  const names = head.filter((l) => !/^(Item Class|Rarity):/.test(l)).map(clean).filter(Boolean);
  let stack = 0;
  for (const sec of secs.slice(1)) for (const l of sec) { const m = l.match(/^Stack Size: ([\d,.\s]+)\//); if (m) stack = +m[1].replace(/\D/g, '') || 0; }
  if (!names.length) return null;
  return { name: names[0], base: names.length > 1 ? names[1] : '', rarity: field(/^Rarity:\s*/), cls: field(/^Item Class:\s*/), qty: stack > 0 ? stack : 1, stackable: stack > 0 };
}

// the id of a new entry: one more than the highest there is (ids only have to differ inside the list)
const nextId = (list) => 'p' + (1 + list.reduce((m, e) => Math.max(m, parseInt(String(e.id).slice(1), 10) || 0), 0));

// Put an item into the list. The same thing again (same name and base) is the one that is there: with `replace` its count becomes the count of the item (what the game
// copied is what you have, so pressing the key on a stack says how many there are; text that does not give a stack size, as the game's for a Cryptic Key, leaves the count
// you set as it is), otherwise the count is added to it. Anything new goes on top.
// → { list (a new one), entry, added (how much the count went up, or down), merged (it was there already) }
export function add(list, item, { now, text, replace = false }) {
  const newest = list.reduce((a, e) => (!a || e.at > a.at ? e : a), null);
  const at = Math.max(now, newest ? newest.at + 1 : 0); // every add is later than the one before, even within the same millisecond
  const key = keyOf(item.name, item.base), i = list.findIndex((e) => keyOf(e.name, e.base) === key);
  if (i >= 0) {
    const had = list[i], entry = { ...had, qty: Math.min(MAX_QTY, replace ? (item.stackable ? item.qty : had.qty) : had.qty + item.qty), at, text: text || had.text };
    return { list: list.map((e, k) => (k === i ? entry : e)), entry, added: entry.qty - had.qty, merged: true };
  }
  const entry = { id: nextId(list), name: item.name, base: item.base, rarity: item.rarity, cls: item.cls, qty: Math.min(MAX_QTY, item.qty), text: text || '', at };
  return { list: [entry, ...list].slice(0, MAX_ENTRIES), entry, added: item.qty, merged: false };
}

// a count typed in by hand: a whole number from 1 up; zero (or less) takes the entry out; an empty box or text that is not a number changes nothing
export function setQty(list, id, qty) {
  const n = String(qty).trim() === '' ? NaN : Math.floor(Number(qty));
  if (!Number.isFinite(n)) return list;
  if (n <= 0) return remove(list, id);
  return list.map((e) => (e.id === id ? { ...e, qty: Math.min(MAX_QTY, n) } : e));
}
export const remove = (list, id) => list.filter((e) => e.id !== id);

// what one costs now, in Divine, from the price index (null: no price)
export function priceFor(index, name) { const r = index.get(norm(name)); return r && r.v > 0 ? r.v : null; }
// The activity: what was added, changed or removed, newest first. ev: { t, kind ("add" | "count" | "remove"), name, qty (how many more, or fewer), total (how many now), price (each, in Divine, or null) }
export const note = (log, ev, cap = 200) => [ev, ...log].slice(0, cap);

// name -> price row, over the rows of every list. When two rows share a name, the one with more listings is the one people trade.
export function priceIndex(rows) {
  const index = new Map();
  for (const r of rows) {
    const k = norm(r.name), have = index.get(k);
    if (!have || (r.n || 0) > (have.n || 0)) index.set(k, r);
  }
  return index;
}

// each entry with its price row (or null: rares and anything poe.ninja does not list) and what the lot is worth, in Divine; the most valuable first.
// → { lines: [{ entry, row, value }], total, priced, unpriced }
export function summarize(list, index) {
  const lines = list.map((entry) => {
    const row = index.get(norm(entry.name)) || null;
    return { entry, row, value: row && Number.isFinite(row.v) ? row.v * entry.qty : null };
  });
  lines.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.entry.at - a.entry.at);
  const priced = lines.filter((l) => l.value != null);
  return { lines, total: priced.reduce((s, l) => s + l.value, 0), priced: priced.length, unpriced: lines.length - priced.length };
}

// ── the portfolio through time ──
// A price series is [{ t (ms), v (the price in Divine) }], oldest first. Nothing here knows what you held on an earlier day: the graph is what what you hold NOW
// would have been worth on each day of the range.
const DAY = 864e5;
// [id, name, short name (on the buttons)]. 1 to 7 days come out of the 7 days every price row carries; longer ones need the item's own history.
export const RANGES = [['1', '1 day', '1d'], ['2', '2 days', '2d'], ['3', '3 days', '3d'], ['4', '4 days', '4d'], ['5', '5 days', '5d'], ['6', '6 days', '6d'], ['7', '7 days', '7d'], ['14', '14 days', '14d'], ['30', '30 days', '30d'], ['all', 'Season']];
export const shortRange = (range) => range !== 'all' && +range <= 7; // a range the 7 days of every row cover
export const rangeLabel = (range) => (RANGES.find((r) => r[0] === range) || RANGES.find((r) => r[0] === '7'))[1];
export const rangeStart = (range, now) => (range === 'all' ? 0 : now - (+range || 7) * DAY); // "all" starts at the first day there is

// the price at time t: the last point at or before it (before the first point, the first one)
export function valueAt(pts, t) {
  let v = pts[0].v;
  for (const p of pts) { if (p.t > t) break; v = p.v; }
  return v;
}

// The 7 days every row of the Market carries (poe.ninja gives them as % change from the first day, `data`, the last one being today) as a price series.
// → a series, or null when the row has no usable week
// A price series in Divine, as it was worth in the unit the portfolio is shown in: the unit does not stand still either (an Exalted Orb has lost value against the Divine Orb, so
// everything else gained against it, and the Exalted Orb itself is always worth 1 Exalted Orb). Each point is divided by the unit's price at that time, at the unit's price now (`unitNow`).
export function rebase(pts, unitPts, unitNow) {
  const u = (unitPts || []).filter((p) => p.v > 0).sort((a, b) => a.t - b.t);
  if (!pts || !u.length || !(unitNow > 0)) return pts;
  const last = u.length - 1, at = (t) => {
    if (t <= u[0].t) return u[0].v;
    if (t >= u[last].t) return u[last].v;
    let i = 1; while (u[i].t < t) i++;
    return u[i - 1].v + ((u[i].v - u[i - 1].v) * (t - u[i - 1].t)) / (u[i].t - u[i - 1].t);
  };
  return pts.map((p) => ({ t: p.t, v: (p.v * unitNow) / at(p.t) }));
}

export function sparkSeries(row, data, now) {
  const d = Array.isArray(data) ? data : [], ok = (p) => p != null && Number.isFinite(p);
  let last = null;
  for (const p of d) if (ok(p)) last = p;
  if (last == null || !(row.v > 0) || 1 + last / 100 <= 0) return null;
  const base = row.v / (1 + last / 100), pts = [];
  d.forEach((p, i) => { if (ok(p)) pts.push({ t: now - (d.length - 1 - i) * DAY, v: base * (1 + p / 100) }); });
  return pts.length >= 2 ? pts : null;
}

// The value of everything through the range, one point per day there is a price for, the last one at today's prices.
// holdings: [{ qty, pts (a series, or null: no history), price (today's, in Divine) }] → { points: [{ t, v }], used (holdings with a series), missing (priced, but no series) }
export function timeline(holdings, { from, now }) {
  const have = holdings.filter((h) => h.pts && h.pts.length && h.price > 0), missing = holdings.length - have.length;
  if (!have.length) return { points: [], used: 0, missing };
  const start = Math.max(from, Math.min(...have.map((h) => h.pts[0].t))), grid = new Set([start]);
  for (const h of have) for (const p of h.pts) if (p.t > start && p.t < now) grid.add(p.t);
  const points = [...grid].sort((a, b) => a - b).map((t) => ({ t, v: have.reduce((s, h) => s + h.qty * valueAt(h.pts, t), 0) }));
  points.push({ t: now, v: have.reduce((s, h) => s + h.qty * h.price, 0) });
  return { points, used: have.length, missing };
}

// how far one price moved since `from`: { start (the price then), pct } or null
export function changeOver(pts, price, from) {
  if (!pts || !pts.length || !(price > 0)) return null;
  const start = valueAt(pts, from);
  return start > 0 ? { start, pct: (price / start - 1) * 100 } : null;
}

// first and last point, the change between them, the highest and the lowest
export function stats(points) {
  if (points.length < 2) return null;
  const first = points[0], last = points[points.length - 1];
  return { first, last, change: last.v - first.v, pct: first.v > 0 ? (last.v / first.v - 1) * 100 : null,
    high: points.reduce((a, p) => (p.v > a.v ? p : a), first), low: points.reduce((a, p) => (p.v < a.v ? p : a), first) };
}

// The holdings grouped by what kind of thing they are (the list they come from: Currency, Fragments…), the biggest first; what has no price is one group at the end.
// → [{ name, value (Divine), count, share (%) }]
export function allocation(lines, total) {
  const groups = new Map();
  for (const l of lines) {
    const name = l.value == null ? 'No price' : (l.row && l.row.cat) || 'Other', g = groups.get(name) || { name, value: 0, count: 0 };
    g.value += l.value || 0; g.count++; groups.set(name, g);
  }
  return [...groups.values()].map((g) => ({ ...g, share: total > 0 ? (g.value / total) * 100 : 0 })).sort((a, b) => (a.name === 'No price') - (b.name === 'No price') || b.value - a.value);
}

// What a summary gets for a range: for every line its `change` ({ start, pct, gain (for the whole count, in Divine) } or null), its `share` (% of the total worth), its
// its `day` (the change since a day ago, same shape as `change`), and its series (`pts` for the range,
// `full` for the whole season, when there is one); and for the whole: `points` (the value through the range), `used`, `missing`, `stats`, `best` and `worst` (the biggest gain
// and the biggest loss, if there is one), `biggest` (the largest share) and `day` (the sum of the lines').
// series: entry id → price series (or null) for the range. spark: the same for the last 7 days (for "today"). full: entry id → the whole history (or nothing).
export function annotate(summary, series, { from, now, spark = new Map(), full = new Map() }) {
  const holdings = [];
  for (const l of summary.lines) {
    annotateLine(l, summary.total, { series, spark, full, from, now });
    if (l.row && Number.isFinite(l.row.v)) holdings.push({ qty: l.entry.qty, pts: l.pts, price: l.row.v });
  }
  const tl = timeline(holdings, { from, now });
  return { ...summary, points: tl.points, used: tl.used, missing: tl.missing, stats: stats(tl.points), ...totals(summary.lines) };
}

// the figures of one line (see annotate)
function annotateLine(l, total, { series, spark, full, from, now }) {
  const row = l.row, e = l.entry, pts = row ? series.get(e.id) || null : null, sp = row ? spark.get(e.id) || null : null;
  const c = row ? changeOver(pts, row.v, from) : null, d = row ? changeOver(sp, row.v, now - DAY) : null;
  l.share = l.value != null && total > 0 ? (l.value / total) * 100 : null;
  l.change = c ? { ...c, gain: e.qty * (row.v - c.start) } : null;
  l.day = d ? { ...d, gain: e.qty * (row.v - d.start) } : null;
  l.pts = pts; l.full = row ? full.get(e.id) || null : null;
}

// what the lines add up to: the best and the worst mover, the biggest holding, and today's change of all
function totals(lines) {
  const pick = (list, better) => list.reduce((a, l) => (!a || better(l, a) ? l : a), null);
  const moved = lines.filter((l) => l.change), best = pick(moved, (l, a) => l.change.gain > a.change.gain), worst = pick(moved, (l, a) => l.change.gain < a.change.gain);
  const sum = (list, f) => list.reduce((s, l) => s + f(l), 0), withDay = lines.filter((l) => l.day);
  const dayGain = sum(withDay, (l) => l.day.gain), dayStart = sum(withDay, (l) => l.entry.qty * l.day.start);
  return { best: best && best.change.gain > 0 ? best : null, worst: worst && worst.change.gain < 0 ? worst : null, biggest: pick(lines.filter((l) => l.share != null), (l, a) => l.share > a.share),
    day: dayStart > 0 ? { gain: dayGain, pct: (dayGain / dayStart) * 100 } : null };
}

// ── sorting ──
export const SORTS = { name: (l) => l.entry.name.toLowerCase(), qty: (l) => l.entry.qty, each: (l) => (l.row ? l.row.v : null), value: (l) => l.value, share: (l) => l.share, change: (l) => (l.change ? l.change.pct : null), lost: (l) => (l.change ? -l.change.gain : null), gained: (l) => (l.change ? l.change.gain : null), gain: (l) => (l.change ? l.change.gain : null) };
// the first press on a column sorts the way that is most useful for it: names from A, numbers from the biggest
export const firstDir = (key) => (key === 'name' ? 'asc' : 'desc');
// in the Losers tab the worst change is the first press of the change column
export const lossDir = (key) => (key === 'name' || key === 'change' ? 'asc' : 'desc');
// the first press of a column in the Losers tab (the worst first) or in the Gainers tab (the best first, as everywhere)
export const moverDir = (tab, key) => (tab === 'gain' ? firstDir(key) : lossDir(key));
// A new list, by the column `key` (name, qty, each, value, share, change, lost: what the count you hold lost over the range), "asc" or "desc". What has no value in that column (no price, no change) is always last. Equal ones: the more valuable first.
export function sortLines(lines, key, dir) {
  const get = SORTS[key] || SORTS.value, sign = dir === 'asc' ? 1 : -1, none = (x) => x == null || Number.isNaN(x);
  return lines.slice().sort((a, b) => {
    const x = get(a), y = get(b);
    if (none(x) || none(y)) return none(x) && none(y) ? (b.value ?? -1) - (a.value ?? -1) : none(x) ? 1 : -1;
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return c ? c * sign : (b.value ?? -1) - (a.value ?? -1);
  });
}

// ── drawing ──
const pctText = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(Math.abs(x) < 10 ? 1 : 0) + '%';

// The small graph of a row: the price over the range as a line (green when it ended higher than it began, red when lower), without axes. '' when there is nothing to draw.
export function sparkline(pts, from, now, price, w = 52, hh = 14) {
  if (!pts || !(price > 0)) return '';
  // it starts where the change over the range starts (the last price at or before `from`, see valueAt), or the row's colour and its % would disagree
  const before = pts.filter((p) => p.t < from).pop(), s = [...(before ? [before] : []), ...pts.filter((p) => p.t >= from && p.t < now), { t: now, v: price }];
  if (s.length < 2) return '';
  const vs = s.map((p) => p.v), mn = Math.min(...vs), k = Math.max(...vs) - mn || 1;
  const line = s.map((p, i) => ((i / (s.length - 1)) * w).toFixed(1) + ',' + (hh - 1.5 - ((p.v - mn) / k) * (hh - 3)).toFixed(1)).join(' ');
  return `<svg class="pfsp" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}"><polyline points="${line}" fill="none" stroke="${s[s.length - 1].v >= s[0].v ? '#6cbf6a' : '#d2553f'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}

// The graph as SVG text. points: [{ t, v }] with v as it is shown (a price in the unit, or a % for mode "perf").
// o: { mode ("value" | "perf"), esc, fmtY(v) → axis text, tip(point, previous point) → what the point says, date(t) → the day, unit (the unit's picture, after what the point says),
//      small (the size for a position's own details) }
// The point under the pointer is told in the line above the graph (the page fills it from a point's data-tip, and puts back data-def when the pointer leaves).
export function chart(points, o) {
  const W = o.small ? 300 : 360, H = o.small ? 150 : 76, L = 40, R = L, T = 6, B = 18, w = W - L - R, h = H - T - B, perf = o.mode === 'perf';
  const vs = points.map((p) => p.v);
  let mn = Math.min(...vs), mx = Math.max(...vs);
  if (perf) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  const pad = (mx - mn) * 0.1 || Math.abs(mx) * 0.05 || 1;
  mn = perf ? mn - pad : Math.max(0, mn - pad); mx += pad;
  const X = (i) => L + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w), Y = (v) => T + h - ((v - mn) / (mx - mn)) * h, f = (n) => n.toFixed(1);
  const last = points[points.length - 1], up = perf ? last.v >= 0 : last.v >= points[0].v, col = up ? '#6cbf6a' : '#d2553f';
  const line = points.map((p, i) => f(X(i)) + ',' + f(Y(p.v))).join(' '), base = perf ? Y(0) : T + h;
  const grid = [0, 0.5, 1].map((k) => { const v = mn + (mx - mn) * k, y = Y(v); return `<line x1="${L}" x2="${W - R}" y1="${f(y)}" y2="${f(y)}" class="pg"/><text x="${L - 5}" y="${f(y + 3)}" text-anchor="end">${o.esc(o.fmtY(v))}</text><text x="${W - R + 5}" y="${f(y + 3)}">${o.esc(o.fmtY(v))}</text>`; }).join('');
  const nx = Math.min(o.small ? 3 : 5, points.length), dates = Array.from({ length: nx }, (_, k) => Math.round((k / Math.max(1, nx - 1)) * (points.length - 1))).filter((v, i, a) => a.indexOf(v) === i)
    .map((i) => `<text x="${f(X(i))}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${o.esc(o.date(points[i].t))}</text>`).join('');
  const hover = points.map((p, i) => {
    const x0 = i === 0 ? L : (X(i - 1) + X(i)) / 2, x1 = i === points.length - 1 ? W - R : (X(i) + X(i + 1)) / 2;
    return `<g class="pfh" data-tip="${o.esc(o.tip(p, points[i - 1] || null))}"><rect x="${f(x0)}" y="${T}" width="${f(Math.max(1, x1 - x0))}" height="${h}"/><line class="pfcx" x1="${f(X(i))}" x2="${f(X(i))}" y1="${T}" y2="${T + h}"/><circle cx="${f(X(i))}" cy="${f(Y(p.v))}" r="3" fill="${col}"/></g>`;
  }).join('');
  const area = `M${f(X(0))},${f(base)} L${line.replace(/ /g, ' L')} L${f(X(points.length - 1))},${f(base)} Z`;
  const def = o.esc(o.tip(last, points[points.length - 2] || null));
  return `<div class="pfrd" data-def="${def}"><span>${def}</span>${o.unit || ''}</div><svg class="pfchart" viewBox="0 0 ${W} ${H}">${grid}${perf ? `<line x1="${L}" x2="${W - R}" y1="${f(Y(0))}" y2="${f(Y(0))}" class="pz"/>` : ''}<path d="${area}" fill="${col}" opacity=".14"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>${dates}${hover}</svg>`;
}

// Tells what a point of a graph says (g: its .pfh column, text: what it says, or null when the pointer leaves): in the line above the graph, and in a small box
// over the point itself (the box is made on first use and kept, hidden, afterwards).
export function pointTip(g, text) {
  const wrap = g.closest('.pfgraph'), rd = wrap.querySelector('.pfrd');
  rd.firstElementChild.textContent = text == null ? rd.dataset.def : text;
  let tip = wrap.querySelector('.pftip');
  if (text == null) { if (tip) tip.hidden = true; return; }
  if (!tip) { tip = document.createElement('div'); tip.className = 'pftip'; wrap.appendChild(tip); }
  const unit = rd.querySelector('.pfu');
  tip.textContent = text; if (unit) tip.appendChild(unit.cloneNode()); tip.hidden = false;
  const svg = g.ownerSVGElement, box = wrap.getBoundingClientRect(), r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width, dot = g.querySelector('circle');
  const x = r.left - box.left + dot.cx.baseVal.value * k, y = r.top - box.top + dot.cy.baseVal.value * k;
  tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, x - tip.offsetWidth / 2)) + 'px';
  tip.style.top = (y - tip.offsetHeight - 9 < 0 ? y + 10 : y - tip.offsetHeight - 9) + 'px';
}

// ── drawing the portfolio ──
// The look is a brokerage app's: flat and dense, thin lines, text tabs, colour only for gain and loss. An amount is a plain number with the unit's small picture after it.
// s: an annotated summary. h: what the page lends it: esc(text), icon(row, name), money(divine value: the number with the unit's picture), pct(change), val(divine value → the shown
//    unit's number), fmt(number), date(ms), when(ms) (a day and a time), unit() (the unit's picture and name), u (the small picture that goes after an amount), uname.
// o: { key (the portfolio hotkey), loading (prices still coming), history ("loading" while the price history of a longer range is fetched, with `done`/`total`), range, mode,
//      sort: { key, dir }, tab ("pos" | "alloc" | "act" | "loss"), sel (the id of the position that is open), log (the activity), cashIds (the ids of the base currencies), now }
const signOf = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
const num = (h, v) => h.fmt(h.val(v)) + h.u; // a price as a number in the shown unit, with the unit's picture after it
const snum = (h, x) => (x < 0 ? '−' : x > 0 ? '+' : '') + num(h, Math.abs(x)); // with its sign
// The overview: what it is worth and what that changed over the range, at the left of the graph (with the value / performance switch over it).
function headHtml(s, h, o, label, wait) {
  const st = s.stats, change = st ? snum(h, st.change) : wait ? '…' : '—', pct = st && st.pct != null ? pctText(st.pct) : '', cls = st ? signOf(st.change) : '';
  const note = `<span class="n">Net worth ${num(h, s.total)}</span><span class="n ${cls}">${label} ${change} <small>${pct}</small></span>`;
  const left = s.missing && !wait && s.points.length > 1 ? `<span title="${s.missing} of ${s.used + s.missing} priced items have no history for ${label.toLowerCase()} and are left out of the graph.">${s.missing} not in the graph</span>` : ''; // (said in the overview itself: a line under it would move the page)
  const sub = [s.unpriced ? `${s.unpriced} with no price` : '', left, o.loading ? 'loading prices…' : ''].filter(Boolean).join(' · ');
  const stats = `<div class="pfstats"><div><span class="pfl" data-fold="overview" title="Fold the graph away">${caret(false)}Net worth</span><div class="pfbig">${num(h, s.total)}</div>${sub ? `<div class="pfsub">${sub}</div>` : ''}</div>
      <div><span class="pfl">Change, ${label}</span><div class="pfday ${cls}">${change} <small>${pct}</small></div></div></div>`;
  if (folded(o, 'overview')) return section(o, 'overview', 'Net worth', note, '').replace('Show the net worth', 'Show the graph'); // folded: one line
  return `<div class="pfov">${stats}<div class="pfmain">${pills('pfmode', 'data-pfm', o.mode, [['value', 'Value'], ['perf', 'Performance']])}${graphHtml(s, h, o, label, wait)}</div></div>`;
}

// the graph of the whole (or what is in its place while the history is fetched or when there is none)
function graphHtml(s, h, o, label, wait) {
  const perf = o.mode === 'perf';
  if (wait) return `<div class="muted small pfwait">Loading the price history… ${o.done || 0} of ${o.total || 0}</div>`;
  if (s.points.length < 2) return '<div class="muted small pfwait">No price history yet for what is in your portfolio (rares, and what poe.ninja does not list, have none).</div>';
  const first = s.points[0].v, pts = perf ? s.points.map((p) => ({ t: p.t, v: first > 0 ? (p.v / first - 1) * 100 : 0 })) : s.points.map((p) => ({ t: p.t, v: h.val(p.v) }));
  const dayText = (p, prev) => { const d = prev && prev.v > 0 ? (p.v / prev.v - 1) * 100 : null; return h.date(p.t) + ' · ' + (perf ? pctText(p.v) : h.fmt(p.v)) + (d != null ? ` (${pctText(d)} on the point before)` : ''); };
  return `<div class="pfgraph">${chart(pts, { mode: o.mode, esc: h.esc, date: h.date, fmtY: (v) => (perf ? pctText(v) : h.fmt(v)), tip: dayText, unit: perf ? '' : h.u })}</div>`;
}

// the graph of one position over the range (its price now is the last point); a note when there is nothing to draw
function itemGraph(l, h, o, from) {
  const none = '<div class="muted small pfwait">No price history for this item.</div>', perf = o.mode === 'perf';
  if (!l.row || !l.pts) return none;
  const series = [...l.pts.filter((p) => p.t >= from && p.t < o.now), { t: o.now, v: l.row.v }], first = series[0].v;
  if (series.length < 2) return none;
  const pts = perf ? series.map((p) => ({ t: p.t, v: first > 0 ? (p.v / first - 1) * 100 : 0 })) : series.map((p) => ({ t: p.t, v: h.val(p.v) }));
  const tip = (p) => h.date(p.t) + ' · ' + (perf ? pctText(p.v) : h.fmt(p.v));
  return `<div class="pfgraph">${chart(pts, { mode: o.mode, esc: h.esc, date: h.date, fmtY: (v) => (perf ? pctText(v) : h.fmt(v)), tip, small: true, unit: perf ? '' : h.u })}</div>`;
}

// one position opened under the table: its graph on the left, its figures on the right
function detailHtml(l, h, o, label, from) {
  const e = l.entry, row = l.row, c = l.change;
  const kv = (k, v, cls = '') => `<tr><td>${k}</td><td class="${cls}">${v}</td></tr>`;
  const hl = (pts) => (pts && pts.length > 1 ? `${h.fmt(h.val(Math.min(...pts.map((p) => p.v))))} – ${num(h, Math.max(...pts.map((p) => p.v)))}` : '—');
  const cut = l.pts ? l.pts.filter((p) => p.t >= from) : [];
  const qtyIn = `<input class="pfq" type="number" min="0" step="1" value="${e.qty}" title="How many. 0 takes it out of the portfolio.">`;
  const head = `<div class="pfdh">${row ? h.icon(row, e.name) : ''}<b>${h.esc(e.name)}</b>${e.base && e.base !== e.name ? ` <span class="muted small">${h.esc(e.base)}</span>` : ''}${row && row.cat ? ` <span class="muted small">${h.esc(row.cat)}</span>` : ''}<button class="pfb pfx" title="Take it out of the portfolio">Remove</button></div>`;
  const body = row
    ? `<div class="pfdg">${itemGraph(l, h, o, from)}</div><table class="pfkv"><tbody>${kv('Last', num(h, row.v))}${kv('Count', qtyIn)}${kv('Worth', num(h, l.value))}
        ${kv('Today', l.day ? pctText(l.day.pct) : '—', l.day ? signOf(l.day.pct) : '')}${kv(label, c ? pctText(c.pct) : '—', c ? signOf(c.pct) : '')}
        ${kv('Share', l.share != null ? l.share.toFixed(1) + '%' : '—')}${kv(`${label} low – high`, hl(cut))}${kv('Season low – high', hl(l.full))}</tbody></table>`
    : `<div class="pfdg muted small">poe.ninja has no price for this one (a rare, say). Use 💲 to look it up with the price check.</div><table class="pfkv"><tbody>${kv('Count', qtyIn)}</tbody></table>`;
  return `<div class="pfdet" data-id="${h.esc(e.id)}">${head}<div class="pfdb">${body}</div></div>`;
}

// the row of the table that holds the details of an open position (it sits right under its position)
export const detailRowHtml = (l, h, o) => `<tr class="pfdetrow"><td colspan="7">${detailHtml(l, h, o, rangeLabel(o.range), rangeStart(o.range, o.now))}</td></tr>`;

// the base currencies you hold (the "cash" of the game), with what they are worth together
function cashHtml(s, h, o) {
  const ids = new Set(o.cashIds || []), cash = s.lines.filter((l) => l.row && ids.has(l.row.id));
  if (!cash.length) return '';
  const total = cash.reduce((a, l) => a + l.value, 0);
  return section(o, 'cash', 'Currency on hand', `<span class="n">${num(h, total)}</span>`, `${cash.map((l) => `<div class="pfcr"><span>${h.esc(l.entry.name)}</span><span class="n">${l.entry.qty.toLocaleString()}</span><span class="n">${num(h, l.value)}</span></div>`).join('')}
    <div class="pfcr tot"><span>Total <small class="muted">${s.total > 0 ? ((total / s.total) * 100).toFixed(0) + '% of your net worth' : ''}</small></span><span></span><span class="n">${num(h, total)}</span></div>`);
}

function rowHtml(l, h, o, label, wait, from) {
  const { entry: e, row, value } = l, c = l.change;
  return `<tr data-id="${h.esc(e.id)}"${row ? ` data-tip="${h.esc(row.id + '|' + row.name)}"` : ''} class="${row ? '' : 'nop'}${o.sel === e.id ? ' sel' : ''}">
      <td class="nm"><div class="nmw">${row ? h.icon(row, e.name) : '<span class="ph"></span>'}<span><b>${h.esc(e.name)}</b>${o.group === 'kind' ? '' : kindTag(l, h)}</span></div></td>
      <td>${row ? num(h, row.v) : '<button class="pfb pfcheck" title="Look this one up with the price check">💲 look up</button>'}</td>
      <td class="ch ${c ? signOf(c.pct) : ''}" title="${c ? h.esc(`${label}: ${snum(h, c.gain)} ${h.uname} for the ${e.qty} you hold`) : ''}">${sparkline(l.pts, from, o.now, row && row.v)}${c ? pctText(c.pct) : row ? (wait ? '…' : '—') : ''}</td>
      <td class="ct">${stepper(e.qty)}</td><td class="${c ? signOf(c.gain) : ''}">${c ? snum(h, c.gain) : ''}</td>
      <td>${value != null ? num(h, value) : ''}</td>${removeCell}</tr>`;
}

// What the Losers and the Gainers tabs show: the same table as the Positions, of the positions that lost (or gained) value over the range, with one more column for how much.
const MOVERS = {
  loss: { pref: 'lsort', first: { key: 'lost', dir: 'desc' }, col: ['lost', 'Lost'], find: (s) => losers(s).lost },
  gain: { pref: 'gsort', first: { key: 'gained', dir: 'desc' }, col: ['gained', 'Gained'], find: (s) => gainers(s).gained },
};

// the table of the positions (what is redrawn alone when it is sorted): its head and its rows, the open one with its details right under it
export function tableHtml(s, h, o) {
  const mv = MOVERS[o.tab], cols = 7, sorting = (mv ? o[mv.pref] || mv.first : o.sort);
  const label = rangeLabel(o.range), wait = o.history === 'loading', shown = matching(s.lines, o.q), from = rangeStart(o.range, o.now);
  const lines = sortLines(mv ? mv.find({ ...s, lines: shown }) : shown, sorting.key, sorting.dir);
  const th = (k, text, cls = '') => `<th class="srt ${cls} ${sorting.key === k ? 'on' : ''}" ${mv ? 'data-lsort' : 'data-sort'}="${k}" title="Sort by ${text.toLowerCase()}">${text}${sorting.key === k ? (sorting.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`;
  const open = o.sel ? s.lines.find((l) => l.entry.id === o.sel) : null;
  const meta = (g) => `${countOf(g)} · ${mv ? `${mv.col[1].toLowerCase()} ${snum(h, g.reduce((a, l) => a + l.change.gain, 0))}` : `worth ${num(h, g.reduce((a, l) => a + (l.value || 0), 0))} · ${g.reduce((a, l) => a + (l.share || 0), 0).toFixed(1)}%`}`;
  return `<thead><tr>${th('name', 'Item', 'l')}${th('each', 'Last')}${th('change', label)}${th('qty', 'Count')}${th(...(mv ? mv.col : ['gain', 'Change']))}${th('value', 'Worth')}<th></th></tr></thead>
    <tbody>${groupRows(lines, o, h, (l) => rowHtml(l, h, o, label, wait, from) + (open === l ? detailRowHtml(l, h, o) : ''), cols, meta) || `<tr><td colspan="${cols}" class="l muted">No position matches “${h.esc(o.q || '')}”.</td></tr>`}</tbody>`;
}

const pills = (id, attr, cur, list) => `<div class="pfpills" id="${id}">${list.map(([v, text, short]) => `<button class="pfb${v === cur ? ' on' : ''}" ${attr}="${v}"${short ? ` title="${text}"` : ''}>${short || text}</button>`).join('')}</div>`;

// where the page puts the league, type and unit pickers and the page buttons while the portfolio is on show: right under the overview
const toolHost = '<div id="pftools"></div>';
// The one line over a table: the range (a box), what is typed (it filters the table), the button that opens the window for adding an item (paste one, or add one by name), and the
// grouping and the clearing (buttons with their names on them).
// range: the range, the grouping and the clearing are shown (the pages that are a table of positions); filter: the box is there, and filters the table
const toolbar = (h, o, { range = false, filter = false } = {}) => {
  const grouped = o.group === 'kind';
  const rangeBox = range ? `<select id="pfrange" class="pfsel" title="The range the changes are measured over">${RANGES.map(([v, text]) => `<option value="${v}"${v === o.range ? ' selected' : ''}>${text}</option>`).join('')}</select>` : '';
  const groupBtn = range ? `<button id="pfgroup" class="pfb grp${grouped ? ' on' : ''}" data-pfg="${grouped ? 'none' : 'kind'}" title="${grouped ? 'Show the positions in one list' : 'Group the positions by kind'}">▤ ${grouped ? 'Grouped' : 'Group'}</button>` : '';
  const clearBtn = range ? '<button id="pfclear" class="pfb del" title="Remove everything from the portfolio (it asks first)">🗑 Clear all</button>' : '';
  const box = filter ? `<input id="pfname" type="search" data-filter="1" value="${h.esc(o.q || '')}" placeholder="Filter…" title="Shows only the positions with this in their name or kind">` : '<span class="pfspace"></span>';
  return `<div class="pfbar">${rangeBox}${box}<button id="pfadd" class="pfb add" title="Add an item: paste one you copied in the game, or add one by name">＋ Add item</button>${groupBtn}${clearBtn}</div>`;
};

function positionsHtml(s, h, o) {
  return `${toolbar(h, o, { range: true, filter: true })}
    <table class="pf">${tableHtml(s, h, o)}</table>
    ${cashHtml(s, h, o)}`;
}

// the positions whose name, base or kind has what was typed in the filter (all of them when it is empty)
export const matching = (lines, q) => {
  const want = String(q || '').trim().toLowerCase();
  return want ? lines.filter((l) => [l.entry.name, l.entry.base, l.row && l.row.cat].join(' ').toLowerCase().includes(want)) : lines;
};
// the count of a position with an arrow up and an arrow down (one more, one fewer; Shift: ten; to zero takes the row out), and the cross that takes it out at once
const stepper = (qty) => `<span class="pfn" title="Press to type a count">${qty.toLocaleString()}</span><span class="pfst"><button data-step="1" title="One more (Shift: ten more)">▲</button><button data-step="-1" title="One fewer (Shift: ten fewer). At zero it is taken out of the portfolio.">▼</button></span>`;
const removeCell = '<td class="rm"><button class="pfb pfrm" data-rm="1" title="Take it out of the portfolio">✕</button></td>';

// What of yours moved over the range (a loss is what the count you hold lost): the things that are not worth keeping, or the ones that are. What has no price history for the range cannot be judged, and is counted.
function movers(s, sign) {
  const list = s.lines.filter((l) => l.change && l.change.gain * sign > 0).sort((a, b) => (a.change.gain - b.change.gain) * -sign); // the biggest move first
  return { list, total: list.reduce((a, l) => a + l.change.gain, 0), was: list.reduce((a, l) => a + l.entry.qty * l.change.start, 0), judged: s.lines.filter((l) => l.change).length, unjudged: s.lines.filter((l) => l.row && !l.change).length };
}
export function losers(s) { const { list, ...rest } = movers(s, -1); return { lost: list, ...rest }; }
export function gainers(s) { const { list, ...rest } = movers(s, 1); return { gained: list, ...rest }; }

function moversHtml(s, h, o, label, wait) {
  const mv = MOVERS[o.tab], word = o.tab === 'loss' ? 'lost' : 'gained', found = mv.find({ ...s, lines: matching(s.lines, o.q) }), { judged, unjudged } = movers({ ...s, lines: matching(s.lines, o.q) }, 1);
  const sum = wait ? 'Loading the price history…' : found.length ? `${found.length} of ${judged} positions ${word} value over ${label.toLowerCase()}. Press a column to sort them, or a position to open it.` : judged ? `None of your ${o.q ? 'matching ' : ''}positions ${word} value over ${label.toLowerCase()}.` : 'No price history for this range yet.';
  const note = unjudged ? `<div class="muted small pfcap">${unjudged} more ${unjudged === 1 ? 'has' : 'have'} no price history for ${label.toLowerCase()}, so ${unjudged === 1 ? 'it cannot' : 'they cannot'} be judged (only the currency exchange has more than 7 days).</div>` : '';
  return `${toolbar(h, o, { range: true, filter: true })}<div class="pfsum">${sum}</div>
    ${found.length ? `<table class="pf">${tableHtml(s, h, o)}</table>` : ''}${note}`;
}


function allocationHtml(s, h) {
  const bar = (name, share, right, sub = '', kind = '') => `<div class="pfar"><span class="nm">${name}${sub}</span><span class="bar"${kind ? ` style="${kindStyle(kind)}"` : ''}><i style="width:${Math.min(100, share).toFixed(1)}%"></i></span><span class="sh">${share.toFixed(share < 10 ? 1 : 0)}%</span><span class="n">${right}</span></div>`;
  const groups = allocation(s.lines, s.total), top = sortLines(s.lines, 'value', 'desc').filter((l) => l.value != null).slice(0, 10);
  return `<div class="pfsec">By kind</div>${groups.map((g) => (g.value > 0 ? bar(h.esc(g.name), g.share, num(h, g.value), ` <small class="muted">${g.count}</small>`, g.name) : `<div class="pfar"><span class="nm">${h.esc(g.name)} <small class="muted">${g.count}</small></span><span class="muted small">no price, not counted</span></div>`)).join('')}
    <div class="pfsec">Biggest positions</div>${top.map((l) => bar(h.esc(l.entry.name), l.share || 0, num(h, l.value), '', kindOf(l))).join('') || '<div class="muted small">Nothing with a price yet.</div>'}`;
}

function activityHtml(h, o) {
  const log = o.log || [], word = { add: 'Added', count: 'Count changed', remove: 'Removed' };
  if (!log.length) return '<div class="muted pfempty">Nothing yet: every add, count change and removal shows up here.</div>';
  return `<table class="pf act"><thead><tr><th class="l">When</th><th class="l">What</th><th>Count</th><th>Price each</th></tr></thead><tbody>${log.slice(0, 60).map((e) => `<tr><td class="l muted">${h.esc(h.when(e.t))}</td>
    <td class="nm"><div class="nmw"><span><b>${h.esc(e.name)}</b><i>${word[e.kind] || h.esc(e.kind)}</i></span></div></td>
    <td class="${signOf(e.qty)}">${e.qty > 0 ? '+' : e.qty < 0 ? '−' : ''}${Math.abs(e.qty).toLocaleString()}<i>now ${(e.total ?? 0).toLocaleString()}</i></td>
    <td>${e.price > 0 ? num(h, e.price) : '<span class="muted">no price</span>'}</td></tr>`).join('')}</tbody></table>`;
}

// how it works, out of the way
function infoHtml(h, o) {
  return `<details class="pfinfo"><summary>About these numbers</summary><div class="small muted">
    <p>Point at an item in the game and press <b>${h.esc(o.key)}</b> to add it (a stack of currency adds its whole count), or copy one with Ctrl+C and use <b>＋ Add item</b> (it also adds by name). Prices are poe.ninja&rsquo;s, in ${h.unit()}.</p>
    <p><b>Today</b> is the change since a day ago. The portfolio does not know what you paid for anything, so it shows what you hold is worth and how that moved, not a profit or a loss.</p>
    <p>The graph shows what you hold <i>now</i> would have been worth on each day: the portfolio does not know what you held before you added it. The 7 days come with every price; 14 days and longer need an item&rsquo;s own history, which poe.ninja only has for the currency exchange.</p></div></details>`;
}

export function view(s, h, o) {
  const label = rangeLabel(o.range), wait = o.history === 'loading';
  if (!s.lines.length) return `<div class="pfempty">Nothing in your portfolio yet.<br><span class="muted small">Point at an item in the game and press <b>${h.esc(o.key)}</b> to add it, or copy one with Ctrl+C and use the button.</span></div>${toolbar(h, o)}${infoHtml(h, o)}`;
  const tab = (id, text) => `<button class="pfb${o.tab === id ? ' on' : ''}" data-pft="${id}">${text}</button>`, lossCount = wait ? 0 : losers(s).lost.length, gainCount = wait ? 0 : gainers(s).gained.length; // how many of the positions lost (or gained) value over the range, on the tab itself
  const body = o.tab === 'alloc' ? toolbar(h, o) + allocationHtml(s, h) : o.tab === 'act' ? toolbar(h, o) + activityHtml(h, o) : MOVERS[o.tab] ? moversHtml(s, h, o, label, wait) : positionsHtml(s, h, o);
  return `<div id="pftop">${headHtml(s, h, o, label, wait)}${toolHost}</div>
    <div class="pftabs">${tab('pos', 'Positions')}${tab('alloc', 'Allocation')}${tab('act', 'Activity')}${tab('loss', `Losers${lossCount ? ` <small>${lossCount}</small>` : ''}`)}${tab('gain', `Gainers${gainCount ? ` <small class="g">${gainCount}</small>` : ''}`)}</div>
    ${body}${infoHtml(h, o)}`;
}
