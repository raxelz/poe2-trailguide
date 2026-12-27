// Campaign tab, what the game log says: which line belongs to which step (rewards, speech, zones, areas, passive points), the counts, and the scan of the log at start.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { toast } from '../../lib/dom.js';
import * as match from './matching.js';

const REPLAY_SLICE = 700; // log lines looked at between two pauses of the replay (about ten milliseconds)

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createLogRules({ clock, peers }) {
return {
  sayNorm(s) { return match.sayNorm(s); },
  plain(s) { return match.plain(s); },
  recvKey(s) { return match.recvKey(s); },
  logCtx(zoneName) { return match.logCtx(this, zoneName); },
  open(id) { return match.open(this, id); },
  dtime(id) { return match.dtime(this, id); },
  ts(time) { return match.ts(time); },
  matchReward(text, zoneName, time) { return match.matchReward(this, text, zoneName, time, clock.now()); },
  matchSay(who, text, zoneName) { return match.matchSay(this, who, text, zoneName); },
  ownZoneReached(id) { return match.ownZoneReached(this, id); },
  matchEnter(zoneName) { return match.matchEnter(this, zoneName); },
  matchReached(zoneName) { return match.matchReached(this, zoneName); },
  didFirst(h) { return match.didFirst(this, h); },
  onEnter(zoneName) {
    const hits = this.matchEnter(zoneName);
    this.visit(zoneName);
    hits.forEach((h) => (h.exact ? this.autoTick(h.id) : (this.hint[h.id] = true)));
    const reached = this.matchReached(zoneName); reached.forEach((h) => this.autoTick(h.id));
    if (!this.infer() && !hits.length && !reached.length) return;
    this.save(); this.render();
  },
  matchArea(areaId) { return match.matchArea(this, areaId); },
  onArea(areaId) { this.tickSeen(this.matchArea(areaId)); },
  // Ascendancy points come two per trial, so holding a third proves the second trial. The log names each point as it is
  // spent, and again when a respec takes it back.
  matchPassive(d) {
    if (d.off) { delete this.points[d.id]; return []; }
    this.points[d.id] = true;
    const held = Object.keys(this.points).length;
    return this.matchArea(d.id).concat(this.pointIdx.filter((h) => held >= h.points && !this.done[h.id] && !this.dismissed[h.id]));
  },
  onPassive(d) { this.tickSeen(this.matchPassive(d)); },
  onReward(text, time) {
    const hit = this.recvIdx.length && this.matchReward(text, undefined, time);
    if (!hit) return;
    this.autoTick(hit.id); this.infer();
    this.save(); this.render();
    toast(`✔ Ticked from the log: ${hit.name} (received ${String(text).replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1')})`, 6000);
  },
  // Counted steps that the log can count (e.g. each Freythorn altar makes The King in the Mists speak): raises the count, never lowers it.
  // Reaching N only suggests the step (pulsing); returns how many steps changed.
  // A counted step with "countOf" (route.json: the ids of other steps) counts how many of those are done, in any order: "Defeat and save
  // Doryani, Asala and Tavakai" is 2/3 once two of the three have been freed. At full count it is ticked (unless you unticked it).
  syncCountOf() {
    let n = 0;
    for (const t of Object.values(this.stepMap)) {
      if (!t.countOf) continue;
      const total = t.countOf.length, c = t.countOf.filter((k) => this.done[k]).length;
      if (!this.done[t.id]) {
        const now = Math.min(Math.max(this.counts[t.id] || 0, c), total - (c >= total ? 0 : 1)); // taps of your own count too, but never past the last one
        if (now !== (this.counts[t.id] || 0)) { this.counts[t.id] = now; n++; }
        if (c >= total && !this.dismissed[t.id]) { this.counts[t.id] = total; this.autoTick(t.id); n++; }
      } else if (this.auto[t.id] && c < total) { // a step it counted was unticked: so is this one
        delete this.done[t.id]; delete this.auto[t.id]; this.counts[t.id] = c; n++;
      }
    }
    return n;
  },
  incSay(who, time, zoneName) {
    if (!this.incIdx.length) return 0;
    const w = this.sayNorm(who), c = this.logCtx(zoneName), t = Date.parse(String(time || '').replace(/\//g, '-').replace(' ', 'T')) || 0; let n = 0;
    for (const h of this.incIdx) {
      if (h.who !== w || h.zone !== c.zone || !c.acts.has(h.act) || this.done[h.id] || this.dismissed[h.id]) continue;
      const list = (this.incTimes[h.id] ||= []);
      if (t && list.length && t - list[list.length - 1] < 11000) continue; // the same activation (or an event seen twice)
      if (t && list.includes(t)) continue;
      list.push(t || clock.now());
      const max = this.stepMap[h.id]?.count || 1, got = Math.min(list.length, max);
      if (got > (this.counts[h.id] || 0)) { this.counts[h.id] = got; n++; if (got >= max) this.hint[h.id] = true; }
    }
    return n;
  },
  // Some areas never show up as a zone in the log (route.json: "unlogged", e.g. The Heart of Keth). An outcome line that
  // belongs to one of their steps, or to the "Enter" step leading there, proves you are in it. Returns that route stop, or -1.
  cueZone(who, text, zoneName) {
    const w = this.sayNorm(who), t = this.sayNorm(text), c = this.logCtx(zoneName);
    for (const h of this.sayIdx) {
      if (!h.sure || !c.acts.has(h.act) || h.who !== w || !t.startsWith(h.say)) continue;
      const into = this.enterIdx.find((e) => e.id === h.id && e.exact);
      const gi = this.flat.findIndex((z) => z.unlogged && (into ? this.norm(z.name) === into.zone : z.tasks.some((x) => x.id === h.id)));
      if (gi >= 0) return gi;
    }
    return -1;
  },
  onSay(who, text, time) {
    const spot = this.cueZone(who, text);
    if (spot >= 0 && spot !== this.cur) { this.visit(this.flat[spot].name); this.go(spot, true); }
    if (this.incSay(who, time, null)) { this.save(); this.render(); toast('✔ Counted from the log: ' + this.incIdx.filter((h) => h.who === this.sayNorm(who)).map((h) => `${h.name} ${this.counts[h.id] || 0}/${this.stepMap[h.id]?.count || '?'}`).join(', '), 5000); }
    const hits = this.sayIdx.length ? this.matchSay(who, text) : [];
    if (!hits.length) return;
    const sure = hits.filter((h) => h.sure), maybe = hits.filter((h) => !h.sure && this.open(h.id));
    if (!sure.length && !maybe.length) return;
    sure.forEach((h) => this.autoTick(h.id)); maybe.forEach((h) => (this.hint[h.id] = true)); this.infer();
    this.save(); this.render();
    if (sure.length) toast(`✔ Ticked from the log: ${sure.map((h) => h.name).join(', ')}`, 5000);    if (maybe.length) toast(`✔ Detected as potentially done: ${maybe.map((h) => h.name).join(', ')}. Tick to confirm`, 5000);
  },
  // Background scan at startup: the log lines since the campaign was last started (read by main.js, each with its zone).
  // Steps you have already ticked or dismissed are left alone; everything else only gets the pulsing suggestion.
  // All at once (the tests, and anything that cannot wait).
  replay(events) { const run = this.replaySteps(events); while (!run.next().done); },
  // The same, a slice at a time: after each slice (about ten milliseconds of work) `turn()` answers when the page has had its turn (a click, a redraw).
  // What the game says meanwhile is held back by boot.js and handed over when this is done, so the result is the one of the all-at-once way.
  async replayInTurns(events, turn) {
    const run = this.replaySteps(events);
    try { while (!run.next().done) await turn(); } catch (e) { this.replaying = false; this.ctxMemo = null; this.arriving = null; throw e; }
  },
  // the replay itself; it pauses (yield) every REPLAY_SLICE log lines, and between its stages
  *replaySteps(events) {
    events = events || [];
    let n = 0;
    for (const e of events) { if (e.t === 'area') this.arriving = e.d; else if (e.t === 'zone') this.arrive(e.d.zone); if (++n % REPLAY_SLICE === 0) yield; }
    this.arriving = null;
    let ticked = 0, hinted = 0;
    // Nobody can arrive at The Riverbank (the very first zone) from a later act: if the log shows later-act zones and then the
    // Riverbank, those earlier zones belonged to another character that never got a name line, so they are ignored.
    let from = 0, maxAct = 0;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (++n % REPLAY_SLICE === 0) yield;
      if (e.t !== 'zone') continue;
      const en = this.norm(e.d.zone), z = this.flat.find((x) => this.norm(x.name) === en);
      if (!z) continue;
      if (z.id === 'riverbank' && maxAct > 0) { from = i; maxAct = 0; }
      maxAct = Math.max(maxAct, z.act);
    }
    // zones this character really visited raise the furthest-reached mark (the earliest route stop of that name, to stay on the safe side)
    yield;
    for (const e of this.movedOn(events.slice(from))) {
      const en = this.norm(e.d.zone), gi = this.flat.findIndex((z) => this.norm(z.name) === en);
      if (gi > this.reach) this.reach = gi;
      if (++n % REPLAY_SLICE === 0) yield;
    }
    // ticks made from the log by an older version, in acts beyond where you have been (another character's log lines), are removed;
    // anything that really belongs to this character is ticked again by the replay below
    const reachAct = this.flat[this.maxReach()]?.act ?? 0;
    for (const id of Object.keys(this.auto)) if ((this.stepAct[id] ?? 0) > reachAct) { delete this.auto[id]; delete this.done[id]; }
    let spot = -1; // the unlogged area you were last seen in, unless the log shows a zone change after that
    this.replaying = true;
    this.points = {}; // counted again from the log
    for (const e of events.slice(from)) {
      if (++n % REPLAY_SLICE === 0) yield;
      if (e.t === 'area' || e.t === 'passive') { for (const h of e.t === 'area' ? this.matchArea(e.d.id) : this.matchPassive(e.d)) { this.autoTick(h.id); ticked++; } continue; }
      if (e.t === 'key' || e.t === 'nokey') continue; // the trial card's business (Trial.fromLog)
      if (e.t === 'zone') { const en = this.norm(e.d.zone); if (this.flat.some((z) => this.norm(z.name) === en)) spot = -1; }
      if (e.t === 'say') { const gi = this.cueZone(e.d.who, e.d.text, e.zone || ''); if (gi >= 0) spot = gi; }
      if (e.t === 'zone') { this.visit(e.d.zone); for (const h of this.matchEnter(e.d.zone)) { if (h.exact) { this.autoTick(h.id); ticked++; } else if (!this.hint[h.id]) { this.hint[h.id] = true; hinted++; } } for (const h of this.matchReached(e.d.zone)) { this.autoTick(h.id); ticked++; } }
      else if (e.t === 'reward') { const hit = this.matchReward(e.d.text, e.zone || '', e.d.time); if (hit) { this.autoTick(hit.id); ticked++; } }
      else {
        hinted += this.incSay(e.d.who, e.d.time, e.zone || '');
        for (const hit of this.matchSay(e.d.who, e.d.text, e.zone || '')) { if (hit.sure) { this.autoTick(hit.id); ticked++; } else if (this.open(hit.id)) { this.hint[hit.id] = true; hinted++; } }
      }
    }
    this.replaying = false; this.ctxMemo = null;
    yield;
    if (spot >= 0) { this.visit(this.flat[spot].name); this.go(spot, true, true); }
    hinted += this.infer();
    this.dropOrphanTicks();
    yield;
    this.trimReach(events.slice(from));
    this.rightVisit(events.slice(from));
    this.backFromSideTrip(events.slice(from));
    peers.Trial.fromLog(events.slice(from));
    yield;
    this.save(); this.render(); // (the furthest-reached mark or the clean-up above may have changed things)
    if (!ticked && !hinted) return;
    const parts = [];
    if (ticked) parts.push(`${ticked} step${ticked > 1 ? 's' : ''} ticked from the log`);
    if (hinted) parts.push(`${hinted} detected as potentially done (pulsing)`);
    toast(`✔ Log scan: ${parts.join(', ')}. Untick or right-click to undo.`, 8000);
  },
  // At start-up only the zone's name is known, and the saved position can be wrong. Once the log has been read, put you
  // on the right visit of a town: a later one if you have been to the stop before it, and not one you have not earned.
  rightVisit(events) {
    const names = new Set(this.flat.map((z) => this.norm(z.name)));
    const last = events.filter((e) => e.t === 'zone' && names.has(this.norm(e.d.zone))).pop();
    const name = this.norm(this.flat[this.cur].name);
    if (!last || this.norm(last.d.zone) !== name) return;
    const visits = this.flat.map((z, i) => (this.norm(z.name) === name ? i : -1)).filter((i) => i >= 0);
    let i = visits.find((k) => k > this.cur && k <= this.cur + 8 && this.visited['z:' + this.flat[k - 1].id]);
    if (i == null && !this.earned(this.cur)) i = visits.filter((k) => k < this.cur && this.earned(k)).pop();
    if (i == null) return;
    this.go(i, true, true);
    this.dropDerivedHints(); // suggestions made while you were thought to be further on
    this.save(); this.render();
  },
  // Have you really got as far as this stop? A first visit always counts. A return visit needs the stop before it in the
  // log, or something ticked from there on. Having been further along is not enough: you may only have run ahead for a
  // waypoint.
  earned(i) {
    const name = this.norm(this.flat[i].name);
    return !this.flat.slice(0, i).some((z) => this.norm(z.name) === name) || !!this.visited['z:' + this.flat[i - 1].id]
      || this.flat.slice(i - 1).some((z) => z.tasks.some((t) => this.done[t.id]));
  },
  // the first step of this zone you have not ticked; optional ones last, and of those the ones worth doing first.
  // An optional step with "before" (it helps with that step, like a buff for a boss) keeps its place in the order, and
  // is no longer offered once that step is done.
  // a boss step with `deathsIn` (an area id) counts your deaths there: the arena is re-entered after each one
  onDeath() { const id = String(peers.Xp.area?.id || ''), t = id && Object.values(this.stepMap).find((s) => s.deathsIn && id.startsWith(s.deathsIn)); if (t && !this.done[t.id]) { this.lost[t.id] = (this.lost[t.id] || 0) + 1; this.save(); this.render(); } },
};
}
