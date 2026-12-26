// Compact mode: only the zone, its level and the next step, in a window just tall enough for them.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$ } from '../../lib/dom.js';
import { S } from '../../lib/state.js';

export function createCompact({ api, clock, peers }) {
// compact mode: only the zone, its level and the next step, in a window just tall enough for them
const Compact = {
  on: false,
  init() {
    $('#lvPill').onclick = () => peers.openInFull(() => $('#tabs [data-tab="character"]').click());
    $('#buffPill').onclick = () => peers.openInFull(() => { $('#tabs [data-tab="campaign"]').click(); peers.Campaign.showBuffs = true; peers.Campaign.render(); });
    $('#btnCompact').onclick = () => api.compact(!this.on);
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#tab-campaign'));
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#toast')); // a notice grows the window by its own height, and it shrinks back when the notice goes
    let turned = 0, last = 0;
    window.addEventListener('wheel', (e) => {
      if (!this.on || e.ctrlKey) return;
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
    document.body.classList.toggle('compact', on);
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
  // tell the window how tall it needs to be
  fit() {
    const section = $('#tab-campaign');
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
