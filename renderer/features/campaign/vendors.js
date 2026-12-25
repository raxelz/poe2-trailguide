// The vendor reminder: what to buy or sell when you pass a town.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

export function createVendors({ peers }) {
// ── vendor reminder ───────────────────────────────────────────────────────
// Vendors get new stock as you level, so every 5 levels a card says to have a look. It stays until you press
// "Got it", or until you have been to town and left again. It can be turned off on the card or in Settings.
const Vendors = {
  tip: null,   // { level, name, inTown }
  undo: null,  // set for a few seconds after turning reminders off on the card: { tip }
  init() {
    this.tip = store.get('vendorTip', null);
    $('#vendorTip').onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'ok') this.set(null);
      else if (act === 'off') this.turnOff();
      else if (act === 'undo') { const { tip } = this.undo; this.enable(true); this.set(tip); }
    };
    $('#vendorRemind').checked = this.enabled();
    $('#vendorRemind').onchange = (e) => { this.enable(e.target.checked); this.set(e.target.checked ? this.tip : null); };
    this.draw();
  },
  enabled() { return store.get('vendorRemind', true); },
  enable(on) { clearTimeout(this.timer); this.undo = null; store.set('vendorRemind', on); $('#vendorRemind').checked = on; },
  set(tip) { this.tip = tip; store.set('vendorTip', tip); this.draw(); },
  turnOff() {
    const tip = this.tip;
    this.enable(false);
    this.undo = { tip };
    this.timer = setTimeout(() => { this.undo = null; this.draw(); }, 8000);
    this.set(null);
  },
  // Each level is only ever announced once per character. The game log says "is now level 45" again every time the app
  // starts (it reads the last level line to catch up), and that used to bring the card back after "Got it".
  onLevel(d) {
    if (!this.enabled() || d.level % 5 || d.name !== peers.Chars.active || !peers.Chars.live()) return;
    const seen = store.get('vendorSeen', {});
    if (seen[d.name] >= d.level) return;
    seen[d.name] = d.level; store.set('vendorSeen', seen);
    this.set({ level: d.level, name: d.name, inTown: false });
  },
  // reaching town makes it "now"; leaving town again means it has done its job
  onZone(zone) {
    if (!this.tip || /^act \d/i.test(zone)) return;
    const inTown = peers.Campaign.flat.some((z) => (z.tags || []).includes('town') && peers.Campaign.norm(z.name) === peers.Campaign.norm(zone));
    if (inTown !== this.tip.inTown) this.set(inTown ? { ...this.tip, inTown } : null);
  },
  draw() {
    const el = $('#vendorTip'), t = this.tip && this.tip.name === peers.Chars.active ? this.tip : null;
    el.classList.toggle('hidden', !t && !this.undo);
    el.classList.toggle('now', !!t?.inTown);
    if (this.undo) el.innerHTML = '<div class="vt">Vendor reminders are off. You can turn them back on in Settings.</div><div class="vb"><button data-act="undo">Undo</button></div>';
    else if (!t) el.innerHTML = '';
    else {
      const act = peers.Campaign.flat[peers.Campaign.cur]?.act;
      const town = peers.Campaign.flat.find((z) => z.act === act && (z.tags || []).includes('town'))?.name || 'town';
      el.innerHTML = `<div class="vt"><b>Level ${t.level}: Check vendors for better items</b><span>${t.inTown ? "You're in town now." : `Next time you're in ${esc(town)}.`} Weapons and flasks matter most.</span></div>
        <div class="vb"><button class="quiet" data-act="off">Don't remind me again</button><button class="primary" data-act="ok">Got it</button></div>`;
    }
  }
};
return Vendors;
}
