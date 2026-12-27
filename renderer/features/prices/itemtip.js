// The hover card on the Market tab: what an item does.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, esc } from '../../lib/dom.js';
import { iconHtml } from '../../lib/icons.js';

export function createItemTip({ api, peers }) {
// ── the hover card on the Market tab: what an item does ──
// The text comes from data/item-info.json (shipped with the app, so nothing is fetched when you hover). If an item turns up that the list does not know (a new league),
// the app downloads the game data once, keeps it, and asks again at most once a month (main.js, itemInfo:refresh).
// the key of the price a row stands for: its own id, or (a position of the portfolio) the `data-tip` that names its price
const keyOf = (t) => t.dataset.tip || t.dataset.id;
const ItemTip = {
  info: null, asked: false, el: null, timer: 0, over: null, x: 0, y: 0,
  async lookup(r) {
    if (!this.info) this.info = (await api.data('item-info')) || {};
    const k = String(r.name).toLowerCase();
    if (!this.info[k] && r.ty && !this.asked) { this.asked = true; if (await api.itemInfoRefresh()) this.info = (await api.data('item-info')) || this.info; }
    return this.info[k] || null;
  },
  init() {
    if (this.el) return;
    this.el = document.createElement('div'); this.el.id = 'itip'; this.el.className = 'hidden'; document.body.appendChild(this.el);
    // The row under the pointer is known by its key (id|name), not by the element: a search or a category change draws the list again (many times while the other
    // categories load), and a card tied to the element would be shut and restarted by each redraw and never get to show.
    this.track = (e) => {
      const t = e.target.closest('#ptable tr[data-id], #pfolio tr[data-tip], .mvc[data-id], .atd[data-id]'), key = t ? keyOf(t) + (t.localName === 'tr' ? '' : '#' + t.classList[0]) : null;
      this.x = e.clientX; this.y = e.clientY; this.cht = !!e.target.closest('.cht');
      if (key && key === this.over) { // same item: after a redraw, hold on to the new row; after a scroll closed the card, open it again
        if (t !== this.row) { this.row = t; if (!this.el.classList.contains('hidden')) this.strip(t); }
        if (this.el.classList.contains('hidden') && !this.timer && !this.busy) this.timer = setTimeout(() => this.open(t, key), 280);
        else if (!this.el.classList.contains('hidden')) { const c = !!e.target.closest('.cht'); if (c !== this.chOn) { this.chOn = c; this.chart(c); } else this.place(); }
        return;
      }
      this.hide(); this.over = key; this.row = t;
      if (t) this.timer = setTimeout(() => this.open(t, key), 280);
    };
    document.addEventListener('scroll', () => this.hide(), true);
    this.watch($('#tab-prices'));
  },
  watch(tab) {
    tab.addEventListener('mouseover', this.track);
    tab.addEventListener('mousemove', this.track);
    tab.addEventListener('mouseleave', () => { this.hide(); this.over = null; });
    tab.addEventListener('mousedown', () => this.hide());
  },
  hide() { clearTimeout(this.timer); this.timer = 0; this.el.classList.add('hidden'); this.unstrip(); },
  // the browser would show its own tooltip (the little chart's days, the change) on top of the card: take those texts out while the card is open, and restore them after
  strip(t) {
    this.unstrip(); this.held = [];
    for (const e of [t, ...t.querySelectorAll('[title], svg title')]) {
      if (e.localName === 'title') { this.held.push([e, e.textContent]); e.textContent = ''; }
      else if (e.hasAttribute('title')) { this.held.push([e, e.getAttribute('title')]); e.removeAttribute('title'); }
    }
  },
  unstrip() { for (const [e, v] of this.held || []) { if (e.localName === 'title') e.textContent = v; else e.setAttribute('title', v); } this.held = []; },
  async open(t, key) {
    this.timer = 0;
    const r = peers.Prices.rowByKey(keyOf(t)); if (!r) return;
    this.busy = true; let info; try { info = await this.lookup(r); } finally { this.busy = false; }
    if (this.over !== key) return; // moved away meanwhile
    t = this.row || t; // the row as it is now, if the list was drawn again
    const ch = r.ch != null && isFinite(r.ch) ? `<span class="${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}">${peers.Prices.pct(r.ch)}</span> in 7 days` : '';
    this.el.innerHTML = `<div class="ith">${iconHtml(r.icon, r.name)}<span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></div>`
      + (info && info.x ? this.fx(info.x) + (info.d ? `<p class="itu">${esc(info.d)}</p>` : '') : info && info.d ? `<p class="itd">${esc(info.d)}</p>` : '') + (info && info.h ? `<p class="itu">${esc(info.h)}</p>` : '') + (info ? '' : '<p class="itu">No description for this item in the game data.</p>')
      + this.note(t) + (peers.Prices.tierOf(r, info) ? `<div class="ittier">${peers.Prices.tierOf(r, info)}</div>` : '') + `<div class="itm"><span>${peers.Prices.money(r.v)}</span>${ch ? '<span>' + ch + '</span>' : ''}${info && info.s ? `<span>Stacks to ${info.s}</span>` : ''}</div>`;
    // the chart's day-by-day prices (its own tooltip until now) show in the card while the pointer is over the chart
    const days = t.querySelector('.rowchart title'), lines = days ? days.textContent.split(String.fromCharCode(10)).slice(1, -1) : [];
    if (lines.length) this.el.insertAdjacentHTML('beforeend', '<div class="itday hidden"><small>Last 7 days</small>' + lines.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>');
    if (t.localName !== 'tr') this.el.insertAdjacentHTML('beforeend', '<div class="ithint">Press it to open its whole price history.</div>');
    this.strip(t);
    this.el.classList.remove('hidden'); this.place(); this.chOn = this.cht; this.chart(this.cht);
  },
  // what a rune, soul core or idol does, for each kind of item it goes into
  fx(x) { return `<div class="itfx">${x.map(([slot, lines, bonded]) => `<div><b>${esc(slot)}</b>${lines.map((l) => `<span>${esc(l)}</span>`).join('')}${(bonded || []).length ? `<small>Bonded: ${bonded.map(esc).join('; ')}</small>` : ''}</div>`).join('')}</div>`; },
  note(t) { // what the Atlas page says about this drop (where it comes from, or a warning)
    const a = t.dataset && t.dataset.src, u = t.dataset && t.dataset.unv;
    return a || u ? `<div class="ittier">${a ? `<span class="itwhy">${esc(a)}</span>` : ''}${u ? `<span class="itwhy unv">\u26A0 ${esc(u)}</span>` : ''}</div>` : '';
  },
  chart(on) { const d = this.el.querySelector('.itday'); if (d) { d.classList.toggle('hidden', !on); this.place(); } },
  place() {
    const el = this.el, w = el.offsetWidth, h = el.offsetHeight;
    let x = this.x + 14, y = this.y + 18;
    if (x + w > innerWidth - 6) x = Math.max(6, this.x - w - 14);
    if (y + h > innerHeight - 6) y = Math.max(6, this.y - h - 12);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
};
return ItemTip;
}
