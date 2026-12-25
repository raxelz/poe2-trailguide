// The tips cards of the Campaign tab.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, $$, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

export function createTips({ parts }) {
// ── tips ──────────────────────────────────────────────────────────────────
// One line of advice under the next step, from `tip` on that step or else on the zone. It stays folded until clicked.
// "Got it" hides that tip for good, and a tip one character has already come across is not shown to the next.
const Tips = {
  now: null,    // { id, title, text } of the tip on screen
  open: null,   // id of the unfolded one
  undo: false,  // just turned off on the tip itself: offer to undo for a few seconds
  seen: store.get('tipsSeen', {}), // tip id → the character that came across it, or true once dismissed
  init() {
    // the Settings sections start closed, then stay as you left them
    for (const card of $$('#tab-settings > details, #setAbout > details')) {
      card.open = store.get('open.' + card.id, false);
      card.ontoggle = () => store.set('open.' + card.id, card.open);
    }
    $$('#tipCards > details').forEach((d) => (d.open = true)); // on the Guides tab, their tabs show and hide them
    $$('#tipTabs button').forEach((b) => (b.onclick = () => this.section(b.dataset.tip)));
    $('#breachOpen').onclick = () => parts.Atlas.openBreach('howto');
    this.section(store.get('tipTab', 'basics'));
    $('#stepTip').onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'fold') this.open = this.open === this.now.id ? null : this.now.id;
      else if (act === 'ok') this.mark(this.now.id, true);
      else if (act === 'off') { this.enable(false); this.undo = true; this.timer = setTimeout(() => { this.undo = false; this.draw(); }, 8000); }
      else if (act === 'undo') this.enable(true);
      else return;
      this.draw();
    };
    $('#showTips').checked = this.enabled();
    $('#showTips').onchange = (e) => { this.enable(e.target.checked); this.draw(); };
    parts.Campaign.render();
  },
  // the three tips on the Guides tab: one at a time, and the one you were on is remembered
  section(id) {
    $$('#tipTabs button').forEach((b) => { const on = b.dataset.tip === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $$('#tipCards > *').forEach((c) => c.classList.toggle('off', c.id !== id));
    store.set('tipTab', id);
  },
  enabled() { return store.get('tipsOn', true); },
  enable(on) { clearTimeout(this.timer); this.undo = false; store.set('tipsOn', on); $('#showTips').checked = on; },
  mark(id, who) { this.seen[id] = who; store.set('tipsSeen', this.seen); },
  // a new character is only known by a placeholder until its first level-up
  rename(from, to) { for (const id in this.seen) if (this.seen[id] === from) this.seen[id] = to; store.set('tipsSeen', this.seen); },
  // called with the zone and step on the next-step card
  show(gi, t) {
    const z = parts.Campaign.flat[gi], from = t?.tip ? t : z;
    this.now = t && !parts.Campaign.done[t.id] && from.tip ? { id: from.id, ...from.tip } : null;
    this.here = gi === parts.Campaign.cur && !(parts.Compact.on && parts.Campaign.peek);
    this.draw();
  },
  draw() {
    const el = $('#stepTip'), who = parts.Chars.active, seen = this.now && this.seen[this.now.id];
    const tip = this.now && this.enabled() && seen !== true && (!seen || seen === who) ? this.now : null;
    // only counts when you are really there, not when looking ahead on the map
    if (tip && this.here && who && !seen && !parts.Chars.pending) this.mark(tip.id, who);
    const open = !!tip && this.open === tip.id;
    el.classList.toggle('hidden', !tip && !this.undo);
    el.classList.toggle('off', this.undo);
    el.classList.toggle('open', open);
    if (this.undo) el.innerHTML = '<span role="status">Tips are off. You can turn them back on in Settings.</span><button data-act="undo">Undo</button>';
    else if (!tip) el.innerHTML = '';
    else el.innerHTML = `<button class="th" data-act="fold" aria-expanded="${open}"><span>💡</span><span class="tt">${esc(tip.title)}</span><span>${open ? '▴' : '▾'}</span></button>` +
      (open ? `<div class="tbody"><p>${parts.Campaign.markup(tip.text)}</p><div class="ta"><button class="quiet" data-act="off">Turn off all tips</button><button class="primary" data-act="ok">Got it</button></div></div>` : '');
  }
};
return Tips;
}
