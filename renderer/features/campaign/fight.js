// Boss fights with stages (route.json "fight").
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, esc } from '../../lib/dom.js';

export function createFight({ parts }) {
// ── boss fights with stages (route.json "fight") ──────────────────────────
// A boss's own lines show which stage the fight is in: each stage lists the openings of the lines that start it. The card
// names the stage and has the tips for it, until the boss step is ticked or you leave the zone.
const Fight = {
  now: null, // { id, zone, name, stage, of, tips }
  onSay(d) {
    const who = parts.Campaign.sayNorm(d.who), text = parts.Campaign.sayNorm(d.text);
    for (const z of parts.Campaign.flat) for (const t of z.tasks) {
      const f = t.fight; if (!f || parts.Campaign.sayNorm(f.who) !== who) continue;
      const i = f.stages.findIndex((s) => s.on.some((o) => text.startsWith(parts.Campaign.sayNorm(o))));
      if (i < 0) continue;
      this.now = { id: t.id, zone: parts.Campaign.norm(z.name), name: f.name, stage: i + 1, of: f.stages.length, tips: f.stages[i].tips };
      this.draw();
      return;
    }
  },
  onZone(name) { if (this.now && !/^act \d/i.test(name) && parts.Campaign.norm(name) !== this.now.zone) { this.now = null; this.draw(); } },
  draw() {
    const el = $('#fightCard'); if (!el) return;
    const f = this.now, show = !!f && parts.Chars.live(), won = show && !!parts.Campaign.done[f.id];
    el.classList.toggle('hidden', !show);
    el.classList.toggle('won', won); // stays, in green, until you leave the zone
    if (!show) return;
    el.innerHTML = won ? `<div class="th"><b>✓ ${esc(f.name)} defeated</b></div>`
      : `<div class="th"><b>${esc(f.name)} · Stage ${f.stage}/${f.of}<span class="more-i" title="Hover for tips">ⓘ</span></b></div>
      <ul>${f.tips.map((x) => `<li>${parts.Campaign.markup(x)}</li>`).join('')}</ul>`;
  }
};
return Fight;
}
