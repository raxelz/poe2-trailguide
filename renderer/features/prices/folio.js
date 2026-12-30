// Market → 💼 Portfolio: the page's side of it (the list that is kept, the prices and histories it is valued with, drawing it and its clicks).
// These members were moved out of prices.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object:
// `this` is still the Prices. The lists and the maths are in portfolio.js.
import { $, esc, toast } from '../../lib/dom.js';
import { iconHtml, iconUrl } from '../../lib/icons.js';
import { S } from '../../lib/state.js';
import { store } from '../../lib/store.js';
import * as pfolio from './portfolio.js';

// the pills of the page: what the data attribute of a button sets (data-pfr is the range, and so on)
const CHOICES = { pfr: 'range', pfm: 'mode', pfg: 'group', pft: 'tab' };

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createFolio({ api, clock }) {
return {
  // 💼 Portfolio (the view is called 'folio'): what you hold, added with the portfolio hotkey (or from the clipboard), valued with the prices of this page.
  // The lists and the maths are in portfolio.js.
  folio: store.get('portfolio.items', []),
  folioSave() { store.set('portfolio.items', this.folio); },
  // the activity of the portfolio (what was added, changed, removed), newest first
  flog: store.get('portfolio.log', []),
  folioLog(kind, name, qty, total, price) { this.flog = pfolio.note(this.flog, { t: clock.now(), kind, name, qty, total, price }); store.set('portfolio.log', this.flog); },
  // by name (with how many): an item that has a price, put in as if it had been copied. It has no text of the game, so adding the same again adds to its count.
  folioByName(name, qty) {
    const want = String(name).trim().toLowerCase(), n = Math.max(1, Math.floor(Number(qty)) || 1), row = want && this.pool().find((r) => r.name.toLowerCase() === want);
    if (!row) { toast(want ? `No item called "${String(name).trim()}" in the prices: pick one from the list that drops down.` : 'Type the name of an item first.', 4000); return false; }
    return this.folioAdd(`Item Class: ${row.cat}\nRarity: Unknown\n${row.name}\n--------\nStack Size: ${n}/${n}`, true);
  },
  // the names that can be typed in (the drop-down of the box), made once for each set of prices
  folioNames() {
    let dl = $('#pfnames'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'pfnames'; document.body.append(dl); }
    const pool = this.pool(); if (dl._for === pool.length) return;
    dl._for = pool.length; dl.innerHTML = [...new Set(pool.map((r) => r.name))].sort().map((n) => '<option value="' + esc(n) + '">').join('');
  },
  // The window for adding an item: paste one copied in the game (or take what was copied from the clipboard), or add one by name and how many. It closes after an add.
  folioOpenAdd() {
    const old = $('#pfmodal'); if (old) old.remove();
    const m = document.createElement('div'); m.id = 'pfmodal'; m.className = 'pfmodal';
    m.innerHTML = `<div class="pfmcard" role="dialog" aria-label="Add an item">
      <div class="pfmh"><b>Add an item</b><button type="button" class="pfmx" data-x title="Close (Esc)">✕</button></div>
      <div class="pfml">Paste an item copied in the game <small>(point at it, press Ctrl+C, then paste it here)</small></div>
      <textarea id="pfmtext" rows="6" spellcheck="false" placeholder="Item Class: …"></textarea>
      <div class="pfmrow"><button type="button" class="pfb" id="pfmclip" title="Put what you last copied in the box">📋 Paste from clipboard</button><span class="pfspace"></span><button type="button" class="pfb add" id="pfmpaste">Add this item</button></div>
      <div class="pfmor"><span>or</span></div>
      <form id="pfmform" autocomplete="off"><div class="pfml">Add by name</div>
        <div class="pfmrow"><input id="pfmname" list="pfnames" placeholder="The name of an item that has a price…"><input id="pfmnum" type="number" min="1" step="1" value="1" title="How many"><button type="submit" class="pfb add">Add</button></div></form></div>`;
    document.body.append(m); this.folioNames();
    const close = () => { m.remove(); document.removeEventListener('keydown', esc, true); }, esc = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } };
    document.addEventListener('keydown', esc, true);
    m.addEventListener('mousedown', (ev) => { if (ev.target === m) close(); });
    m.addEventListener('click', (ev) => { if (ev.target.closest('[data-x]')) close(); });
    const text = m.querySelector('#pfmtext');
    const fromClipboard = async (quiet) => {
      let t = ''; try { t = await navigator.clipboard.readText(); } catch {}
      if (quiet) { if (t && pfolio.readItem(t) && !text.value) text.value = t.replace(/\r/g, ''); return; } // (opening it takes a copied item, and only an item)
      if (!t) { toast('The clipboard is empty. Point at an item in the game, press Ctrl+C, then try again.', 5000); return; }
      text.value = t.replace(/\r/g, '');
    };
    m.querySelector('#pfmclip').onclick = () => fromClipboard(false);
    m.querySelector('#pfmpaste').onclick = () => { if (!text.value.trim()) { toast('Paste an item first (Ctrl+V in the box), or use the button under it.', 4000); return; } if (this.folioAdd(text.value)) close(); };
    m.querySelector('#pfmform').onsubmit = (ev) => { ev.preventDefault(); if (this.folioByName(m.querySelector('#pfmname').value, m.querySelector('#pfmnum').value)) close(); };
    fromClipboard(true).then(() => { if (m.isConnected) (text.value ? m.querySelector('#pfmpaste') : text).focus(); });
    text.focus();
  },
  folioAdd(text, byName) {
    const item = pfolio.readItem(text);
    if (!item) { toast('That is not an item copied from the game', 4000); return false; }
    const price = pfolio.priceFor(pfolio.priceIndex(this.pool()), item.name); // what one costs now, for the activity
    const r = pfolio.add(this.folio, item, { now: clock.now(), text: byName ? '' : String(text).replace(/\r/g, '').trim(), replace: !byName });
    this.folio = r.list; this.folioSave();
    const unsized = !byName && !item.stackable; // the game's text has no stack size (a Cryptic Key's does not): it cannot say how many there are
    if (r.merged && !r.added) { toast(`💼 ${r.entry.name}: ${unsized ? `the game does not say the stack size, the count stays ${r.entry.qty}` : `already ${r.entry.qty} in your portfolio`}`, 4000); if (this.view === 'folio') this.drawFolio(); return true; }
    this.folioLog(r.merged ? 'count' : 'add', r.entry.name, r.added, r.entry.qty, price);
    toast(`💼 ${r.merged ? `${r.entry.name} is now ${r.entry.qty} (was ${r.entry.qty - r.added})` : `Added to your portfolio: ${r.entry.name}${r.added > 1 ? ' ×' + r.added : ''}${unsized ? ' (the game does not say the stack size: set the count in the table)' : ''}`}`, 4000);
    if (this.view === 'folio') this.drawFolio();
    return true;
  },
  // The price series (in Divine) of a row for a range: the 7 days every row carries, or the item's own history (only the currency exchange has one).
  // → a series, null (there is none), or undefined (not fetched yet: folioFetch gets it)
  folioPts(row, range) {
    const unit = this.folioUnit(), pts = this.folioRaw(row, range);
    if (!unit) return pts;
    const up = this.folioRaw(unit.row, range);
    if (!up) return up === undefined ? undefined : pts; // the unit's own history is still to come (or there is none: shown as it is)
    if (row.id === unit.id) return up.map((p) => ({ t: p.t, v: unit.now })); // the unit is worth 1 of itself, whatever it did against the Divine
    return pfolio.rebase(row.id === this.primaryId ? up.map((p) => ({ t: p.t, v: 1 })) : pts, up, unit.now);
  },
  // the series in Divine, as poe.ninja has it (see folioPts for what is shown)
  folioRaw(row, range) {
    if (row.id === this.primaryId) return [{ t: clock.now(), v: 1 }]; // the Divine is always worth 1
    if (pfolio.shortRange(range)) return pfolio.sparkSeries(row, this.adjP(row).data, clock.now());
    if (!row.det || !row.ty) return null;
    return this.fcache.get(this.folioKey(row));
  },
  // when the portfolio is shown in a unit other than the Divine: that unit's row, its id and what it costs in Divine now (the rate the amounts are shown with)
  folioUnit() {
    const id = this.uid, rate = id === this.primaryId ? 0 : this.rateOf(id), row = rate ? this.pool().find((r) => r.id === id) : null;
    return row ? { id, row, now: 1 / rate } : null;
  },
  fcache: new Map(), // league|type|id → the whole history as a series (null: none)
  folioKey(row) { return $('#league').value + '|' + row.ty + '|' + row.det; },
  async folioLoadOne(r) {
    let pts = null;
    try { const h = await this.hist(r), S = h && h.length ? await this.series(h, r, this.primaryId) : null; if (S && S.id === this.primaryId) pts = S.pts.map((p) => ({ t: p.t, v: p.v })); } catch {}
    this.fcache.set(this.folioKey(r), pts);
  },
  // fetch the histories that are missing (a few at a time), then draw again if the portfolio is still on show with the same range
  async folioFetch(rows, range) {
    const token = (this._ftok = (this._ftok || 0) + 1), todo = [...new Set(rows)], total = todo.length;
    this.fload = { range, done: 0, total };
    const one = async (r) => {
      await this.folioLoadOne(r); this.fload.done++;
      if (token === this._ftok && this.view === 'folio' && this.fload.done % 4 === 0) this.folioSoon();
    };
    const queue = todo.slice(); await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => { while (queue.length && token === this._ftok) await one(queue.shift()); }));
    if (token === this._ftok) { this.fload = null; if (this.view === 'folio') this.drawFolio(); }
  },
  // the whole history of the one position that is open (for its season low and high), without disturbing a range that is being fetched
  async folioWarm(row) {
    const key = this.folioKey(row); this._fwarm = this._fwarm || new Set();
    if (this._fwarm.has(key)) return;
    this._fwarm.add(key); await this.folioLoadOne(row);
    if (this.view === 'folio') this.drawFolio();
  },
  folioPref: { range: store.get('portfolio.range', '7'), mode: store.get('portfolio.mode', 'value'), tab: store.get('portfolio.tab', 'pos'), group: store.get('portfolio.group', 'none'), fold: store.get('portfolio.fold', {}), sort: store.get('portfolio.sort', { key: 'value', dir: 'desc' }), lsort: store.get('portfolio.lsort', { key: 'lost', dir: 'desc' }), gsort: store.get('portfolio.gsort', { key: 'gained', dir: 'desc' }), q: '', sel: null },
  // a choice of the portfolio. Opening a position only puts its details under its row, and sorting only redraws the table: the rest stays as it is (drawing it all again is what is slow)
  folioSet(k, v) {
    this.folioPref[k] = v;
    if (k === 'sel') this.folioSelect(); else { store.set('portfolio.' + k, v); this.drawFolio(k === 'sort' || k === 'lsort' || k === 'gsort' ? 'table' : ''); }
  },
  // fold something away or open it again (the overview, the currency on hand, a kind of the grouped table); it is remembered
  folioToggle(key) {
    const fold = { ...this.folioPref.fold };
    if (fold[key]) delete fold[key]; else fold[key] = 1;
    this.folioSet('fold', fold);
  },
  folioSelect() {
    const box = $('#pfolio'), V = this._fview, id = this.folioPref.sel;
    box.querySelectorAll('.pfdetrow').forEach((r) => r.remove());
    box.querySelectorAll('tr.sel').forEach((r) => r.classList.remove('sel'));
    const tr = id && box.querySelector('tr[data-id="' + CSS.escape(id) + '"]'), l = tr && V && V.shown.lines.find((x) => x.entry.id === id);
    if (l) { tr.classList.add('sel'); tr.insertAdjacentHTML('afterend', pfolio.detailRowHtml(l, V.h, V.o)); this.folioOpen(V.shown.lines, this.folioPref); }
  },
  // the series of every priced line (for the range, for the last 7 days, for the open one's season), and the rows still to fetch
  folioSeries(lines, range) {
    const series = new Map(), spark = new Map(), full = new Map(), missing = [], unit = this.folioUnit();
    for (const l of lines) {
      if (!l.row) continue;
      const sp = this.folioPts(l.row, '7'), pts = pfolio.shortRange(range) ? sp : this.folioPts(l.row, range);
      spark.set(l.entry.id, sp);
      if (pts !== undefined) series.set(l.entry.id, pts); else if (this.folioRaw(l.row, range) === undefined) missing.push(l.row);
      if (l.row.det && l.row.ty) full.set(l.entry.id, this.folioFull(l.row, unit));
    }
    if (unit && !pfolio.shortRange(range) && this.folioRaw(unit.row, range) === undefined) missing.push(unit.row); // the unit's own history too
    return { series, spark, full, missing };
  },
  // the whole history of a position (what its season low and high are read from), in the unit shown
  folioFull(row, unit) {
    const pts = this.fcache.get(this.folioKey(row)), uf = unit && this.fcache.get(this.folioKey(unit.row));
    return pts && uf ? pfolio.rebase(pts, uf, unit.now) : pts;
  },
  // the position that is open, if it is still there (its whole history is fetched for its season low and high)
  folioOpen(lines, P) {
    const open = P.sel && lines.find((l) => l.entry.id === P.sel);
    if (open && open.row && open.row.det && open.row.ty && this.fcache.get(this.folioKey(open.row)) === undefined) this.folioWarm(open.row);
    return open;
  },
  // the small picture of the shown unit that goes after an amount: drawn by the style from one picture (the unit's, set on the portfolio), or its name when it has none
  unitMark() {
    const ic = this.icons.get(this.uid), box = $('#pfolio');
    if (ic) box.style.setProperty('--pfu', 'url("' + iconUrl(ic) + '")'); else box.style.removeProperty('--pfu');
    return ic ? '<i class="pfu"></i>' : `<i class="pfu txt">${esc((this.uname || '').replace(/ Orb$/, ''))}</i>`;
  },
  // what the page lends the drawing of the portfolio
  folioHelpers() {
    return { esc, icon: (r, n) => iconHtml(r.icon, n), u: this.unitMark(), unit: () => { const ic = this.icons.get(this.uid); return (ic ? iconHtml(ic, this.uname, 'ui') + ' ' : '') + '<b>' + esc(this.uname || '') + '</b>'; }, money: (v) => this.money(v), pct: (c) => this.pct(c), val: (v) => this.val(v), fmt: (n) => this.fmt(n), uname: this.uname || '',
      date: (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      when: (ms) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) };
  },
  // puts the portfolio's page in; what is being typed in the add-by-name box survives it
  // a new count for a position (a number, or text typed in a box): at zero or less the row goes, and the activity says what happened
  folioCount(id, qty) {
    const e = this.folio.find((x) => x.id === id); if (!e) return;
    this.folio = pfolio.setQty(this.folio, id, qty);
    const now = this.folio.find((x) => x.id === id), price = pfolio.priceFor(this._fview.index, e.name);
    if (!now) { this.folioLog('remove', e.name, -e.qty, 0, price); this.folioPref.sel = null; } else if (now.qty !== e.qty) this.folioLog('count', e.name, now.qty - e.qty, now.qty, price);
    this.folioSave(); this.drawFolio();
  },
  // the league, type and unit pickers and the row of pages (Market … Alerts) sit right under the overview while the portfolio is on show (in `#pftools`), where they are under the bands on the other pages
  folioTools(onShow) {
    const pickers = $('#ptools'), pages = $('#pnav'), rates = $('#prates'), host = onShow && $('#pftools'), page = $('#ptop'); // (#ptop and #pftop stay at the top while the page scrolls)
    if (host) { $('#pftop').insertBefore(rates, $('#pftop').firstChild); host.appendChild(pickers); host.appendChild(pages); return; }
    if (rates.parentNode !== page) page.insertBefore(rates, page.firstChild);
    if (pickers.parentNode !== page) page.appendChild(pickers);
    if (pages.parentNode !== page) page.appendChild(pages);
  },
  folioPaint(box, html) {
    const ids = ['#pfname'], keep = ids.map((id) => { const e = box.querySelector(id); return e && { id, value: e.value, focus: document.activeElement === e, at: e.selectionStart }; }).filter(Boolean);
    this.folioTools(false); box.innerHTML = html; this.folioTools(true); this.folioNames();
    for (const k of keep) { const e = box.querySelector(k.id); if (!e) continue; e.value = k.value; if (k.focus) { e.focus(); try { e.setSelectionRange(k.at, k.at); } catch { /* a number box has no caret */ } } }
  },
  // everything the page is drawn from, in one short text: when it is the same as at the last draw, drawing again would give the same page
  folioStamp(pool, unit, loading, now) {
    const P = this.folioPref, A = this.all, rows = this.rows || [];
    let sum = 0; for (const r of pool) sum += r.v || 0; // (a price that changed in place is seen too)
    return JSON.stringify([this.folio, P.range, P.mode, P.tab, P.group, P.fold, P.sort, P.lsort, P.gsort, P.q, pool.length, rows.length, A.rows.length, A.done, A.total, sum, loading,
      unit && [unit.id, unit.now], this.uid, this.fload && [this.fload.range, this.fload.done, this.fload.total], this.fcache.size, this.flog && [this.flog.length, this.flog[0] && this.flog[0].t], S.hotkeys?.portfolio, $('#league').value, Math.floor(now / 60000)]);
  },
  // the prices by name (one pass over every price): kept while the prices and the unit are the same
  folioIndex(pool, unit) {
    let sum = 0; for (const r of pool) sum += r.v || 0;
    const k = [pool.length, sum, unit && unit.id, unit && unit.now].join(':');
    if (this._pidx && this._pidx.k === k) return this._pidx.index;
    const index = pfolio.priceIndex(unit ? pool.map((r) => (r.id === unit.id ? { ...r, v: unit.now } : r)) : pool); // (the unit is worth exactly 1 of itself: its own price and the rate differ a little)
    this._pidx = { k, index }; return index;
  },
  // a draw that can wait: the prices and histories arrive in bursts, and each burst is drawn once
  folioSoon() {
    if (this._fsoon) return;
    this._fsoon = setTimeout(() => { this._fsoon = 0; if (this.view === 'folio') this.drawFolio(); }, 300);
  },
  drawFolio(only) {
    const box = $('#pfolio'), league = $('#league').value, P = this.folioPref, now = clock.now();
    if (this.all.league !== league) this.loadAll(league); // the prices of every list, not only the one on show
    const A = this.all, loading = A.league === league && A.done < A.total, unit = this.folioUnit(), pool = this.pool(), stamp = this.folioStamp(pool, unit, loading, now);
    if (only === undefined && box._stamp === stamp && box.querySelector('#pftools')) { this.folioTools(true); return; } // nothing changed since it was drawn: it is still there
    const index = this.folioIndex(pool, unit);
    const summary = pfolio.summarize(this.folio, index), S7 = this.folioSeries(summary.lines, P.range);
    if (S7.missing.length && !(this.fload && this.fload.range === P.range)) this.folioFetch(S7.missing, P.range);
    const open = this.folioOpen(summary.lines, P);
    const fetching = S7.missing.length > 0 && !!this.fload && this.fload.range === P.range;
    const shown = pfolio.annotate(summary, S7.series, { from: pfolio.rangeStart(P.range, now), now, spark: S7.spark, full: S7.full });
    const h = this.folioHelpers(), o =
      { key: (S.hotkeys?.portfolio || 'its key (not set in Settings)').replace(/Control/g, 'Ctrl'), loading, range: P.range, mode: P.mode, group: P.group, fold: P.fold, sort: P.sort, lsort: P.lsort, gsort: P.gsort, q: P.q, tab: P.tab, sel: open ? P.sel : null, now, log: this.flog,
        cashIds: [this.primaryId, 'exalted', 'chaos'], history: fetching ? 'loading' : '', done: this.fload?.done, total: this.fload?.total };
    this._fview = { shown, h, o, index };
    const table = only === 'table' && box.querySelector('table.pf:not(.act)');
    box._stamp = stamp; // (the stamp has the sort too: after a sort of the table alone the rest is as it was)
    if (table) { table.innerHTML = pfolio.tableHtml(shown, h, o); return; }
    this.folioPaint(box, pfolio.view(shown, h, o));
    if (!box._bound) { box._bound = true; this.bindFolio(box); }
  },
  // the clicks of the portfolio: bound once on the whole of it (what is inside is drawn again and again)
  // what is pressed inside a table row or a header that is not a button of its own: the folds, and a count that is typed (an input in place of the number)
  bindFolioMore(box) {
    box.addEventListener('click', (ev) => {
      const fold = ev.target.closest('[data-fold]'), num = ev.target.closest('.pfn'), row = ev.target.closest('tr[data-id]');
      if (ev.target.closest('input.pfqi')) { ev.stopImmediatePropagation(); return; }
      if (num && row) {
        const e = this.folio.find((x) => x.id === row.dataset.id);
        num.innerHTML = '<input class="pfqi" type="number" min="0" step="1" value="' + (e ? e.qty : 0) + '" title="Enter keeps it, Esc leaves it as it was, 0 takes it out">';
        num.firstChild.focus(); num.firstChild.select(); ev.stopImmediatePropagation();
      } else if (fold) { this.folioToggle(fold.dataset.fold); ev.stopImmediatePropagation(); }
    });
    box.addEventListener('change', (ev) => { const row = ev.target.closest('input.pfqi') && ev.target.closest('tr[data-id]'); if (row) this.folioCount(row.dataset.id, ev.target.value); });
    box.addEventListener('keydown', (ev) => {
      if (!ev.target.classList || !ev.target.classList.contains('pfqi')) return;
      if (ev.key === 'Enter') ev.target.blur(); else if (ev.key === 'Escape') this.drawFolio('force');
    });
    box.addEventListener('focusout', (ev) => { if (ev.target.classList && ev.target.classList.contains('pfqi') && ev.target.isConnected) this.drawFolio('force'); }); // left without a change: back to the number
  },
  bindFolio(box) {
    this.bindFolioMore(box);
    const byId = (id) => this.folio.find((x) => x.id === id), price = (e) => pfolio.priceFor(this._fview.index, e.name);
    const sortBy = (k) => { const cur = this.folioPref.sort; this.folioSet('sort', { key: k, dir: cur.key === k ? (cur.dir === 'asc' ? 'desc' : 'asc') : pfolio.firstDir(k) }); };
    const drop = (e) => { this.folio = pfolio.remove(this.folio, e.id); this.folioLog('remove', e.name, -e.qty, 0, price(e)); this.folioPref.sel = null; this.folioSave(); this.drawFolio(); };
    // everything out at once: it asks first (the activity page keeps a line for each, so nothing is lost without a trace)
    const clearAll = () => {
      const n = this.folio.length; if (!n) return;
      if (!confirm('Remove all ' + n + (n === 1 ? ' position' : ' positions') + ' from your portfolio?\n\nThis cannot be undone.')) return;
      for (const e of this.folio) this.folioLog('remove', e.name, -e.qty, 0, price(e));
      this.folio = []; this.folioPref.sel = null; this.folioSave(); this.drawFolio();
    };
    box.addEventListener('click', (ev) => {
      const el = ev.target.closest('button, th[data-sort], th[data-lsort], tr[data-id]');
      if (!el || !box.contains(el)) return;
      const d = el.dataset, choice = Object.keys(CHOICES).find((k) => d[k]), row = el.closest('tr[data-id]'), rid = row && row.dataset.id;
      if (el.id === 'pfadd') this.folioOpenAdd();
      else if (el.id === 'pfclear') clearAll();
      else if (choice) this.folioSet(CHOICES[choice], d[choice]);
      else if (d.sort) sortBy(d.sort);
      else if (d.lsort) { const tab = this.folioPref.tab, pref = tab === 'gain' ? 'gsort' : 'lsort', cur = this.folioPref[pref]; this.folioSet(pref, { key: d.lsort, dir: cur.key === d.lsort ? (cur.dir === 'asc' ? 'desc' : 'asc') : pfolio.moverDir(tab, d.lsort) }); }
      else if (d.step) { const e = byId(rid); this.folioCount(rid, e.qty + (+d.step) * (ev.shiftKey ? 10 : 1)); }
      else if (d.rm) drop(byId(rid));
      else if (el.classList.contains('pfx')) drop(byId(el.closest('.pfdet').dataset.id));
      else if (el.classList.contains('pfcheck')) api.priceText(byId(row.dataset.id).text);
      else if (el === row) this.folioSet('sel', this.folioPref.sel === row.dataset.id ? null : row.dataset.id);
    });
    box.addEventListener('input', (ev) => { if (ev.target.id === 'pfname' && ev.target.dataset.filter) { this.folioPref.q = ev.target.value; this.drawFolio(); } }); // (the box over a table is also its filter)
    box.addEventListener('mouseover', (ev) => { const g = ev.target.closest('.pfh'); if (g) pfolio.pointTip(g, g.dataset.tip); });
    box.addEventListener('mouseout', (ev) => { const g = ev.target.closest('.pfh'); if (g && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.pfh'))) pfolio.pointTip(g, null); });
    box.addEventListener('change', (ev) => {
      if (ev.target.id === 'pfrange') { this.folioSet('range', ev.target.value); return; }
      const input = ev.target, det = input.closest('.pfdet');
      if (!det) return;
      const id = det.dataset.id;
      if (input.classList.contains('pfq')) this.folioCount(id, input.value);
    });
  },
};
}
