// The Atlas tab: the endgame guide with the drops of each node priced from the Market.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc } from '../../lib/dom.js';
import { iconHtml } from '../../lib/icons.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createAtlas({ api, clock, peers }) {
// ═════════════════════════════════════════════════════════════════════════
// ATLAS: the Atlas passives that change what drops, one page per kind of atlas map (data/atlas.json).
// Every drop is a market item: it shows its price (in the currency picked on the Market tab), the same hover card, and a press opens its price history.
// ═════════════════════════════════════════════════════════════════════════
const ATLAS_TYPES = ['Currency', 'Ritual', 'Abyss', 'LineageSupportGems']; // the market lists the drops are found in (the Abyss omens are in "Omens", the Gazes in "Abyssal Bones")
const Atlas = {
  data: null, map: store.get('atlasMap', 'abyss'), rows: new Map(), got: new Set(), exp: new Set(), open: '', ready: false, busy: null,
  async show() {
    if (!this.ready) { this.ready = true; this.init(); }
    if (!this.data) this.data = (await api.data('atlas')) || { maps: [] };
    this.draw(); // the page right away; the prices follow
    return this.load(clock.now() - this.stamp > peers.Prices.EVERY);
  },
  stamp: 0,
  freshen() { if (!this.ready) return; if (clock.now() - this.stamp > peers.Prices.EVERY) this.load(true); this.wsEnsure(); },
  async load(fresh) {
    while (this.busy) await this.busy;
    this.stamp = clock.now();
    this.busy = this.loadRows(fresh).finally(() => { this.busy = null; });
    await this.busy; this.draw();
  },
  init() {
    peers.ItemTip.init(); peers.ItemTip.watch($('#tab-atlas'));
    $('#atBody').addEventListener('click', (e) => {
      const go = e.target.closest('a[data-goto]');
      if (go) { e.preventDefault(); const t = go.dataset.goto && $('#atBody .atopt[data-take="' + CSS.escape(go.dataset.goto) + '"]'); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } return; }
      const tkb = e.target.closest('.attake[data-take]') || (this.mdrag ? null : e.target.closest('.tnode[data-take]')) || (e.target.closest('.atd, a') ? null : e.target.closest('.atopt[data-take]'));
      if (tkb) { const k = tkb.dataset.take; if (this.taken[k]) delete this.taken[k]; else this.taken[k] = true; store.set('atlasTaken', this.taken); this.draw(); return; }
      const c = e.target.closest('.atchg[data-chg]');
      if (c) { const k = c.dataset.chg; if (this.exp.has(k)) this.exp.delete(k); else this.exp.add(k); this.open = ''; $('#atdetail').classList.add('hidden'); this.draw(); return; }
      const it = e.target.closest('.atd'); // a drop inside an option opens its price history; it does not pick the option
      if (it) { if (it.dataset.id) this.toggle(it); return; }
      if (e.target.closest('a, button')) return;
      const h = e.target.closest('.atopt[data-k]'); // anywhere on the option picks it
      if (h) { this.exp.delete(h.dataset.k); if (this.sel[h.dataset.k] === +h.dataset.i) delete this.sel[h.dataset.k]; else this.sel[h.dataset.k] = +h.dataset.i; store.set('atlasSel', this.sel); this.open = ''; $('#atdetail').classList.add('hidden'); this.draw(); }
    });
    $('#atUnit').onchange = () => { peers.Prices.unitId = $('#atUnit').value; store.set('punitId', peers.Prices.unitId); if (peers.Prices.ready) { peers.Prices.drawMovers(); peers.Prices.draw(); } this.draw(); if (this.open) { const r = this.row(this.open.split('|').slice(1).join('|')); if (r) peers.Prices.drawDetail($('#atdetail'), r, true); } };
  },
  // the market rows of the drops: found in the lists the market tab uses (each is kept by the app for a day, so this is not a new request each time)
  async loadRows(fresh) {
    await peers.Prices.ensure(true);
    const league = $('#league').value, m = (this.data.maps || []).find((x) => x.id === this.map) || (this.data.maps || [])[0] || {};
    // the market lists every page needs, plus the ones a page names itself ("st:UniqueAccessories"); each is fetched once
    for (const k of [...ATLAS_TYPES.map((t) => 'ex:' + t), ...(m.lists || [])]) {
      if (this.got.has(k) && !fresh) continue;
      const [kind, t] = k.split(':');
      try {
        const r = await peers.Prices.fetchType(kind, t, league, !!fresh); this.got.add(k);
        if (t === 'Currency' && !peers.Prices.curRows) { peers.Prices.curRows = r.rows; peers.Prices.drawMovers(); }
        for (const row of r.rows) this.rows.set(row.name.toLowerCase(), row);
      } catch {}
    }
    peers.Prices.extra = [...this.rows.values()];
  },
  row(name) { return this.rows.get(String(name).toLowerCase()) || null; },
  item(d, u) {
    const r = this.row(d.name);
    const ch = r && r.ch != null && isFinite(r.ch) ? `<small class="${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}">${peers.Prices.pct(r.ch)}</small>` : '';
    return `<div class="atd${r ? '' : ' off'}"${r ? ` data-id="${esc(r.id + '|' + r.name)}"` : ''}${u ? ` data-u="${esc(u)}"` : ''}${d.src ? ` data-src="${esc(d.src)}"` : ''}${d.unv ? ` data-unv="${esc(d.unv)}"` : ''}>${r ? iconHtml(r.icon, r.name) : '<span class="ph"></span>'}`
      + `<b>${esc(d.name)}</b>${d.unv ? '<i class="unvm">\u26A0</i>' : ''}`
      + `<span class="atp">${r ? peers.Prices.money(r.v) + ch : this.busy ? '<span class="muted small">\u2026</span>' : '<span class="muted small">not listed</span>'}</span></div>`;
  },
  sel: store.get('atlasSel', {}),
  taken: store.get('atlasTaken', {}), // the passives you have taken on your Atlas tree (key: map|passive, or map|passive|option)
  needTag(m, name) { const k = this.needKey(m, name), met = !!(k && this.taken[k]); return `<div class="atneed${met ? ' met' : ''}"><span>${met ? '\u2713' : '\u2192'}</span> Needs <a href="#" data-goto="${esc(k)}" title="${met ? 'You have marked it as taken.' : 'Take it first. Press to jump to it.'} (From the game\u2019s Atlas tree.)">${esc(name)}</a>${met ? ' <em>taken</em>' : ' first'}</div>`; },
  takeBtn(k, small) { const on = !!this.taken[k]; return `<button type="button" class="attake${small ? ' sm' : ''}${on ? ' on' : ''}" data-take="${esc(k)}" title="${on ? 'You have taken this passive. Press to unmark it.' : 'Press if you have taken this passive on your Atlas tree. It is only a mark here: the game is not read.'}">${on ? '✓ Taken' : 'Mark as taken'}</button>`; },
  // what one of each drop of a list is worth now (in the chosen currency), its best single drop and its change this week
  stat(o) {
    const have = (o.drops || []).map((d) => ({ d, r: this.row(d.name) })).filter((x) => x.r && x.r.v > 0); if (!have.length) return null;
    let div = 0, cur = 0, prev = 0, top = have[0];
    for (const x of have) { const c = peers.Prices.val(x.r.v), ch = x.r.ch; div += x.r.v; cur += c; prev += ch != null && isFinite(ch) && ch > -100 ? c / (1 + ch / 100) : c; if (x.r.v > top.r.v) top = x; }
    return { div, top, n: (o.drops || []).length, got: have.length, chg: prev > 0 ? (cur / prev - 1) * 100 : null };
  },
  // the options of a passive with their worth, and which one is chosen (the one you pressed, else the most valuable)
  choice(m, n) {
    const opts = n.options || [], st = opts.map((o) => this.stat(o)), top = Math.max(0, ...st.map((x) => (x ? x.div : 0)));
    const best = st.filter(Boolean).length > 1 ? st.findIndex((x) => x && x.div === top) : -1;
    const key = m.id + '|' + n.name, pk = /pick one/i.test(n.kind || ''), can = (o) => pk || (o.drops || []).length > 0; let on = this.sel[key];
    if (!(on >= 0 && on < opts.length && can(opts[on]))) { const g = opts.findIndex((o) => o.rec && o.rec.rank === 1 && can(o)); on = g >= 0 ? g : best >= 0 ? best : opts.findIndex((o) => (o.drops || []).length); } // until you pick, the guides' first choice is lit
    return { opts, st, top, best, key, on };
  },
  // the options in the order the guides rank them (the ones no guide ranks follow, in the order of the file)
  order(opts) { const r = (o) => (o.rec && o.rec.rank > 0 ? o.rec.rank : 1e9); return opts.map((_, i) => i).sort((a, b) => r(opts[a]) - r(opts[b]) || a - b); },
  recTag(o) { return o.rec ? `<em class="atrec${o.rec.rank === 1 ? ' first' : ''}" title="${esc(o.rec.why)}">${o.rec.rank === 1 ? '★ ' : ''}Guides: ${['', '1st', '2nd', '3rd', '4th'][o.rec.rank] || o.rec.rank + 'th'}${o.rec.guess ? ' (my guess)' : ''}</em>` : ''; },
  // one passive of the Atlas tree: a node at the top, its options branching below it as nodes; the chosen one is the lit one
  isRef(n) { return /^(always|boss rewards)/i.test(n.kind || ''); }, // not a passive: what always drops, or a boss's loot
  // the key of a passive named in another passive's "needs" (it is an option inside a list on the same page)
  needKey(m, name) { const h = (m.nodes || []).find((x) => (x.options || []).some((o) => o.name === name)); return h ? m.id + '|' + h.name + '|' + name : ''; },
  node(m, n) {
    const pick = /pick one/i.test(n.kind || '');
    const tk = m.id + '|' + n.name, atl = /atlas passive/i.test(n.kind || ''), plain = atl && !pick && !(n.list || (n.options || []).length), took = plain && !!this.taken[tk];
    const ref = this.isRef(n);
    const head = `<div class="atnh">${ref ? '<span class="atri" aria-hidden="true">◆</span>' : `<span class="nd big${took ? ' on' : ''}"></span>`}<h3>${esc(n.name)}</h3>${n.kind ? `<small>${esc(n.kind)}</small>` : ''}${plain ? this.takeBtn(tk) : ''}</div>${n.needs ? this.needTag(m, n.needs) : ''}${n.does ? `<p class="atdo">${esc(n.does)}</p>` : ''}<p class="atx">${esc(n.text || '')}</p>`;
    if (!(n.options || []).length && (n.drops || []).length) return `<section class="atnode${took ? ' taken' : ''}${ref ? ' atref' : ''}">${head}<div class="atl">${n.drops.map((d, j) => this.item(d, m.id + '|' + n.name + '|' + j)).join('')}</div></section>`;
    // a list of passives that stack; one that names items poe.ninja prices shows them under it
    // passives that stack: each is a node on the branch like the choices, lit when you have taken it (press anywhere on it)
    if (atl && !pick && (n.options || []).length && (n.list || !(n.options || []).some((o) => (o.drops || []).length))) {
      return `<section class="atnode">${head}<div class="atbranch">` + this.order(n.options).map((i) => n.options[i]).map((o) => {
        const k = tk + '|' + o.name, on = !!this.taken[k];
        return `<div class="atopt atli${on ? ' on' : ''}" data-take="${esc(k)}"><div class="aoh"><i class="nd${on ? ' on' : ''}"></i><b>${esc(o.name)}</b></div>`
          + `<div class="aos"><span>${esc(o.note || '')}</span><span class="attags">${this.recTag(o)}${this.takeBtn(k, true)}</span></div>`
          + ((o.drops || []).length ? `<div class="atl">${o.drops.map((d, j) => this.item(d, k + '|' + j)).join('')}</div>` : '') + '</div>';
      }).join('') + '</div></section>';
    }
    if (n.list || (!pick && !(n.options || []).some((o) => (o.drops || []).length))) return `<section class="atnode">${head}<ul class="atplain">${this.order(n.options || []).map((i) => n.options[i]).map((o) => `<li${this.taken[tk + '|' + o.name] ? ' class="taken"' : ''}><b>${esc(o.name)}</b> ${esc(o.note || '')}${atl ? this.takeBtn(tk + '|' + o.name, true) : ''}${this.recTag(o)}${(o.drops || []).length ? `<div class="atl">${o.drops.map((d, j) => this.item(d, m.id + '|' + n.name + '|' + o.name + '|' + j)).join('')}</div>` : ''}</li>`).join('')}</ul></section>`;
    const { opts, st, top, best, key, on } = this.choice(m, n);
    const HOW = 'One of each drop of this option, added up at today\u2019s prices. Drop chances are not known, so this is the potential, not an expected income.';
    // once you have picked, the other options fold away ("Change pick" opens them again)
    const order = this.order(opts), sv = this.sel[key], mine = sv >= 0 && sv < opts.length && (pick || (opts[sv].drops || []).length > 0), fold = mine && !this.exp.has(key);
    return `<section class="atnode">${head}<div class="atbranch">` + (fold ? order.filter((i) => i === on) : order).map((i) => {
      const o = opts[i], x = st[i], has = (o.drops || []).length, can = has || pick, isOn = i === on;
      const val = x ? `<span class="aov" title="${esc(HOW)}"><span class="aon">${peers.Prices.money(x.div)}${x.chg != null && isFinite(x.chg) ? `<small class="${x.chg > 0 ? 'up' : x.chg < 0 ? 'down' : ''}">${peers.Prices.pct(x.chg)}</small>` : ''}</span><span class="aol">all ${x.n} drop${x.n === 1 ? '' : 's'} together</span></span>` : '';
      const gap = x && best >= 0 ? (i === best ? `<em class="atbest" title="Adds up one of each drop’s price today. It ignores how often each drops, so it can disagree with the guides.">Highest prices</em>` : `<span class="atless">${peers.Prices.money(top - x.div)} less than ${esc(opts[best].name)}</span>`) : '';
      const sub = x ? `Best drop: <b>${esc(x.top.d.name)}</b> ${peers.Prices.money(x.top.r.v)}${x.got < x.n ? ` · ${x.got} of ${x.n} priced` : ''}` : has ? (this.busy ? 'Loading prices…' : 'No prices found') : esc(o.note || 'No tracked drops');
      return `<div class="atopt${isOn ? ' on' : ''}${can ? '' : ' none'}"${can ? ` data-k="${esc(key)}" data-i="${i}"` : ''}>`
        + `<div class="aoh"${o.note ? ` title="${esc(o.note)}"` : ''}>${pick ? `<i class="nd">${order.indexOf(i) + 1}</i>` : ''}<b>${esc(o.name)}</b>${val}</div>`
        + `<div class="aos"><span>${sub}</span><span class="attags">${isOn && mine ? '<em class="atmine">Your pick</em>' : ''}${this.recTag(o)}${gap}${mine && isOn ? `<button type="button" class="atchg" data-chg="${esc(key)}">${fold ? 'Change pick' : 'Collapse'}</button>` : ''}</span></div>`
        + (isOn && has ? `<div class="atl">${o.drops.map((d, j) => this.item(d, key + '|' + i + '|' + j)).join('')}</div>` : '') + '</div>';
    }).join('') + '</div></section>';
  },
  // open the Atlas on a page of the Breach passives (from the Guides tab)
  openBreach(sub) { this.map = 'breach'; this.sub = sub; store.set('atlasMap', 'breach'); store.set('atlasSub', sub); $('#tabs [data-tab=atlas]').click(); if (this.data) this.draw(); },
  // a little markup in the texts: **bold** and _italic_
  md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])_(.+?)_(?=[\s).,]|$)/g, '$1<i>$2</i>'); },
  // Breach only: how to get going (steps, pictures), in parts
  howto(m) {
    const h = m.howto, md = (t) => this.md(t), part = h.parts[this.how] ? this.how : h.tabs[0][0];
    const call = (c) => `<div class="bgcall${c.warn ? ' warn' : ''}"><span aria-hidden="true">${c.ic}</span><div>${md(c.text)}</div></div>`;
    const fig = (i) => `<figure class="bgfig"><img src="p4data://wiki/${esc(i.f)}" alt="${esc(i.cap)}"><figcaption>${esc(i.cap)}</figcaption></figure>`;
    const steps = (arr, small) => `<div class="bgflow${small ? ' small' : ''}">` + arr.map((st, i) => `<div class="bgs"><span class="bgn1">${esc(st.n || i + 1)}</span><div class="bgb"><b>${esc(st.title)}</b>${st.text ? `<p>${md(st.text)}</p>` : ''}${st.img ? fig(st.img) : ''}${st.call ? call(st.call) : ''}</div></div>`).join('') + '</div>';
    const block = (b) => b.lead ? `<p class="bglead">${md(b.lead)}</p>` : b.steps ? steps(b.steps, b.small) : b.fold ? `<details class="bgmore"><summary>${esc(b.fold.title)}</summary>${steps(b.fold.steps, true)}</details>` : b.img ? fig(b.img) : b.h ? `<h4 class="bgh">${esc(b.h)}</h4>` : b.tiles ? `<div class="bgtiles">${b.tiles.map(([ic, n, g, p]) => `<div class="bgtile"><span class="bgti" aria-hidden="true">${ic}</span><b>${esc(n)}</b><small>${esc(g)}</small><span class="bgpt">${esc(p)}</span></div>`).join('')}</div>` : b.note ? `<p class="bgn">${md(b.note)}</p>` : b.key ? `<div class="bgkey">${b.key.map(([c, t]) => `<div><span class="${esc(c)}"></span> ${esc(t)}</div>`).join('')}</div>` : b.badges ? `<div class="bgpts">${b.badges.map(([n, t]) => `<div class="bgp"><span class="bgplus">${esc(n)}</span><span>${esc(t)}</span></div>`).join('')}</div>` : b.call ? call(b.call) : '';
    return `<div class="seg bgtabs">${h.tabs.map(([id, l]) => `<button type="button" data-how="${esc(id)}"${id === part ? ' class="on"' : ''}>${esc(l)}</button>`).join('')}</div>` + h.parts[part].map(block).join('') + `<p class="bgn bgsrc">${esc(h.footer)}</p>`;
  },
  how: store.get('atlasHow', 'start'),
  // Breach only: the order to take the Genesis Tree nodes of each womb, as the guides say
  genesis(m) {
    const g = m.genesis, tags = (s) => (s.from ? `<em class="atrec" title="${esc(s.src || '')}">${esc(s.from)}</em>` : '');
    return `<p class="atintro">${esc(g.intro)}</p>` + g.wombs.map((w) => `<section class="atnode"><div class="atnh"><span class="nd big"></span><h3>${esc(w.name)}</h3><small>${esc(w.gift)} \u00B7 up to ${w.points} points</small></div>${w.note ? `<p class="atdo">${esc(w.note)}</p>` : ''}<div class="atbranch">` + w.steps.map((st, i) => `<div class="atopt"><div class="aoh"><i class="nd">${i + 1}</i><b>${esc(st.name)}</b></div><div class="aos"><span>${esc(st.note || '')}</span><span class="attags">${tags(st)}</span></div></div>`).join('') + '</div></section>').join('');
  },
  sub: store.get('atlasSub', 'passives'),
  route: store.get('atlasRoute', {}), // which route of a Next steps page you follow
  // what to take next: the guide's order as steps; the first one you have not finished is open
  // The Core tree as it is in the game (node places and links from the game's own tree data, data/atlas-tree.json): the
  // route you chose is drawn on it, the step you are on is numbered, and a node can be pressed to mark it taken.
  treeMap(m, steps, cur) {
    if (m.id !== 'core') return '';
    if (this.tree === undefined) { this.tree = null; api.data('atlas-tree').then((t) => { this.tree = t || false; if (t && this.map === m.id) this.draw(); }); }
    const T = this.tree; if (!T) return '';
    const nz = (x) => String(x).replace(/’/g, "'"), keyOf = {};
    (m.nodes || []).forEach((n) => (n.options || []).forEach((o) => { keyOf[nz(o.name)] = m.id + '|' + n.name + '|' + o.name; }));
    const stepOf = {}, num = {}; let k = 0;
    steps.forEach((st, i) => st.take.forEach((t) => { stepOf[nz(t[1])] = i; num[nz(t[1])] = ++k; }));
    const xs = T.nodes.map((n) => n[2]), ys = T.nodes.map((n) => n[3]), x0 = Math.min(...xs) - 120, y0 = Math.min(...ys) - 120, w = Math.max(...xs) - x0 + 120, h = Math.max(...ys) - y0 + 120;
    this.mf = { x: x0, y: y0, w, h }; // the whole tree
    // what you see first: the start of the tree and the step you are on (the part of it you have moved or zoomed to is kept in this.mv)
    const near = T.nodes.filter((n) => n[4] === 3 || (steps[cur] && steps[cur].take.some((t) => nz(t[1]) === nz(n[1])))), fx = near.map((n) => n[2]), fy = near.map((n) => n[3]);
    const fw = Math.max(1100, Math.max(...fx) - Math.min(...fx) + 700), fh = Math.max(900, Math.max(...fy) - Math.min(...fy) + 700);
    this.mfocus = { x: (Math.min(...fx) + Math.max(...fx)) / 2 - fw / 2, y: (Math.min(...fy) + Math.max(...fy)) / 2 - fh / 2, w: fw, h: fh };
    const v = this.mv || this.mfocus;
    const by = {}; T.nodes.forEach((n) => (by[n[0]] = n));
    const state = (n) => { const nm = nz(n[1]), key = keyOf[nm]; return n[4] === 3 ? 'root' : key && this.taken[key] ? 'got' : stepOf[nm] === cur ? 'now' : stepOf[nm] !== undefined ? 'plan' : 'off'; };
    const lit = (n) => ['root', 'got', 'now', 'plan'].includes(state(n));
    const edges = T.edges.map(([a, b]) => { const A = by[a], B = by[b], on = lit(A) && lit(B); return `<line class="te${on ? ' on' : ''}" x1="${A[2]}" y1="${A[3]}" x2="${B[2]}" y2="${B[3]}"/>`; });
    const nodes = T.nodes.map((n) => {
      const st = state(n), nm = nz(n[1]), r = [26, 46, 62, 70][n[4]], key = keyOf[nm];
      const label = n[4] === 3 ? 'The start of the tree' : n[1] + (stepOf[nm] !== undefined ? ' (point ' + num[nm] + (st === 'got' ? ', taken' : '') + ')' : '');
      const sq = n[4] === 2 ? `<rect x="${n[2] - r * 0.85}" y="${n[3] - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" transform="rotate(45 ${n[2]} ${n[3]})"/>` : `<circle cx="${n[2]}" cy="${n[3]}" r="${r}"/>`;
      return `<g class="tn ${st}${key ? ' tnode' : ''}"${key ? ` data-take="${esc(key)}"` : ''}><title>${esc(label)}</title>${sq}${st === 'now' ? `<text x="${n[2]}" y="${n[3] + 34}" text-anchor="middle">${num[nm]}</text>` : ''}</g>`;
    });
    return `<div class="atmap"><svg viewBox="${v.x} ${v.y} ${v.w} ${v.h}" role="img" aria-label="The Core Atlas tree">${edges.join('')}${nodes.join('')}</svg>`
      + `<div class="atzoom"><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" data-z="reset" title="Back to your step" aria-label="Back to your step">⤢</button><button type="button" data-z="all" title="Show the whole tree" aria-label="Show the whole tree">▥</button></div>`
      + `<div class="atmapk"><span><i class="k now"></i>this step</span><span><i class="k plan"></i>later steps</span><span><i class="k got"></i>taken</span><span><i class="k off"></i>not in this route</span></div>`
      + `<p class="muted small">Press a node to mark it. Scroll to move, Ctrl+scroll or + / − to zoom, drag to pan.</p></div>`;
  },
  // zoom (+ − buttons, the wheel over the map) and move (drag) the Core tree: this changes the part of the drawing in view
  bindMap() {
    const svg = $('#atBody .atmap svg'), F = this.mf; if (!svg || !F) return;
    const view = () => this.mv || this.mfocus || F, show = () => svg.setAttribute('viewBox', `${view().x} ${view().y} ${view().w} ${view().h}`);
    const at = (cx, cy) => { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
    // zoom by a factor around a point of the drawing (the middle when none is given): that point stays where it is on screen
    const zoom = (f, p) => { const v = view(), c = p || { x: v.x + v.w / 2, y: v.y + v.h / 2 }, w = Math.min(F.w * 1.05, Math.max(F.w / 12, v.w / f)), k = w / v.w; this.mv = { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k }; svg.setAttribute('viewBox', `${this.mv.x} ${this.mv.y} ${this.mv.w} ${this.mv.h}`); };
    $$('#atBody .atzoom button').forEach((b) => (b.onclick = () => { if (b.dataset.z === 'reset') { this.mv = null; show(); } else if (b.dataset.z === 'all') { this.mv = { ...F }; show(); } else zoom(b.dataset.z === 'in' ? 1.4 : 1 / 1.4); }));
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, at(e.clientX, e.clientY)); return; } // Ctrl+wheel (also a pinch on a trackpad) zooms; the plain wheel moves up and down (Shift: sideways)
      const v = view(), m = svg.getScreenCTM(); if (!m) return;
      const nv = { ...v }; if (e.shiftKey) nv.x += (e.deltaY || e.deltaX) / m.a; else nv.y += e.deltaY / m.d;
      nv.y = Math.max(F.y - v.h * 0.25, Math.min(F.y + F.h - v.h * 0.75, nv.y)); this.mv = nv; show();
    }, { passive: false });
    let drag = null;
    svg.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, v: { ...view() }, moved: false, id: e.pointerId }; });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(drag.id); } catch {} svg.classList.add('drag'); }
      const m = svg.getScreenCTM(); if (!m) return;
      this.mv = { ...drag.v, x: drag.v.x - dx / m.a, y: drag.v.y - dy / m.d }; svg.setAttribute('viewBox', `${this.mv.x} ${this.mv.y} ${this.mv.w} ${this.mv.h}`);
    });
    const end = () => { if (drag && drag.moved) { this.mdrag = true; setTimeout(() => (this.mdrag = false), 0); } drag = null; svg.classList.remove('drag'); };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  },
  path(m) {
    const p = m.path, rt = p.routes.find((r) => r.id === this.route[m.id]) || p.routes[0], key = (t) => m.id + '|' + t[0] + '|' + t[1], got = (t) => !!this.taken[key(t)];
    const steps = rt.steps; // the route you chose
    const done = steps.map((s) => (s.any ? s.take.some(got) : s.take.every(got))), cur = done.indexOf(false);
    const row = (t) => {
      const nd = (m.nodes || []).find((x) => x.name === t[0]), o = nd && (nd.options || []).find((x) => x.name === t[1]); if (!o) return '';
      const k = key(t), on = got(t), note = (o.note || '').replace(/\s*\(poe2db\)\.?$/, ''), sh = note.length > 130 ? note.slice(0, 127).replace(/\s+\S*$/, '') + '…' : note;
      return `<div class="atopt atli${on ? ' on' : ''}" data-take="${esc(k)}"><div class="aoh"><i class="nd${on ? ' on' : ''}"></i><b>${esc(o.name)}</b></div><div class="aos"><span>${t[2] ? '<b class="atpick">' + esc(t[2]) + '.</b> ' : ''}${esc(sh)}</span><span class="attags"><em class="atrec" title="Where it is on the Core page">${esc(t[0])}</em>${this.takeBtn(k, true)}</span></div></div>`;
    };
    const card = (s, i) => {
      const open = i === cur, cnt = s.take.filter(got).length;
      return `<details class="atstep${open ? ' cur' : ''}${done[i] ? ' done' : ''}"${open ? ' open' : ''}><summary><span class="atsn">${done[i] ? '✓' : i + 1}</span><b>${esc(s.title)}</b><small>${done[i] ? 'done' : s.any ? 'take either' : cnt + ' of ' + s.take.length + ' taken'}</small></summary>`
        + (s.why ? `<p class="atdo">${esc(s.why)}</p>` : '') + (s.gate ? `<p class="atdo atgate">⚠ ${esc(s.gate)}</p>` : '')
        + (s.alts ? `<p class="atdo">${esc(s.altTitle)} ${s.alts.map(([nm, w]) => `<b>${esc(nm)}</b>${w ? ` (${esc(w)})` : ''}`).join(', ')}.</p>` : '')
        + `<div class="atbranch">${s.take.map(row).join('')}</div><p class="atsrc muted small">Order from ${esc(s.src)}.</p></details>`;
    };
    return `<div class="seg atroutes">${p.routes.map((r) => `<button type="button" data-route="${esc(r.id)}"${r === rt ? ' class="on"' : ''}>${esc(r.title)}</button>`).join('')}</div><p class="atdo atblurb">${esc(rt.blurb)}</p>`
      + this.treeMap(m, steps, cur) + steps.map(card).join('') + (rt.tail ? `<p class="atdo attip">${esc(rt.tail)}</p>` : '')
      + (p.tips || []).map((t) => `<p class="atdo attip">\u{1F4A1} ${esc(t)}</p>`).join('');
  },
  draw() {
    const D = this.data; if (!D) return;
    const maps = D.maps || [], m = maps.find((x) => x.id === this.map) || maps[0]; if (!m) return;
    $('#atSeg').innerHTML = maps.map((x) => `<button type="button" data-m="${esc(x.id)}"${x.id === m.id ? ' class="on"' : ''}${x.theme?.ac ? ` style="--bc:${esc(x.theme.ac)};--bc2:${esc(x.theme.ac2 || x.theme.ac)}"` : ''}>${esc(x.name)}</button>`).join('');
    $$('#atSeg button').forEach((b) => (b.onclick = () => { this.map = b.dataset.m; store.set('atlasMap', this.map); this.open = ''; this.draw(); this.load(); }));
    // the currency picker, shared with the Market tab
    const opts = peers.Prices.units().map((id) => '<option value="' + esc(id) + '">' + esc((peers.Prices.nm[id] || id).replace(/ Orb$/, '')) + '</option>').join('');
    if ($('#atUnit').dataset.o !== opts) { $('#atUnit').innerHTML = opts; $('#atUnit').dataset.o = opts; }
    if (opts) $('#atUnit').value = peers.Prices.uid;
    $('#atUnitBox').classList.toggle('hidden', !opts);
    const box = $('#atdetail'); $('#atHold').append(box); // keep the chart out of the way while the page is drawn again
    const th = m.theme || {}; $('#atBody').style.cssText = Object.entries({ ac: th.ac, ac2: th.ac2, deep: th.deep, mid: th.mid, bone: th.bone, hi: th.hi, line: th.line }).filter(([, v]) => v).map(([k, v]) => `--at-${k}:${v}`).join(';');
    $('#atBody').className = 'at-' + m.id;
    $('#atBody').innerHTML = ''
      + (m.genesis ? `<div class="seg atsub">${[['howto', 'How to'], ['passives', 'Atlas passives'], ['genesis', 'Genesis Tree order']].map(([k, l]) => `<button type="button" data-sub="${k}"${(this.sub || 'passives') === k ? ' class="on"' : ''}>${l}</button>`).join('')}</div>` : '')
      + (m.genesis && this.sub === 'howto' && m.howto ? this.howto(m) : m.genesis && this.sub === 'genesis' ? this.genesis(m) : m.path ? this.path(m) : `<p class="atintro">${esc(m.intro || '')}${(m.nodes || []).some((n) => /pick one/i.test(n.kind || '')) ? ' Pick one option in each passive.' : ''} <b>Guides</b>: the order the newest guides recommend (Dec 2026; they give no drop rates; hover for why). <b>Highest prices</b>: one of each drop added up at today’s price, ignoring how often it drops.</p>`
      + (m.nodes || []).filter((n) => !this.isRef(n)).map((n) => this.node(m, n)).join('')
      + ((m.nodes || []).some((n) => this.isRef(n)) ? '<h4 class="atrefh"><span>Loot</span> What this content drops, whatever you pick above</h4>' + (m.nodes || []).filter((n) => this.isRef(n)).map((n) => this.node(m, n)).join('') : '')) // the closing bracket ends the passives view
      + `<p class="atsrc muted small">Sources: ${(m.sources || []).map(([t, u]) => `<a href="#" data-url="${esc(u)}">${esc(t)}</a>`).join(' · ')}. Atlas passives change between patches, so check the game if something looks off.</p>`;
    this.bindMap();
    $$('#atBody .bgtabs button').forEach((b) => (b.onclick = () => { this.how = b.dataset.how; store.set('atlasHow', this.how); this.draw(); }));
    $$('#atBody .atroutes button').forEach((b) => (b.onclick = () => { this.route[m.id] = b.dataset.route; store.set('atlasRoute', this.route); this.draw(); }));
    $$('#atBody .atsub button[data-sub]').forEach((b) => (b.onclick = () => { this.sub = b.dataset.sub; store.set('atlasSub', this.sub); this.open = ''; this.draw(); }));
    $$('#atBody [data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); api.open(a.dataset.url); }));
    if (this.open) { const it = (this.openU && $('#atBody .atd[data-u="' + CSS.escape(this.openU) + '"]')) || $('#atBody .atd[data-id="' + CSS.escape(this.open) + '"]'); if (it) this.place(it); else { this.open = ''; box.classList.add('hidden'); } }
  },
  place(it) { (it.closest('.atl') || it).insertAdjacentElement('afterend', $('#atdetail')); }, // the chart opens right under the group of drops the item is in
  toggle(it) {
    const box = $('#atdetail'), key = it.dataset.id;
    const u = it.dataset.u || '';
    if (this.open === key && this.openU === u) { this.open = ''; box.classList.add('hidden'); return; }
    const r = this.row(key.split('|').slice(1).join('|')); if (!r) return;
    this.open = key; this.openU = u; this.place(it); box.classList.remove('hidden');
    peers.Prices.drawDetail(box, r, true);
  }
};
return Atlas;
}
