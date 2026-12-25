// Finding your way around: the hints for reaching the next place.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, esc } from '../../lib/dom.js';

export function createWayfinding({ api, peers }) {
// ── finding your way around ───────────────────────────────────────────────
// Landmarks for each area (data/wayfinding.json), under Tips. The area you are in comes first, then tricks that
// work anywhere, then every area by act.
const Wayfinding = {
  data: null,
  at: null,  // id of the area you were in when this was last drawn
  act: 0,    // the act whose areas are listed
  async init() {
    this.data = await api.data('wayfinding');
    $('#toWayfinding').onclick = (e) => { e.preventDefault(); peers.Tips.section('wayfinding'); $('#tipTabs').scrollIntoView({ block: 'start' }); };
    $('#wayBody').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (b) { this.act = +b.dataset.a; this.draw(true); } };
    this.draw();
    peers.Campaign.render(); // the steps can now show their landmarks
  },
  // The landmarks that belong to a step, as lines of text: the ones that name what the step names ({boss:}, {loc:}, {npc:}, {item:}),
  // the ones the data lists for it by step id, and the zone-wide ones ("The way through") on the zone's first step. "The boss" goes on the boss step.
  ways(t, z) {
    const lines = this.data?.areas?.[z?.id];
    if (!lines || !z.tasks.includes(t)) return [];
    const names = (x) => [...String(x).matchAll(/\{(?:loc|boss|npc|item):([^}]+)\}/g)].map((m) => m[1].toLowerCase().replace(/^the /, '').split(',')[0].trim());
    const mine = names(t.text), bosses = z.tasks.filter((x) => x.boss && !x.optional), lead = z.tasks.find((x) => !x.optional) || z.tasks[0];
    return lines.filter(([what, , ids]) => {
      if (ids) return ids.includes(t.id);
      const keys = names(what);
      if (keys.length) return keys.some((k) => mine.includes(k));
      return /^the boss$/i.test(what) && bosses.length ? bosses.includes(t) : lead === t;
    }).map(([what, how]) => {
      // the label is in bold: "Pathing:" for the way to a place or boss, "Fighting X:" for a fight, other landmarks keep their name
      const label = /^(the way through|the way up|the way on|the boss|finding\b.*|which way|where to look|getting across)$/i.test(what) ? 'Pathing'
        : /^(to )?\{(loc|boss):[^}]+\}(,.*)?$/i.test(what) ? 'Pathing to ' + what.replace(/^to /i, '') : what;
      return `<b>${peers.Campaign.markup(label)}:</b>${/^(•|\{phase:)/.test(how) ? '\n' : ' '}${peers.Campaign.markup(how)}`; // a list starts on its own line
    });
  },
  // redrawn only when you change area, so the ones you opened stay open
  draw(force) {
    const here = peers.Campaign.flat[peers.Campaign.cur];
    if (!this.data || !here || (!force && this.at === here.id)) return;
    const { general, areas } = this.data;
    const acts = peers.Campaign.acts.map((a, i) => ({ i, label: a.label, zones: a.zones.filter((z) => areas[z.id]) })).filter((a) => a.zones.length);
    if (this.at !== here.id) { this.at = here.id; this.act = acts.some((a) => a.i === here.act) ? here.act : acts[0]?.i; }
    const list = (id, act) => `<dl>${areas[id].map(([what, how]) => `<dt>${peers.Campaign.markup(what, act)}</dt><dd>${peers.Campaign.markup(how, act)}</dd>`).join('')}</dl>`;
    $('#wayBody').innerHTML =
      (areas[here.id] ? `<div class="wayhere"><b>📍 You're in ${esc(here.name)}</b>${list(here.id, here.act)}</div>` : '') +
      '<h4>Works in any area</h4>' +
      `<ul>${general.map(([icon, title, text]) => `<li><span class="ic" aria-hidden="true">${icon}</span><div class="tx"><b>${esc(title)}</b><span>${esc(text)}</span></div></li>`).join('')}</ul>` +
      '<h4>Area by area</h4>' +
      `<div class="acts">${acts.map((a) => `<button data-a="${a.i}" class="${a.i === this.act ? 'on' : ''}">${esc(a.label)}</button>`).join('')}</div>` +
      (acts.find((a) => a.i === this.act)?.zones || []).map((z) => `<details class="wayarea" name="wayarea"><summary>${esc(z.name)}${z.id === here.id ? '<em>You\'re here</em>' : ''}</summary>${list(z.id, this.act)}</details>`).join('') +
      '<p>Areas are shuffled for every character, so treat these as good bets rather than promises. Gathered from guides by Odealo, Maxroll and Definitive Guide.</p>';
  }
};
return Wayfinding;
}
