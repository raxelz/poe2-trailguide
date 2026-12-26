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

// the part of the Market tab that shows the portfolio. h: what the page lends it: esc(text), icon(row | null, name), money(divine value), pct(change).
export function view(summary, h, { key, loading }) {
  const rows = summary.lines.map(({ entry: e, row, value }) => `<tr data-id="${h.esc(e.id)}" class="${row ? '' : 'nop'}">
      <td class="ic">${row ? h.icon(row, e.name) : ''}</td>
      <td><b>${h.esc(e.name)}</b>${e.base && e.base !== e.name ? `<div class="muted small">${h.esc(e.base)}</div>` : ''}</td>
      <td class="q"><input class="pfq" type="number" min="0" step="1" value="${e.qty}" title="How many. 0 takes it out of the portfolio."></td>
      <td class="v">${row ? h.money(row.v) : '<span class="muted small">no price</span>'}</td>
      <td class="v">${value != null ? `<b>${h.money(value)}</b>` : `<button class="pfcheck" title="Look this one up with the price check">💲</button>`}</td>
      <td class="ch ${row && row.ch > 0 ? 'up' : row && row.ch < 0 ? 'down' : ''}">${row && row.ch != null ? h.pct(row.ch) : ''}</td>
      <td><button class="pfx" title="Take it out of the portfolio">✕</button></td></tr>`).join('');
  return `<div class="alhead">Point at an item in the game and press <b>${h.esc(key)}</b> to add it (a stack of currency adds its whole count); or copy one with Ctrl+C and press the button below. It is valued with poe.ninja&rsquo;s prices.</div>
    <div class="row"><button id="pfclip" title="Add the item you last copied in the game">📋 Add the copied item</button></div>
    ${summary.lines.length ? `<div class="pftot">Worth about <b>${h.money(summary.total)}</b> <span class="muted small">${summary.priced} priced${summary.unpriced ? ` · ${summary.unpriced} with no price (rares, and what poe.ninja does not list)` : ''}${loading ? ' · still loading prices…' : ''}</span></div>
    <table class="pf"><thead><tr><th></th><th>Item</th><th>Count</th><th>Each</th><th>Worth</th><th>7 days</th><th></th></tr></thead><tbody>${rows}</tbody></table>`
    : '<div class="muted alempty">Nothing in your portfolio yet.</div>'}`;
}
