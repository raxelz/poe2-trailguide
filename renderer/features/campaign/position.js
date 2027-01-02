// Campaign tab, where you are in the route: entering zones, side trips, the next and previous step, how to get to a place, and how far you have got.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import * as match from './matching.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createPosition({ peers }) {
return {
  // A furthest-reached mark that neither the log nor any ticked step backs up is pulled back (older versions raised it
  // when the previous / next hotkeys were only used to look ahead, which then sent you "back" to a zone you had never seen).
  trimReach(events) {
    let seen = -1;
    const been = new Set(), stopsOf = new Map(); // (the stops of a name are worked out once: the log names the same few dozen zones thousands of times)
    for (const e of this.movedOn(events)) {
      const n = this.norm(e.d.zone);
      if (!stopsOf.has(n)) stopsOf.set(n, this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0));
      const all = stopsOf.get(n);
      const stops = all.filter((i, k) => !k || been.has(this.norm(this.flat[i - 1].name))); // a later visit needs the stop before it
      been.add(n);
      // a name the route uses twice: the later stop counts when it is the one just ahead
      const gi = stops.find((i) => i > seen && i <= seen + 8) ?? (stops[0] > seen ? stops[0] : null);
      if (gi != null) seen = gi;
    }
    if (seen < 0) return; // the log shows no zones: nothing to compare with
    this.flat.forEach((z, i) => { if (i > seen && z.tasks.some((t) => this.done[t.id])) seen = i; });
    this.reach = Math.min(this.reach, seen);
  },
  rawNorm(n) { return match.rawNorm(n); },
  norm(n) { return match.norm(this, n); },
  // Acts the route has no steps for yet (route.json "learn": how their areas' internal names start) fill themselves in
  // from the game log. The log creates an area, then names it: that first name belongs to it.
  foundZone(f) {
    return { id: f.id, name: f.name, level: f.level, found: true, tags: f.town ? ['town'] : [], tasks: [], notes: [{ type: 'tip', text: 'New area, added from your game log. Steps and tips are not written yet.' }] };
  },
  arrive(name) {
    const area = this.arriving;
    if (!area || /^act \d+$|^\(/i.test(name)) return; // the map screen, a loading screen
    this.arriving = null;
    const ai = this.acts.findIndex((a) => a.learn && String(area.id).startsWith(a.learn));
    if (ai < 0 || this.acts[ai].zones.some((z) => this.norm(z.name) === this.norm(name) || (z.also || []).some((o) => this.norm(o) === this.norm(name)))) return; // (nor an area that belongs to a zone: "also")
    const f = { act: this.acts[ai].id, id: 'found-' + area.id, name, level: String(area.level), town: /_town$/i.test(area.id) };
    store.set('foundZones', store.get('foundZones', []).concat(f));
    const z = this.foundZone(f), at = this.flat.filter((x) => x.act <= ai).length;
    this.acts[ai].zones.push(z);
    // positions after the new zone move up by one
    if (at < this.flat.length) {
      if (this.cur >= at) this.cur++;
      if (this.reach >= at) this.reach++;
      if (this.real >= at) this.real++;
      this.sel = null; this.peek = null;
    }
    this.flat.splice(at, 0, { ...z, act: ai, zi: this.acts[ai].zones.length - 1 });
    (this.zoneIds[this.norm(name)] ||= []).push(z.id);
  },
  // the last stop before the EndGame (the Refuge): -1 when the route has no EndGame
  campaignEnd() { const i = this.flat.findIndex((z) => this.acts[z.act].endless); return i > 0 ? i - 1 : -1; },
  campaignDone() {
    const e = this.campaignEnd();
    return e >= 0 && (this.reach > e || (this.reach === e && this.flat[e].tasks.every((x) => x.finale || this.done[x.id] || this.dismissed[x.id])));
  },
  // a position an older version left behind after you walked back into Kingsmarch at the end of the campaign: back to where you were
  // Past the campaign, the position is the EndGame: the furthest stop you have been to there, the first one at least.
  // (hideout, maps and the old towns are where you are while you play the endgame; they say nothing about the campaign)
  settle(atEnd) { const e = this.campaignEnd(); if (this.campaignDone() && (this.cur < e || (atEnd && this.cur === e))) this.cur = Math.min(Math.max(this.reach, e + 1), this.flat.length - 1); },
  home() { if (!this.campaignDone() || this.cur > this.campaignEnd()) return false; this.settle(true); this.real = this.cur; this.view = this.flat[this.cur].act; this.sel = null; this.peek = null; this.save(); this.render(); return true; },
  // the stops a zone has are the old towns of a finished campaign, and you are in the EndGame: a visit, which says nothing about where you are
  onlyVisit(idx) { const end = this.campaignEnd(); return this.campaignDone() && this.cur > end && idx.every((i) => i <= end && (this.flat[i].tags || []).includes('town')); },
  // Called for each "You have entered X." line. Picks the next matching route stop.
  onZone(name, catchup) {
    this.arrive(name);
    const n = this.norm(name), was = this.inZone;
    if (!/^act \d/.test(n)) this.inZone = n; // "Act 3" is only the map being open
    const idx = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
    // the campaign is finished (you got to the end of Act VI): the old towns are only visits now (Kingsmarch to sell, the Refuge for the Map Device)
    // and must not pull you back into an earlier act. The other zones of the campaign are not visits: a character that goes back to do an act
    // again (Aggorat, for its passive points) is followed there, and the position goes back to the EndGame at the next hideout or map.
    if (this.onlyVisit(idx) || !idx.length) { if (!this.home()) this.drawMap(); return; } // hideout, maps, unknown zone → keep position (an endgame character: in the EndGame); the map is drawn again, for where it pulses
    // back where you were, or gone on a side trip from here: the position stays, the next step may change
    if (idx.includes(this.cur) || this.sideTrip(this.cur)) {
      // back from a side trip: you very likely took the waypoint
      const t = !catchup && idx.includes(this.cur) && this.flat[this.cur].tasks.find((x) => x.trip && this.norm(x.trip) === was);
      if (t && !this.done[t.id] && !this.dismissed[t.id]) { this.hint[t.id] = true; this.save(); }
      this.real = this.cur; this.peek = null; this.render(); return;
    }
    const open = idx.filter((i) => this.earned(i)); // the route stops twice in some places
    let pick = open.find((i) => i > this.cur && i <= this.cur + 8); // normal forward progress
    if (pick == null && catchup) pick = open.find((i) => i > this.cur) ?? open[open.length - 1];
    if (pick == null) { // backtracking (e.g. going back to town): nearest earlier stop
      const back = open.filter((i) => i < this.cur);
      pick = back.length ? back[back.length - 1] : open.find((i) => i > this.cur);
    }
    if (pick == null) return;
    // a zone the route lists twice (Plaza of Patrons): when everything at the first stop is done and you have been past it, this visit is the second stop
    const again = open.find((i) => i > pick && i <= this.maxReach() + 1);
    if (again != null && this.zoneStatus(pick).complete) pick = again;
    this.go(pick, true, catchup); // no warnings while catching up from the log
  },
  // A side trip is stepping into another zone only for its waypoint and coming straight back (route.json "trip": that
  // zone, or a step worded "Enter X → take the Waypoint → go back to Y"). It is not moving on to that zone's own stop, which the route
  // reaches later with other things to do there: you stay, and the side trip's step is the one to do now.
  tripTo(t) { return t.trip || (t.text.match(/^enter \{loc:([^}]+)\} → take the waypoint → go back to /i) || [])[1] || ''; },
  sideTrip(gi) {
    return (this.inZone && this.flat[gi]?.tasks.find((t) => !this.done[t.id] && this.norm(this.tripTo(t)) === this.inZone)) || null;
  },
  // the zone changes in the log that mean you moved on: stepping out for a waypoint and straight back does not
  movedOn(events) {
    let from = '';
    const names = this.flat.map((z) => this.norm(z.name));
    return events.filter((e) => {
      if (e.t !== 'zone') return false;
      const n = this.norm(e.d.zone);
      if (/^act \d/.test(n)) return false; // the map being open
      const trip = this.flat.some((z, i) => names[i] === from && z.tasks.some((t) => this.norm(this.tripTo(t)) === n));
      if (!trip) from = n;
      return !trip;
    });
  },
  // At start-up the saved position can be the far end of a side trip: if you walked in from the stop that sends you
  // there and back, that stop is where you are.
  backFromSideTrip(events) {
    const zones = events.filter((e) => e.t === 'zone').map((e) => this.norm(e.d.zone)).filter((n) => !/^act \d/.test(n));
    const here = zones[zones.length - 1];
    if (!here) return;
    this.inZone = here;
    if (this.norm(this.flat[this.cur].name) !== here) return;
    const before = zones.filter((n) => n !== here).pop();
    for (let i = this.cur - 1; i >= 0; i--) if (this.norm(this.flat[i].name) === before && this.sideTrip(i)) { this.go(i, true, true); return; }
  },
  go(i, auto, quiet) {
    const from = this.cur;
    this.cur = Math.max(0, Math.min(this.flat.length - 1, i));
    this.reach = Math.max(this.reach, this.cur);
    if (auto && !quiet && this.cur > from) this.openLeave(from, this.cur);
    this.view = this.flat[this.cur].act;
    this.sel = null; this.peek = null; this.optPeek = null;
    if (auto) this.real = this.cur; // where the game log says you are; you can move away from it by hand
    this.save(); this.render();
    if (!auto) return;
    // moved on automatically: warn about permanent buffs in the zones we just left that aren't ticked off
    const missed = quiet || !store.get('warnPerm', true) || store.get('leaveList', false) ? [] : this.permList().filter((p) => p.gi >= from && p.gi < this.cur && !this.done[p.t.id]);
    if (missed.length) {
      const names = missed.slice(0, 2).map((p) => `${p.main[0].text} (${p.z.name})`).join(', ') + (missed.length > 2 ? ` +${missed.length - 2} more` : '');
      toast(`▶ ${this.flat[this.cur].name}  ·  ⚠ Did you get ${names}?`, 7000);
    } else toast('▶ ' + this.flat[this.cur].name);
  },
  // ‹ › and their hotkeys look at the zone before or after. Where you are only changes with the game log, or when you
  // say so ("set as current", double-click on the map). Without a game log they are how you move along.
  step(d) {
    if (!peers.Xp.logOk) { this.go(this.cur + d); return; }
    this.look(Math.max(0, Math.min(this.flat.length - 1, (this.sel ?? this.cur) + d)));
  },
  look(gi) { this.sel = gi === this.cur ? null : gi; this.peek = null; this.optPeek = null; this.view = this.flat[gi].act; this.showBuffs = false; this.render(); },
  // Compact mode: the mouse wheel goes through the route one step at a time, across zones. `peek` is the step being
  // looked at; it is empty while the card shows your real next step.
  scrollStep(d) {
    const list = this.stepList();
    if (!list.length) return;
    const shown = this.sel ?? this.cur, id = this.peek?.gi === shown ? this.peek.id : this.nextTask(shown)?.id;
    let i = list.findIndex((s) => s.id === id); // a town's errand is found with the zone it follows from
    if (i < 0) { // nothing left to do here: carry on from this stop, or from a town to where you are heading
      const to = (this.flat[shown].tags || []).includes('town') ? this.onwardFrom(shown) : shown + 1;
      const edge = list.findIndex((s) => s.gi >= to);
      i = (edge < 0 ? list.length : edge) - (d > 0 ? 1 : 0);
    }
    this.showStep(list, list[Math.max(0, Math.min(list.length - 1, i + d))]);
  },
  // Every step in the route's order, which is the order you play them. A town errand stays with the zone it follows
  // from (kill the boss, teleport to town, talk to Servi), so scrolling never shows an older errand in between.
  // The optional steps have their own card, with their own wheel (scrollOpt), so this wheel only goes through the main steps
  // (and a zone's next step even when only optional ones are left there).
  stepList() {
    const next = new Set(this.flat.map((_, gi) => this.nextTask(gi)?.id));
    return this.flat.flatMap((z, gi) => z.tasks.filter((t) => !t.optional || next.has(t.id)).map((t) => ({ gi, id: t.id })));
  },
  // The optional steps of the zone being shown, in the order of the route (the ones you snoozed are left out)
  optList(gi) { return this.steps(gi).filter((s) => s.optional && !this.snoozed[s.id]); },
  // The optional step the card shows: the one you scrolled to, else the first one still to do
  optShown(gi, list) {
    const mine = this.optPeek?.gi === gi && list.find((s) => s.id === this.optPeek.id);
    return mine || list.find((s) => !this.done[s.id] && !this.done[s.before]);
  },
  // The wheel over the optional card: through this zone's optional steps, one at a time. It stops at the ends (the main
  // card's wheel is the one that moves on to another zone).
  scrollOpt(d) {
    const gi = this.sel ?? this.cur, list = this.optList(gi);
    if (list.length < 2) return;
    const now = this.optShown(gi, list), i = now ? list.findIndex((s) => s.id === now.id) : -1;
    const to = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i) + d))];
    if (to.id === now?.id) return;
    this.optPeek = { gi, id: to.id };
    this.render();
  },
  showStep(list, s) {
    if (s.id === this.nextTask(this.cur)?.id) return this.look(this.cur); // back at your next step
    const zone = list.filter((x) => x.gi === s.gi);
    this.sel = s.gi === this.cur ? null : s.gi; this.view = this.flat[s.gi].act; this.showBuffs = false;
    this.peek = { ...s, n: zone.findIndex((x) => x.id === s.id) + 1, of: zone.length, open: !this.done[s.id] };
    this.render();
  },
  // You ticked a step you had scrolled to: on to the next one in that zone that is still open, or back to your own next
  // step when there is none after it. (The next-step card moves on by itself.)
  moveOn({ gi, id }) {
    const list = this.stepList(), i = list.findIndex((s) => s.gi === gi && s.id === id);
    const next = i >= 0 && list.slice(i + 1).find((s) => s.gi === gi && !this.done[s.id]);
    if (next) this.showStep(list, next);
    else this.look(this.cur);
  },
  // Where to go once a zone is done: the next stop on the route. But in a zone you have already been beyond (a trip back to
  // town), it is where you had got to: the furthest stop if something is still to do there, otherwise the one after it.
  onwardFrom(gi) {
    let to = this.onwardRaw(gi);
    // a side area (tagged "optional", with nothing but optional steps, like Plunderer's Point) is never the way on
    while (this.flat[to + 1] && (this.flat[to].tags || []).includes('optional') && this.flat[to].tasks.every((t) => t.optional)) to++;
    return to;
  },
  onwardRaw(gi) {
    const far = this.maxReach();
    if (gi >= far) return gi + 1;
    // Running ahead for a waypoint can leave stops behind that still come first: a zone you have never been in, or a
    // return to town (the log cannot tell it from your first visit, so only its ticks count).
    const again = (z, i) => this.flat.slice(0, i).some((x) => this.norm(x.name) === this.norm(z.name));
    // "Teleport back to town" is only ever suggested from the log, never proven: being in town already means you left, so it
    // must not keep sending you back to the zone you finished
    const leave = new Set(this.enterIdx.filter((h) => h.after).map((h) => h.id));
    const left = (t) => !t.optional && !t.at && !this.done[t.id] && !leave.has(t.id);
    const skipped = this.flat.findIndex((z, i) => i > gi && i < far && !z.unlogged && (!this.visited['z:' + z.id] || again(z, i)) && z.tasks.some(left));
    if (skipped >= 0) return skipped;
    const unfinished = !this.zoneStatus(far).complete && this.flat[far].tasks.some(left);
    return unfinished ? far : far + 1;
  },
  // Errands: steps that follow from a zone but are done back in town (route.json "at": the town's id), like giving Zarka
  // the Flame Ruby after the Titan Grotto. The town lists one once the steps before it in its own zone are done.
  errands(gi) {
    // a town the route lists twice (Kingsmarch, then Kingsmarch — Hideout) is one place: an errand for either shows in both
    const here = this.norm(this.flat[gi]?.name), towns = new Set(this.flat.filter((z) => this.norm(z.name) === here).map((z) => z.id));
    return this.flat.slice(gi + 1, this.maxReach() + 1)
      .flatMap((z) => z.tasks.filter((t, i) => towns.has(t.at) && z.tasks.slice(0, i).every((x) => x.at || x.optional || this.done[x.id] || this.hint[x.id] // a suggested one is as good as done here
        || /^Teleport back to town$/i.test(x.text)))); // and in town, you are back in town
  },
  // What we actually know about a zone. Only YOUR ticks (or a suggestion you confirm) count as picked up:
  //   done   = every step here that is not optional is ticked
  //   missed = you have moved past it, but a permanent buff here is not ticked
  //   passed = you have moved past it; nothing is confirmed (the game log only tells us where you went)
  //   cur / ahead = you are here / not visited yet
  // The furthest zone you have been in: going back to town does not undo having passed the zones in between.
  // "Passed" and "missed" are measured from here, not from the current zone. Raised by moving on and by the log scan.
  maxReach() { return Math.max(this.reach || 0, this.cur); },
  zoneStatus(gi) {
    const z = this.flat[gi], power = z.tasks.filter((t) => this.isPower(t)), ticked = power.filter((t) => this.done[t.id]).length;
    const permLeft = power.filter((t) => !this.done[t.id] && this.mainPerms(t).length);
    // recommended = pickups not marked optional in the route data; optional = the rest
    const count = (list) => ({ d: list.filter((t) => this.done[t.id]).length, n: list.length });
    const rec = count(power.filter((t) => !t.optional)), opt = count(power.filter((t) => t.optional));
    // a zone is complete when every step that is not optional is ticked (one with only optional steps: when all of them are)
    const must = z.tasks.filter((t) => !t.optional), complete = must.length ? must.every((t) => this.done[t.id]) : z.tasks.length > 0 && z.tasks.every((t) => this.done[t.id]);
    const state = gi === this.cur ? 'cur' : complete ? 'done' : gi <= this.maxReach() ? (permLeft.length ? 'missed' : 'passed') : 'ahead';
    return { state, complete, n: power.length, ticked, permLeft, rec, opt };
  },
  // Inside a map (an endgame character): the route's steps are for somewhere else. The area is all there is to say.
  mapNow() {
    const a = peers.Xp.area, R = peers.MapRun.run, depths = !!R && /^Map/i.test(String(R.id)) && !R.done && !!R.since && peers.MapRun.inDepths(a?.id); // an Abyssal Depths belongs to the map you went down from
    if (!a || !(/^Map|Endgame|^Conquerors_Castle_/i.test(String(a.id)) || (/^(G3_10$|Sanctum_)/.test(String(a.id)) && a.level >= 60) || depths) || !this.campaignDone()) return null; // the endgame's story zones (the Conquerors' villages) are not on the route either: played like a map, not as the last route stop
    if (this.flat.some((z) => this.acts[z.act].endless && this.norm(z.name) === this.inZone && this.ownArea(z, a.id))) return null; // the quest's own zones keep their steps
    return a;
  },
  // Is this area the one the quest means? A zone whose steps name their areas (the Precursor Tower: MapUniqueInitialTower) is only that one: the map versions of the tower (MapPrecursorTowerSwamp…)
  // have the same name on the screen, but they are maps to run, with a clock and deaths. A zone whose steps name none is told by its name, as before.
  ownArea(z, id) {
    const ids = z.tasks.flatMap((t) => (t.log || []).map((l) => l.area)).filter(Boolean);
    return !ids.length || ids.includes(id);
  },
  nextTask(gi) {
    const trip = gi === this.cur && this.sideTrip(gi);
    if (trip) return trip;
    const all = this.steps(gi);
    const open = all.filter((t) => !this.done[t.id] && !this.done[t.before] && !this.snoozed[t.id]);
    // "waits" in route.json: steps of another zone that must be done first (the arena opens only once both Enigma Chambers are done).
    // A step that waits, or follows one that does, is not offered yet; if that leaves nothing, the first thing still missing is.
    const waiting = (t, seen = {}) => !seen[t.id] && ((t.waits || []).some((w) => !this.done[w]) || (this.needs[t.id] || []).some((n) => { const p = all.find((x) => x.id === n); return p && !this.done[p.id] && waiting(p, { ...seen, [t.id]: 1 }); }));
    const ready = open.filter((t) => !waiting(t));
    const pick = ready.find((t) => !t.optional || t.before) || ready.find((t) => t.worth) || ready[0] || null;
    if (pick || !open.length) return pick;
    const missing = (id) => { if (this.done[id] || !this.stepMap[id]) return null; for (const n of this.needs[id] || []) { const m = n.startsWith('z:') ? null : missing(n); if (m) return m; } return id; };
    for (const t of open) for (const w of t.waits || []) {
      const id = missing(w), m = id && this.stepMap[id];
      if (m) { const zn = this.flat.find((x) => x.tasks.some((y) => y.id === id))?.name; return { ...m, text: `Still to do first${zn && !/^(go back|speak|place)/i.test(m.text) ? `, in {loc:${zn}}` : ''}: ${m.text}` }; }
    }
    return open.find((t) => !t.optional || t.before) || open.find((t) => t.worth) || open[0] || null;
  },
  // A stop's steps in the order to do them, with a town's errands. Back in a town you have been beyond, how far you have
  // got decides: what you came back for goes first, and of the town's own steps only the unfinished ones remain, without
  // its old "go to X" ones.
  steps(gi) {
    const z = this.flat[gi], own = z?.tasks || [], errands = this.errands(gi);
    if (!((z?.tags || []).includes('town') && this.maxReach() > gi)) return own.concat(errands);
    const leaving = /^(enter|ascend to|path towards the|exit to|teleport to|travel to|sail to|talk to \{npc:Makoru\} on the ship and sail to) \{loc:[^}]+\}( \([^)]*\))?$/i;
    return errands.concat(own.filter((t) => !this.done[t.id] && !leaving.test(t.text)));
  },
};
}
