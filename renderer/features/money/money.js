// ═════════════════════════════════════════════════════════════════════════
// MONEY: ways to earn currency, taken from one video (data/money.json). It works like a coach: the home page suggests the next way to try, and a way is walked through one step at a time
// (the idea, each step with a Done button, then the end: quiz, prices and your stash, and a log of what you earned). "My progress" adds it all up.
// Everything you tick or type is kept on this PC; prices come from the same poe.ninja lists as the Atlas tab.
// ═════════════════════════════════════════════════════════════════════════
import { $, $$, esc, toast } from '../../lib/dom.js';
import { iconHtml } from '../../lib/icons.js';
import * as progress from './progress.js';
import * as text from './text.js';
import { WS_TIERS, createWaystoneLookup } from './waystones.js';

// Everything the guide needs from the rest of the page is handed in: the app's api, what is saved, the clock, the market lists (prices, atlas),
// the Regex tab (for the vendor search strings) and the item tooltip. Nothing here looks for a global.
export function createMoney({ api, store, clock, prices, atlas, regex, itemTip }) {
  const Money = {
    data: null, ready: false, busy: null, open: '', openU: '', view: 'home', hl: '', qopen: false, range: 'all', word: '', qi: 0, wrong: {}, defOpen: '',
    status: store.get('moneyStatus', {}), steps: store.get('moneySteps', {}), log: store.get('moneyLog', []), stash: store.get('moneyStash', {}), quiz: store.get('moneyQuiz', {}),
    save() { store.set('moneyStatus', this.status); store.set('moneySteps', this.steps); store.set('moneyLog', this.log); store.set('moneyStash', this.stash); store.set('moneyQuiz', this.quiz); },
    // the tab was opened (pressed again while already open: back to the start page, not inside a way)
    showTab(again) { if (again && this.ready && this.view !== 'home') this.nav('home'); return this.show(); },
    async show() {
      if (!this.ready) { this.ready = true; this.init(); }
      if (!this.data) this.data = (await api.data('money')) || { plays: [] };
      this.draw();
      const r = await this.load(clock.now() - this.stamp > prices.EVERY); // back on the tab after a while: ask again
      this.wsEnsure();
      return r;
    },
    // see Prices: only while this tab is open, every half hour; the guide is drawn again with the new prices
    stamp: 0,
    freshen() { if (this.ready && clock.now() - this.stamp > prices.EVERY) this.load(true); },
    async load(fresh) {
      while (this.busy) await this.busy;
      this.stamp = clock.now();
      this.busy = this.loadRows(fresh).finally(() => { this.busy = null; });
      await this.busy; this.draw();
    },
    init() {
      itemTip.init(); itemTip.watch($('#tab-money'));
      const old = store.get('moneyDone', null); // the first version had only an "I do this" box
      if (old) { store.set('moneyDone', null); }
      const body = $('#moBody');
      body.addEventListener('click', (e) => this.click(e));
      const tile = (e) => e.target.closest?.('.motile2[data-open]');
      body.addEventListener('mouseover', (e) => { const t = tile(e); if (t) this.peek(t.dataset.open); });
      body.addEventListener('focusin', (e) => { const t = tile(e); if (t) this.peek(t.dataset.open); });
      body.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        if (e.target.matches('#moAmt, #moNote')) { const b = $('#moBody [data-add]'); if (b) this.add(b.dataset.add); }
        else if (e.target.matches('[data-open]')) this.nav(e.target.dataset.open);
      });
      body.addEventListener('change', (e) => {
        const n = e.target.closest('.mostash'); if (!n) return;
        const v = Math.max(0, Math.floor(+n.value || 0)); if (v) this.stash[n.dataset.sk] = v; else delete this.stash[n.dataset.sk]; this.save(); this.draw();
      });
      $('#moUnit').onchange = () => { prices.unitId = $('#moUnit').value; store.set('punitId', prices.unitId); if (prices.ready) { prices.drawMovers(); prices.draw(); } this.draw(); };
    },
    click(e) {
      const t = e.target, hit = (s) => t.closest(s);
      let el;
      if (t.closest('a[href="#"]')) e.preventDefault();
      if ((el = hit('.atd'))) { if (el.dataset.id) this.toggle(el); return; }
      if ((el = hit('a[data-url]'))) { e.preventDefault(); api.open(el.dataset.url); return; }
      if ((el = hit('[data-word]'))) { this.word = el.dataset.word === this.word ? '' : el.dataset.word; this.draw(); return; }
      if ((el = hit('[data-open]'))) { this.nav(el.dataset.open); return; }
      if ((el = hit('.moterm'))) { e.preventDefault(); this.term(el); return; }
      if ((el = hit('[data-vend]'))) { const s = this.vendorString(el.dataset.vend); if (s) api.copy(s).then(() => toast('Copied — paste into the in-game search (Ctrl+F)')); return; }
      if ((el = hit('[data-atlas]'))) { atlas.map = el.dataset.atlas; store.set('atlasMap', atlas.map); $('#tabs [data-tab="atlas"]').click(); return; }
      if ((el = hit('[data-view]'))) { this.nav(el.dataset.view); return; }
      if ((el = hit('[data-tick]'))) { const k = this.view + ':' + el.dataset.tick; if (this.steps[k]) delete this.steps[k]; else this.steps[k] = true; this.save(); this.draw(); return; } // tick a step, or take the tick off
      if ((el = hit('[data-wsload]'))) { e.preventDefault(); this.wsLoad(); return; }
      if ((el = hit('[data-quiz]'))) { this.qopen = !this.qopen; if (this.qopen) this.qi = this.firstOpenQ(this.play(this.view)); this.draw(); return; }
      if ((el = hit('[data-status]'))) { const [id, s] = el.dataset.status.split(':'); this.status[id] = s; this.save(); this.draw(); return; }
      if ((el = hit('[data-stepreset]'))) { const p = this.play(el.dataset.stepreset); (p.steps || []).forEach((_, i) => delete this.steps[p.id + ':' + i]); this.save(); this.draw(); return; }
      if ((el = hit('[data-ans]'))) { const [id, q, j] = el.dataset.ans.split(':'); this.answer(id + ':' + q, +j); return; }
      if ((el = hit('[data-nextq]'))) { this.qi = this.firstOpenQ(this.play(this.view)); this.draw(); return; }
      if ((el = hit('[data-sk]')) && el.dataset.d) {
        const k = el.dataset.sk, n = Math.max(0, (+this.stash[k] || 0) + +el.dataset.d); if (n) this.stash[k] = n; else delete this.stash[k]; this.save(); this.draw(); return;
      }
      if ((el = hit('[data-add]'))) { this.add(el.dataset.add); return; }
      if ((el = hit('[data-del]'))) { this.log = this.log.filter((x) => String(x.t) !== el.dataset.del); this.save(); this.draw(); return; }
      if ((el = hit('[data-open]'))) { this.nav(el.dataset.open); return; }
    },
    top() { const b = $('#moBody'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'start' }); },
    nav(view) {
      this.view = view; this.qopen = false; this.defOpen = ''; this.closeChart();
      const p = this.play(view); if (p) this.qi = this.firstOpenQ(p);
      this.draw(); this.top();
    },
    closeChart() { this.open = ''; this.openU = ''; $('#modetail').classList.add('hidden'); },
    // the same market rows the Atlas uses (each list is kept by the app for a day)
    async loadRows(fresh) {
      await prices.ensure(true);
      const league = $('#league').value;
      for (const k of this.data.lists || []) {
        if (atlas.got.has(k) && !fresh) continue;
        const [kind, t] = k.split(':');
        try { const r = await prices.fetchType(kind, t, league, !!fresh); atlas.got.add(k); for (const row of r.rows) atlas.rows.set(row.name.toLowerCase(), row); } catch {}
      }
      prices.extra = [...atlas.rows.values()];
    },
    row(name) { return atlas.row(name); },
    play(id) { return (this.data?.plays || []).find((p) => p.id === id) || null; },
    // the search to paste in the game for a button of the Regex tab: "Group|Label" → the string that tab would build for it
    vendorString(ref) {
      const terms = [];
      for (const one of String(ref).split('&&')) { // "A|x&&A|y": several buttons that must all match
        const [gn, label] = one.split('|'), g = (regex.vendor?.groups || []).find((x) => x.name === gn), o = g?.options.find((x) => x.label === label);
        if (!o) return '';
        terms.push(...(Array.isArray(o.and) ? o.and : [o.re]));
      }
      return [...new Set(terms)].map((t) => `"${t}"`).join(' ');
    },
    chip(d, u) { return atlas.item.call(this, d, u); },
    mmss(s) { return text.mmss(s); },
    // **bold** and [[a term]] (click it for what it means)
    rich(s) { return text.rich(s); },
    term(a) {
      const old = $('#moBody .motermbox'); if (old) old.remove();
      const name = a.dataset.term;
      if (this.defOpen === name) { this.defOpen = ''; return; }
      const d = (this.data.terms || []).find((x) => x.name === name); if (!d) return;
      this.defOpen = name;
      const at = a.closest('.mocstep, .moidea p, li, .moterms') || a.parentElement;
      at.insertAdjacentHTML('afterend', `<div class="motermbox"><b>${esc(d.name)}</b> ${esc(d.def)}</div>`);
    },
    // ── what you have done ──
    // what you have done: the rules are in progress.js, they take this saved state
    skipped(p) { return progress.skipped(this, p); },
    prog(p) { return progress.prog(this, p); },
    finished(p) { return progress.finished(this, p); },
    learned(p) { return progress.learned(this, p); },
    firstOpenQ(p) { return progress.firstOpenQ(this, p); },
    earned(id, since) { return progress.earned(this, id, since); },
    stashOf(p) { return progress.stashOf(this, p, (name) => this.row(name)); },
    // the way to suggest: one you started, else the first not done and not hidden (quick ones first)
    next() { return progress.next(this, this.data.plays || []); },
    nameOf(id) { return (prices.nm[id] || (id === prices.primaryId ? prices.unit : id) || '').replace(/ Orb$/, ''); },
    // what the video's "44 Exalted" is in Divine today (prices are kept in Divine)
    toDiv(amt, unit) {
      const re = new RegExp('^' + unit, 'i'), id = prices.units().find((x) => re.test(this.nameOf(x))), r = id ? prices.rateOf(id) : 0;
      return r ? amt / r : null;
    },
    money(div) { return `<span class="momoney">${prices.money(div)}</span>`; },
    answer(key, j) {
      const [id, qi] = key.split(':'), q = this.play(id).quiz[+qi];
      if (j === q.a) { this.quiz[key] = true; delete this.wrong[key]; } else this.wrong[key] = j;
      this.save(); this.draw();
    },
    add(id) {
      const amt = parseFloat($('#moAmt').value), r = prices.rateOf($('#moEu').value);
      if (!(amt > 0)) { toast('Type how much you got'); return; }
      if (!r) { toast('Prices are not loaded yet'); return; }
      this.log.push({ t: clock.now(), id, div: amt / r, note: $('#moNote').value.trim().slice(0, 80) });
      this.save(); this.draw(); toast('Logged');
    },
    // the pictures of what a way is about: its items' icons with today's price under each, else the way's own symbol
    icons(p, big, cap) {
      if (big && p.trade === 'waystones') return this.wsIcons();
      // a way that chases the top of a list (the ten dearest essences) shows those, priced in the unit it names (Exalted), whatever is picked at the top
      if (big && p.chase) {
        const re = new RegExp(p.chase.cat, 'i'), rows = [...atlas.rows.values()].filter((r) => re.test(r.cat || '')).sort((a, b) => b.v - a.v).slice(0, cap || p.chase.n || 5), rt = prices.rateOf(p.chase.unit), ic = prices.icons.get(p.chase.unit);
        if (rows.length && rt) return `<span class="mochase">The ${rows.length} dearest right now, in Exalted</span>` + rows.map((r) => `<span class="moico" title="${esc(r.name)}">${iconHtml(r.icon, r.name)}<b class="moname">${esc(r.name)}</b><small>${prices.fmt(r.v * rt)}${ic ? iconHtml(ic, prices.nm[p.chase.unit], 'ui') : ''}</small></span>`).join('');
      }
      // the small picture of a way that chases a list is the dearest thing on it today
      if (!big && p.chase) {
        const re = new RegExp(p.chase.cat, 'i'), top = [...atlas.rows.values()].filter((r) => re.test(r.cat || '')).sort((x, y) => y.v - x.v)[0];
        if (top) return `<span class="moico" title="${esc(top.name)}">${iconHtml(top.icon, top.name)}</span>`;
      }
      // what sells is not on a price list (a good flask is priced one at a time), and the orbs it is made with are not the product
      if (cap && p.noList) return `<span class="moemoji">${esc(p.icon || '💰')}</span><span class="mochase">${esc(p.noList)}</span>`;
      // the things the video put a price on come first; each one gets its name and its price today
      const its = (p.items || []).slice().sort((a, b) => (b.vid ? 1 : 0) - (a.vid ? 1 : 0));
      const priced = its.filter((it) => it.vid); // only the ones the video gave a price for, else the list
      const rows = (big && priced.length && !p.showAll ? priced : its).map((it) => this.row(it.name)).filter(Boolean).slice(0, big ? cap || 3 : 1);
      if (!rows.length) return `<span class="moemoji">${esc(p.icon || '💰')}</span>` + (cap ? '<span class="mochase">No price list for this one</span>' : '');
      return rows.map((r) => `<span class="moico" title="${esc(r.name)}">${iconHtml(r.icon, r.name)}${big ? `<b class="moname">${esc(r.name)}</b><small>${this.money(r.v)} now</small>` : ''}</span>`).join('');
    },
    // ── drawing ──
    draw() {
      const D = this.data; if (!D || !$('#moBody')) return;
      const th = D.theme || {}, v = D.video || {};
      // the currency picker, shared with the Market tab
      const opts = prices.units().map((id) => '<option value="' + esc(id) + '">' + esc(this.nameOf(id)) + '</option>').join('');
      if ($('#moUnit').dataset.o !== opts) { $('#moUnit').innerHTML = opts; $('#moUnit').dataset.o = opts; }
      if (opts) $('#moUnit').value = prices.uid;
      $('#moUnitBox').classList.toggle('hidden', !opts);
      const box = $('#modetail'); $('#moHold').append(box, $('#moUnitBox')); // (both out of the page before it is rebuilt)
      $('#moBody').style.cssText = Object.entries({ ac: th.ac, ac2: th.ac2, deep: th.deep, mid: th.mid, bone: th.bone, hi: th.hi, line: th.line }).filter(([, x]) => x).map(([k, x]) => `--at-${k}:${x}`).join(';');
      const typed = { amt: $('#moAmt')?.value, note: $('#moNote')?.value }; // do not lose what was being typed when the prices arrive
      const p = this.play(this.view);
      $('#moBody').innerHTML = (p ? this.way(p) : this.tabs() + (this.view === 'terms' ? this.terms() : this.home()))
        + `<p class="atsrc muted small">Source: <a href="#" data-url="${esc(v.url)}">${esc(v.title || '')}</a> (${esc(v.channel || '')}, ${esc(v.date || '')}). Prices change every day, so check one before you spend a lot of time on it.</p>`;
      $('#moBody .modh, #moBody .motabs')?.append($('#moUnitBox')); // the "Prices in" choice rides on the top row of the page
      if (typed.amt != null && $('#moAmt')) { $('#moAmt').value = typed.amt; $('#moNote').value = typed.note || ''; }
      if (this.open) { const it = $('#moBody .atd[data-u="' + CSS.escape(this.openU) + '"]'); if (it) this.place(it); else this.closeChart(); }
    },
    // the top row: the Words (back to the start from there) on the left, the "Prices in" choice on the right
    tabs() {
      return `<div class="modh">${this.view === 'terms' ? '<a href="#" class="moback" data-view="home" title="Back to the list of ways">← Back to all ways</a>' : '<a href="#" class="mowords" data-view="terms" title="What the words in these guides mean">📖 Words</a>'}</div>`;
    },
    // the highlight at the top of the start page: the top sellers of one way, in a box that never changes size. It shows the way under the mouse
    // (or with the keyboard focus) and stays on it until another is picked; it starts on the essences
    hlPlay() { return this.play(this.hl) || this.play('essences') || (this.data.plays || [])[0] || null; },
    hlHtml(p) {
      return `<small>Top sellers · ${esc(p.title)}</small><div class="moicons peek">${this.icons(p, true, 8)}</div><p class="mohlh">${this.rich(p.headline || '')}</p>`;
    },
    peek(id) {
      const p = this.play(id), box = $('#moHero'); if (!p || !box || this.hl === id) return;
      this.hl = id; box.innerHTML = this.hlHtml(p);
      $$('#moBody .motile2').forEach((t) => t.classList.toggle('hl', t.dataset.open === id));
    },
    // home: the one to do next, big, then the others as small tiles
    home() {
      const all = this.data.plays || [], D = this.data, hp = this.hlPlay();
      const hero = hp ? `<div class="mohero mohl" id="moHero">${this.hlHtml(hp)}</div>` : '';
      const tile = (p) => {
        const { d, n } = this.prog(p), fin = this.finished(p);
        return `<div class="motile2${fin ? ' fin' : ''}${this.skipped(p) ? ' skip' : ''}${hp && hp.id === p.id ? ' hl' : ''}" data-open="${esc(p.id)}" role="button" tabindex="0"><div class="moicons sm">${this.icons(p, false)}</div><b>${esc(p.title)}</b>`
          + `<span class="mostate">${this.skipped(p) ? 'Skipped' : fin ? '✓ Done' : d ? `${d} of ${n} steps` : 'Not started'}</span></div>`;
      };
      // what you make is either sold straight to the Currency Exchange (a price for each, at once) or has to be listed on the marketplace and waited for
      const part = (k, title, note) => { const l = all.filter((p) => (p.sell || 'market') === k); return l.length ? `<h4 class="moh">${title} · ${l.length}</h4><p class="mosell">${note}</p><div class="mogrid">${l.map(tile).join('')}</div>` : ''; };
      return `${hero}${part('exchange', 'Sell straight to the Currency Exchange', 'Each one has a price on the exchange: sell it as soon as you have it.')}${part('market', 'List it on the marketplace', 'No fixed price: you list each item yourself and wait for a buyer.')}`;
    },
    // ── normal waystones by tier, from the trade site: the lookup itself is in waystones.js (this.ws) ──
    wsEnsure() { if (!this.data || !(this.data.plays || []).some((p) => p.trade === 'waystones')) return; this.ws.ensure(); },
    wsLoad() { return this.ws.load(); },
    // show the progress without redrawing the page (it may be in use): only the highlight, when it is the one on show
    wsPaint() {
      const box = $('#moHero'), p = this.hlPlay();
      if (box && p && p.trade === 'waystones') box.innerHTML = this.hlHtml(p);
    },
    wsIcons() {
      const ex = prices.icons.get('exalted'), unit = ex ? iconHtml(ex, 'Exalted', 'ui') : '';
      if (this.ws.run) return `<span class="moemoji">🗺️</span><span class="mochase">Asking the trade site: tier ${this.ws.run.t} (${Math.min(this.ws.run.n + 1, WS_TIERS.length)} of ${WS_TIERS.length})…</span>`;
      const d = this.ws.data;
      if (!d || !d.rows.length) return `<span class="moemoji">🗺️</span><span class="mochase">${this.ws.err ? 'The trade site did not answer: ' + esc(this.ws.err) : 'Waiting for the trade site…'}</span>${this.ws.err ? '<button type="button" class="mobtn" data-wsload="1">Try again</button>' : ''}`;
      const mins = Math.round((clock.now() - d.at) / 60000), rows = d.rows.slice().sort((x, y) => y.ex - x.ex).slice(0, 8);
      return `<span class="mochase">Normal waystones in Exalted · ${mins < 2 ? 'just now' : mins + ' min ago'} · <a href="#" data-wsload="1">refresh</a></span>`
        + rows.map((r) => `<span class="moico" title="${r.n} listed on the trade site">${iconHtml(r.icon, 'Waystone')}<b class="moname">Tier ${r.t}</b><small>${prices.fmt(r.ex)}${unit}</small></span>`).join('');
    },
    // one way, on one page: the pictures and the headline, the idea, every step (tick them as you go), its prices and your stash,
    // what you earned from it, and the quiz at the bottom
    way(p) {
      const v = this.data.video || {}, n = (p.steps || []).length, L = p.learn || {}, { d } = this.prog(p), list = (a) => (a || []).map((x) => `<li>${this.rich(x)}</li>`).join('');
      const spot = list(L.spot) ? `<p class="mocl">You will know it by</p><ul class="molist">${list(L.spot)}</ul>` : '', avoid = list(L.mistakes) ? `<p class="mocl">Do not</p><ul class="molist">${list(L.mistakes)}</ul>` : '';
      const idea = `<div class="mocard3 moidea"><p class="mocl">The idea</p><p class="mocbig">${this.rich(p.why || '')}</p>${(L.how || []).map((x) => `<p>${this.rich(x)}</p>`).join('')}${spot}${avoid}</div>`;
      const btns = [
        ...(p.copy || []).map((c) => `<button type="button" class="mobtn big" data-vend="${esc(c.vendor)}" title="${esc(this.vendorString(c.vendor))}">📋 ${esc(c.label)}</button>`),
        ...(p.go || []).map((c) => `<button type="button" class="mobtn big" data-atlas="${esc(c.atlas)}">➜ ${esc(c.label)}</button>`),
      ].join('');
      const steps = n ? `<div class="mocard3"><p class="mocl">Steps · ${d} of ${n} done</p><ol class="mosteps">${p.steps.map((s, i) => {
        const on = !!this.steps[p.id + ':' + i];
        return `<li class="${on ? 'done' : ''}"><button type="button" class="mochk" data-tick="${i}" title="${on ? 'Done: press to untick' : 'Press when done'}" aria-label="Step ${i + 1}${on ? ', done' : ''}">${on ? '✓' : i + 1}</button><div><p class="mot">${this.rich(s.t)}</p>${s.tip ? `<p class="motip">💡 ${this.rich(s.tip)}</p>` : ''}${s.decide ? `<div class="modecide">${s.decide.map((x) => `<div class="modrow ${esc(x.cls || '')}"><b class="modtag">${esc(x.tag)}</b><p class="modwhen"><i>When:</i> ${this.rich(x.when)}</p><p>${this.rich(x.what)}</p></div>`).join('')}</div>` : ''}</div></li>`;
      }).join('')}</ol>${btns ? `<div class="mobtns">${btns}</div>` : ''}</div>` : '';
      const quiz = (p.quiz || []).length ? (this.qopen ? this.quizView(p) : `<div class="mobtns"><button type="button" class="mobtn big" data-quiz="1">Check what I learned${this.learned(p) ? ' ✓' : ''}</button></div>`) : '';
      return `<div class="modh"><a href="#" class="moback" data-view="home" title="Back to the list of ways">← Back to all ways</a><a href="#" data-url="${esc(`${v.url}&t=${p.at}s`)}" title="Open the video at this part">▶ Watch this part (${this.mmss(p.at)})</a></div>`
        + `<section class="mocoach"><div class="moicons">${this.icons(p, true, p.chase ? 0 : 8)}</div><h2>${esc(p.title)}</h2><p class="mobig">${this.rich(p.headline || '')}</p>`
        + idea + steps + this.pricesTab(p) + this.earn(p) + quiz
        + `<div class="mofoot">${d ? `<a href="#" data-stepreset="${esc(p.id)}">Start this one over</a>` : ''}`
        + (this.skipped(p) ? `<a href="#" data-status="${esc(p.id)}:try">Put it back</a>` : `<a href="#" data-status="${esc(p.id)}:skip">Not for me</a>`) + '</div></section>';
    },
    // the quiz, one question at a time
    quizView(p) {
      const qs = p.quiz || []; if (!qs.length) return '<p class="muted small">No quiz for this one.</p>';
      const qi = Math.min(this.qi, qs.length - 1), q = qs[qi], key = p.id + ':' + qi, solved = !!this.quiz[key], bad = this.wrong[key], m = q.o.length;
      const rot = key.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % m; // so the right answer is not always first
      const opts = q.o.map((_, pos) => { const j = (pos + rot) % m; return `<button type="button" class="moo${solved && j === q.a ? ' ok' : ''}${bad === j ? ' bad' : ''}" data-ans="${esc(p.id)}:${qi}:${j}"${solved ? ' disabled' : ''}>${esc(q.o[j])}</button>`; }).join('');
      const more = qs.some((_, k) => !this.quiz[p.id + ':' + k]);
      return `<div class="mocard3"><p class="mocl">Question ${qi + 1} of ${qs.length}${this.learned(p) ? ' · learned ✓' : ''}</p><p class="mocstep">${this.rich(q.q)}</p><div class="moqo">${opts}</div>`
        + (solved ? `<p class="moqw">✓ ${this.rich(q.why)}</p>` : bad != null ? '<p class="moqw no">Not quite. Look at the steps and try again.</p>' : '') + '</div>'
        + `<div class="monav"><span></span>${solved ? (more ? '<button type="button" class="moprimary" data-nextq="1">Next question ›</button>' : '<button type="button" class="moprimary" data-quiz="1">You have learned it ✓ Close</button>') : '<span></span>'}</div>`;
    },
    pricesTab(p) {
      const items = p.items || [], rows = items.map((it, j) => {
        const key = p.id + '|' + j, r = this.row(it.name), n = +this.stash[key] || 0;
        let cmp = '';
        if (it.vid && r) {
          const vd = this.toDiv(it.vid.amt, it.vid.unit), now = r.v * it.vid.n;
          if (vd) { const ch = (now / vd - 1) * 100; cmp = `<div class="mocmp">${it.vid.n > 1 ? it.vid.n + ' of them' : 'One'}: the video said ${it.vid.amt} ${esc(it.vid.unit)}, now ${this.money(now)} <i class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '+' : ''}${Math.round(ch)}%</i></div>`; }
        }
        const stash = r ? `<div class="mostash-r"><span>I have</span><button type="button" data-sk="${esc(key)}" data-d="-1" aria-label="One less">−</button><input class="mostash" type="number" min="0" step="1" value="${n}" data-sk="${esc(key)}"><button type="button" data-sk="${esc(key)}" data-d="1" aria-label="One more">+</button>${n ? `<span class="momv">= ${this.money(n * r.v)}</span>` : ''}</div>` : '';
        return `<div class="moitem"><div class="moi">${this.chip({ name: it.name }, p.id + '|' + j)}${it.says ? `<span class="mosays">${esc(it.says)}</span>` : ''}</div>${cmp}${stash}</div>`;
      }).join('');
      const tot = this.stashOf(p), list = (p.video || []).map((x) => `<li>${this.rich(x)}</li>`).join('');
      return `<div class="mocard3"><p class="mocl">Prices and my stash</p>` + (rows ? `<p class="motip">Press an item for its price history. “I have” keeps count of what is in your stash.</p>${rows}` : '')
        + (tot ? `<p class="mototal">In your stash: ${this.money(tot)}</p>` : '')
        + (list ? `<p class="mocl">What the video said</p><ul class="molist">${list}</ul>` : '')
        + (!rows && !list ? '<p class="muted small">No items to price for this one.</p>' : '') + '</div>';
    },
    earn(p) {
      const units = prices.units(), mine = this.log.filter((x) => x.id === p.id).sort((a, b) => b.t - a.t), tot = mine.reduce((s, x) => s + x.div, 0);
      const form = units.length
        ? `<div class="moform"><input id="moAmt" type="number" min="0" step="any" placeholder="How much did you get?" aria-label="Amount"><select id="moEu" aria-label="Currency">${units.map((id) => `<option value="${esc(id)}"${id === prices.uid ? ' selected' : ''}>${esc(this.nameOf(id))}</option>`).join('')}</select>`
          + `<input id="moNote" type="text" maxlength="80" placeholder="What did you sell? (optional)" aria-label="Note"><button type="button" class="moprimary" data-add="${esc(p.id)}">Log it</button></div>`
        : '<p class="muted small">Prices are loading: you can log earnings once they are.</p>';
      return `<div class="mocard3"><p class="mocl">What I earned</p><p class="motip">Type what you got when you sold something from this one. It is kept in Divine, so it shows in whichever currency you pick at the top.</p>${form}`
        + (mine.length ? `<p class="mototal">${mine.length} sale${mine.length > 1 ? 's' : ''}, ${this.money(tot)} in all</p>${mine.map((x) => this.logRow(x)).join('')}` : '<p class="muted small moempty">Nothing logged yet.</p>') + '</div>';
    },
    logRow(x, withPlay) {
      const when = new Date(x.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), pl = withPlay && this.play(x.id);
      return `<div class="molog"><span class="mold">${esc(when)}</span><span class="moln">${pl ? `<b>${esc(pl.title)}</b> ` : ''}${esc(x.note || '')}</span>${this.money(x.div)}<button type="button" class="model" data-del="${x.t}" title="Delete this entry" aria-label="Delete this entry">✕</button></div>`;
    },
    // the words: press one to read it big, with the ways that use it
    terms() {
      const t = [...(this.data.terms || [])].sort((a, b) => a.name.localeCompare(b.name)), w = t.find((x) => x.name === this.word);
      const used = w ? (this.data.plays || []).filter((p) => (p.terms || []).includes(w.name)) : [];
      return (w ? `<div class="mocard3 moworddef"><p class="mocl">Word</p><p class="mocbig">${esc(w.name)}</p><p>${esc(w.def)}</p>${used.length ? `<p class="mocl">Used in</p><div class="moterms">${used.map((p) => `<a href="#" class="moterm pill" data-open="${esc(p.id)}">${esc(p.title)}</a>`).join('')}</div>` : ''}</div>` : '<p class="mohint">Press a word</p>')
        + `<div class="moterms moall">${t.map((x) => `<a href="#" class="moterm pill${x.name === this.word ? ' on' : ''}" data-word="${esc(x.name)}">${esc(x.name)}</a>`).join('')}</div>`;
    },
    place(it) { (it.closest('.moitem') || it).insertAdjacentElement('afterend', $('#modetail')); $('#modetail').classList.remove('hidden'); },
    toggle(it) {
      const box = $('#modetail'), key = it.dataset.id, u = it.dataset.u || '';
      if (this.open === key && this.openU === u) { this.closeChart(); return; }
      const r = this.row(key.split('|').slice(1).join('|')); if (!r) return;
      this.open = key; this.openU = u; this.place(it);
      prices.drawDetail(box, r, true);
    }
  };
  // the waystone prices: asked for in the background, painted on the highlight while it runs, the page redrawn when it is done
  Money.ws = createWaystoneLookup({ api, store, clock, prices, onProgress: () => Money.wsPaint(), onDone: () => Money.draw() });
  return Money;
}
