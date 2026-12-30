// Compact mode: only the zone, its level and the next step, in a window just tall enough for them. Pressed on the Market tab, it is the Market's own compact form instead:
// the rates, the search box and the first few results of the list.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$ } from '../../lib/dom.js';
import { S } from '../../lib/state.js';

export function createCompact({ api, clock, peers }) {
// compact mode: only the zone, its level and the next step, in a window just tall enough for them
const Compact = {
  on: false, market: false, // market: the compact form is the Market's (the tab you were on when you pressed it)
  init() {
    $('#lvPill').onclick = () => peers.openInFull(() => $('#tabs [data-tab="character"]').click());
    $('#buffPill').onclick = () => peers.openInFull(() => { $('#tabs [data-tab="campaign"]').click(); peers.Campaign.showBuffs = true; peers.Campaign.render(); });
    $('#btnCompact').onclick = () => api.compact(!this.on);
    $('#cmMap').onclick = () => this.toMap();
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#tab-campaign'));
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#tab-prices'));
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#toast')); // a notice grows the window by its own height, and it shrinks back when the notice goes
    let turned = 0, last = 0;
    window.addEventListener('wheel', (e) => {
      if (!this.on || this.market || e.ctrlKey) return; // (in the Market's form the wheel is the list's own)
      e.preventDefault();
      turned += e.deltaY;
      if (Math.abs(turned) < 40 || clock.now() - last < 90) return; // one step per notch, also on a touchpad
      // over the optional card: its own steps. Anywhere else: the main steps, on to the next zone when they run out
      if (e.target.closest?.('#nextStep .nx.opt')) peers.Campaign.scrollOpt(Math.sign(turned)); else peers.Campaign.scrollStep(Math.sign(turned));
      turned = 0; last = clock.now();
    }, { passive: false });
  },
  set(on) {
    if (on === this.on) return;
    this.on = on;
    this.market = on && $('#tab-prices').classList.contains('on');
    document.body.classList.toggle('compact', on); document.body.classList.toggle('compact-market', this.market);
    this.marketPage(this.market); this.syncMap();
    peers.MapRun.drawStats();
    const b = $('#btnCompact'), key = (S.hotkeys?.compact || '').replace(/Control/g, 'Ctrl').replace('Down', '↓');
    b.textContent = on ? '⊞' : '⊟';
    b.title = (on ? 'Show the full window' : 'Compact mode: just the zone and your next step') + (key ? ` (${key})` : '');
    // it always shows the zone you are in, not one you were looking at
    peers.Campaign.peek = null; this.floor = 0;
    if (on) { peers.Campaign.sel = null; peers.Campaign.showBuffs = false; peers.Campaign.view = peers.Campaign.flat[peers.Campaign.cur]?.act || 0; $('main').scrollTop = 0; }
    peers.Campaign.render();
    peers.Regex.syncButton();
    this.fit(); peers.sendHotRect();
  },
  // In the Market's compact form, a button turns up when you are in a map: it goes to the campaign's compact form, which has the map's card (the clock, the deaths)
  syncMap() { $('#cmMap').classList.toggle('hidden', !(this.on && this.market && peers.Campaign.mapNow())); },
  toMap() {
    if (!this.on || !this.market) return;
    this.market = false; document.body.classList.remove('compact-market'); this.marketPage(false); this.syncMap();
    peers.Campaign.peek = null; peers.Campaign.sel = null; peers.Campaign.showBuffs = false; this.floor = 0; peers.Campaign.view = peers.Campaign.flat[peers.Campaign.cur]?.act || 0;
    peers.Campaign.render(); peers.MapRun.drawStats(); this.fit(); peers.sendHotRect();
  },
  // the Market's compact form is the list page: the page you were on (the heatmap, the portfolio…) comes back when you leave it
  marketPage(on) {
    const now = $('#pview button.on')?.dataset.v;
    if (on) { this.page = now; if (now && now !== 'list') $('#pview [data-v="list"]').click(); } else if (this.page && this.page !== 'list') { $('#pview [data-v="' + this.page + '"]')?.click(); this.page = ''; }
  },
  // tell the window how tall it needs to be
  fit() {
    const section = $(this.market ? '#tab-prices' : '#tab-campaign');
    if (!this.on || !section.getClientRects().length) return; // not compact, or hidden because collapsed to the orb (a section with nothing in it, at the end of the route, is still there: the window shrinks to the bar)
    const main = $('main'), c = getComputedStyle(main);
    const around = ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + parseFloat(c[k]), 0);
    const note = $('#toast'), noteH = note.offsetHeight ? note.offsetHeight + parseFloat(getComputedStyle(note).marginTop) + parseFloat(getComputedStyle(note).marginBottom) : 0; // a notice sits below the content, it does not cover it
    const needed = Math.ceil($('#bar').offsetHeight + section.offsetHeight + around + noteH) + 2; // 2 = the window border
    // while scrolling through steps it does not shrink, so the window stays under the mouse. The hover details don't
    // count towards that: it goes back to its size when the mouse leaves
    const details = $$('#nextStep .more, #trialCard ul, #fightCard ul').reduce((n, e) => n + e.offsetHeight, 0);
    this.floor = peers.Campaign.peek ? Math.max(this.floor || 0, needed - details) : 0;
    api.fitCompact(Math.max(needed, this.floor));
  }
};
return Compact;
}
