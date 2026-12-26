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

// Put an item into the list. The same thing again (same name and base) adds to the count of the one that is there; anything new goes on top.
// But the very same copy (the same text) as the one added last is the same stack pressed twice: nothing is added, `repeat` says so.
// (A second stack of the same currency: add something else in between, or change the count in the list.)
// → { list (a new one), entry, added (how many this time), merged (it was there already), repeat }
export function add(list, item, { now, text }) {
  const newest = list.reduce((a, e) => (!a || e.at > a.at ? e : a), null);
  if (text && newest && newest.text === text) return { list, entry: newest, added: 0, merged: true, repeat: true };
  const at = Math.max(now, newest ? newest.at + 1 : 0); // every add is later than the one before, even within the same millisecond: that is how "the one added last" is known
  const key = keyOf(item.name, item.base), i = list.findIndex((e) => keyOf(e.name, e.base) === key);
  if (i >= 0) {
    const entry = { ...list[i], qty: Math.min(MAX_QTY, list[i].qty + item.qty), at, text: text || list[i].text };
    return { list: list.map((e, k) => (k === i ? entry : e)), entry, added: item.qty, merged: true };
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
export const RANGES = [['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['all', 'Season']];
export const rangeLabel = (range) => (RANGES.find((r) => r[0] === range) || RANGES[0])[1];
export const rangeStart = (range, now) => (range === 'all' ? 0 : now - (+range || 7) * DAY); // "all" starts at the first day there is

// the price at time t: the last point at or before it (before the first point, the first one)
export function valueAt(pts, t) {
  let v = pts[0].v;
  for (const p of pts) { if (p.t > t) break; v = p.v; }
  return v;
}

// The 7 days every row of the Market carries (poe.ninja gives them as % change from the first day, `data`, the last one being today) as a price series.
// → a series, or null when the row has no usable week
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

// What a summary gets for a range: for every line its `change` ({ start, pct, gain (for the whole count, in Divine) } or null) and `share` (% of the total worth),
// and for the whole: `points` (the value through the range), `used`, `missing`, `stats`, and the `best` and `worst` line (the biggest gain and the biggest loss, if there is one).
// series: entry id → price series (or null)
export function annotate(summary, series, { from, now }) {
  const holdings = [];
  for (const l of summary.lines) {
    const pts = l.row ? series.get(l.entry.id) || null : null, c = l.row ? changeOver(pts, l.row.v, from) : null;
    l.share = l.value != null && summary.total > 0 ? (l.value / summary.total) * 100 : null;
    l.change = c ? { ...c, gain: l.entry.qty * (l.row.v - c.start) } : null;
    if (l.row && Number.isFinite(l.row.v)) holdings.push({ qty: l.entry.qty, pts, price: l.row.v });
  }
  const tl = timeline(holdings, { from, now }), moved = summary.lines.filter((l) => l.change);
  const best = moved.reduce((a, l) => (!a || l.change.gain > a.change.gain ? l : a), null), worst = moved.reduce((a, l) => (!a || l.change.gain < a.change.gain ? l : a), null);
  return { ...summary, points: tl.points, used: tl.used, missing: tl.missing, stats: stats(tl.points), best: best && best.change.gain > 0 ? best : null, worst: worst && worst.change.gain < 0 ? worst : null };
}

// ── sorting ──
export const SORTS = { name: (l) => l.entry.name.toLowerCase(), qty: (l) => l.entry.qty, each: (l) => (l.row ? l.row.v : null), value: (l) => l.value, share: (l) => l.share, change: (l) => (l.change ? l.change.pct : null) };
// the first press on a column sorts the way that is most useful for it: names from A, numbers from the biggest
export const firstDir = (key) => (key === 'name' ? 'asc' : 'desc');
// A new list, by the column `key` (name, qty, each, value, share, change), "asc" or "desc". What has no value in that column (no price, no change) is always last. Equal ones: the more valuable first.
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

// The graph as SVG text. points: [{ t, v }] with v as it is shown (a price in the unit, or a % for mode "perf").
// o: { mode ("value" | "perf"), esc, fmtY(v) → axis text, tip(point, previous point) → hover text, date(t) → the day }
export function chart(points, o) {
  const W = 560, H = 150, L = 52, R = 8, T = 8, B = 20, w = W - L - R, h = H - T - B, perf = o.mode === 'perf';
  const vs = points.map((p) => p.v);
  let mn = Math.min(...vs), mx = Math.max(...vs);
  if (perf) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  const pad = (mx - mn) * 0.1 || Math.abs(mx) * 0.05 || 1;
  mn = perf ? mn - pad : Math.max(0, mn - pad); mx += pad;
  const X = (i) => L + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w), Y = (v) => T + h - ((v - mn) / (mx - mn)) * h, f = (n) => n.toFixed(1);
  const last = points[points.length - 1], up = perf ? last.v >= 0 : last.v >= points[0].v, col = up ? '#6cbf6a' : '#d2553f';
  const line = points.map((p, i) => f(X(i)) + ',' + f(Y(p.v))).join(' '), base = perf ? Y(0) : T + h;
  const grid = [0, 0.5, 1].map((k) => { const v = mn + (mx - mn) * k, y = Y(v); return `<line x1="${L}" x2="${W - R}" y1="${f(y)}" y2="${f(y)}" class="pg"/><text x="${L - 5}" y="${f(y + 3)}" text-anchor="end">${o.esc(o.fmtY(v))}</text>`; }).join('');
  const nx = Math.min(5, points.length), dates = Array.from({ length: nx }, (_, k) => Math.round((k / Math.max(1, nx - 1)) * (points.length - 1))).filter((v, i, a) => a.indexOf(v) === i)
    .map((i) => `<text x="${f(X(i))}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${o.esc(o.date(points[i].t))}</text>`).join('');
  const hover = points.map((p, i) => {
    const x0 = i === 0 ? L : (X(i - 1) + X(i)) / 2, x1 = i === points.length - 1 ? W - R : (X(i) + X(i + 1)) / 2;
    return `<g class="pfh"><rect x="${f(x0)}" y="${T}" width="${f(Math.max(1, x1 - x0))}" height="${h}"/><line class="pfcx" x1="${f(X(i))}" x2="${f(X(i))}" y1="${T}" y2="${T + h}"/><circle cx="${f(X(i))}" cy="${f(Y(p.v))}" r="3" fill="${col}"/><title>${o.esc(o.tip(p, points[i - 1] || null))}</title></g>`;
  }).join('');
  const area = `M${f(X(0))},${f(base)} L${line.replace(/ /g, ' L')} L${f(X(points.length - 1))},${f(base)} Z`;
  return `<svg class="pfchart" viewBox="0 0 ${W} ${H}">${grid}${perf ? `<line x1="${L}" x2="${W - R}" y1="${f(Y(0))}" y2="${f(Y(0))}" class="pz"/>` : ''}<path d="${area}" fill="${col}" opacity=".14"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>${dates}${hover}</svg>`;
}

// the graph with what it shows underneath it (or what is in its place while the history is fetched or when there is none)
function graphHtml(s, h, o, label, wait) {
  const st = s.stats, perf = o.mode === 'perf';
  let graph;
  if (wait) graph = `<div class="muted small pfwait">Loading the price history… ${o.done || 0} of ${o.total || 0}</div>`;
  else if (s.points.length < 2) graph = '<div class="muted small pfwait">There is no price history yet for what is in your portfolio (rares, and what poe.ninja does not list, have none).</div>';
  else {
    const first = s.points[0].v, pts = perf ? s.points.map((p) => ({ t: p.t, v: first > 0 ? (p.v / first - 1) * 100 : 0 })) : s.points.map((p) => ({ t: p.t, v: h.val(p.v) }));
    const dayText = (p, prev) => { const d = prev && prev.v > 0 ? (p.v / prev.v - 1) * 100 : null; return h.date(p.t) + ' · ' + (perf ? pctText(p.v) : `${h.fmt(p.v)} ${h.uname}`) + (d != null ? ` (${pctText(d)} on the point before)` : ''); };
    graph = `<div class="pfgraph">${chart(pts, { mode: o.mode, esc: h.esc, date: h.date, fmtY: (v) => (perf ? pctText(v) : h.fmt(v)), tip: dayText })}</div>
      <div class="muted small pfcap">${h.date(s.points[0].t)} – ${h.date(s.points[s.points.length - 1].t)} · high ${h.money(st.high.v)} (${h.date(st.high.t)}) · low ${h.money(st.low.v)} (${h.date(st.low.t)})${perf ? ' · % since the start of the range' : ` · in ${h.esc(h.uname)}`}</div>`;
    if (s.missing) graph += `<div class="muted small pfcap">${s.missing} of ${s.used + s.missing} priced items have no history for ${label.toLowerCase()} and are left out of the graph.</div>`;
  }
  return graph;
}

// the part of the Market tab that shows the portfolio.
// s: an annotated summary. h: what the page lends it: esc(text), icon(row, name), money(divine value), pct(change), val(divine value → the shown unit's number), fmt(number), date(ms), uname.
// o: { key (the portfolio hotkey, for the help line), loading (prices still coming), history ("loading" while the price history of a longer range is fetched, with `done`/`total`),
//      range, mode, sort: { key, dir } }
export function view(s, h, o) {
  const lines = sortLines(s.lines, o.sort.key, o.sort.dir), label = rangeLabel(o.range), wait = o.history === 'loading';
  const sign = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const money = (x) => (x < 0 ? '−' : x > 0 ? '+' : '') + h.money(Math.abs(x));
  const plain = (x) => (x < 0 ? '−' : x > 0 ? '+' : '') + h.fmt(h.val(Math.abs(x))) + ' ' + h.uname; // the same as text, for a tooltip
  const th = (k, text, cls = '') => `<th class="srt ${cls} ${o.sort.key === k ? 'on' : ''}" data-sort="${k}" title="Sort by ${text.toLowerCase()}">${text}${o.sort.key === k ? (o.sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`;
  const rows = lines.map((l) => {
    const { entry: e, row, value } = l, c = l.change;
    return `<tr data-id="${h.esc(e.id)}" class="${row ? '' : 'nop'}">
      <td class="ic">${row ? h.icon(row, e.name) : ''}</td>
      <td><b>${h.esc(e.name)}</b>${e.base && e.base !== e.name ? `<div class="muted small">${h.esc(e.base)}</div>` : ''}</td>
      <td class="q"><input class="pfq" type="number" min="0" step="1" value="${e.qty}" title="How many. 0 takes it out of the portfolio."></td>
      <td class="v">${row ? h.money(row.v) : '<span class="muted small">no price</span>'}</td>
      <td class="v">${value != null ? `<b>${h.money(value)}</b>` : `<button class="pfcheck" title="Look this one up with the price check">💲</button>`}</td>
      <td class="sh">${l.share != null ? `${l.share.toFixed(l.share < 10 ? 1 : 0)}%<i style="width:${Math.min(100, l.share).toFixed(0)}%"></i>` : ''}</td>
      <td class="ch ${c ? sign(c.pct) : ''}" title="${c ? h.esc(`${label}: ${plain(c.gain)} for the ${e.qty} you hold`) : ''}">${c ? h.pct(c.pct) : row ? (wait ? '…' : '—') : ''}</td>
      <td><button class="pfx" title="Take it out of the portfolio">✕</button></td></tr>`;
  }).join('');

  const st = s.stats;
  const tile = (name, big, sub, cls = '') => `<div class="pft"><span class="muted small">${name}</span><b class="${cls}">${big}</b><span class="small muted">${sub}</span></div>`;
  const tiles = `<div class="pfstats">
    ${tile('Worth now', h.money(s.total), `${s.priced} priced${s.unpriced ? ` · ${s.unpriced} with no price` : ''}${o.loading ? ' · loading prices…' : ''}`)}
    ${tile(`Change, ${label}`, st ? `${money(st.change)}` : wait ? '…' : '—', st && st.pct != null ? h.pct(st.pct) : '', st ? sign(st.change) : '')}
    ${tile('Best mover', s.best ? h.esc(s.best.entry.name) : '—', s.best ? `${h.pct(s.best.change.pct)} · ${money(s.best.change.gain)}` : '', s.best ? 'up' : '')}
    ${tile('Worst mover', s.worst ? h.esc(s.worst.entry.name) : '—', s.worst ? `${h.pct(s.worst.change.pct)} · ${money(s.worst.change.gain)}` : '', s.worst ? 'down' : '')}
  </div>`;

  const graph = graphHtml(s, h, o, label, wait);
  const seg = (id, attr, cur, list) => `<div class="seg" id="${id}">${list.map(([v, text]) => `<button ${attr}="${v}"${v === cur ? ' class="on"' : ''}>${text}</button>`).join('')}</div>`;

  return `<div class="alhead">Point at an item in the game and press <b>${h.esc(o.key)}</b> to add it (a stack of currency adds its whole count); or copy one with Ctrl+C and press the button below. It is valued with poe.ninja&rsquo;s prices.</div>
    <div class="row"><button id="pfclip" title="Add the item you last copied in the game">📋 Add the copied item</button></div>
    ${s.lines.length ? `<div class="pfbar">${seg('pfrange', 'data-pfr', o.range, RANGES)}${seg('pfmode', 'data-pfm', o.mode, [['value', 'Value'], ['perf', 'Performance']])}</div>
    ${tiles}${graph}
    <div class="muted small pfcap">The graph shows what you hold now would have been worth on each day: the portfolio does not know what you held before you added it.</div>
    <table class="pf"><thead><tr><th></th>${th('name', 'Item')}${th('qty', 'Count')}${th('each', 'Each', 'r')}${th('value', 'Worth', 'r')}${th('share', 'Share', 'r')}${th('change', label, 'r')}<th></th></tr></thead><tbody>${rows}</tbody></table>`
    : '<div class="muted alempty">Nothing in your portfolio yet.</div>'}`;
}
