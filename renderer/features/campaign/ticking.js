// Campaign tab, ticking steps: a click on a step, what the game log ticks for you, ticks that follow from later ones, and the hints the log only suggests.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { toast } from '../../lib/dom.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createTicking({ clock }) {
return {
  // tick / untick a step; ticking it also ends the "potentially done" pulse
  // Unticking is a decision too: a step you untick is never ticked or suggested by the log again.
  toggleDone(id) {
    if (this.done[id]) { delete this.done[id]; delete this.auto[id]; this.dismissed[id] = clock.now(); this.dropOrphanTicks(); }
    else { this.done[id] = true; delete this.hint[id]; delete this.dismissed[id]; delete this.auto[id]; }
    this.lastInferred = this.done[id] ? this.infer() : 0; // ticking a late step can show earlier ones as probably done
    this.syncCountOf();
    this.save();
    this.followSideTrip(id);
  },
  // You are in the zone a side trip goes to and tick that trip's step: you are not just passing through for the Waypoint any more,
  // so the position moves there at once. (Otherwise it stays on the zone you left until the next zone change in the log.)
  followSideTrip(id) {
    if (!this.done[id] || !this.inZone) return;
    const t = this.stepMap[id], z = this.flat[this.cur];
    if (!t || !z || !z.tasks.includes(t) || this.norm(this.tripTo(t)) !== this.inZone || this.norm(z.name) === this.inZone) return;
    const zone = this.flat.find((x) => this.norm(x.name) === this.inZone);
    if (zone) this.onZone(zone.name, true);
  },
  // The log showed you in this zone (a zone that was only passed through still counts as visited).
  visit(zoneName) { for (const id of this.zoneIds[this.norm(zoneName)] || []) this.visited['z:' + id] = true; },
  // A kill or pickup the log cannot see is only ever ticked for you because a ticked step needs it. Untick that step and
  // this tick goes with it. (Walking and talking steps stay: having been further on proves those too.)
  dropOrphanTicks() {
    for (let again = true; again;) {
      again = false;
      for (const id of Object.keys(this.auto)) {
        if (this.detection(id) === 'tick' || this.plainStep(id) || this.stepMap[id]?.countOf) continue; // (a step that counts others stands on them)
        if (Object.keys(this.needs).some((k) => this.done[k] && this.needs[k].includes(id))) continue;
        delete this.done[id]; delete this.auto[id]; delete this.counts[id]; again = true;
      }
    }
  },
  // Logical derivation: if a step is done or suggested, or a zone was visited, everything it "needs" must have happened
  // before, and so on back along the chain. When the evidence is solid (a zone you were in, a step that is ticked) the plain
  // walking / talking steps before it are ticked automatically ("Talk to X", "Enter X", "Travel to X" ...: you cannot get on
  // without them); kills, pickups and the rest get the pulsing suggestion, and anything derived from a mere suggestion is
  // only suggested. Steps you ticked, unticked or dismissed are left alone. Returns how many steps it changed.
  plainStep(id) {
    const t = this.stepMap[id];
    return !!t && !t.boss && !t.count && !this.isPower(t) && /^(?:talk to|enter|ascend to (?!the next)|path towards the|use|travel to|teleport(?: back)? to|exit to|sail to|return to)\b/i.test(this.plain(t.text));
  },
  infer() {
    const seen = new Set(); let n = 0;
    const run = (origins, strong) => {
      const stack = [];
      const push = (k) => { if (!seen.has(k)) { seen.add(k); stack.push(k); } };
      origins.forEach(push);
      while (stack.length) {
        for (const k of this.needs[stack.pop()] || []) {
          if (!k.startsWith('z:') && !this.done[k] && !this.dismissed[k]) {
            if (strong && this.plainStep(k)) { this.autoTick(k); n++; }
            else if (!this.hint[k]) { this.hint[k] = true; n++; }
          }
          push(k);
        }
      }
    };
    const ids = Object.keys(this.needs);
    run(ids.filter((id) => (id.startsWith('z:') ? this.visited[id] : this.done[id] && !this.dismissed[id])), true);
    run(ids.filter((id) => !id.startsWith('z:') && this.hint[id] && !this.done[id] && !this.dismissed[id]), false);
    // A TICKED step is proof of every step it needs (the Rust King only appears once all three obelisks are activated),
    // kills and counted steps included: tick those too, and whatever they need in turn.
    const queue = ids.filter((id) => !id.startsWith('z:') && this.done[id]);
    while (queue.length) {
      for (const k of this.needs[queue.pop()] || []) {
        if (k.startsWith('z:') || this.done[k] || this.dismissed[k]) continue;
        if (this.stepMap[k]?.count) this.counts[k] = this.stepMap[k].count;
        this.autoTick(k); n++; queue.push(k);
      }
    }
    return n;
  },
  // Steps that are "N of something" (route.json: "count"): a click adds one, the step is ticked at N/N, and a click on a finished one
  // unticks it. Right-click takes one away. Everything else is a plain tick.
  tap(id) {
    const n = this.stepMap[id]?.count;
    if (!n) { this.toggleDone(id); return; }
    if (this.done[id]) { this.counts[id] = 0; this.toggleDone(id); return; }
    const c = (this.counts[id] || 0) + 1;
    if (c >= n) { this.counts[id] = n; this.toggleDone(id); } else { this.counts[id] = c; this.lastInferred = 0; this.save(); }
  },
  untap(id) { if (this.stepMap[id]?.count && !this.done[id] && this.counts[id] > 0) { this.counts[id]--; this.save(); } },
  // a step the game log clearly says was received ("You have received …"): ticked for you, marked "from log"
  autoTick(id) { this.done[id] = true; this.auto[id] = true; delete this.hint[id]; delete this.dismissed[id]; this.pruneLeave(); this.syncCountOf(); },
  // the log can tick a step just after the "anything missed?" box was opened for it (Siro is proven dead by the next zone): drop what is done
  pruneLeave() {
    if (!this.leaveGis.length) return;
    const left = this.leaveGis.filter((g) => this.leaveItems(g).some((t) => !this.done[t.id]));
    if (left.length !== this.leaveGis.length) { this.leaveGis = left; this.drawLeave(); }
  },
  tickSeen(hits) {
    if (!hits.length) return;
    hits.forEach((h) => this.autoTick(h.id)); this.infer();
    this.save(); this.render();
    toast(`✔ Ticked from the log: ${hits.map((h) => h.name).join(', ')}`, 5000);
  },
  // "no, that wasn't it": remove the suggestion for good (the scan won't suggest it again)
  // Snooze: an optional step you do not want in your face (not now, maybe never). It is not ticked, it stays in the list of steps
  // (dimmed, with a way to wake it) and it only stops being offered as the next / optional step.
  snooze(id) { this.snoozed[id] = true; this.save(); this.render(); toast('Snoozed. It is still in the list of steps, with a Wake button.', 3500); },
  wake(id) { delete this.snoozed[id]; this.save(); this.render(); },
  dismissHint(id) { delete this.hint[id]; this.dismissed[id] = clock.now(); this.save(); this.render(); },
  // How the game log can tell that a step happened: 'tick' (it ticks itself), 'suggest' (it pulses, you confirm) or
  // 'manual' (the log has nothing for it, so only you can tick it).
  detection(id) {
    const is = (list, ok = () => true) => (list || []).some((x) => x.id === id && ok(x));
    if (is(this.areaIdx) || is(this.pointIdx) || is(this.reachIdx) || is(this.recvIdx) || is(this.sayIdx, (x) => x.sure) || is(this.enterIdx, (x) => x.exact)) return 'tick';
    if (is(this.sayIdx) || is(this.enterIdx) || is(this.talkIdx) || is(this.incIdx) || this.stepMap[id]?.trip) return 'suggest';
    return 'manual';
  },
  // A suggestion on a step the log cannot see can only have been derived from the route's "needs". Those are worked out
  // again at every start (here and in the log scan), so a rule that has since been corrected leaves nothing behind.
  dropDerivedHints() {
    for (const id of Object.keys(this.hint)) if (this.detection(id) === 'manual') delete this.hint[id];
    for (const h of this.talkIdx) if (this.hint[h.id] && (!h.after.every((id) => this.done[id]) || (h.via && this.maxReach() < h.stop))) delete this.hint[h.id]; // too early to be it
    for (const h of this.enterIdx) if (this.hint[h.id] && !this.didFirst(h)) delete this.hint[h.id]; // a trip to town before the zone was done
  },
};
}
