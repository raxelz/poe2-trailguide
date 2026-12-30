// Inside the Trial of the Sekhemas (and, for the card, the Trial of Chaos: chaos.js).
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { chaosStart, chaosSay, chaosHtml } from './chaos.js';

export function createTrial({ peers }) {
// ── inside the Trial of the Sekhemas ──────────────────────────────────────
// The log names the inside of the trial as its own area ("Sanctum_1_Foyer_1") and reports each key you collect. While you
// are in there a card explains the basics to someone doing it for the first time.
const Trial = {
  on: false, chaos: null, keys: {}, spent: {}, run: '', bossDown: false, crystals: 0, crystalTimer: null, // keys picked up, and those you clicked off
  KEY_ICON: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7.5 5.5a6.5 6.5 0 1 0 6.2 8.5H15v4h3v-4h1.500v4h3.500V10h-9.300a6.500 6.500 0 0 0-6.200-4.500ZM6.5 9.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z"/></svg>',
  area(id, time, level) { this.chaos = chaosStart(id, level);
    this.on = /^Sanctum_/.test(id); if (!this.on) this.bossDown = false; // logged once on the way in; moving between rooms or floors logs nothing
    if (/^Sanctum_1_Foyer/.test(id)) { this.keys = {}; this.spent = {}; this.bossDown = false; this.run = time || ''; } // the entrance: a new run
  },
  // The advisor's line after the boss. The chests are still to be opened, so the card stays; it closes when you spend an
  // Ascendancy point (nothing else marks the end of a run while you are still standing in there)
  say(who, text) { if (this.chaos && /^the trialmaster$/i.test(who)) return chaosSay(this.chaos, text);
    if (!this.on || !/the advisor$/i.test(who) || !/^i knew you would succeed/i.test(text)) return false;
    this.bossDown = true; return true;
  },
  ascended() { this.on = false; if (this.chaos?.won) this.chaos.taken++; },
  onSay(d) { if (this.say(d.who, d.text)) { if ((this.chaos?.won || this.bossDown) && !d.catchup) peers.MapRun.onTrialWon(); this.draw(); } },
  onPassive() { this.ascended(); this.draw(); },
  held(kind) { return Math.max(0, (this.keys[kind] || 0) - (this.spent[kind] || 0)); },
  // using a key logs nothing, so you click it off the card (right-click puts it back)
  spend(kind, n) {
    this.spent[kind] = Math.max(0, Math.min(this.keys[kind] || 0, (this.spent[kind] || 0) + n));
    this.save(); this.draw();
  },
  noKey(kind) { if (kind in this.keys) { this.keys[kind] = 0; delete this.spent[kind]; } }, // a chest asked for one: none left
  save() { store.set('trialSpent', { run: this.run, spent: this.spent }); },
  zone(name) { if (!/^act \d|trial of the sekhemas/i.test(name)) this.on = false; }, // "Act 2" is just the map being open
  key(kind) { this.keys[kind] = (this.keys[kind] || 0) + 1; },
  onArea(d) { this.area(d.id, d.time, d.level); this.draw(); },
  onZone(name) { this.zone(name); this.draw(); },
  onKey(d) { this.key(d.kind); this.draw(); },
  onNoKey(d) { this.noKey(d.kind); this.save(); this.draw(); },
  // an Escape room reports how many crystals are left. A failed room reports nothing, so the count also goes after a
  // minute without news
  onCrystals(d) {
    clearTimeout(this.crystalTimer);
    this.crystals = d.left;
    if (d.left) this.bossDown = false; // another room after a boss: a longer trial, on its next floor
    if (d.left) this.crystalTimer = setTimeout(() => { this.crystals = 0; this.draw(); }, 60000);
    this.draw();
  },
  // after a restart: work out from the log whether you are in a run, and with how many keys
  fromLog(events) {
    this.on = false; this.chaos = null; this.keys = {}; this.spent = {}; this.bossDown = false;
    for (const e of events) {
      if (e.t === 'area') this.area(e.d.id, e.d.time, e.d.level); else if (e.t === 'zone') this.zone(e.d.zone);
      else if (e.t === 'key') this.key(e.d.kind); else if (e.t === 'nokey') this.noKey(e.d.kind);
      else if (e.t === 'say') this.say(e.d.who, e.d.text); else if (e.t === 'passive' && !e.d.off) this.ascended();
    }
    const saved = store.get('trialSpent', null);
    if (saved && saved.run === this.run) this.spent = saved.spent || {};
    this.draw();
  },
  draw() {
    const el = $('#trialCard'); if (!el) return;
    const show = (this.on || this.chaos) && peers.Chars.live();
    el.classList.toggle('hidden', !show);
    if (!show || this.chaos) { this.crystals = 0; if (show) el.innerHTML = chaosHtml(this.chaos); return; }
    const n = this.crystals, left = n ? `<div class="cry">💎 <b>${n}</b> Death Crystal${n > 1 ? 's' : ''} left. Click ${n > 1 ? 'them all' : 'it'} before time runs out</div>` : '';
    const rank =(k) => ['gold', 'silver', 'bronze'].indexOf(k.toLowerCase()) >>> 0; // best first, unknown kinds last
    const keys = Object.keys(this.keys).sort((a, b) => rank(a) - rank(b)).map((k) => {
      const n = this.held(k);
      return `<span class="key ${esc(k.toLowerCase())}${n ? '' : ' none'}" data-k="${esc(k)}" title="${n} ${esc(k)} key${n === 1 ? '' : 's'}. Click when you use one (right-click to put it back)">${this.KEY_ICON}${n}</span>`;
    }).join('');
    const tips = this.bossDown
      ? `<li><b>Open the chests</b> with your keys. Click a key above when you use it.</li>
      <li><b>Claim your Ascendancy</b> before you leave.</li>`
      : `<li><b>Watch your Honour.</b> If it runs out, the trial ends, even if you still have health.</li>
      <li><b>Dodge roll through traps.</b> Timed well, the roll takes you through most of them unharmed. Getting hit costs Honour.</li>
      <li><b>Prefer rooms in this order:</b> Ritual &gt; Chalice &gt; Escape &gt; Hourglass &gt; Gauntlet.</li>
      <li><b>Pick up keys.</b> They open reward chests. Click a key above when you use it.</li>`;
    el.innerHTML = `<div class="th"><b>${this.bossDown ? 'Boss defeated' : 'Trial ongoing'}<span class="more-i" title="Hover for tips">ⓘ</span></b><span class="keys">${keys || '<i>No keys yet</i>'}</span></div>${left}
      <ul>${tips}</ul>`;
    $$('.key', el).forEach((k) => {
      k.onclick = () => this.spend(k.dataset.k, 1);
      k.oncontextmenu = (e) => { e.preventDefault(); this.spend(k.dataset.k, -1); };
    });
  }
};
return Trial;
}
