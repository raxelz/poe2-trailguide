// The Market tab: poe.ninja prices by category, search, favourites, movers, flips and the charts.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { iconHtml, iconUrl } from '../../lib/icons.js';
import { S } from '../../lib/state.js';
import { store } from '../../lib/store.js';
import * as pchange from './change.js';
import * as pcharts from './charts.js';
import * as pflips from './flips.js';
import * as pfmt from './format.js';
import * as pninja from './ninja.js';
import * as pfolio from './portfolio.js';
import * as prates from './rates.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createPrices({ api, clock, peers }) {
// ═════════════════════════════════════════════════════════════════════════
// PRICES (poe.ninja)
// ═════════════════════════════════════════════════════════════════════════
const EXCHANGE_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks'];
const STASH_TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const PRETTY = { Abyss: 'Abyssal Bones', UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Supports', SoulCores: 'Soul Cores', Ritual: 'Omens', Delirium: 'Liquid Emotions', Breach: 'Catalysts', UniqueSanctumRelics: 'Unique Relics', UniqueTablets: 'Unique Tablets', PrecursorTablets: 'Precursor Tablets' };
const pretty = (t) => PRETTY[t] || t.replace(/([a-z])([A-Z])/g, '$1 $2');

const Prices = {
  ready: false, rows: [], nm: {}, hc: new Map(), seasons: {}, unit: '', unit2: '', rate2: 0, unitId: store.get('punitId', ''), view: 'list', picks: [], cur: new Map(),
  // Prices come from poe.ninja only for the page that is open: Market, Money and Atlas each ask again every half hour while they are
  // on screen (the app itself only goes to the server when its copy is 15 minutes old, and keeps every list for a day otherwise).
  // Money and Atlas only need the prices of their own lists: the whole Market is loaded when the Market tab is opened.
  EVERY: 30 * 60 * 1000, deferred: false, stamp: 0,
  async ensure(lite) { if (!this.initP) { this.ready = true; this.initP = this.init(lite); } await this.initP; },
  open() { if (this.deferred) { this.deferred = false; this.stamp = clock.now(); this.load(); } else this.freshen(); },
  freshen() { if (this.ready && !this.deferred && clock.now() - this.stamp > this.EVERY) { this.stamp = clock.now(); this.load(true); } },
  async init(lite) {
    const pk = () => { $('#pcSum').textContent = (S.hotkeys?.priceCheck || 'its hotkey (not set)').replace(/Control/g, 'Ctrl'); $('#pcKey').innerHTML = (S.hotkeys?.priceCheck || 'not set').replace(/Control/g, 'Ctrl').split('+').map((k) => `<kbd>${esc(k)}</kbd>`).join('+'); };
    pk(); this.pk = pk; peers.ItemTip.init();
    $('#pcClip').onclick = async () => {
      const r = await api.priceClip();
      if (!r || !r.ok) toast(r && r.seen ? `Not an item on the clipboard: "${r.seen}…" — hover an item in the game, press Ctrl+C, then try again` : 'The clipboard is empty — hover an item in the game, press Ctrl+C, then try again', 6000);
    };
    $('#ptype').innerHTML = `<optgroup label="Currency exchange"><option value="ALL">All of these</option>${EXCHANGE_TYPES.map((t) => `<option value="ex:${t}">${pretty(t)}</option>`).join('')}</optgroup>
      <optgroup label="Items">${STASH_TYPES.map((t) => `<option value="st:${t}">${pretty(t)}</option>`).join('')}</optgroup>`;
    $('#ptype').value = store.get('ptype', 'ALL');
    $('#ptype').onchange = () => { store.set('ptype', $('#ptype').value); this.picks = []; this.load(); };
    $('#league').onchange = () => { this.all = { league: '', rows: [], done: 0, total: 0 }; S.league = $('#league').value; api.setSettings({ league: S.league }); this.load(); };
    // wait until typing pauses (300 ms) before filtering or asking for anything; the other lists are only fetched from three letters on
    $('#psearch').oninput = () => { clearTimeout(this.sT); this.sT = setTimeout(() => { if ($('#psearch').value.trim().length >= 3) this.loadAll($('#league').value); this.drawMovers(); this.draw(); }, 300); };
    $('#psort').value = store.get('psort', 'price'); $('#psort').onchange = () => { store.set('psort', $('#psort').value); this.draw(); };
    // the column titles sort too: press one for its first order, again for the other way
    $('#ptable thead').onclick = (e) => { const th = e.target.closest('th[data-s]'); if (!th) return; const cur = $('#psort').value, k = th.dataset.s, next = { name: cur === 'name' ? 'nameDesc' : 'name', price: cur === 'price' ? 'priceAsc' : 'price', change: cur === 'gain' ? 'loss' : 'gain' }[k]; $('#psort').value = next; store.set('psort', next); this.draw(); };
    $('#pmin').value = store.get('pmin', ''); $('#pmax').value = store.get('pmax', '');
    for (const id of ['pmin', 'pmax']) $('#' + id).oninput = () => { store.set(id, $('#' + id).value); clearTimeout(this.pT); this.pT = setTimeout(() => { this.drawMovers(); this.draw(); }, 300); this.drawTypes(); };
    $('#ptypeBtn').onclick = (e) => { e.stopPropagation(); $('#ptypeMenu').classList.toggle('hidden'); };
    document.addEventListener('click', (e) => { if (!e.target.closest('.pftype')) $('#ptypeMenu').classList.add('hidden'); });
    $('#ptypeMenu').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t, s = this.typeSel(); store.set('ptypes', !t ? [] : s.includes(t) ? s.filter((x) => x !== t) : [...s, t]); this.drawTypes(); this.drawMovers(); this.draw(); };
    $('#pclear').onclick = () => { store.set('ptypes', []); for (const id of ['pmin', 'pmax']) { $('#' + id).value = ''; store.set(id, ''); } this.drawTypes(); this.drawMovers(); this.draw(); };
    $('#pfull').onclick = () => api.openEconomy();
    $('#prefresh').onclick = async () => { $('#prefresh').disabled = true; await this.load(true); $('#prefresh').disabled = false; toast('Prices refreshed. The app asks poe.ninja at most every 15 minutes, and otherwise once a day.', 4000); };
    $('#punit').onchange = () => { this.unitId = $('#punit').value; store.set('punitId', this.unitId); this.drawMovers(); this.draw(); }; // prices, changes and charts all follow this one currency
    $$('#pview button').forEach((b) => (b.onclick = () => { this.view = b.dataset.v; $$('#pview button').forEach((x) => x.classList.toggle('on', x === b)); this.draw(); }));
    $('#pstatus').textContent = 'Loading leagues…';
    const r = await api.ninja('/leagues');
    let leagues = [];
    if (r.ok) { const d = r.data; leagues = (Array.isArray(d) ? d : d.leagues || d.economyLeagues || []).map((l) => ({ id: l.id || l.name || l, name: l.name || l.displayName || l.id || l })); }
    if (!leagues.length) leagues = [{ id: 'Standard', name: 'Standard' }];
    $('#league').innerHTML = leagues.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('');
    $('#league').value = leagues.some((l) => l.id === S.league) ? S.league : leagues[0].id;
    if (!r.ok) $('#pstatus').textContent = 'Could not load leagues: ' + r.error;
    if (lite && !$('#tab-prices').classList.contains('on')) { this.deferred = true; $('#pstatus').textContent = ''; } else { this.stamp = clock.now(); this.load(); }
  },
  icons: new Map(),
  img(u) { return iconUrl(u); },
  async fetchType(kind, t, league, force) {
    const r = await api.ninja(pninja.overviewUrl(kind, t, league), force);
    if (!r.ok) throw new Error(r.error);
    const p = pninja.parseOverview(kind, t, r.data, { img: (u) => this.img(u), label: pretty, adj: (row) => this.adj(row) });
    Object.assign(this.nm, p.nm);
    for (const [id, image] of p.icons) this.icons.set(id, image);
    if (p.info) Object.assign(this, p.info); // unit, primaryId, secondaryId, unit2, rate2, rates
    if (t === 'Currency') for (const x of p.rows) this.refRows[x.id] = x; // the currencies themselves, which other items' weekly change is measured in (see adj)
    return { at: r.at, rows: p.rows };
  },
  // poe.ninja gives the week's change in the currency an item trades most against (an Arcanist's Etcher in Exalted Orbs, say), not in Divine. When Exalted fell 80% in a week,
  // an item that held its price in Exalted shows a big gain, while its price in Divine, and its chart, went down. So the change is converted through that currency's own week:
  // (1 + the item's change in it) × (1 + its change in Divine), which makes the percentage agree with the price in the unit you see and with the chart.
  refRows: {},
  // the week's change in the chosen unit: an item's change in Divine, divided by that unit's own change in Divine (1 + a) / (1 + b)
  adj(r) { return pchange.adjustChange(this, r); },
  adjP(r, depth = 0) { return pchange.adjustBase(this, r, depth); },
  // the price history in a given currency. The list's price comes from the market the item trades most in; so when the chart is wanted in another unit (Divine), that market's
  // history is converted through the currency's own history, instead of showing a thin direct market that can disagree with the price in the list.
  async series(h, r, want) {
    const main = r.mvc && r.mvc !== want ? h.find((p) => p.id === r.mvc) : null;
    if (main) {
      const ref = (this.curRows || []).find((x) => x.id === main.id && x.det);
      const hr = ref ? await this.hist(ref).catch(() => null) : null, link = hr && hr.find((p) => p.id === want);
      if (link) {
        const k = new Map(link.pts.map((p) => [p.t, p.v])), pts = main.pts.filter((p) => k.has(p.t)).map((p) => ({ t: p.t, v: p.v * k.get(p.t), vol: p.vol }));
        if (pts.length >= 3) return { id: want, pts };
      }
    }
    return this.seriesFor(h, want);
  },
  // the lists come from poe.ninja at most once a day (the app keeps them); the refresh button asks sooner, but never more than every 15 minutes
  async load(force) {
    const league = $('#league').value, sel = $('#ptype').value;
    if (force || clock.now() - (this.fetchedAt || 0) > 864e5) { this.hc.clear(); this.fcache.clear(); this._fwarm = null; this.seasons = {}; this.all = { league: '', rows: [], done: 0, total: 0 }; }
    $('#pstatus').textContent = 'Loading…'; this.rows = [];
    try {
      const jobs = sel === 'ALL' ? EXCHANGE_TYPES.map((t) => ['ex', t]) : [sel.split(':')];
      let at = 0;
      for (const [k, t] of jobs) { const r = await this.fetchType(k, t, league, force); this.rows.push(...r.rows); at = Math.max(at, r.at || 0); }
      this.fetchedAt = at || clock.now();
      // base currencies (for cross-rate checks) — cached, so cheap
      try { const c = sel === 'ex:Currency' || sel === 'ALL' ? { rows: this.rows } : await this.fetchType('ex', 'Currency', league, force); this.cur = new Map(c.rows.map((x) => [x.id, x.v])); if (this.primaryId) this.cur.set(this.primaryId, 1); this.curRows = c.rows; this.drawMovers(); } catch {}
      this.rows.sort((a, b) => b.v - a.v);
      this.stat = `${this.rows.length} entries · updated ${at ? new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'now'}`; this.paintStatus(); this.loadSeason(league);
    } catch (e) { this.stat = ''; $('#pstatus').textContent = 'poe.ninja error: ' + e.message; }
    if ($('#psearch').value.trim().length >= 3) this.loadAll(league);
    this.draw();
  },
  fmt(v) { return pfmt.fmt(v); },
  // value in the unit currently shown (primary or secondary)
  // the currency everything is shown in: the one picked at the top (Divine, Exalted, Chaos), else poe.ninja's own (Divine). A price is kept in Divine; it is converted when shown.
  rateOf(id) { return prates.rateOf(this, id); },
  val(v) { return prates.val(this, v); },
  get uid() { return prates.uid(this); },
  get uname() { return prates.uname(this); },
  units() { return prates.units(this); },
  // price + small currency picture (falls back to the unit's name)
  money(v) { const ic = this.icons.get(this.uid); return `${this.fmt(this.val(v))}${ic ? iconHtml(ic, this.uname, 'ui') : ` <span class="muted">${esc(this.uname || '')}</span>`}`; },
  spark(data) { return pcharts.spark(data); },
  // a small real chart in the row: the last 7 days as prices (poe.ninja gives them as % change from the first day, so the prices are worked out from today's price), the start level dashed, the days in the tooltip
  rowChart(r) { return pcharts.rowChart(r, { val: (v) => this.val(v), uname: this.uname, fmt: (v) => this.fmt(v), now: () => clock.now() }); },
  // a search looks through every category, not only the one on show: the other lists are fetched once (poe.ninja is asked at most once a day per list) and kept
  all: { league: '', rows: [], done: 0, total: 0 },
  async loadAll(league) {
    const A = this.all;
    if (A.league === league) return; // already loaded, or on its way
    const jobs = [...EXCHANGE_TYPES.map((t) => ['ex', t]), ...STASH_TYPES.map((t) => ['st', t])];
    const mine = (this.all = { league, rows: [], done: 0, total: jobs.length });
    for (const [k, t] of jobs) {
      if (this.all !== mine) return;
      // lists already on screen are reused as they are; the others come from the app's own copy (kept up to a day, and asked of poe.ninja only when older)
      const have = this.rows.filter((r) => r.cat === pretty(t));
      try { mine.rows.push(...(have.length ? have : (await this.fetchType(k, t, league, false)).rows)); } catch {}
      mine.done++;
      if (this.all === mine && this.view === 'folio') this.drawFolio();
      else if (this.all === mine && $('#psearch').value.trim() && !this.away) { this.drawMovers(); this.draw(); }
    }
  },
  // search, then the order chosen: price, or by the 7-day change (items with no change come last)
  pool() {
    const A = this.all; if (A.league !== $('#league').value || !A.rows.length) return this.rows;
    const seen = new Set(this.rows.map((r) => r.id + '|' + r.name)), more = A.rows.filter((r) => !seen.has(r.id + '|' + r.name));
    return [...this.rows, ...more];
  },
  // what the filters leave: the category (or all of them) and the words typed in the search box. The price list and the gainers and losers at the top both start from this.
  searched() {
    const q = $('#psearch').value.trim().toLowerCase();
    // every word has to appear; an item whose name has the words comes before one that only matches its category
    const ws = q.split(/\s+/).filter(Boolean), hit = (s) => ws.every((w) => s.includes(w));
    let rows = this.rows;
    if (q) { rows = this.pool().filter((r) => hit((r.name + ' ' + r.sub + ' ' + (r.cat || '')).toLowerCase())); rows = rows.sort((a, b) => (hit(b.name.toLowerCase()) - hit(a.name.toLowerCase())) || b.v - a.v); }
    const ts = this.typeSel(); if (ts.length) rows = rows.filter((x) => ts.includes(x.cat)); // the type buttons (only when every list is shown)
    const lo = this.priceBound('pmin'), hi = this.priceBound('pmax'); // in the currency shown at the top
    if (lo != null || hi != null) rows = rows.filter((x) => { const p = this.val(x.v); return (lo == null || p >= lo) && (hi == null || p <= hi); });
    return rows;
  },
  priceBound(id) { if (this.view !== 'list') return null; const v = parseFloat($('#' + id)?.value); return Number.isFinite(v) && v >= 0 ? v : null; },
  // the kinds picked with the type buttons (none picked = every kind); they only count while "All of these" is the category
  typeSel() { return $('#ptype')?.value === 'ALL' ? store.get('ptypes', []).filter((t) => EXCHANGE_TYPES.some((x) => pretty(x) === t)) : []; },
  // the filter bar under the search: which kinds (a menu of tick boxes), the price range, and a button that clears them
  drawTypes() {
    const bar = $('#pfilters'); if (!bar) return;
    const list = this.view === 'list', all = $('#ptype').value === 'ALL', sel = this.typeSel(), lo = this.priceBound('pmin'), hi = this.priceBound('pmax');
    bar.classList.toggle('hidden', !list); $('.pftype', bar).classList.toggle('hidden', !all); $('#pplu').textContent = (this.uname || '').replace(/ Orb$/, '');
    $('#ptypeBtn').textContent = (!sel.length ? 'All types' : sel.length <= 2 ? sel.join(', ') : sel.length + ' types') + ' ▾'; $('#ptypeBtn').classList.toggle('on', sel.length > 0);
    $('#ptypeMenu').innerHTML = '<button type="button" data-t="" class="all">' + (sel.length ? 'Show every type' : '✓ Every type') + '</button>' + EXCHANGE_TYPES.map((t) => `<button type="button" data-t="${esc(pretty(t))}" class="${sel.includes(pretty(t)) ? 'on' : ''}"><i>${sel.includes(pretty(t)) ? '✓' : ''}</i>${esc(pretty(t))}</button>`).join('');
    $('#pclear').classList.toggle('hidden', !(sel.length || lo != null || hi != null));
  },
  filtered() {
    const by = $('#psort')?.value || 'price', rows = this.searched();
    if (by === 'price') return rows;
    if (by === 'priceAsc') return rows.slice().sort((a, b) => a.v - b.v);
    if (by === 'name' || by === 'nameDesc') return rows.slice().sort((a, b) => a.name.localeCompare(b.name) * (by === 'name' ? 1 : -1));
    const key = (r) => (r.ch == null || !isFinite(r.ch) ? null : by === 'gain' ? r.ch : by === 'loss' ? -r.ch : Math.abs(r.ch));
    return rows.slice().sort((a, b) => { const x = key(a), y = key(b); return x == null ? (y == null ? 0 : 1) : y == null ? -1 : y - x; });
  },
  draw() {
    const opts = this.units().map((id) => '<option value="' + esc(id) + '">' + esc((this.nm[id] || id).replace(/ Orb$/, '')) + '</option>').join('');
    if ($('#punit').dataset.o !== opts) { $('#punit').innerHTML = opts; $('#punit').dataset.o = opts; }
    $('#punit').value = this.uid; $('#punit').title = 'Show prices, changes and charts in this currency';
    $('#ptable').classList.toggle('hidden', this.view !== 'list');
    $('#pheat').classList.toggle('hidden', this.view !== 'heat');
    $('#pflip').classList.toggle('hidden', this.view !== 'flip');
    const al = this.view === 'alerts', sv = this.view === 'saved', fo = this.view === 'folio', away = this.away; // these pages have no price list, search or season box
    $('#palerts').classList.toggle('hidden', !al); $('#psaved').classList.toggle('hidden', !sv); $('#pfolio').classList.toggle('hidden', !fo); $('#psearch').classList.toggle('hidden', away); $('.prow', $('#tab-prices')).classList.toggle('hidden', away); $('#pstatus').classList.toggle('hidden', away);
    $('#pseason').classList.toggle('hidden', away || !this.seasonHtml); if ($('#prates')) $('#prates').classList.toggle('hidden', away || !$('#prates').firstChild); if ($('#pmovers')) $('#pmovers').classList.toggle('hidden', away || !$('#pmovers').firstChild); $('.pchint', $('#tab-prices')).classList.toggle('hidden', sv || fo);
    if (away) { $('#pfilters').classList.add('hidden'); $('#pcompare').classList.add('hidden'); $('#pdetail').classList.add('hidden'); if ($('#heatLegend')) $('#heatLegend').classList.add('hidden'); return al ? this.drawAlerts() : sv ? this.drawSaved() : this.drawFolio(); }
    $('#pstatus').classList.remove('hidden');
    this.drawTypes();
    this.drawCompare();

    if ($('#heatLegend')) $('#heatLegend').classList.toggle('hidden', this.view !== 'heat');
    if (this.view === 'heat') return this.drawHeat();
    if (this.view === 'flip') return this.drawFlip();
    const by = $('#psort')?.value || 'price', sk = { name: 'name', nameDesc: 'name', price: 'price', priceAsc: 'price', gain: 'change', loss: 'change', move: 'change' }[by];
    $$('#ptable thead th[data-s]').forEach((th) => { const on = th.dataset.s === sk; th.classList.toggle('sorted', on); th.dataset.dir = on ? { name: '▲', nameDesc: '▼', price: '▼', priceAsc: '▲', gain: '▼', loss: '▲', move: '▼' }[by] : ''; });
    const rows = this.filtered().slice(0, 250), q = $('#psearch').value.trim(), A = this.all, left = q && A.league === $('#league').value && A.done < A.total;
    $('#ptable tbody').innerHTML = rows.map((r) => `<tr data-id="${esc(r.id + '|' + r.name)}" class="${this.picks.some((p) => p.id === r.id && p.name === r.name) ? 'pick' : ''}">
      <td class="ic">${iconHtml(r.icon, r.name)}</td>
      <td>${esc(r.name)}<div class="muted small">${esc(r.sub)}${q && r.cat && r.cat !== r.sub ? ' · ' + esc(r.cat) : ''}${r.n ? ' · ' + r.n + ' listed' : ''}</div></td>
      <td class="cht">${this.rowChart(r)}</td>
      <td class="v">${this.money(r.v)}</td>
      <td class="ch ${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}" title="Change over the last 7 days. Click the row for the full chart.">${r.ch != null ? (r.ch > 0 ? '+' : '') + Math.round(r.ch) + '%<small>in 7 days</small>' : ''}</td>
    </tr>`).join('') + (left ? `<tr class="more"><td colspan="5" class="muted small">Searching the other categories… ${A.done}/${A.total}</td></tr>` : '') || `<tr><td class="muted">${this.rows.length ? 'No match in any category. Rare items, and items with random mods, are not tracked here: price check them in the game instead.' : ''}</td></tr>`;
    $$('#ptable tr[data-id]').forEach((tr) => (tr.onclick = () => this.pick(tr.dataset.id)));
  },
  pick(key) {
    const [id, ...n] = key.split('|'), name = n.join('|'), r = this.pool().find((x) => x.id === id && x.name === name); if (!r) return;
    const i = this.picks.findIndex((p) => p === r);
    if (i >= 0) this.picks.splice(i, 1); else { this.picks.push(r); if (this.picks.length > 2) this.picks.shift(); }
    this.draw();
  },
  // 🔔 item alerts: searches saved from the price check popup, checked in the background by the app
  async drawAlerts() {
    clearTimeout(this.alT);
    if (this.view !== 'alerts') return;
    const box = $('#palerts'), r = await api.alertList();
    const ago = (t) => { if (!t) return 'not checked yet'; const m = Math.round((clock.now() - t) / 60000); return m < 1 ? 'checked just now' : m < 60 ? `checked ${m} min ago` : `checked ${Math.round(m / 60)} h ago`; };
    const cur = { divine: 'Divine Orb', chaos: 'Chaos Orb' };
    const head = `<div class="alhead">Get a notification when a <b>new</b> listing of an item appears on the trade site. Set one up from the price check window with <b>🔔 Alert me</b>.</div>
      <div class="row"><label class="small">Check every</label><select id="alMin">${[1, 2, 3, 5, 10, 15].map((n) => `<option value="${n}" ${n === r.minutes ? 'selected' : ''}>${n} min</option>`).join('')}</select>
      <label class="small alsnd"><input type="checkbox" id="alSnd" ${r.sound ? 'checked' : ''}> beep</label></div>`;
    box.innerHTML = head + (r.alerts.length ? r.alerts.map((x) => `<div class="alert${x.paused ? ' paused' : ''}" data-id="${esc(x.id)}">
        <div class="ic">${x.icon ? iconHtml(x.icon, x.name) : '🔔'}</div>
        <div class="alm"><div class="aln">${esc(x.name)}</div>
          <div class="muted small">${x.max ? `at or under ${x.max} ${esc(cur[x.option] || 'Exalted')} · ` : ''}${x.paused ? 'paused' : x.watching ? `watching · ${x.total ?? '?'} listed · ${ago(x.lastCheck)}` : 'looking…'}${x.hits ? ` · ${x.hits} new so far` : ''}</div>
          ${x.last ? `<div class="small alok">Last: ${esc(x.last.text)} (${ago(x.last.at).replace('checked ', '')})</div>` : ''}
          ${x.error ? `<div class="small err">${esc(x.error)}</div>` : ''}</div>
        <div class="alb"><button data-a="open" title="Open the search on the trade site">↗</button><button data-a="pause" title="${x.paused ? 'Resume' : 'Pause'}">${x.paused ? '▶' : '⏸'}</button><button data-a="del" title="Remove this alert">✕</button></div>
      </div>`).join('') : '<div class="muted alempty">No alerts yet. Price check an item, then press <b>🔔 Alert me</b>.</div>');
    $('#alMin').onchange = () => api.alertConfig({ minutes: +$('#alMin').value });
    $('#alSnd').onchange = () => api.alertConfig({ sound: $('#alSnd').checked });
    box.querySelectorAll('.alert').forEach((row) => row.querySelectorAll('button').forEach((b) => (b.onclick = async () => {
      const id = row.dataset.id, k = b.dataset.a;
      if (k === 'open') api.alertOpen(id);
      else if (k === 'pause') await api.alertPause(id, !row.classList.contains('paused'));
      else if (k === 'del') await api.alertRemove(id);
      this.drawAlerts();
    })));
    this.alT = setTimeout(() => { if ($('#tab-prices').classList.contains('on')) this.drawAlerts(); }, 15000);
  },
  // 💼 Portfolio (the view is called 'folio'): what you hold, added with the portfolio hotkey (or from the clipboard), valued with the prices of this page.
  // The lists and the maths are in portfolio.js.
  folio: store.get('portfolio.items', []),
  folioSave() { store.set('portfolio.items', this.folio); },
  get away() { return this.view === 'alerts' || this.view === 'saved' || this.view === 'folio'; }, // the pages that have no price list, search or season box
  // the activity of the portfolio (what was added, changed, removed), newest first
  flog: store.get('portfolio.log', []),
  folioLog(kind, name, qty, total, price) { this.flog = pfolio.note(this.flog, { t: clock.now(), kind, name, qty, total, price }); store.set('portfolio.log', this.flog); },
  folioAdd(text) {
    const item = pfolio.readItem(text);
    if (!item) { toast('That is not an item copied from the game', 4000); return false; }
    const price = pfolio.priceFor(pfolio.priceIndex(this.pool()), item.name); // what one costs now: it is the cost of what is added
    const r = pfolio.add(this.folio, item, { now: clock.now(), text: String(text).replace(/\r/g, '').trim(), price });
    if (r.repeat) { toast(`💼 Already in your portfolio: ${r.entry.name} (${r.entry.qty}). The same item pressed twice is counted once; change the count in the list if you need to.`, 4000); return true; }
    this.folio = r.list; this.folioSave(); this.folioLog('add', r.entry.name, r.added, r.entry.qty, price);
    toast(`💼 Added to your portfolio: ${r.entry.name}${r.added > 1 ? ' ×' + r.added : ''}${r.merged ? ` (now ${r.entry.qty})` : ''}`, 4000);
    if (this.view === 'folio') this.drawFolio();
    return true;
  },
  // The price series (in Divine) of a row for a range: the 7 days every row carries, or the item's own history (only the currency exchange has one).
  // → a series, null (there is none), or undefined (not fetched yet: folioFetch gets it)
  folioPts(row, range) {
    if (row.id === this.primaryId) return [{ t: clock.now(), v: 1 }]; // the unit itself is always worth 1
    if (range === '7') return pfolio.sparkSeries(row, this.adjP(row).data, clock.now());
    if (!row.det || !row.ty) return null;
    return this.fcache.get(this.folioKey(row));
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
      if (token === this._ftok && this.view === 'folio' && this.fload.done % 4 === 0) this.drawFolio();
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
  folioPref: { range: store.get('portfolio.range', '7'), mode: store.get('portfolio.mode', 'value'), tab: store.get('portfolio.tab', 'pos'), sort: store.get('portfolio.sort', { key: 'value', dir: 'desc' }), sel: null },
  // a choice of the portfolio. Opening a position only puts its details under its row, and sorting only redraws the table: the rest stays as it is (drawing it all again is what is slow)
  folioSet(k, v) {
    this.folioPref[k] = v;
    if (k === 'sel') this.folioSelect(); else { store.set('portfolio.' + k, v); this.drawFolio(k === 'sort' ? 'table' : ''); }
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
    const series = new Map(), spark = new Map(), full = new Map(), missing = [];
    for (const l of lines) {
      if (!l.row) continue;
      const sp = this.folioPts(l.row, '7'), pts = range === '7' ? sp : this.folioPts(l.row, range);
      spark.set(l.entry.id, sp);
      if (pts === undefined) missing.push(l.row); else series.set(l.entry.id, pts);
      if (l.row.det && l.row.ty) full.set(l.entry.id, this.fcache.get(this.folioKey(l.row)));
    }
    return { series, spark, full, missing };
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
  drawFolio(only) {
    const box = $('#pfolio'), league = $('#league').value, P = this.folioPref, now = clock.now();
    if (this.all.league !== league) this.loadAll(league); // the prices of every list, not only the one on show
    const A = this.all, loading = A.league === league && A.done < A.total, index = pfolio.priceIndex(this.pool());
    const filled = pfolio.fillCosts(this.folio, index); if (filled !== this.folio) { this.folio = filled; this.folioSave(); } // what was added before its price was known costs today's price
    const summary = pfolio.summarize(this.folio, index), S7 = this.folioSeries(summary.lines, P.range);
    if (S7.missing.length && !(this.fload && this.fload.range === P.range)) this.folioFetch(S7.missing, P.range);
    const open = this.folioOpen(summary.lines, P);
    const fetching = S7.missing.length > 0 && !!this.fload && this.fload.range === P.range;
    const shown = pfolio.annotate(summary, S7.series, { from: pfolio.rangeStart(P.range, now), now, spark: S7.spark, full: S7.full });
    const h = this.folioHelpers(), o =
      { key: (S.hotkeys?.portfolio || 'its key (not set in Settings)').replace(/Control/g, 'Ctrl'), loading, range: P.range, mode: P.mode, sort: P.sort, tab: P.tab, sel: open ? P.sel : null, now, log: this.flog,
        cashIds: [this.primaryId, 'exalted', 'chaos'], history: fetching ? 'loading' : '', done: this.fload?.done, total: this.fload?.total };
    this._fview = { shown, h, o, index };
    const table = only === 'table' && box.querySelector('table.pf:not(.act)');
    if (table) { table.innerHTML = pfolio.tableHtml(shown, h, o); return; }
    box.innerHTML = pfolio.view(shown, h, o);
    if (!box._bound) { box._bound = true; this.bindFolio(box); }
  },
  // the clicks of the portfolio: bound once on the whole of it (what is inside is drawn again and again)
  bindFolio(box) {
    const byId = (id) => this.folio.find((x) => x.id === id), price = (e) => pfolio.priceFor(this._fview.index, e.name);
    const sortBy = (k) => { const cur = this.folioPref.sort; this.folioSet('sort', { key: k, dir: cur.key === k ? (cur.dir === 'asc' ? 'desc' : 'asc') : pfolio.firstDir(k) }); };
    const drop = (e) => { this.folio = pfolio.remove(this.folio, e.id); this.folioLog('remove', e.name, -e.qty, 0, price(e)); this.folioPref.sel = null; this.folioSave(); this.drawFolio(); };
    const clip = async () => {
      let text = ''; try { text = await navigator.clipboard.readText(); } catch {}
      if (!text) { toast('The clipboard is empty. Point at an item in the game, press Ctrl+C, then try again.', 5000); return; }
      this.folioAdd(text);
    };
    box.addEventListener('click', (ev) => {
      const el = ev.target.closest('button, th[data-sort], tr[data-id]');
      if (!el || !box.contains(el)) return;
      const d = el.dataset, row = el.closest('tr[data-id]');
      if (el.id === 'pfclip') clip();
      else if (d.pfr) this.folioSet('range', d.pfr);
      else if (d.pfm) this.folioSet('mode', d.pfm);
      else if (d.pft) this.folioSet('tab', d.pft);
      else if (d.sort) sortBy(d.sort);
      else if (el.classList.contains('pfx')) drop(byId(el.closest('.pfdet').dataset.id));
      else if (el.classList.contains('pfcheck')) api.priceText(byId(row.dataset.id).text);
      else if (el === row) this.folioSet('sel', this.folioPref.sel === row.dataset.id ? null : row.dataset.id);
    });
    const tell = (g, text) => { const rd = g.closest('.pfgraph').querySelector('.pfrd span'); if (rd) rd.textContent = text; };
    box.addEventListener('mouseover', (ev) => { const g = ev.target.closest('.pfh'); if (g) tell(g, g.dataset.tip); });
    box.addEventListener('mouseout', (ev) => { const g = ev.target.closest('.pfh'); if (g && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.pfh'))) tell(g, g.closest('.pfgraph').querySelector('.pfrd').dataset.def); });
    box.addEventListener('change', (ev) => {
      const input = ev.target, det = input.closest('.pfdet');
      if (!det) return;
      const id = det.dataset.id, e = byId(id);
      if (input.classList.contains('pfcost')) { this.folio = pfolio.setCost(this.folio, id, Number(input.value) / (this.val(1) || 1)); } // typed in the shown unit, kept in Divine
      else if (input.classList.contains('pfq')) {
        this.folio = pfolio.setQty(this.folio, id, input.value);
        const now = byId(id);
        if (!now) { this.folioLog('remove', e.name, -e.qty, 0, price(e)); this.folioPref.sel = null; } else if (now.qty !== e.qty) this.folioLog('count', e.name, now.qty - e.qty, now.qty, price(e));
      } else return;
      this.folioSave(); this.drawFolio();
    });
  },
  // ★ Favorites (the view is called 'saved' inside): paste an item copied in the game (Ctrl+C over it) and it is kept and drawn the way the game shows it,
  // with a note you can edit (what it sold for, where it is listed…). The raw text is stored, so nothing is lost.
  saved: store.get('saved.items', []), svOpen: null,
  svSave() { store.set('saved.items', this.saved); },
  // the item text as a card: name in the rarity's colour, then each block of the copied text (properties, requirements, mods)
  itemHtml(text) {
    const clean = (s) => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1').replace(/(\d)\(-?[\d.]+\)/g, '$1').trim();
    const secs = String(text).replace(/\r/g, '').split(/\n-{4,}\n?/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean)).filter((s) => s.length);
    return secs.slice(1).map((sec) => '<div class="si-sec">' + sec.map((line) => {
      if (/^\{.*\}$/.test(line)) return ''; // the headers of the advanced copy (Ctrl+Alt+C): "Prefix Modifier …"
      let s = clean(line), tag = '', m;
      if ((m = s.match(/ \((implicit|enchant|rune|desecrated|fractured|crafted|augmented)\)$/))) { s = s.slice(0, -m[0].length); tag = m[1]; }
      if (/^(Corrupted|Unidentified|Mirrored|Split)$/.test(s)) return `<div class="si-bad">${esc(s)}</div>`;
      if (/^(Note|Place into|Right click|Can be|This item|Travel to|Shift click)/i.test(s)) return `<div class="si-flav">${esc(s)}</div>`;
      if ((m = s.match(/^([A-Za-z' ]+): (.+)$/))) return `<div class="si-p">${esc(m[1])}: <b>${esc(m[2])}</b></div>`;
      return `<div class="si-m ${tag === 'augmented' ? '' : tag}">${esc(s)}</div>`;
    }).join('') + '</div>').join('');
  },
  // the name lines and rarity of the copied text
  itemHead(text) {
    const head = String(text).replace(/\r/g, '').split(/\n-{4,}\n?/)[0].split('\n').map((l) => l.trim()).filter(Boolean);
    const rarity = (head.find((l) => /^Rarity:/.test(l)) || '').replace(/^Rarity:\s*/, '');
    const names = head.filter((l) => !/^(Item Class|Rarity):/.test(l)).map((l) => l.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2'));
    return { rarity, name: names[0] || 'Item', base: names[1] || '' };
  },
  // what a sale can be paid in
  SV_CUR: [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb'], ['mirror', 'Mirror of Kalandra']],
  // an item written by hand, in the same layout the game copies, so it is drawn like any other
  svText(f) {
    const L = ['Rarity: ' + f.rarity, f.name || f.base || 'Item']; if (f.name && f.base) L.push(f.base);
    const out = [L.join('\n')];
    const props = f.mods.filter((l) => /^[A-Za-z' ]+: /.test(l)), mods = f.mods.filter((l) => !props.includes(l)); // "Spirit: 123" is a property, the rest are mods
    if (props.length) out.push(props.join('\n'));
    if (f.ilvl) out.push('Item Level: ' + f.ilvl);
    if (mods.length) out.push(mods.join('\n'));
    return out.join('\n--------\n');
  },
  svAdd(text, extra) {
    text = String(text || '').replace(/\r/g, '').trim();
    if (!/^(Item Class|Rarity):/m.test(text)) return false;
    const old = extra ? -1 : this.saved.findIndex((x) => x.text === text); // an item built by hand is always new
    if (extra) { const x = { id: clock.now().toString(36) + Math.random().toString(36).slice(2, 6), text, note: '', fav: false, at: clock.now(), ...extra }; this.saved.unshift(x); this.saved.length = Math.min(this.saved.length, 200); this.svOpen = x.id; toast('Added to favorites', 2000); }
    else if (old >= 0) { const [x] = this.saved.splice(old, 1); x.at = clock.now(); this.saved.unshift(x); this.svOpen = x.id; toast('That item is already in your favorites', 3000); }
    else { const x = { id: clock.now().toString(36) + Math.random().toString(36).slice(2, 6), text, note: '', fav: false, at: clock.now() }; this.saved.unshift(x); this.saved.length = Math.min(this.saved.length, 200); this.svOpen = x.id; toast('Added to favorites', 2000); }
    this.svFx = { id: this.svOpen, kind: 'new' }; this.svSave(); return true;
  },
  drawSaved() {
    const box = $('#psaved');
    if (!box.firstChild) {
      box.innerHTML = `<div class="alhead">Keep the items you want to remember, like a rare you sold or one you want to price later. In the game, point at an item and press <b>Ctrl+C</b>, then paste it here.</div>
        <textarea id="svpaste" rows="2" placeholder="Paste an item here (Ctrl+V)" spellcheck="false"></textarea>
        <div class="row"><button id="svclip" title="Paste whatever you last copied">📋 Paste from clipboard</button><button id="svbuild" title="Write an item in yourself: which item, its mods and what it sold for">✍ Build one by hand</button></div>
        <div id="svform" class="hidden"></div>
        <input id="svq" type="search" placeholder="Find a favorite" class="hidden">
        <div id="svmsg" class="small err hidden"></div><div id="svtotal" class="small hidden"></div><div id="svlist"></div>`;
      $('#svbuild').onclick = () => this.svForm();
      const take = (t) => { const ok = this.svAdd(t); $('#svmsg').classList.toggle('hidden', ok || !String(t).trim()); $('#svmsg').textContent = ok || !String(t).trim() ? '' : 'That does not look like an item copied in the game. Point at an item in the game, press Ctrl+C, then paste.'; if (ok) { $('#svpaste').value = ''; this.drawSaved(); } };
      $('#svpaste').oninput = () => take($('#svpaste').value);
      $('#svclip').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch {} if (!t) { toast('The clipboard is empty. Point at an item in the game, press Ctrl+C, then try again.', 5000); return; } take(t); };
      $('#svq').oninput = () => this.drawSaved();
    }
    const q = $('#svq'), list = $('#svlist'); q.classList.toggle('hidden', this.saved.length < 5);
    const w = q.value.trim().toLowerCase();
    const curName = (id) => (this.SV_CUR.find((c) => c[0] === id) || [id, id])[1], priceTxt = (p) => (p && p.n > 0 ? 'Sold for ' + p.n + ' ' + curName(p.cur) : '');
    const rows = this.saved.filter((x) => !w || (x.text + ' ' + x.note + ' ' + priceTxt(x.price)).toLowerCase().includes(w)).sort((a, b) => (b.fav - a.fav) || b.at - a.at);
    // what the sold ones came to, per currency
    const sums = {}; for (const x of this.saved) if (x.price && x.price.n > 0) sums[x.price.cur] = (sums[x.price.cur] || 0) + x.price.n;
    const tot = $('#svtotal'), keys = Object.keys(sums); tot.classList.toggle('hidden', !keys.length);
    tot.textContent = keys.length ? 'Sold so far: ' + keys.map((k) => Math.round(sums[k] * 100) / 100 + ' ' + curName(k)).join(' + ') + ' (' + this.saved.filter((x) => x.price && x.price.n > 0).length + ' items)' : '';
    if (!this.svNames && !this.svKick) { this.svKick = true; this.svNameList().then(() => this.view === 'saved' && this.drawSaved()); } // the pictures come from the same file as the names
    list.innerHTML = rows.length ? rows.map((x) => {
      const h = this.itemHead(x.text), pic = this.svPic(h), cls = 'r-' + (h.rarity || 'normal').toLowerCase().replace(/[^a-z]/g, '');
      const sold = priceTxt(x.price), note = [sold, x.note].filter(Boolean).join(' · ');
      return `<details class="sv ${cls}${x.fav ? ' pinned' : ''}" data-id="${x.id}"${x.id === this.svOpen ? ' open' : ''}>
        <summary>${pic ? `<img class="svpic" src="${esc(pic)}" alt="" loading="lazy">` : ''}<span class="svn"><b>${esc(h.name)}</b>${h.base && h.base !== h.name ? `<small>${esc(h.base)}</small>` : ''}${note ? `<small class="svnote">${esc(note)}</small>` : ''}</span>
          <button class="svfav${x.fav ? ' on' : ''}" data-a="fav" title="${x.fav ? 'Unpin' : 'Pin to the top of the list'}">${x.fav ? '★' : '☆'}</button><button data-a="edit" title="Change this item">✎</button><button data-a="del" title="Remove from the list">✕</button></summary>
        <div class="svb"><div class="sv-card">${pic ? `<img class="svbig" src="${esc(pic)}" alt="" loading="lazy">` : ''}${this.itemHtml(x.text)}</div>
          <div class="svprice"><label>Sold for</label><input class="svpn" type="number" min="0" step="any" value="${x.price && x.price.n > 0 ? x.price.n : ''}" placeholder="amount"><select class="svpc">${this.SV_CUR.map((c) => `<option value="${c[0]}"${(x.price ? x.price.cur : 'divine') === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select></div>
          <input class="svnoteIn" value="${esc(x.note)}" maxlength="120" placeholder="Note: where it was listed, who bought it…"></div></details>`;
    }).join('') : `<div class="muted alempty">${this.saved.length ? 'No match.' : 'No favorites yet.'}</div>`;
    list.querySelectorAll('.sv').forEach((d) => {
      const x = this.saved.find((s) => s.id === d.dataset.id);
      d.querySelectorAll('summary button').forEach((b) => (b.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (b.dataset.a === 'edit') { this.svForm(x.id); return; }
        if (b.dataset.a === 'fav') { x.fav = !x.fav; if (x.fav) this.svFx = { id: x.id, kind: 'pin' }; } else this.saved.splice(this.saved.indexOf(x), 1);
        this.svSave(); this.drawSaved();
      }));
      d.ontoggle = () => { if (d.open) this.svOpen = x.id; else if (this.svOpen === x.id) this.svOpen = null; };
      d.querySelector('.svnoteIn').onchange = (e) => { x.note = e.target.value.trim(); this.svSave(); this.drawSaved(); };
      const setPrice = () => { const n = parseFloat(d.querySelector('.svpn').value); x.price = n > 0 ? { n, cur: d.querySelector('.svpc').value } : null; this.svSave(); this.drawSaved(); };
      d.querySelector('.svpn').onchange = setPrice; d.querySelector('.svpc').onchange = () => { if (x.price) setPrice(); };
    });
    if (this.svFx) { const f = this.svFx; this.svFx = null; requestAnimationFrame(() => this.svPlay(f)); }
  },
  // the flourish for a favorite: a new one drops in with a gold glow, a pinned one glows and shines; the star spins and throws sparks
  svPlay(f) {
    if (document.hidden || peers.Juice.reduced() || this.view !== 'saved') return;
    const d = [...document.querySelectorAll('#svlist .sv')].find((x) => x.dataset.id === f.id); if (!d) return;
    const cls = f.kind === 'new' ? 'fxnew' : 'fxpin', b = d.querySelector('.svfav');
    d.classList.remove('fxnew', 'fxpin'); void d.offsetWidth; d.classList.add(cls); setTimeout(() => d.classList.remove(cls), 1500);
    if (f.kind === 'new') d.scrollIntoView({ block: 'nearest' });
    if (b) {
      b.classList.add('fxon'); setTimeout(() => b.classList.remove('fxon'), 1000);
      const sp = document.createElement('span'); sp.className = 'favburst'; sp.setAttribute('aria-hidden', 'true');
      sp.innerHTML = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<i style="--a:' + a + 'deg"></i>').join(''); b.appendChild(sp); setTimeout(() => sp.remove(), 900);
    }
  },
  // every base item and unique the app has art for, as names to pick from (the file keeps them in lower case)
  async svNameList() {
    if (this.svNames) return this.svNames;
    const a = (await api.data('item-art')) || {}, small = /^(of|the|and|for|to|in|on|a)$/;
    const tc = (k) => k.split(' ').map((w, i) => (i && small.test(w) ? w : w.replace(/(^|-)([a-z])/g, (m, p, c) => p + c.toUpperCase()))).join(' ');
    const bases = Object.keys(a.bases || {}).map(tc).sort(), uniques = Object.keys(a.uniques || {}).map(tc).sort();
    return (this.svNames = { bases: [...new Set(bases)], uniques: [...new Set(uniques)], art: { bases: a.bases || {}, uniques: a.uniques || {} } });
  },
  // the picture of an item: a unique by its name, anything else by its base type (a magic item's name has the base inside it)
  svPic(h) {
    const A = this.svNames && this.svNames.art; if (!A) return '';
    const n = h.name.toLowerCase(), b = h.base.toLowerCase();
    let p = (h.rarity === 'Unique' && A.uniques[n]) || A.bases[b] || A.bases[n] || A.uniques[n];
    if (!p) { let best = ''; for (const k in A.bases) if (k.length > best.length && k.length >= 8 && (n.includes(k) || b.includes(k))) best = k; if (best) p = A.bases[best]; }
    return p ? iconUrl('https://cdn.poe2db.tw/image/Art/2DItems/' + p.split('/').map(encodeURIComponent).join('/') + '.webp') : '';
  },
  // an item's text back as the form's fields (for editing): the lines of every block after the name, in order
  svFields(text) {
    const clean = (s) => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1').replace(/(\d)\(-?[\d.]+\)/g, '$1').trim();
    const h = this.itemHead(text), f = { rarity: h.rarity || 'Rare', name: h.base ? h.name : '', base: h.base || h.name, ilvl: 0, mods: [] };
    if (!h.base && h.rarity === 'Unique') { f.name = h.name; f.base = ''; }
    for (const sec of String(text).replace(/\r/g, '').split(/\n-{4,}\n?/).slice(1)) for (const raw of sec.split('\n')) {
      const l = clean(raw.trim()).replace(/ \(augmented\)$/, ''), m = l.match(/^Item Level: (\d+)/);
      if (!l || /^\{.*\}$/.test(l)) continue;
      if (m) f.ilvl = +m[1]; else f.mods.push(l);
    }
    return f;
  },
  // properties that are not mods
  SV_PROPS: ['Spirit: #', 'Armour: #', 'Evasion: #', 'Energy Shield: #', 'Physical Damage: #-#', 'Critical Hit Chance: #%', 'Attacks per Second: #', 'Reload Time: # sec', 'Block chance: #%', 'Quality: +#%', 'Requires: Level #', 'Charm Slots: #'],
  // every mod text the game has (data/mods.json, from the trade site's list), written the way the item shows it: "+# to maximum Mana"
  async svMods() {
    if (this.svModList) return this.svModList;
    const m = (await api.data('mods')) || [];
    return (this.svModList = m.map((t) => (/^#%? to /.test(t) ? '+' + t : t)).concat(this.SV_PROPS).map((t) => ({ t, l: t.toLowerCase().replace(/[#+%:]/g, ' ') })));
  },
  // suggestions under the mods box for the line you are typing. Numbers you typed go in place of the #; what is left is selected,
  // and Tab jumps to the next one. Arrow keys + Enter (or a click) pick one.
  svSuggest(ta, box) {
    let list = [], sel = -1, shown = [];
    this.svMods().then((m) => (list = m));
    const line = () => { const v = ta.value, p = ta.selectionStart, a = v.lastIndexOf('\n', p - 1) + 1; let b = v.indexOf('\n', p); if (b < 0) b = v.length; return { a, b, text: v.slice(a, b) }; };
    const hide = () => { box.classList.add('hidden'); sel = -1; shown = []; };
    const mark = () => [...box.children].forEach((c, i) => { c.classList.toggle('on', i === sel); if (i === sel) c.scrollIntoView({ block: 'nearest' }); });
    const show = () => {
      const q = line().text.replace(/[+\-]?\d+(?:\.\d+)?%?/g, ' ').replace(/[#:]/g, ' ').toLowerCase().split(/\s+/).filter(Boolean);
      if (q.join('').length < 2) return hide();
      const rank = (a) => a.sort((x, y) => (y.l.trim().startsWith(q[0]) - x.l.trim().startsWith(q[0])) || x.t.length - y.t.length).slice(0, 8);
      shown = rank(list.filter((x) => q.every((w) => x.l.includes(w))));
      // a typo ("warror"): a word of five or more letters also matches a word that starts with its first four
      if (!shown.length) shown = rank(list.filter((x) => { const ws = x.l.split(/\s+/); return q.every((w) => x.l.includes(w) || (w.length >= 5 && ws.some((t) => t.startsWith(w.slice(0, 4))))); }));
      if (!shown.length) return hide();
      sel = -1; box.innerHTML = shown.map((x, i) => '<div data-i="' + i + '">' + esc(x.t) + '</div>').join(''); box.classList.remove('hidden');
    };
    const pick = (i) => {
      const x = shown[i]; if (!x) return; const { a, b, text } = line(), nums = text.match(/\d+(?:\.\d+)?/g) || []; let k = 0;
      const out = x.t.replace(/#/g, () => (k < nums.length ? nums[k++] : '#'));
      ta.value = ta.value.slice(0, a) + out + ta.value.slice(b); ta.focus();
      const first = out.indexOf('#'); if (first >= 0) ta.setSelectionRange(a + first, a + first + 1); else ta.setSelectionRange(a + out.length, a + out.length);
      hide();
    };
    ta.addEventListener('input', show);
    ta.addEventListener('keydown', (e) => {
      const open = !box.classList.contains('hidden');
      if (open && e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % shown.length; mark(); }
      else if (open && e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % shown.length; mark(); }
      else if (open && sel >= 0 && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); pick(sel); }
      else if (open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
      else if (e.key === 'Tab' && !e.shiftKey) { const { a, text } = line(), j = text.indexOf('#', ta.selectionEnd - a); if (j >= 0) { e.preventDefault(); ta.setSelectionRange(a + j, a + j + 1); } }
    });
    ta.addEventListener('blur', () => setTimeout(hide, 150));
    box.addEventListener('mousedown', (e) => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); pick(+d.dataset.i); } });
  },
  // the "build one by hand" form: which item it was, its mods, what it sold for
  svForm(editId) {
    const f = $('#svform'), ed = editId ? this.saved.find((x) => x.id === editId) : null;
    if (!ed && !f.classList.contains('hidden')) { f.classList.add('hidden'); return; }
    f.innerHTML = `<div class="svf">
      <div class="row"><select id="sfr" title="Rarity"><option>Rare</option><option>Unique</option><option>Magic</option><option>Normal</option></select><input id="sfn" list="svnames" placeholder="Item name, e.g. Mind Crusher" maxlength="80" autocomplete="off"><datalist id="svnames"></datalist></div>
      <div class="row"><input id="sfb" list="svbases" placeholder="What it is, e.g. Rattling Sceptre" maxlength="80" autocomplete="off"><datalist id="svbases"></datalist><input id="sfi" type="number" min="1" max="100" placeholder="Item level"></div>
      <div class="svta"><textarea id="sfm" rows="4" placeholder="Properties and mods, one per line. Start typing a mod, e.g. &quot;max mana&quot;, and pick it from the list&#10;e.g.&#10;Spirit: 123&#10;+122 to maximum Mana" spellcheck="false" autocomplete="off"></textarea><div id="sfsug" class="hidden"></div></div>
      <div class="row svprice"><label>Sold for</label><input id="sfp" type="number" min="0" step="any" placeholder="amount" title="Leave empty if it has not sold"><select id="sfc">${this.SV_CUR.map((c) => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select></div>
      <div class="row"><button id="sfok" class="main">${ed ? 'Save changes' : 'Add to favorites'}</button><button id="sfno">Cancel</button><span id="sfmsg" class="small err"></span></div></div>`;
    f.classList.remove('hidden'); $('#sfn').focus();
    if (ed) { // editing: the fields start as the item is now
      const v = this.svFields(ed.text); if (![...$('#sfr').options].some((o) => o.value === v.rarity)) $('#sfr').add(new Option(v.rarity));
      $('#sfr').value = v.rarity; $('#sfn').value = v.name; $('#sfb').value = v.base; $('#sfi').value = v.ilvl || ''; $('#sfm').value = v.mods.join(String.fromCharCode(10));
      if (ed.price) { $('#sfp').value = ed.price.n; $('#sfc').value = ed.price.cur; }
      f.scrollIntoView({ block: 'nearest' });
    }
    // the names to pick from: every base item and unique the app knows (data/item-art.json), and what poe.ninja prices
    this.svNameList().then((L) => {
      const opt = (arr) => arr.map((n) => `<option value="${esc(n)}">`).join('');
      const priced = [...new Set(this.pool().map((r) => r.name))].filter((n) => !L.uniques.includes(n) && !L.bases.includes(n));
      if ($('#svbases')) { $('#svbases').innerHTML = opt(L.bases); $('#svnames').innerHTML = opt(L.uniques) + opt(L.bases) + opt(priced.slice(0, 1500)); }
    });
    $('#sfn').onchange = async () => { // a unique's name: the rarity follows; a base item's name typed in the name box: it moves to "what it is"
      const L = await this.svNameList(), v = $('#sfn').value.trim().toLowerCase();
      if (L.uniques.some((u) => u.toLowerCase() === v)) $('#sfr').value = 'Unique';
    };
    this.svSuggest($('#sfm'), $('#sfsug'));
    $('#sfno').onclick = () => f.classList.add('hidden');
    $('#sfok').onclick = async () => {
      let name = $('#sfn').value.trim(), base = $('#sfb').value.trim();
      const L = await this.svNameList(); // "Rattling Sceptre" typed as the name is the item it is, not a name a rare was given
      if (name && !base && L.bases.some((b) => b.toLowerCase() === name.toLowerCase()) && $('#sfr').value !== 'Unique') { base = L.bases.find((b) => b.toLowerCase() === name.toLowerCase()); name = ''; }
      if (!name && !base) { $('#sfmsg').textContent = 'Give the item a name or say what it is.'; return; }
      const mods = $('#sfm').value.split('\n').map((l) => l.trim()).filter(Boolean), n = parseFloat($('#sfp').value);
      const text = this.svText({ rarity: $('#sfr').value, name, base, ilvl: parseInt($('#sfi').value) || 0, mods });
      const price = n > 0 ? { n, cur: $('#sfc').value } : null;
      if (ed) { ed.text = text; ed.price = price; ed.manual = true; this.svOpen = ed.id; this.svSave(); toast('Changed', 2000); }
      else this.svAdd(text, { manual: true, price });
      f.classList.add('hidden'); this.drawSaved();
    };
  },
  drawCompare() {
    const el = $('#pcompare'), [a, b] = this.picks;
    if (!a) { el.classList.add('hidden'); $('#pdetail').classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<span class="x" title="clear">✕</span>` + (b
      ? `<div class="cmp">${iconHtml(a.icon, a.name)} 1 <b>${esc(a.name)}</b> = <b>${this.fmt(a.v / b.v)}</b> ${iconHtml(b.icon, b.name)} ${esc(b.name)}</div><span class="muted small">1 ${esc(b.name)} = ${this.fmt(b.v / a.v)} ${esc(a.name)}</span>`
      : `<div class="cmp">${iconHtml(a.icon, a.name)} <b>${esc(a.name)}</b> selected — click a second row to compare</div>`);
    $('.x', el).onclick = () => { this.picks = []; this.draw(); };
    this.drawDetail();
  },
  // the row (or currency) behind a "id|name" key, from the list on show or the currency list
  rowByKey(key) {
    const [id, ...n] = key.split('|'), name = n.join('|');
    return this.pool().find((x) => x.id === id && x.name === name) || (this.curRows || []).find((x) => x.id === id && x.name === name) || (this.extra || []).find((x) => x.id === id && x.name === name) || null;
  },
  // ── the three carousels on top: the eight currencies that rose most and fell most this week, for cheap, middle and expensive currency ──
  // "Early / Mid / Late season" is by price: what you use while levelling and starting to craft, what you save for mid-league, and the late-league big spenders.
  TIERS: [
    ['Early season', 0, 0.03, 'Cheap everyday currency, the kind you use while levelling and starting to craft (worth under 0.03 Divine each).', 'Cheap everyday currency, used while levelling and starting to craft.'],
    ['Mid season', 0.03, 1, 'Mid-priced currency (0.03 to 1 Divine each), what most crafting is spent on.', 'Mid-priced currency, what most crafting is spent on.'],
    ['Late season', 1, Infinity, 'The expensive end: currency worth 1 Divine or more each.', 'The expensive end, saved for and spent late in a league.']
  ],
  // the season group of a currency and the reasons for it, specific to this item (the same price rule the carousels use)
  tierIndex(v) { const d = this.divOf(v); return this.TIERS.findIndex(([, lo, hi]) => d >= lo && d < hi); },
  tierOf(r, info) {
    if (!r || r.ty !== 'Currency' || !(r.v > 0)) return '';
    const i = this.tierIndex(r.v), t = this.TIERS[i]; if (!t) return '';
    const d = this.divOf(r.v), short = (k) => this.TIERS[k][0].replace(' season', ''), div = (x) => this.fmt(x) + ' Divine';
    const all = (this.curRows || []).filter((x) => x.ty === 'Currency' && x.v > 0), dear = all.filter((x) => x.v > r.v).length + 1; // 1 = the most expensive
    const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
    const range = t[1] === 0 ? 'under ' + div(t[2]) : t[2] === Infinity ? div(t[1]) + ' or more' : div(t[1]) + ' to ' + div(t[2]);
    const why = [`Worth <b>${div(d)}</b> each, inside ${t[0]}\u2019s range (${range}). ${dear === 1 ? 'The most expensive' : 'The ' + ord(dear) + ' most expensive'} of ${all.length} currencies.`];
    if (r.id === this.primaryId) why[0] = `Worth <b>1 Divine</b>: it is the unit every price here is measured in, and ${t[0]}\u2019s range starts at 1 Divine.`;
    // close to a line: it can change group when the price moves
    const near = [[t[1], i - 1], [t[2], i + 1]].find(([line, k]) => this.TIERS[k] && line > 0 && isFinite(line) && Math.max(d, line) / Math.min(d, line) <= 1.35);
    if (near && r.id !== this.primaryId) why.push(`It is close to the ${short(i)} / ${short(near[1])} line (${div(near[0])}), so it can move between the two as its price changes.`);
    // its family: Lesser / Greater / Perfect versions of one currency
    const base = (n) => n.replace(/^(Lesser|Greater|Perfect) /, ''), rank = (n) => ['Lesser', 'Greater', 'Perfect'].indexOf(n.split(' ')[0]) + 1 || 1.5;
    const fam = all.filter((x) => base(x.name) === base(r.name)).sort((a, b) => rank(a.name) - rank(b.name));
    if (fam.length > 1) why.push('Same currency, stronger versions: ' + fam.map((x) => { const w = x === r || (x.id === r.id && x.name === r.name) ? 'b' : 'span', kind = /^(Lesser|Greater|Perfect) /.test(x.name) ? x.name.split(' ')[0] : 'Plain'; return `<${w}>${kind} ${short(this.tierIndex(x.v))}</${w}>`; }).join(' \u2192 ') + '. Each step up costs more, so the stronger the version, the later it belongs.');
    if (info && info.l >= 2) why.push(`It starts dropping at area level <b>${info.l}</b>${info.l >= 70 ? ', so it mostly turns up in high-level endgame areas.' : '.'}`);
    if (this.divOf(r.vol) < 3 && r.id !== this.primaryId) why.push('Hardly traded, so its price is shaky and it is left out of the carousels.');
    return `<b>${t[0]}</b>${why.map((x) => '<span class="itwhy">' + x + '</span>').join('')}`;
  },
  divOf(v) { return prates.divOf(this, v); }, // a price in Divine, whatever unit poe.ninja uses
  pct(x) { return pfmt.pct(x); },
  // the three rates everything else is measured in: Exalted and Chaos against Divine, and Exalted against Chaos
  drawRates() {
    const box = $('#prates'); if (!box) return;
    const d = this.primaryId, ex = this.rateOf('exalted'), ch = this.rateOf('chaos');
    if (!d || !ex || !ch) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    const ico = (id) => { const u = this.icons.get(id); return u ? iconHtml(u, this.nm[id] || id, 'ui') : ''; }, name = (id) => (this.nm[id] || id).replace(/ Orb$/, '');
    const one = (from, n, to) => `<span class="prt" title="${esc('1 ' + name(from) + ' buys ' + this.fmt(n) + ' ' + name(to))}"><b>1</b>${ico(from)}<i>=</i><b>${this.fmt(n)}</b>${ico(to)}<small>${esc(name(to))}</small></span>`;
    box.innerHTML = '<span class="ptl">Rates</span>' + one(d, ex, 'exalted') + one('chaos', ex / ch, 'exalted') + one(d, ch, 'chaos');
    box.classList.toggle('hidden', this.away);
  },
  drawMovers() {
    this.drawRates();
    const box = $('#pmovers'); if (!box) return;
    clearInterval(this.mvT);
    const cur = this.searched().filter((r) => r.ty && r.id !== this.primaryId && r.ch != null && isFinite(r.ch) && r.v > 0 && this.divOf(r.vol) >= 3); // quiet items swing wildly on a few trades, so they are left out
    if (!cur.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    const chip = (r) => `<span class="mvc" data-id="${esc(r.id + '|' + r.name)}">${iconHtml(r.icon, r.name)}<b class="${r.ch > 0 ? 'up' : 'down'}">${this.pct(r.ch)}</b></span>`;
    box.innerHTML = this.TIERS.map(([name, lo, hi, tip], i) => {
      const rows = cur.filter((r) => { const d = this.divOf(r.v); return d >= lo && d < hi; });
      const up = rows.filter((r) => r.ch > 0).sort((a, b) => b.ch - a.ch).slice(0, 8), dn = rows.filter((r) => r.ch < 0).sort((a, b) => a.ch - b.ch).slice(0, 8);
      const slide = (cls, mark, word, list, none) => `<div class="sl ${cls}"><span class="mvl" title="${esc(tip + ' Top 8 gainers and losers over the last 7 days. Click to switch.')}"><b>${name.replace(' season', '<span class="ss"> season</span>')}</b><small><i class="${cls === 'g' ? 'up' : 'down'}">${mark}</i> ${word}</small></span><span class="mvr">${list.length ? list.map(chip).join('') : `<span class="muted small">${none}</span>`}</span></div>`;
      return `<div class="mv" data-s="0" data-i="${i}">${slide('g', '▲', 'Gainers', up, 'Nothing rose this week')}${slide('l', '▼', 'Losers', dn, 'Nothing fell this week')}</div>`;
    }).join('');
    box.classList.toggle('hidden', this.away);
    this.mvTick = 0;
    $$('#pmovers .mv').forEach((m) => (m.onclick = () => { m.dataset.s = m.dataset.s === '0' ? '1' : '0'; }));
    // pressing an item opens its whole price history (the chart set to the whole season); pressing it again closes it
    $$('#pmovers .mvc').forEach((c) => (c.onclick = (e) => {
      e.stopPropagation();
      const r = this.rowByKey(c.dataset.id); if (!r) return;
      if (this.picks.length === 1 && this.picks[0].id === r.id && this.picks[0].name === r.name) this.picks = []; else { store.set('prange', 'all'); this.picks = [r]; }
      this.draw();
    }));
    this.mvT = setInterval(() => { // one carousel turns every 2.5 s, so each one turns every 7.5 s and never all together
      const on = $('#tab-prices').classList.contains('on'), ms = $$('#pmovers .mv'), m = ms[this.mvTick++ % ms.length];
      if (on && m && !m.matches(':hover')) m.dataset.s = m.dataset.s === '0' ? '1' : '0';
    }, 2500);
  },
  paintStatus() { $('#pstatus').textContent = this.stat || ''; $('#pstatus').title = 'Data: poe.ninja, ' + $('#league').value; },
  // how old the league is: poe.ninja keeps a daily price history from the first day of a league, so the oldest day in it is the start
  async loadSeason(league) {
    this.seasonTxt = ''; this.seasonHtml = ''; $('#pseason').innerHTML = '';
    if (/^(HC )?(Standard|Hardcore)$/i.test(league)) { this.paintStatus(); this.draw(); return; }
    let se = this.seasons[league];
    if (se === undefined) {
      se = null;
      try {
        const r = await api.ninja('/exchange/current/details?league=' + encodeURIComponent(league) + '&type=Currency&id=exalted-orb');
        const ts = r && r.ok ? (r.data.pairs || []).flatMap((p) => (p.history || []).map((h) => Date.parse(h.timestamp))).filter((x) => x > 0) : [];
        if (ts.length) { const t0 = Math.min(...ts); se = { start: t0, day: Math.max(1, Math.floor((clock.now() - t0) / 864e5) + 1) }; }
      } catch {}
      this.seasons[league] = se;
    }
    if ($('#league').value !== league || !se) { this.paintStatus(); return; }
    const when = new Date(se.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    this.seasonTxt = 'season day ' + se.day; this.season = se; this.seasonHtml = this.seasonBox(se, when);
    $('#pseason').innerHTML = this.seasonHtml; this.paintStatus(); $('#pseason').classList.toggle('hidden', this.away);
  },
  seasonBox(se, when) {
    const d = se.day, stage = d <= 7 ? ['First week', 'Prices swing a lot while few players trade. Exalted and Chaos fall fastest, because they drop in the biggest numbers. Do not hold a pile of them: spend them, or convert them into Divines. One day\u2019s price means little.']
      : d <= 28 ? ['Weeks 2 to 4', 'Exalted keeps sliding against Divine as more of them enter the game; most of the fall is over by about week 4. Divines and rare items settle. Selling extra Exalted early beats waiting.']
        : d <= 70 ? ['Mid season', 'Prices move slowly now. Divine is what to store value in. Items that few people have (Mirror level) tend to creep up as currency piles up.']
          : ['Late season', 'Prices are steady and trades are fewer. Expect gentle drifts, and a rush of selling near the end as players quit.'];
    return '<details><summary><b>Season day ' + d + '</b> <small>' + stage[0] + ' ▾</small></summary><div class="small">' + stage[1] + '<div class="muted">A rule of thumb from past leagues, not a promise. The chart and tips below use this league\u2019s own prices. Click an item in the list to see them.</div></div></details>';
  },
  // the history of one item (every day of the league), cached
  async hist(r) {
    if (!r || !r.det || !r.ty) return null;
    const league = $('#league').value, key = league + '|' + r.ty + '|' + r.det; if (this.hc.has(key)) return this.hc.get(key);
    const res = await api.ninja('/exchange/current/details?league=' + encodeURIComponent(league) + '&type=' + encodeURIComponent(r.ty) + '&id=' + encodeURIComponent(r.det));
    const out = res && res.ok ? pninja.parseHistory(res.data) : [];
    if (res && res.ok) this.hc.set(key, out);
    return res && res.ok ? out : null;
  },
  // the price series in the unit you chose (falls back to the currency it trades most against)
  seriesFor(h, wantId) { return pninja.seriesFor(h, wantId); },
  async drawDetail(box = $('#pdetail'), r = this.picks.length === 1 ? this.picks[0] : null, own = false) { // own: a chart for an item picked elsewhere (the Atlas tab), not the Market list's pick
    if (!r || (!own && this.away)) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    if (!r.det || !r.ty) { box.innerHTML = '<div class="muted small">The full chart is for items on the currency exchange. For this one, the small line in the list is the last 7 days.</div>'; return; }
    const token = (box._tok = (box._tok || 0) + 1), live = () => token === box._tok && (own || this.picks[0] === r); box.innerHTML = '<div class="muted small">Loading ' + esc(r.name) + '\u2026</div>';
    let h = null; try { h = await this.hist(r); } catch {}
    if (!live()) return;
    if (!h || !h.length) { box.innerHTML = '<div class="muted small">No price history for ' + esc(r.name) + ' yet.</div>'; return; }
    const want = this.uid, S = await this.series(h, r, want), ref = want === this.primaryId ? S : await this.series(h, r, this.primaryId);
    if (!live()) return;
    this.paintDetail(r, S, ref, box); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  paintDetail(r, S, ref, box = $('#pdetail')) {
    const range = store.get('prange', '14'), N = range === 'all' ? S.pts.length : Math.min(+range, S.pts.length);
    const pts = S.pts.slice(-N), fmtD = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), nm = (id) => this.nm[id] || id, ic = this.icons.get(S.id);
    const first = pts[0], last = pts[pts.length - 1], chg = first && first.v ? ((last.v - first.v) / first.v) * 100 : 0;
    const hi = pts.reduce((a, p) => (p.v > a.v ? p : a), pts[0]), lo = pts.reduce((a, p) => (p.v < a.v ? p : a), pts[0]);
    const btn = [['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['all', 'Season']].map(([v, l]) => '<button data-pr="' + v + '"' + (v === range ? ' class="on"' : '') + '>' + l + '</button>').join('');
    const whole = range === 'all' || N < +range, days = pts.length;
    const T = this.tips(r, S, ref), unitTxt = (ic ? iconHtml(ic, nm(S.id), 'ui') : '') + ' ' + esc(nm(S.id));
    box.innerHTML = '<div class="pdh"><span class="x" title="Close">\u2715</span>' + iconHtml(r.icon, r.name) + '<b>' + esc(r.name) + '</b> <span class="muted small">in ' + unitTxt + '</span></div>'
      + '<div class="pdr"><div class="seg" id="prange">' + btn + '</div></div>'
      + '<div class="pdp muted small">' + fmtD(first.t) + ' \u2013 ' + fmtD(last.t) + ' \u00b7 ' + days + ' day' + (days === 1 ? '' : 's') + (whole && range !== 'all' ? ' (all the league has so far)' : whole ? ' (the whole season so far)' : '') + '</div>'
      + '<div class="pdc">' + this.chart(pts, S.id) + '<div class="pdtip"></div></div>'
      + '<div class="pds small"><span>Now <b>' + this.fmt(last.v) + '</b></span><span>High <b>' + this.fmt(hi.v) + '</b> <i>' + fmtD(hi.t) + '</i></span><span>Low <b>' + this.fmt(lo.v) + '</b> <i>' + fmtD(lo.t) + '</i></span><span class="' + (chg > 0 ? 'up' : chg < 0 ? 'down' : '') + '">' + (chg > 0 ? '+' : '') + Math.round(chg) + '% over this period</span></div>'
      + (T.items.length ? '<div class="pdt"><div class="pdv ' + T.cls + '">' + T.chip + '</div><ul>' + T.items.map((x) => '<li>' + x + '</li>').join('') + '</ul><div class="muted small">Rules of thumb from this league\u2019s chart and past leagues. Not a promise.</div></div>' : '');
    $('.x', box).onclick = () => { if (box.id === 'atdetail') { peers.Atlas.open = ''; box.classList.add('hidden'); } else { this.picks = []; this.draw(); } };
    $$('#prange button', box).forEach((b) => (b.onclick = () => { store.set('prange', b.dataset.pr); this.paintDetail(r, S, ref, box); }));
    this.chartHover(box, pts, S.id);
  },
  chart(pts, uid) {
    const W = 560, H = 170, L = 46, R = 8, T = 8, B = 20, vh = 22, w = W - L - R, h = H - T - B;
    let mn = Math.min(...pts.map((p) => p.v)), mx = Math.max(...pts.map((p) => p.v)); const pad = (mx - mn) * 0.08 || mx * 0.05 || 1; mn = Math.max(0, mn - pad); mx += pad;
    const X = (i) => L + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w), Y = (v) => T + h - ((v - mn) / (mx - mn)) * (h - vh * 0.4), mv = Math.max(...pts.map((p) => p.vol)) || 1;
    const up = pts[pts.length - 1].v >= pts[0].v, col = up ? '#6cbf6a' : '#d2553f', line = pts.map((p, i) => X(i).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
    const ticks = [0, 0.5, 1].map((k) => { const v = mn + (mx - mn) * k, y = Y(v); return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="pg"/><text x="' + (L - 5) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + this.fmt(v) + '</text>'; }).join('');
    const nx = Math.min(5, pts.length), xl = Array.from({ length: nx }, (_, k) => Math.round((k / Math.max(1, nx - 1)) * (pts.length - 1))).filter((v, i, a) => a.indexOf(v) === i).map((i) => '<text x="' + X(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="' + (i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle') + '">' + new Date(pts[i].t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</text>').join('');
    const bw = Math.max(2, Math.min(18, w / pts.length - 2)), bars = pts.map((p, i) => { const bh = Math.max(1, (p.vol / mv) * vh); return '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + (T + h - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" class="pv"/>'; }).join('');
    const area = 'M' + X(0).toFixed(1) + ',' + (T + h) + ' L' + line.replace(/ /g, ' L') + ' L' + X(pts.length - 1).toFixed(1) + ',' + (T + h) + ' Z';
    return '<svg class="pchart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" data-l="' + L + '" data-w="' + w + '">' + ticks + bars + '<path d="' + area + '" fill="' + col + '" opacity=".14"/><polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' + pts.map((p, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (pts.length > 40 ? 0 : 2.6) + '" fill="' + col + '"/>').join('') + '<line class="pcx" x1="0" x2="0" y1="' + T + '" y2="' + (T + h) + '" style="display:none"/>' + xl + '</svg>';
  },
  chartHover(box, pts, uid) {
    const svg = $('.pchart', box), tip = $('.pdtip', box); if (!svg) return;
    const show = (e) => {
      const rc = svg.getBoundingClientRect(), L = +svg.dataset.l, w = +svg.dataset.w, px = ((e.clientX - rc.left) / rc.width) * 560;
      const i = Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / w) * (pts.length - 1)))), p = pts[i], prev = pts[i - 1], x = L + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w);
      const cx = $('.pcx', svg); cx.setAttribute('x1', x); cx.setAttribute('x2', x); cx.style.display = '';
      const d = prev ? ((p.v - prev.v) / prev.v) * 100 : null;
      tip.innerHTML = '<b>' + new Date(p.t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + '</b> \u00b7 ' + this.fmt(p.v) + (d != null ? ' <span class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '+' : '') + d.toFixed(1) + '% on the day before</span>' : '') + ' \u00b7 traded ' + this.fmt(p.vol);
      tip.classList.add('on');
    };
    svg.onmousemove = show; svg.onmouseleave = () => { $('.pcx', svg).style.display = 'none'; tip.classList.remove('on'); };
  },
  // tips: is it worth converting, keeping or selling? From the chart of this league and what community guides report about past leagues
  tips(r, S, ref) {
    const nm = (id) => this.nm[id] || id, pts = S.pts, n = pts.length, cur = pts[n - 1].v, ago = (k) => pts[Math.max(0, n - 1 - k)].v, pc = (k) => (n > 1 ? ((cur - ago(k)) / ago(k)) * 100 : 0);
    const hi = Math.max(...pts.map((p) => p.v)), lo = Math.min(...pts.map((p) => p.v)), pos = hi > lo ? (cur - lo) / (hi - lo) : 0.5;
    const d3 = pc(3), d7 = pc(7), early = this.season ? this.season.day <= 28 : false, day = this.season ? this.season.day : 0;
    const vols = pts.slice(-8).map((p) => p.vol), avgV = vols.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, vols.length - 1), thin = vols.length >= 4 && vols[vols.length - 1] < avgV * 0.3;
    const id = r.id, base = ['exalted', 'chaos', 'alch', 'regal', 'transmute', 'aug', 'chance'].includes(id), pct = (v) => (v > 0 ? '+' : '') + Math.round(v) + '%', unit = nm(S.id);
    const out = []; let chip = 'Nothing to say yet', cls = '';
    if (base) {
      out.push('<b>' + esc(r.name) + '</b> is a working currency: more of it drops than of the higher ones, so it usually <b>loses value against Divine Orbs</b> over a league, most of all in the first weeks. Do not sit on a big stack; convert what you will not spend.');
      chip = 'Worth converting'; cls = 'warn';
      if (n >= 3 && d3 > 15) { out.push('It is <b class="up">up ' + Math.round(d3) + '%</b> in 3 days against ' + esc(unit) + ' (a bounce). A good moment to convert.'); }
      else if (n >= 3 && d3 < -15) { out.push('It has <b class="down">fallen ' + Math.abs(Math.round(d3)) + '%</b> in 3 days against ' + esc(unit) + ' and is still sliding. Waiting costs you; convert soon.'); }
      if (!early && day && n >= 7 && Math.abs(d7) < 8) { out.push('This late in the season it has settled (' + pct(d7) + ' this week), so holding what you need is fine.'); chip = 'Fine to hold'; cls = ''; }
    } else if (id === 'divine') {
      out.push('<b>Divine Orbs</b> are the store of value: they hold their worth against Exalted and Chaos far better. They usually lose value against Mirror of Kalandra over a league, so for a long hold the very top items do better, but they are hard to trade.');
      chip = 'Worth keeping'; cls = 'good';
      if (n >= 3 && d3 > 10) out.push('Up ' + Math.round(d3) + '% in 3 days against ' + esc(unit) + ': selling a few for Exalted now gets a good price.');
    } else if (id === 'mirror') {
      out.push('<b>Mirror of Kalandra</b> tends to <b>climb against Divine</b> as the league goes on and more currency enters the game. A long-term hold, but only a few trade, so selling can take time and the price you see is rough.');
      chip = 'Hold'; cls = 'good';
    } else if (n >= 4) {
      if (pos >= 0.85 && n >= 5) { chip = 'Near its high'; cls = 'warn'; out.push('Close to its highest price this league (' + this.fmt(hi) + '). If you do not need it, selling is good value.'); }
      else if (pos <= 0.15 && n >= 5) { chip = 'Near its low'; cls = 'good'; out.push('Close to its lowest price this league (' + this.fmt(lo) + '). Cheap to buy, and not a good time to sell.'); }
      else if (d3 <= -15) { chip = 'Falling'; cls = 'warn'; out.push('Down ' + Math.abs(Math.round(d3)) + '% in 3 days. To sell, sooner is better; to buy, wait a few days.'); }
      else if (d3 >= 15) { chip = 'Rising'; cls = ''; out.push('Up ' + Math.round(d3) + '% in 3 days. Selling into a rise often pays; buying now is chasing the price.'); }
      else { chip = 'Steady'; cls = ''; out.push('Moving gently (' + pct(d7) + ' this week). No rush either way.'); }
    }
    if (n >= 5 && !base && id !== 'divine' && id !== 'mirror' && day && day <= 7) out.push('It is only day ' + day + ' of the season: prices swing a lot and few trades back them.');
    if (thin) out.push('Far fewer trades than usual today, so today\u2019s price may not be real. Check again tomorrow before a big sale.');
    if (n < 3) out.push('Only ' + n + ' day' + (n === 1 ? '' : 's') + ' of history, too little for a trend.');
    return { chip, cls, items: out };
  },
  heatColor(ch) { return pfmt.heatColor(ch); },
  drawHeat() {
    const rows = this.filtered().filter((r) => r.v > 0).slice(0, 120);
    if (!rows.length) { $('#pheat').innerHTML = '<div class="muted">No data.</div>'; return; }
    // tile size by trade volume (exchange) or listing count (items)
    const w = (r) => r.vol || r.n || 0, sorted = [...rows].map(w).sort((a, b) => b - a);
    const big = sorted[Math.min(4, sorted.length - 1)], wide = sorted[Math.min(14, sorted.length - 1)];
    $('#pheat').innerHTML = rows.map((r) => {
      const s = w(r), cls = s > 0 && s >= big ? 'big' : s > 0 && s >= wide ? 'wide' : '';
      return `<div class="tile ${cls}" style="background:${this.heatColor(r.ch)}" data-id="${esc(r.id + '|' + r.name)}" title="${esc(r.name)} — ${this.fmt(this.val(r.v))} ${esc(this.uname)}${r.ch != null ? ' · 7d ' + Math.round(r.ch) + '%' : ''}">
        <div class="n">${iconHtml(r.icon, r.name, 'ti')}${esc(r.name)}</div>
        <div><span class="c">${r.ch != null ? (r.ch > 0 ? '+' : '') + Math.round(r.ch) + '%' : '—'}</span> <span style="opacity:.85">${this.money(r.v)}</span></div></div>`;
    }).join('') + '';
    $('#pheat').insertAdjacentHTML('afterend', '');
    $$('#pheat .tile').forEach((t) => (t.onclick = () => { this.pick(t.dataset.id); }));
    if (!$('#heatLegend')) $('#pheat').insertAdjacentHTML('afterend', `<div id="heatLegend" class="legendbar"><span>🟥 falling (7 days)</span><span>bigger tile = more traded</span><span>rising 🟩</span></div>`);
    $('#heatLegend').classList.toggle('hidden', this.view !== 'heat');
  },
  // Flip finder: compares poe.ninja's average value with the rate in the item's most-traded pair.
  flips() { return pflips.findFlips(this); },
  drawFlip() {
    const f = this.flips();
    const liquid = this.rows.filter((r) => (r.vol || r.n) && r.ch != null);
    const vols = liquid.map((r) => r.vol || r.n).sort((a, b) => a - b), med = vols[Math.floor(vols.length / 2)] || 0;
    const movers = liquid.filter((r) => (r.vol || r.n) >= med);
    const up = [...movers].sort((a, b) => b.ch - a.ch).slice(0, 5), down = [...movers].sort((a, b) => a.ch - b.ch).slice(0, 5);
    const row = (r, right) => `<div class="flip">${iconHtml(r.icon, r.name)}<div>${esc(r.name)}<div class="muted small">${right[1]}</div></div><span class="g ${right[2]}">${right[0]}</span></div>`;
    let h = `<div class="warnbox">Ideas, not guarantees: prices are averages and update about hourly. Check the in-game Currency Exchange before trading.</div>`;
    h += `<h3>Cross-rate gaps</h3>`;
    h += f.length ? f.map((r) => row(r, [
      (r.gap > 0 ? '+' : '') + Math.round(r.gap * 100) + '%',
      r.gap < 0 ? `Cheaper when bought with ${esc(r.pair)} (${this.fmt(this.val(r.implied))} vs avg ${this.fmt(this.val(r.v))} ${esc(this.uname)})`
                : `Sells higher into ${esc(r.pair)} (${this.fmt(this.val(r.implied))} vs avg ${this.fmt(this.val(r.v))} ${esc(this.uname)})`,
      r.gap < 0 ? 'up' : 'gold'])).join('') : `<div class="muted small">No gaps above 3% among liquid items in this category${this.view === 'flip' && $('#ptype').value.startsWith('st:') ? ' (only works for currency-exchange categories)' : ''}.</div>`;
    h += `<h3>Rising (7 days)</h3>` + (up.map((r) => row(r, ['+' + Math.round(r.ch) + '%', this.money(r.v), 'up'])).join('') || '<div class="muted small">—</div>');
    h += `<h3>Falling (7 days)</h3>` + (down.map((r) => row(r, [Math.round(r.ch) + '%', this.money(r.v), 'down'])).join('') || '<div class="muted small">—</div>');
    $('#pflip').innerHTML = h;
  }
};
return { Prices, pretty };
}
