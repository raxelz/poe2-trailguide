// PoE2 Trailguide — renderer
'use strict';
import { $, $$, esc, toast } from './lib/dom.js';
import { store } from './lib/store.js';
import { S, setSettings } from './lib/state.js';
import { initials, installIconFallback } from './lib/icons.js';
import { createMoney } from './features/money/money.js';
import { createTabRegistry } from './lib/tabs.js';
import * as match from './features/campaign/matching.js';
import * as perms from './features/campaign/perms.js';
import { RES_ICONS, finaleArt, TICK_ICON } from './lib/art.js';
import { createXp } from './features/xp/xp.js';
import { createStepCard } from './features/campaign/stepcard.js';
import { createChars } from './features/chars/chars.js';
import { createSetup } from './features/campaign/setup.js';
import { createWayfinding } from './features/campaign/wayfinding.js';
import { createTips } from './features/campaign/tips.js';
import { createVendors } from './features/campaign/vendors.js';
import { createHotkeys } from './features/settings/hotkeys.js';
import { createItemTip } from './features/prices/itemtip.js';
import { createUpdate } from './features/update/update.js';
import { createTrial } from './features/trial/trial.js';
import { createFight } from './features/campaign/fight.js';
import { createBuilds } from './features/builds/builds.js';
import { createCompact } from './features/compact/compact.js';
import { createTimer } from './features/timer/timer.js';
import { createRegex } from './features/regex/regex.js';
import { createPrices } from './features/prices/prices.js';
import { createAtlas } from './features/atlas/atlas.js';
import { createMapRun } from './features/maprun/maprun.js';
import { createCharPage } from './features/charpage/charpage.js';
import { createJuice } from './features/juice/juice.js';
installIconFallback();
const peers = {}; // the objects of the page by name: the modules made below are handed this (named peers, not parts: some code has a local list of parts), to reach the others they work with
const clock = { now: () => Date.now() };


const tabs = createTabRegistry(); // what each tab does when it is opened or refreshed: they register near the end of this file
// ── tabs ──────────────────────────────────────────────────────────────────
$$('#tabs button').forEach((b) => b.addEventListener('click', () => {
  const again = $('#tab-' + b.dataset.tab)?.classList.contains('on'); // pressed while it is already the open tab
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  // Regex and Timer are pages of the Tools tab: its button stays lit on all three, and the little switch on each page shows where you are
  $('#toolsTab').classList.toggle('on', ['tools', 'regex', 'timer'].includes(b.dataset.tab));
  $$('.toolsnav button').forEach((x) => x.classList.toggle('on', x.dataset.tool === b.dataset.tab));
  tabs.show(b.dataset.tab, { again });
  store.set('tab', b.dataset.tab);
}));
// the switch on the Tools pages, and the cards on its start page
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-tool]'); if (g) { $('#tabs [data-tab="' + g.dataset.tool + '"]')?.click(); return; }
  const u = e.target.closest('.tcard[data-url]'); if (u) window.api.open(u.dataset.url);
});

// ═════════════════════════════════════════════════════════════════════════
// CAMPAIGN
// ═════════════════════════════════════════════════════════════════════════

const Campaign = {
  acts: [], flat: [], cur: 0, alias: {}, view: 0, sel: null, done: {}, hint: {}, dismissed: {}, auto: {}, sayIdx: [], incIdx: [], incTimes: {}, recvIdx: [], inZone: '', areaIdx: [], pointIdx: [], points: {}, visited: {}, needs: {}, zoneIds: {}, lastInferred: 0, leaveGis: [], leaveShown: new Set(), reach: 0, counts: {}, lost: {}, stepMap: {}, showBuffs: false, buffFold: {},
  async init() {
    this.acts = (await window.api.data('route')) || [];
    // League steps ("league" in route.json, e.g. "conquerors") are extras for one league. With the switch off they are not part of the
    // route at all: not listed, not suggested, not counted, so they cannot touch the main questline's progress.
    if (!store.get('leagueSteps', true)) for (const act of this.acts) for (const z of act.zones || []) z.tasks = (z.tasks || []).filter((t) => !t.league);
    // (an area the route has since got its own steps for is not added again)
    for (const f of store.get('foundZones', [])) {
      const act = this.acts.find((a) => a.id === f.act);
      if (act && !act.zones.some((z) => this.rawNorm(z.name) === this.rawNorm(f.name))) act.zones.push(this.foundZone(f));
    }
    // "also" in route.json: other areas that are part of a zone (the tombs inside the Cemetery of the Eternals). The game logs them
    // as zones of their own; here they count as the zone they belong to, so being in one is being in the other.
    this.alias = {};
    for (const act of this.acts) for (const z of act.zones || []) for (const o of z.also || []) this.alias[this.rawNorm(o)] = this.rawNorm(z.name);
    this.flat = [];
    this.acts.forEach((a, ai) => a.zones.forEach((z, zi) => this.flat.push({ ...z, act: ai, zi })));
    const p = store.get('progress', {});
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1));
    this.reach = Math.min(p.reach || 0, this.flat.length - 1); this.counts = p.counts || {}; this.lost = p.lost || {}; this.settle();
    this.done = p.done || {};
    this.hint = p.hint || {};
    this.dismissed = p.dismissed || {};
    this.snoozed = p.snoozed || {}; // optional steps you asked not to be shown for now (not done, not dismissed)
    this.auto = p.auto || {};
    // "log" entries in route.json: { who, say } = a spoken line, { recv, zone? } = a "You have received …" line (in that zone),
    // { area } = the game creating an area whose internal name starts like that (the inside of a trial); with `whole`, is exactly that
    // { reached: "zone id" } = you entering that zone after having been in this step's own zone (a side trip you did out of order)
    const logs = this.flat.flatMap((z) => z.tasks.flatMap((t) => (t.log || []).map((l) => ({ id: t.id, zid: z.id, act: z.act, zone: this.norm(z.name), name: this.plain(t.text), l }))));
    // { who, inc: true }: every time that character speaks in this zone counts one towards a counted step (11 s apart at least)
    this.incIdx = logs.filter((e) => e.l.inc).map((e) => ({ id: e.id, act: e.act, zone: e.zone, name: e.name, who: this.sayNorm(e.l.who) })); this.incTimes = {};
    this.sayIdx = logs.filter((e) => e.l.say).map((e) => ({ id: e.id, act: e.act, name: e.name, who: this.sayNorm(e.l.who), say: this.sayNorm(e.l.say), sure: !e.l.maybe })); // "maybe": a line that is not proof, only suggest the step
    this.recvIdx = logs.filter((e) => e.l.recv).map((e) => ({ id: e.id, act: e.act, name: e.name, key: this.recvKey(e.l.recv), zone: e.l.zone ? this.norm(e.l.zone) : '' }));
    // { passive } = you allocating a passive skill whose internal name starts like that ("Ascendancy…")
    this.areaIdx = logs.filter((e) => e.l.area || e.l.passive).map((e) => ({ id: e.id, name: e.name, area: e.l.area || e.l.passive, whole: !!e.l.whole }));
    this.reachIdx = logs.filter((e) => e.l.reached).map((e) => ({ id: e.id, name: e.name, from: e.zid, to: this.norm(this.flat.find((x) => x.id === e.l.reached)?.name || e.l.reached) }));
    // { points: 3 } = you holding that many Ascendancy points
    this.pointIdx = logs.filter((e) => e.l.points).map((e) => ({ id: e.id, name: e.name, points: e.l.points }));
    // steps that are plainly something the log records, found from their wording:
    //   "Enter {loc:X}"   = entering zone X (ticked when the log shows it; only suggested if more steps follow after a "→")
    //   "Talk to {npc:X}" = X speaking in this zone (suggested only: an NPC can also speak as you walk past)
    this.enterIdx = []; this.talkIdx = [];
    // the act you will be in on arrival: the step's own, unless the zone is only in another one (the end of each act)
    const actOf = (dest, own) => {
      const there = this.flat.filter((x) => this.norm(x.name) === dest);
      return there.length && !there.some((x) => x.act === own) ? there[0].act : own;
    };
    this.flat.forEach((z) => z.tasks.forEach((t) => {
      const en = [...t.text.matchAll(/\b(?:enter|ascend to|path towards the) \{loc:([^}]+)\}/gi)], last = en[en.length - 1];
      if (last) this.enterIdx.push({ id: t.id, act: actOf(this.norm(last[1]), z.act), zone: this.norm(last[1]), name: this.plain(t.text), exact: !t.text.slice(last.index + last[0].length).includes('→'), from: z.id });
      const tk = t.text.match(/^(?:teleport back to \{loc:[^}]+\} and )?talk to \{npc:([^}]+)\}/i); // "Talk to X", or "Teleport back to Y and talk to X"
      if (tk) {
        // a talk done back in town ("at") is listened for there, and only after the steps that lead up to it
        const town = t.at && this.flat.find((x) => x.id === t.at);
        const after = town ? z.tasks.slice(0, z.tasks.indexOf(t)).filter((x) => !x.at && !x.optional).map((x) => x.id) : [];
        // The route stops twice in some places. The later stop only counts once you have been to the stop before it: in the
        // log both are the same zone, and the character greets you on your first visit too.
        const where = town || z, stop = this.flat.findIndex((x) => x.id === where.id);
        const again = this.flat.slice(0, stop).some((x) => this.norm(x.name) === this.norm(where.name));
        this.talkIdx.push({ id: t.id, act: z.act, zone: this.norm(where.name), who: this.sayNorm(tk[1]), name: this.plain(t.text), after, stop, via: again ? this.flat[stop - 1].id : null, own: town ? z.id : null });
      }
      // "Exit to X", "Teleport to X", "Travel to X", "Sail to X", "Return to X", "Teleport back to town": done once the log shows you in X
      // (after you were in this step's zone). Ticked for a named zone; only suggested for "town", which you can reach from anywhere.
      if (!en.length) {
        const mv = this.plain(t.text).match(/\b(?:exit to|teleport(?: back)? to|travel to|sail to|return to)\s+([^—→,;]+)/i);
        if (mv) {
          const dest = this.norm(mv[1].split(/ via |\(| or /i)[0].trim());
          // You go to town from all over, so being there only suggests this once the rest of the zone is done ("after"):
          // stepping in for the waypoint and later visiting town is not it.
          const after = z.tasks.slice(0, z.tasks.indexOf(t)).filter((x) => !x.optional && !x.at).map((x) => x.id);
          if (dest === 'town') this.flat.filter((x) => x.act === z.act && (x.tags || []).includes('town')).forEach((tz) => this.enterIdx.push({ id: t.id, act: z.act, zone: this.norm(tz.name), name: this.plain(t.text), exact: false, from: z.id, after }));
          else if (this.flat.some((x) => this.norm(x.name) === dest)) this.enterIdx.push({ id: t.id, act: actOf(dest, z.act), zone: dest, name: this.plain(t.text), exact: true, from: z.id });
        }
      }
    }));
    // "needs" in route.json: what must have happened before a step or zone ("z:id" = having been in that zone).
    // Seeing a later point proves the earlier ones, so those get suggested too (see infer()).
    this.needs = {}; this.zoneIds = {}; this.visited = {}; this.stepAct = {}; this.stepMap = {};
    this.flat.forEach((z) => {
      (this.zoneIds[this.norm(z.name)] ||= []).push(z.id);
      if (z.needs) this.needs['z:' + z.id] = z.needs;
      z.tasks.forEach((t) => { this.stepAct[t.id] = z.act; this.stepMap[t.id] = t; if (t.needs) this.needs[t.id] = t.needs; });
    });
    this.dropDerivedHints();
    if (this.infer()) this.save();
    if (this.syncCountOf()) this.save();
    this.view = this.flat[this.cur]?.act || 0;
    // once the cross-off animation of an obtained buff has played, it is just the ✓ square
    $('#actSum').onanimationend = (e) => { if (e.animationName === 'permFold') e.target.closest('.perm').classList.remove('just'); };
    // the map legend starts closed; if you open it, it stays that way
    const legend = $('#mapLegend');
    legend.open = store.get('legendOpen', false);
    legend.ontoggle = () => store.set('legendOpen', legend.open);
    // redraw when the window gets narrow or wide enough for a different number of columns (or the tab becomes visible)
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => requestAnimationFrame(() => {
      if (!$('#map').parentElement.offsetWidth) return;
      if (this.mapColsFor() !== this.mapCols || this.mapKey !== this.mapKeyNow()) this.drawMap();
    })).observe($('#map').parentElement);
    $('#prevZone').onclick = () => this.step(-1);
    $('#nextZone').onclick = () => this.step(+1);
    this.render();
  },
  save() { store.set('progress', { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }); },
  // tick / untick a step; ticking it also ends the "potentially done" pulse
  // Unticking is a decision too: a step you untick is never ticked or suggested by the log again.
  toggleDone(id) {
    if (this.done[id]) { delete this.done[id]; delete this.auto[id]; this.dismissed[id] = Date.now(); this.dropOrphanTicks(); }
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
  pillHtml(t) {
    if (!t.count) return '';
    const done = !!this.done[t.id], c = done ? t.count : (this.counts[t.id] || 0);
    return `<span class="cntp ${done ? 'full' : c ? 'part' : ''}">${c}/${t.count}</span>`;
  },
  refreshPill(el, id) {
    const t = this.stepMap[id], pill = el.querySelector('.cntp'); if (!t || !pill) return;
    const done = !!this.done[id], c = done ? t.count : (this.counts[id] || 0);
    pill.textContent = c + '/' + t.count; pill.classList.toggle('full', done); pill.classList.toggle('part', !done && c > 0);
  },
  // a step the game log clearly says was received ("You have received …"): ticked for you, marked "from log"
  autoTick(id) { this.done[id] = true; this.auto[id] = true; delete this.hint[id]; delete this.dismissed[id]; this.pruneLeave(); this.syncCountOf(); },
  // the log can tick a step just after the "anything missed?" box was opened for it (Siro is proven dead by the next zone): drop what is done
  pruneLeave() {
    if (!this.leaveGis.length) return;
    const left = this.leaveGis.filter((g) => this.leaveItems(g).some((t) => !this.done[t.id]));
    if (left.length !== this.leaveGis.length) { this.leaveGis = left; this.drawLeave(); }
  },
  sayNorm(s) { return match.sayNorm(s); },
  plain(s) { return match.plain(s); },
  recvKey(s) { return match.recvKey(s); },
  logCtx(zoneName) { return match.logCtx(this, zoneName); },
  open(id) { return match.open(this, id); },
  dtime(id) { return match.dtime(this, id); },
  ts(time) { return match.ts(time); },
  matchReward(text, zoneName, time) { return match.matchReward(this, text, zoneName, time, Date.now()); },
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
  tickSeen(hits) {
    if (!hits.length) return;
    hits.forEach((h) => this.autoTick(h.id)); this.infer();
    this.save(); this.render();
    toast(`✔ Ticked from the log: ${hits.map((h) => h.name).join(', ')}`, 5000);
  },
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
      list.push(t || Date.now());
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
  replay(events) {
    for (const e of events || []) { if (e.t === 'area') this.arriving = e.d; else if (e.t === 'zone') this.arrive(e.d.zone); }
    this.arriving = null;
    let ticked = 0, hinted = 0;
    // Nobody can arrive at The Riverbank (the very first zone) from a later act: if the log shows later-act zones and then the
    // Riverbank, those earlier zones belonged to another character that never got a name line, so they are ignored.
    let from = 0, maxAct = 0;
    (events || []).forEach((e, i) => {
      if (e.t !== 'zone') return;
      const z = this.flat.find((x) => this.norm(x.name) === this.norm(e.d.zone));
      if (!z) return;
      if (z.id === 'riverbank' && maxAct > 0) { from = i; maxAct = 0; }
      maxAct = Math.max(maxAct, z.act);
    });
    // zones this character really visited raise the furthest-reached mark (the earliest route stop of that name, to stay on the safe side)
    for (const e of this.movedOn((events || []).slice(from))) {
      const gi = this.flat.findIndex((z) => this.norm(z.name) === this.norm(e.d.zone));
      if (gi > this.reach) this.reach = gi;
    }
    // ticks made from the log by an older version, in acts beyond where you have been (another character's log lines), are removed;
    // anything that really belongs to this character is ticked again by the replay below
    const reachAct = this.flat[this.maxReach()]?.act ?? 0;
    for (const id of Object.keys(this.auto)) if ((this.stepAct[id] ?? 0) > reachAct) { delete this.auto[id]; delete this.done[id]; }
    let spot = -1; // the unlogged area you were last seen in, unless the log shows a zone change after that
    this.replaying = true;
    this.points = {}; // counted again from the log
    for (const e of (events || []).slice(from)) {
      if (e.t === 'area' || e.t === 'passive') { for (const h of e.t === 'area' ? this.matchArea(e.d.id) : this.matchPassive(e.d)) { this.autoTick(h.id); ticked++; } continue; }
      if (e.t === 'key' || e.t === 'nokey') continue; // the trial card's business (Trial.fromLog)
      if (e.t === 'zone' && this.flat.some((z) => this.norm(z.name) === this.norm(e.d.zone))) spot = -1;
      if (e.t === 'say') { const gi = this.cueZone(e.d.who, e.d.text, e.zone || ''); if (gi >= 0) spot = gi; }
      if (e.t === 'zone') { this.visit(e.d.zone); for (const h of this.matchEnter(e.d.zone)) { if (h.exact) { this.autoTick(h.id); ticked++; } else if (!this.hint[h.id]) { this.hint[h.id] = true; hinted++; } } for (const h of this.matchReached(e.d.zone)) { this.autoTick(h.id); ticked++; } }
      else if (e.t === 'reward') { const hit = this.matchReward(e.d.text, e.zone || '', e.d.time); if (hit) { this.autoTick(hit.id); ticked++; } }
      else {
        hinted += this.incSay(e.d.who, e.d.time, e.zone || '');
        for (const hit of this.matchSay(e.d.who, e.d.text, e.zone || '')) { if (hit.sure) { this.autoTick(hit.id); ticked++; } else if (this.open(hit.id)) { this.hint[hit.id] = true; hinted++; } }
      }
    }
    this.replaying = false;
    if (spot >= 0) { this.visit(this.flat[spot].name); this.go(spot, true, true); }
    hinted += this.infer();
    this.dropOrphanTicks();
    this.trimReach((events || []).slice(from));
    this.rightVisit((events || []).slice(from));
    this.backFromSideTrip((events || []).slice(from));
    Trial.fromLog((events || []).slice(from));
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
    const last = events.filter((e) => e.t === 'zone' && this.flat.some((z) => this.norm(z.name) === this.norm(e.d.zone))).pop();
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
  // A furthest-reached mark that neither the log nor any ticked step backs up is pulled back (older versions raised it
  // when the previous / next hotkeys were only used to look ahead, which then sent you "back" to a zone you had never seen).
  trimReach(events) {
    let seen = -1;
    const been = new Set();
    for (const e of this.movedOn(events)) {
      const n = this.norm(e.d.zone), all = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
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
  // "no, that wasn't it": remove the suggestion for good (the scan won't suggest it again)
  // Snooze: an optional step you do not want in your face (not now, maybe never). It is not ticked, it stays in the list of steps
  // (dimmed, with a way to wake it) and it only stops being offered as the next / optional step.
  snooze(id) { this.snoozed[id] = true; this.save(); this.render(); toast('Snoozed. It is still in the list of steps, with a Wake button.', 3500); },
  wake(id) { delete this.snoozed[id]; this.save(); this.render(); },
  dismissHint(id) { delete this.hint[id]; this.dismissed[id] = Date.now(); this.save(); this.render(); },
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
    if (ai < 0 || this.acts[ai].zones.some((z) => this.norm(z.name) === this.norm(name))) return;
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
  // Called for each "You have entered X." line. Picks the next matching route stop.
  onZone(name, catchup) {
    this.arrive(name);
    const n = this.norm(name), was = this.inZone;
    if (!/^act \d/.test(n)) this.inZone = n; // "Act 3" is only the map being open
    const idx = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
    // the campaign is finished (you got to the end of Act VI): the old towns are only visits now (Kingsmarch to sell, the Refuge for the Map Device)
    // and must not pull you back into an earlier act
    if (this.campaignDone() && idx.every((i) => i <= this.campaignEnd())) { this.home(); return; }
    if (!idx.length) { this.home(); return; } // hideout, maps, unknown zone → keep position (an endgame character: in the EndGame)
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
    return events.filter((e) => {
      if (e.t !== 'zone') return false;
      const n = this.norm(e.d.zone);
      if (/^act \d/.test(n)) return false; // the map being open
      const trip = this.flat.some((z) => this.norm(z.name) === from && z.tasks.some((t) => this.norm(this.tripTo(t)) === n));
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
    if (!Xp.logOk) { this.go(this.cur + d); return; }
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
  // How to get to the zone "nx" from where you stand ("z"), in words: the route's own step for it ("Talk to Makoru on the ship and
  // sail to X", "Use the Desert Map → travel to X", "Teleport to X"), or a Waypoint for a zone you have been to. null: just walk on.
  howTo(nx, z) {
    if (!nx || !z) return null;
    const town = (z.tags || []).includes('town'), ni = this.flat.indexOf(nx);
    const dest = /(?:sail to|travel to|teleport to|waypoint to|exit to|return to|enter|ascend to|path towards the|go back to)\s+\{loc:([^}]+)\}/i;
    const starts = /^(Use|Talk|Take|Teleport|Sail|Travel|Go back to the ship)/i;
    const found = [];
    this.flat.forEach((x, xi) => { if (xi !== ni) x.tasks.forEach((t) => {
      const m = !t.optional && starts.test(t.text) && dest.exec(t.text);
      if (m && this.norm(m[1]) === this.norm(nx.name)) found.push({ xi, at: t.at && this.flat.find((y) => y.id === t.at), text: t.text.slice(0, m.index + m[0].length) });
    }); });
    // in town, the step for it; anywhere else, only a trip made from a town (the Desert Map, the ship): go back there first
    const hit = found.filter((f) => f.xi < ni && (town || f.at)).pop() || found.find((f) => town || f.at);
    if (hit) { const how = hit.text.charAt(0).toLowerCase() + hit.text.slice(1); return town || !hit.at ? how : `go back to {loc:${hit.at.name}}, then ${how}`; }
    if ((nx.tags || []).includes('waypoint') && this.visited['z:' + nx.id] && (town || this.flat[ni - 1] !== z)) return `take the Waypoint to {loc:${nx.name}}`;
    return null;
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
  // ── "Before you leave" checklist (setting "leaveList"): when the log moves you on, list what you might have missed in the
  // zone(s) you just left (pickups and bosses that aren't ticked) so you can tick what you did do, or go back for the rest.
  // a note is a hint where to look (👀); one that starts with a bold label (Location: …) is a little fact sheet and needs no icon
  nearIcon(t) { return String(t.near).startsWith('{b:') ? '' : '👀 '; },
  leaveItems(gi) { return this.flat[gi].tasks.filter((t) => this.isPower(t) || t.boss); },
  openLeave(from, to) {
    if (!store.get('leaveList', false)) return;
    let added = false;
    for (let g = from; g < to; g++) {
      if (this.leaveShown.has(g)) continue; // each zone is only offered once (portals back and forth don't repeat it)
      this.leaveShown.add(g);
      if (this.leaveItems(g).some((t) => !this.done[t.id]) && !this.leaveGis.includes(g)) { this.leaveGis.push(g); added = true; }
    }
    if (added) this.drawLeave();
  },
  drawLeave() {
    const box = $('#leaveBox'), gis = this.leaveGis;
    if (!gis.length) { box.classList.add('hidden'); return; }
    const best = (t) => Math.min(9, ...(t.rewards || []).map((r) => this.KIND_ORDER[r.kind] ?? 9));
    const row = (t) => `<li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''}">
        <span class="rw">${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen" style="grid-column:2">✔ Detected as potentially done: tick it to confirm</span>' : ''}
      </li>`;
    const sorted = (gi) => this.leaveItems(gi).slice().sort((a, b) => (a.optional ? 1 : 0) - (b.optional ? 1 : 0) || best(a) - best(b));
    const left = gis.reduce((n, g) => n + this.leaveItems(g).filter((t) => !this.done[t.id]).length, 0);
    const hinted = gis.flatMap((g) => this.leaveItems(g)).filter((t) => this.hint[t.id] && !this.done[t.id]);
    box.innerHTML = `<div class="between row" style="margin:0"><h4>Before you move on: anything missed?</h4><button id="lvX" title="Close" style="background:transparent;border:none;color:var(--muted)">✕</button></div>
      <div class="muted small">Tick what you did get. Whatever stays unticked can still be picked up: the previous area is a waypoint away.</div>
      ${gis.map((g) => `<div class="lz">${esc(this.flat[g].name)}</div><ul class="blist">${sorted(g).map(row).join('')}</ul>`).join('')}
      <div class="lbtns">${hinted.length ? `<button id="lvHints">Tick the ${hinted.length} detected</button>` : ''}<button id="lvDone">${left ? 'Close' : '✓ All done, close'}</button></div>`;
    box.classList.remove('hidden');
    const close = () => { this.leaveGis = []; box.classList.add('hidden'); };
    $('#lvX').onclick = close; $('#lvDone').onclick = close;
    const lh = $('#lvHints'); if (lh) lh.onclick = () => { hinted.forEach((t) => this.toggleDone(t.id)); this.refreshAfterLeave(); };
    $$('#leaveBox li[data-id]').forEach((el) => (el.onclick = () => { this.tap(el.dataset.id); this.refreshAfterLeave(); }));
    $$('#leaveBox li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); this.drawLeave(); }));
  },
  refreshAfterLeave() { this.render(); this.drawLeave(); },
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
  // text inside a map circle: ✓ when everything is done, otherwise recommended done/total (and optional below it);
  // zones with nothing to pick up show their number
  nodeText(gi, i, x, y) {
    const s = this.zoneStatus(gi);
    if (s.complete) return `<text class="num" x="${x}" y="${y}">✓</text>`;
    if (!s.n) return `<text class="num" x="${x}" y="${y}">${i + 1}</text>`;
    const r = s.rec.n ? `${s.rec.d}/${s.rec.n}` : '', o = s.opt.n ? `${s.opt.d}/${s.opt.n}` : '';
    if (r && o) return `<text class="cnt rec" x="${x}" y="${y - 4}">${r}</text><text class="cnt opt" x="${x}" y="${y + 7}">${o}</text>`;
    return `<text class="cnt ${r ? 'rec' : 'opt'}" x="${x}" y="${y}">${r || o}</text>`;
  },
  // a line under the zone name, only when a permanent buff was left behind (the map and the step list show the rest)
  statusHtml(gi) {
    const st = this.zoneStatus(gi);
    const txt = st.state === 'missed' ? `⚠ Passed, not ticked: ${st.permLeft.map((t) => this.mainPerms(t)[0].text).join(', ')}` : '';
    return `<div class="zst ${st.state}" title="Passed = the game log shows you moved on. Only steps you tick count as picked up.">${esc(txt)}</div>`;
  },
  // optional steps say whether the detour pays off (route.json: "worth" and "why")
  worthHtml(t) {
    if (t.worth === undefined) return '';
    return `<span class="worth ${t.worth ? 'yes' : 'skip'}"><b>${t.worth ? 'Worth it' : 'Safe to skip'}</b>${esc(t.why || '')}</span>`;
  },
  // "town" in a step is shown by its name: the town of that act
  named(s, act) {
    const town = this.flat.find((z) => z.act === act && (z.tags || []).includes('town'))?.name;
    return town ? String(s).replace(/\b(in|to|or) town\b/gi, `$1 {loc:${town}}`).replace(/^Town(?= →)/, `{loc:${town}}`) : String(s);
  },
  markup(s, act = this.view) {
    s = this.named(s, act);
    // b: a term being explained; click: easy to miss, must be clicked; res: a resistance, "{res:fire 40–50%}", with its icon
    // dmg: a damage type, "{dmg:physical}", shown as its icon and the word; hl: a keyword in a text, in bold gold
    return esc(s).replace(/\{(npc|boss|loc|item|click|b|res|dmg|phase|hl):([^}]+)\}/g, (_m, k, v) => {
      if (k === 'dmg') { const n = v.trim().toLowerCase(); return `<span class="res dmg" title="${n.charAt(0).toUpperCase() + n.slice(1)} damage">${RES_ICONS[n] || ''}${n}</span>`; }
      if (k !== 'res') return `<span class="${k}">${v}</span>`;
      const [name, ...rest] = v.trim().split(' '), icon = RES_ICONS[name.toLowerCase()] || '';
      // the icon says which element, so only the number is written (the name shows when you hover)
      return `<span class="res" title="${name.charAt(0).toUpperCase() + name.slice(1)} resistance">${icon}${rest.join(' ')}</span>`;
    }).replace(/(Recommended|Boss) Resistances:/g, '<b>$1 Resistances:</b>'); // the labels of those lines are in bold
  },
  render() {
    // the step you scrolled to has been ticked since, by the log for instance: move on (moveOn renders again)
    const seen = this.peek;
    if (Compact.on && seen?.open && this.done[seen.id]) { this.peek = null; this.moveOn(seen); return; }
    const acts = this.acts;
    const here = this.flat[this.cur]?.act; // pulses, so you can find your way back after looking at another act
    $('#actPills').innerHTML = acts.map((a, i) => `<button data-a="${i}" class="${i === this.view && !this.showBuffs ? 'on' : ''}${i === here ? ' here' : ''}"${i === here ? ' title="Your character is in this act"' : ''}>${esc(a.label)}</button>`).join('')
      + `<button id="buffsBtn" class="${this.showBuffs ? 'on' : ''}" title="All permanent buffs of the campaign">${BUFF_ICON} Buffs</button>`;
    $$('#actPills button[data-a]').forEach((b) => (b.onclick = () => { this.showBuffs = false; this.view = +b.dataset.a; this.sel = null; this.render(); }));
    $('#buffsBtn').onclick = () => { this.showBuffs = !this.showBuffs; this.render(); };
    $('#tab-campaign').classList.toggle('buffs-on', this.showBuffs);
    if (this.showBuffs) this.drawBuffs();
    this.drawMap();
    const act = this.acts[this.view], empty = !this.showBuffs && !!act && !act.zones.length;
    $('#tab-campaign').classList.toggle('noact', empty);
    $('#actEmpty').innerHTML = empty ? `<h4>${esc(act.label)} · ${esc(act.title || '')}</h4>${(act.about || []).map((p) => `<p>${this.markup(p)}</p>`).join('')}` : '';
    const showIdx = empty ? this.cur : this.sel ?? (this.flat[this.cur].act === this.view ? this.cur : this.flat.findIndex((z) => z.act === this.view));
    this.showZone(showIdx);
  },
  // how many zones fit side by side without shrinking them (0 width = the tab is hidden: assume the normal layout)
  mapColsFor() {
    const w = $('#map').parentElement?.offsetWidth || 0;
    return !w || w >= 476 ? 4 : w >= 364 ? 3 : 2; // the drawing's width for 4 or 3 columns, plus the box around it
  },
  // in a scrolling map, bring the current zone into view when you move or resize the window
  // (not on every redraw, so your own scrolling stays)
  mapKeyNow() { return `${this.view}:${this.cur}:${this.mapCols}:${$('#map').parentElement?.clientHeight}`; },
  centerMap(i, pos, W, H) {
    const svg = $('#map'), box = svg.parentElement, key = this.mapKeyNow();
    if (!box || !svg.clientWidth || key === this.mapKey) return;
    this.mapKey = key;
    box.scrollTop = i < 0 ? 0 : pos[i].y * Math.min(svg.clientWidth / W, svg.clientHeight / H) - box.clientHeight / 2;
  },
  // a zone name under its circle, broken between words into lines that fit the space between two zones
  wrapName(name, max = 16) {
    const lines = [];
    for (const w of String(name).split(/\s+/)) {
      if (lines.length && `${lines[lines.length - 1]} ${w}`.length <= max) lines[lines.length - 1] += ' ' + w;
      else lines.push(w);
    }
    return lines;
  },
  drawMap() {
    const svg = $('#map');
    const zones = this.flat.map((z, gi) => ({ ...z, gi })).filter((z) => z.act === this.view);
    // Zones are never drawn smaller than their size here. A narrow window gets fewer columns, which makes the map taller,
    // and when it does not fit its box the box scrolls.
    const cols = this.mapColsFor(), padX = 62, padY = 34, rowH = 82, colW = 112;
    const W = padX * 2 + (cols - 1) * colW;
    const rows = Math.ceil(zones.length / cols);
    const H = padY * 2 + (rows - 1) * rowH + 18;
    this.mapCols = cols;
    svg.parentElement.classList.toggle('narrow', cols < 4);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.minWidth = W + 'px'; svg.style.minHeight = H + 'px'; // these win over the height cap in the stylesheet
    // serpentine layout: row 0 left→right, row 1 right→left, …
    const pos = zones.map((_, i) => {
      const r = Math.floor(i / cols), c = i % cols, cc = r % 2 ? cols - 1 - c : c;
      return { x: padX + cc * colW, y: padY + r * rowH };
    });
    // the stone of the Fantasy look's waypoint nodes (fantasy.css)
    let out = `<defs><linearGradient id="wpStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aaa493"/><stop offset=".55" stop-color="#6c675b"/><stop offset="1" stop-color="#3f3b34"/></linearGradient></defs>`;
    for (let i = 0; i < zones.length - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x + (a.x > W / 2 ? 46 : -46)},${a.y} ${b.x + (b.x > W / 2 ? 46 : -46)},${b.y} ${b.x},${b.y}`;
      out += `<path class="edge ${zones[i + 1].gi <= this.maxReach() ? 'passed' : ''}" d="${d}"/>`;
    }
    zones.forEach((z, i) => {
      const { x, y } = pos[i], tags = z.tags || [];
      const town = tags.includes('town');
      const pw = this.zonePower(z);
      const zs = this.zoneStatus(z.gi), st = zs.state;
      const recDone = zs.rec.n > 0 && zs.rec.d === zs.rec.n && !zs.complete; // everything recommended is ticked, optional ones remain
      // "missed" only adds a badge; the circle itself looks like any other passed zone
      const cls = ['node', town ? 'town' : '', pw === 'perm' ? 'perm' : '', st === 'missed' ? 'passed missed' : st, z.gi === this.sel ? 'sel' : '', z.tasks.some((t) => this.hint[t.id] && !this.done[t.id]) ? 'hint' : '', recDone ? 'recdone' : '', zs.complete ? 'complete' : ''].join(' ');
      // towns are drawn as a little house: walls with a pointed roof
      const shape = town ? `<path class="body" d="M${x - 14},${y + 14} V${y - 3} L${x},${y - 17} L${x + 14},${y - 3} V${y + 14} Z"/>` : `<circle class="body" cx="${x}" cy="${y}" r="15"/>`;
      // the filigree is etched into the stone: a groove running round the slab, small rings (with a dot) in the lobes, a fine house outline for a town;
      // drawn twice, a dark groove and a light edge a hair below it, so it reads as carved
      const groove = town ? `<path d="M${x - 16.4},${y + 15} V${y - 3.2} L${x},${y - 19.2} L${x + 16.4},${y - 3.2} V${y + 15} Z"/>` : `<circle cx="${x}" cy="${y}" r="15.4"/>${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => `<circle cx="${x + sx * 12.2}" cy="${y + sy * 12.2}" r="2.9"/><circle class="dot" cx="${x + sx * 12.2}" cy="${y + sy * 12.2}" r=".9"/>`).join('')}`;
      const orn = `<g class="orn"><g class="hi" transform="translate(.5 .7)">${groove}</g><g class="lo">${groove}</g></g>`;
      const label = z.name.replace(/\s*\((.*?)\)/, ' ·$1').replace(/\s*—.*$/, '').replace(/^The /, '');
      const lines = this.wrapName(label).map((l, n) => `<tspan x="${x}" dy="${n ? 11 : 0}">${esc(l)}</tspan>`).join('');
      out += `<g class="${cls}" data-gi="${z.gi}">
        ${z.gi === this.cur ? `<circle class="pulse" cx="${x}" cy="${y}" r="15"/>` : ''}
        <circle class="ring" cx="${x}" cy="${y}" r="20"/>
        ${town ? `<g class="rim"><path d="M${x - 19},${y + 17} V${y - 4} L${x},${y - 22} L${x + 19},${y - 4} V${y + 17} Z"/><rect x="${x - 2.4}" y="${y - 24.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 22})"/></g>` : `<g class="rim"><circle cx="${x}" cy="${y}" r="17"/><circle cx="${x - 12}" cy="${y - 12}" r="5.4"/><circle cx="${x + 12}" cy="${y - 12}" r="5.4"/><circle cx="${x - 12}" cy="${y + 12}" r="5.4"/><circle cx="${x + 12}" cy="${y + 12}" r="5.4"/><rect x="${x - 2.4}" y="${y - 19.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 17})"/><rect x="${x - 2.4}" y="${y + 14.6}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y + 17})"/></g>`}
        ${orn}
        ${shape}
        ${town ? '' : `<circle class="inner" cx="${x}" cy="${y}" r="11.6"/>`}
        ${this.nodeText(z.gi, i, x, town ? y + 3 : y)}
        ${st === 'missed' ? `<g class="miss"><circle cx="${x - 13}" cy="${y + 13}" r="6.5"/><text x="${x - 13}" y="${y + 13.5}">!</text></g>` : ''}
        ${tags.includes('waypoint') ? `<text class="wp" x="${x + 15}" y="${y - 13}">WP</text>` : ''}
        ${Guide.get(z.name)?.great ? `<text class="bolt" x="${x + 16}" y="${y + 9}">⚡</text>` : ''}
        ${pw === 'perm' ? `<path class="star" transform="translate(${x - 22} ${y - 24})" d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z"/>` : pw === 'loot' ? `<text class="loot" x="${x - 15}" y="${y - 12}">◆</text>` : ''}
        <text class="label" x="${x}" y="${y + 29}">${lines}</text>
        <title>${esc(z.name)}${z.level ? ' — lvl ' + esc(z.level) : ''}</title>
      </g>`;
    });
    svg.innerHTML = out;
    this.centerMap(zones.findIndex((z) => z.gi === this.cur), pos, W, H);
    $$('#map .node').forEach((g) => (g.onclick = (e) => {
      const gi = +g.dataset.gi;
      if (e.detail === 2) { this.go(gi); return; } // double-click = set as current
      this.sel = gi === this.cur ? null : gi; this.drawMap(); this.showZone(gi);
    }));
  },
  // power-ups = steps that give something that makes the character stronger
  KIND_ORDER: { perm: 0, gem: 1, item: 2, currency: 3, unlock: 4 },
  isPower(t) { return perms.isPower(t); },
  zonePower(z) { return perms.zonePower(z); },
  mainPerms(t) { return perms.mainPerms(t); },
  sumPerms(rewards) { return perms.sumPerms(rewards); },
  permChips(rewards) { return perms.permChips(rewards); },
  // compact mode's top line: how many of this act's permanent buffs you have, e.g. the up chevrons and "3/7" (the full window shows them under the map)
  buffPill(ai) {
    const all = this.permList(), ps = all.filter((p) => p.z.act === ai), got = (p) => !!this.done[p.t.id], n = ps.filter(got).length, el = $('#buffPill');
    // passed on the way (the guide has moved beyond that zone) and not ticked: the player may have missed it
    const gone = (p) => !got(p) && !this.hint[p.t.id] && p.gi !== this.cur && p.gi <= this.maxReach();
    const missed = ps.filter(gone), before = all.filter((p) => p.z.act < ai && gone(p)).length;
    el.classList.toggle('hidden', !ps.length);
    el.classList.toggle('full', !!ps.length && n === ps.length);
    el.classList.toggle('warn', missed.length > 0);
    el.innerHTML = `${BUFF_ICON}<span>${n}/${ps.length}</span>`;
    const label = esc(this.acts[ai]?.label || 'this act');
    $('#buffTip').innerHTML = `<b>${BUFF_ICON} Permanent buffs in ${label}</b>
      <p>Rewards you keep for good (passive points, Spirit, resistances). <b>${n} of ${ps.length}</b> collected in this act.</p>
      ${missed.length
        ? `<p class="warn">⚠ You may have missed:</p><ul>${missed.map((p) => `<li>${p.main.map((r) => this.markup(r.text)).join(', ')} <span class="zn">${esc(p.z.name)}</span></li>`).join('')}</ul>`
        : '<p class="good">✓ Nothing missed so far</p>'}
      ${before ? `<p class="warn">Plus ${before} missed in earlier acts (see the ${BUFF_ICON} Buffs tab).</p>` : ''}
      <p class="go">Click to open the ${BUFF_ICON} Buffs tab.</p>`;
  },
  // act header: total of all permanent buffs in the act
  actSummary(ai) {
    this.buffPill(ai);
    const chips = this.permChips(this.acts[ai].zones.flatMap((z) => z.tasks.flatMap((t) => this.mainPerms(t).map((r) => ({ ...r, done: !!this.done[t.id] })))));
    // when each buff was crossed off, to play that once (what was already obtained when first shown does not animate)
    const seen = (this.permGot ||= {}), first = !seen[ai], got = (seen[ai] ||= {});
    const chip = (c) => {
      if (c.state !== 'done') { delete got[c.text]; return `<span class="perm ${c.state}"${c.state ? ' title="Partly obtained"' : ''}>${esc(c.text)}</span>`; }
      got[c.text] ??= first ? 0 : Date.now();
      const age = Date.now() - got[c.text], just = age < 1500; // a redraw half-way carries on where the animation was
      return `<span class="perm done${just ? ' just' : ''}"${just ? ` style="--t:${-age / 1000}s"` : ''} aria-label="Obtained: ${esc(c.text)}"><i>✓</i><span class="full"><span class="strike">${esc(c.text)}</span></span></span>`;
    };
    if (!chips.length) return '';
    // obtained ones come first, kept together after the label: one can widen on hover without moving out from under the mouse
    const lbl = `<span class="lbl">Buffs in act:</span>`;
    const done = chips.filter((c) => c.state === 'done').map(chip).join(''), todo = chips.filter((c) => c.state !== 'done').map(chip).join('');
    return done ? `<span class="got">${lbl}${done}</span>${todo}` : lbl + todo;
  },
  permList() { return perms.permList(this.flat); },
  // "Buffs" view (chevron icon): every permanent buff of the whole campaign, one card per act; tick them off as you get them.
  // A collected buff shrinks to one green line. An act with everything collected folds away.
  drawBuffs() {
    const list = this.permList(), isGot = (p) => !!this.done[p.t.id];
    const got = list.filter(isGot), left = list.filter((p) => !isGot(p));
    const totals = (label, items, cls) => (items.length ? `<div class="bgroup ${cls}"><span class="lbl">${label}</span>${this.sumPerms(items.flatMap((p) => p.main)).map((c) => `<span class="perm">${esc(c)}</span>`).join('')}</div>` : '');
    const row = (p) => {
      const done = isGot(p), hint = !done && this.hint[p.t.id];
      const missed = !done && p.gi !== this.cur && p.gi <= this.maxReach();
      const cls = [done ? 'done' : '', missed ? 'missed' : '', hint ? 'hint' : '', done && this.auto[p.t.id] ? 'auto' : ''].join(' ');
      const zone = `<a href="#" class="zl" data-gi="${p.gi}" title="Show this zone">${esc(p.z.name)} ↗</a>`;
      const rewards = p.main.map((r) => `<span class="perm">${this.markup(r.text)}</span>`).join('');
      if (done) return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Collected. Click to untick."><span class="rw">${rewards}${zone}</span></li>`;
      return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Click once you have it">
        <span class="rw">${rewards}${p.alt.map((r) => `<span class="alt">or ${this.markup(r.text.replace(/\s*\(alt\)/, ''))}</span>`).join('')}</span>
        <span class="t">${this.markup(p.t.text, p.z.act)} ${zone}</span>
        ${hint ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : missed ? '<span class="gone">You have passed this zone. Tick it if you got it.</span>' : ''}
      </li>`;
    };
    const card = (a, ai) => {
      const ps = list.filter((p) => p.z.act === ai); if (!ps.length) return '';
      const n = ps.filter(isGot).length, complete = n === ps.length;
      // your own opening or closing holds until the act becomes complete (or stops being so)
      const mine = this.buffFold[ai], open = mine && mine.complete === complete ? mine.open : !complete;
      return `<details class="checkcard foldcard bact${complete ? ' complete' : ''}" data-a="${ai}"${open ? ' open' : ''}>
        <summary><span class="hd"><b>${esc(a.label)}</b></span><span class="st">${complete ? `✓ All ${n} collected` : `${n} of ${ps.length} collected`}</span></summary>
        <ol class="blist">${ps.map(row).join('')}</ol>
      </details>`;
    };
    $('#buffs').innerHTML = `
      <div class="bsum"><b>${got.length} of ${list.length}</b> Permanent Buffs Collected${left.length ? '' : ' 🎉'}</div>
      <div class="bbar"><i style="width:${list.length ? (100 * got.length) / list.length : 0}%"></i></div>
      ${totals('Still to get', left, 'togo')}${totals('✓ Collected', got, 'have')}
      ${this.acts.map(card).join('')}`;
    $$('#buffs details.bact').forEach((d) => (d.ontoggle = () => { this.buffFold[d.dataset.a] = { open: d.open, complete: d.classList.contains('complete') }; }));
    $$('#buffs li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zl = e.target.closest('.zl');
      if (zl) { e.preventDefault(); this.showBuffs = false; this.sel = +zl.dataset.gi; this.view = this.flat[this.sel].act; this.render(); return; }
      this.toggleDone(el.dataset.id); this.drawBuffs(); this.drawMap();
      if (this.lastInferred) this.render();
    }));
    $$('#buffs li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); }));
  },
  // reward / area pictures, in data/wiki: from poe2wiki.net (CC BY-NC 3.0) unless "credit" and "url" say otherwise.
  // "crop": for a tall picture, how far down (0-100 %) the part the small version shows is (the full one opens on click)
  picUrl(f) { return 'p4data://wiki/' + encodeURIComponent(f); },
  picHtml(img) { return `<span class="pic${img.icon ? ' ico' : ''}" data-f="${esc(img.file)}" data-cap="${esc(img.cap || '')}" data-src="${esc(img.page || '')}" data-credit="${esc(img.credit || '')}" data-url="${esc(img.url || '')}"><img src="${this.picUrl(img.file)}" alt="" loading="lazy"${img.crop ? ` style="object-fit:cover;object-position:50% ${+img.crop}%"` : ''}><em>${esc(img.label || img.cap || '')}</em></span>`; },
  // Inside a map (an endgame character): the route's steps are for somewhere else. The area is all there is to say.
  mapNow() {
    const a = Xp.area;
    if (!a || !/^Map|Endgame/i.test(String(a.id)) || !this.campaignDone()) return null; // the endgame's story zones (the Conquerors' villages) are not on the route either: played like a map, not as the last route stop
    if (this.flat.some((z) => this.acts[z.act].endless && this.norm(z.name) === this.inZone)) return null; // the quest's own zones keep their steps
    return a;
  },
  mapCard() {
    if (MapRun.isFolded()) return ''; // marked done a few seconds ago: the card has folded away (the numbers stay in the line below and in History)
    const a = this.mapNow(), L = Xp.manual.char || Xp.char?.level;
    const m = L && a.level ? Xp.mult(L, a.level) : 1, r = MapRun.run, d = r?.id === a.id ? r.deaths : 0;
    const xp = L && a.level && m < 0.999 ? `<span class="gs ${Xp.color(m)}" title="Area ${a.level} against your level ${L}">XP ${Math.round(m * 100)}%</span>` : '';
    const off = MapRun.plain(a.id) ? MapRun.off() : 0, tier = a.level >= 65 && a.level <= 80 ? `<span class="tierfix" data-tierfix title="The game log says area level ${a.level}. Your waystones have been one tier below that map level plus 64 (a Tier 6 waystone opened level 71), so this is Tier ${a.level - 64 - off}${off === 1 ? '' : ` (${off} level${off === 1 ? '' : 's'} taken off the log's level)`}. If a map is not that tier, click here to change it by one level (0 to 3). It applies to the next maps too.">Tier ${a.level - 64 - off}${off === 1 ? '' : ' · −' + off}</span>` : `<span>Area ${a.level}</span>`;
    const pv = MapRun.avgFor(a.id);
    const fav = MapRun.isFav(a.id), dis = MapRun.isDis(a.id);
    return `<div class="nx mapnow${fav ? ' fav' : ''}${dis ? ' dis' : ''}"><span class="lml mname${fav ? ' favl' : ''}${dis ? ' disl' : ''}" title="${fav ? 'A map you like' : dis ? 'A map you dislike' : 'The map you are in'}">${esc(a.name || 'Map')}${a.level ? `<small> lvl ${a.level}</small>` : ''}</span><span class="mclock ${MapRun.paceClass(a.id)}" id="mapClock" title="${pv ? 'Your average for this map: ' + MapRun.f(pv.avg) + ' (from ' + pv.n + ' runs). The clock turns amber when you are past it, red at one and a half times. ' : ''}Time on this map, including trips to the hideout and back">⏱ ${MapRun.fmt()}</span>${tier}${d ? `<span class="mdeath" title="Times you died in this map">💀 ${d} ${d > 1 ? 'deaths' : 'death'}</span>` : ''}${xp}<span class="mbtns">${MapRun.favBtn(a.id)}${MapRun.doneChip(r)}${MapRun.btns(r, false)}</span></div>`;
  },
  showZone(gi) {
    const z = this.flat[gi]; if (!z) return;
    const isCur = gi === this.cur;
    if (isCur && !(Compact.on && this.peek) && this.mapNow()) { // in a map: no steps, no route; just where you are
      $('#actSum').innerHTML = '';
      $('#nowTitle').classList.add('hidden'); $('#nowTitle').innerHTML = ''; // the map card below says the name and level
      $('#nextStep').innerHTML = this.mapCard();
      for (const id of ['route', 'zoneNotes', 'zoneGuide']) $('#' + id).innerHTML = '';
      $('#routeBox').classList.add('hidden');
      Fight.draw(); Tips.show(gi, null); Setup.draw(); Wayfinding.draw();
      return;
    }
    $('#actSum').innerHTML = this.actSummary(z.act);
    // moved by hand (hotkey, arrows) away from where the game last saw you: offer the way back instead of "you are here"
    const game = isCur && this.real != null && this.real !== this.cur ? this.flat[this.real] : null;
    $('#nowTitle').classList.toggle('hidden', isCur && !game && /hideout/i.test(String(Xp.area?.id || '') + ' ' + (Xp.area?.name || '')));
    $('#nowTitle').innerHTML = `${esc(z.name)}${z.level ? `<span class="lv">lvl ${esc(z.level)}</span>` : ''}${game ? `<a href="#" id="backHere" class="setcur" title="The game log says you are in ${esc(game.name)}">↩ back to ${esc(game.name)}</a>` : isCur ? '<span class="here">YOU ARE HERE</span>' : `<a href="#" id="backCur" class="setcur" title="Back to the zone you are in">↩ back to ${esc(this.flat[this.cur].name)}</a><a href="#" id="setCur" class="setcur" title="Mark this as the zone you are in">set as current</a>`}<div class="zlv">${Guide.line(z.name, Xp.manual.char || Xp.char?.level)}</div>${this.statusHtml(gi)}`;
    // one list, in the order to do things: the zone's steps and a town's errands (those first, if you have come back)
    const route = z.tasks.concat(this.errands(gi)); // everything done in this town, in the order it came up: its own steps, then each later trip back
    const li = (t) => `
      <li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${t.optional && this.snoozed[t.id] && !this.done[t.id] ? 'snoozed' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''} ${this.auto[t.id] && this.done[t.id] ? 'auto' : ''} ${t.finale ? 'finale' : ''}" ${this.auto[t.id] && this.done[t.id] ? 'title="Ticked automatically from the game log. Click to untick."' : ''}>
        ${t.finale ? finaleArt(t) : ''}
        ${t.optional || t.rewards?.length ? `<span class="rw">${t.optional ? '<span class="opttag" title="You can skip this one">Optional</span>' : ''}${t.optional && !this.done[t.id] ? (this.snoozed[t.id] ? '<button class="snz wake" title="Offer this step again">Snoozed · Wake</button>' : '<button class="snz" title="Not now: stop offering this optional step. It stays here, and you can wake it.">💤 Snooze</button>') : ''}${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>` : ''}
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}${this.detection(t.id) === 'manual' ? `<span class="hand" title="The app can't detect this step. Click it once you have done it.">${TICK_ICON}tick it yourself</span>` : ''}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
        ${[].concat(t.img || []).map((i) => this.picHtml(i)).join('')}
        ${t.near ? `<span class="tn">${this.nearIcon(t)}${this.markup(t.near)}</span>` : ''}
        ${Wayfinding.ways(t, z).map((w) => `<span class="tn">${w}</span>`).join('')}
        ${this.afterTips(t, z).map((x) => `<span class="tn">${x}</span>`).join('')}
      </li>`;
    // the route always ends with where to go next: its own last step if that names the next zone, otherwise an extra row
    const to = this.onwardFrom(gi), nx = this.flat[to], plain = (s) => String(s).toLowerCase().replace(/\{\w+:|\}/g, '').replace(/\bthe /g, '');
    const later = this.acts[z.act + 1];
    const onward = z.found ? '' // nobody knows the way through these yet
      : !nx ? (later ? `Next: <b>${esc(later.label)}</b>` : this.acts[z.act].endless ? '' : 'Campaign complete — off to the Atlas! 📍') // the EndGame never ends: "endless" in route.json
      : route.length && (to === gi + 1 || route[route.length - 1].at) && plain(route[route.length - 1].text).includes(plain(nx.name)) ? ''
        : `Next: <b>${esc(nx.name)}</b>${nx.act !== z.act ? ' — ' + esc(this.acts[nx.act].label) : ''}`;
    $('#route').innerHTML = route.map(li).join('') + (onward ? `<li class="onward"${nx ? ' title="Click to look at that zone"' : ''}><span class="t">${onward}</span></li>` : '');
    $('#zoneNotes').innerHTML = (z.travel ? [{ type: 'tip', text: 'Pathing: ' + z.travel }] : []).concat(z.notes || []).map((n) => `<div class="note ${esc(n.type)}">${this.noteHtml(n.text, z.act)}</div>`).join('');
    const tip = Guide.get(z.name)?.note; // the guide's level is under the zone name; its advice goes here
    $('#zoneGuide').innerHTML = tip ? `<div class="guide"><div class="gn">${esc(tip)}</div></div>` : '';
    const box = $('#routeBox');
    box.classList.toggle('hidden', !route.length && !onward && !(z.notes || []).length);
    box.open = store.get('stepsOpen', true) || route.some((t) => this.hint[t.id] && !this.done[t.id]); // open it if a step in there looks done
    box.ontoggle = () => store.set('stepsOpen', box.open);
    this.drawNext(gi);
    $$('#zonePic .pic, #route .pic').forEach((p) => (p.onclick = (e) => { e.stopPropagation(); openLightbox(p); }));
    StepCard.hide(); // the step it belonged to has been redrawn
    $$('#route li[data-id]').forEach((el) => { el.onmouseenter = () => StepCard.wait(el); el.onmouseleave = el.onmousedown = () => StepCard.hide(); });
    $$('#route li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zz = e.target.closest('.snz');
      if (zz) { e.stopPropagation(); const sid = el.dataset.id; if (this.snoozed[sid]) this.wake(sid); else this.snooze(sid); return; }
      if (e.target.closest('a, .pic')) return;
      const id = el.dataset.id; this.tap(id); this.refreshPill(el, id);
      el.classList.toggle('done', !!this.done[id]); el.classList.remove('hint'); el.querySelector('.seen')?.remove(); this.drawMap(); $('#actSum').innerHTML = this.actSummary(z.act);
      if (this.lastInferred) this.render(); // other steps now look done too
      const zs = $('#nowTitle .zst'); if (zs) zs.outerHTML = this.statusHtml(gi);
      this.drawNext(gi);
    }));
    $$('#route li[data-id]').forEach((el) => (el.oncontextmenu = (e) => {
      const id = el.dataset.id;
      if (el.classList.contains('hint')) { e.preventDefault(); this.dismissHint(id); } // a suggestion: dismiss it
      else if (this.stepMap[id]?.count) { e.preventDefault(); this.untap(id); this.refreshPill(el, id); this.drawNext(gi); } // a counted step: one less
    }));
    const on = $('#route li.onward');
    if (on && nx) on.onclick = () => { this.sel = to === this.cur ? null : to; this.view = nx.act; this.render(); };
    const sc = $('#setCur'); if (sc) sc.onclick = (e) => { e.preventDefault(); this.go(gi); };
    const back = $('#backHere'); if (back) back.onclick = (e) => { e.preventDefault(); this.go(this.real, true, true); };
    const home = $('#backCur'); if (home) home.onclick = (e) => { e.preventDefault(); this.look(this.cur); };
  },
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
  // the first step of this zone you have not ticked; optional ones last, and of those the ones worth doing first.
  // An optional step with "before" (it helps with that step, like a buff for a boss) keeps its place in the order, and
  // is no longer offered once that step is done.
  // a boss step with `deathsIn` (an area id) counts your deaths there: the arena is re-entered after each one
  onDeath() { const id = String(Xp.area?.id || ''), t = id && Object.values(this.stepMap).find((s) => s.deathsIn && id.startsWith(s.deathsIn)); if (t && !this.done[t.id]) { this.lost[t.id] = (this.lost[t.id] || 0) + 1; this.save(); this.render(); } },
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
  // Marks, in the list of steps, the one you are on and how far you have got
  markSteps(gi) {
    const z = this.flat[gi], items = $$('#route li[data-id]'), next = this.nextTask(gi);
    items.forEach((el) => {
      el.classList.toggle('done', !!this.done[el.dataset.id]);
      el.classList.toggle('now', el.dataset.id === next?.id && !this.done[el.dataset.id]);
    });
    const finished = z.tasks.length > 0 && !next;
    $('#routeN').textContent = !items.length ? '' : finished ? '✓ all done' : `${items.filter((el) => this.done[el.dataset.id]).length} of ${items.length} done`;
    $('#routeBox').classList.toggle('finished', finished);
  },
  // The tips that come after a step. A boss step gets them as one block, "Fighting X:" in bold with a bullet per tip, the same
  // as the fight tips in wayfinding.json; any other step keeps its light bulb.
  afterTips(t, z) {
    const list = t.notesAfter || [];
    const boss = t.boss && /\{boss:([^}]+)\}/.exec(t.text);
    if (!list.length || !boss) return list.map((n) => `💡 ${this.markup(n.text, z.act)}`);
    return [`<b>Fighting ${esc(boss[1].split(',')[0].trim())}:</b>\n${list.map((n) => '• ' + this.markup(n.text, z.act)).join('\n')}`];
  },
  // A zone's tip: a leading "Pathing:" or "Fighting X:" is in bold
  noteHtml(text, act) {
    return this.markup(text, act).replace(/^((?:Pathing|Fighting [^:]+):)/, '<b>$1</b>');
  },
  // Compact mode, on hovering the step: its picture, how to spot it, and tips (a boss also gets the zone's warnings)
  moreHtml(t, z) {
    const pics = [].concat(t.img || []).map((i) => this.picHtml(i)).join('');
    const tips = [
      ...(z.travel && z.tasks[0]?.id === t.id ? [`<b>Pathing:</b> ${this.markup(z.travel, z.act)}`] : []),
      ...(t.near ? [`${this.nearIcon(t)}${this.markup(t.near, z.act)}`] : []),
      ...Wayfinding.ways(t, z),
      ...this.afterTips(t, z),
      ...(t.boss ? (z.notes || []).filter((n) => n.type === 'warning').map((n) => `⚠ ${this.markup(n.text, z.act)}`) : []),
    ].map((x) => `<span class="tn">${x}</span>`).join('');
    return pics || tips ? { hint: pics ? '📷 hover to see it' : '💡 hover for tips', html: `<span class="more">${tips}${pics}</span>` } : null;
  },
  // "what do I do now", in large type right under the zone name; a click ticks it, like in the lists below
  drawNext(gi) {
    const el = $('#nextStep'), z = this.flat[gi]; if (!el || !z) return;
    MapRun.drawLast();
    if (gi === this.cur && !(Compact.on && this.peek) && this.mapNow()) { el.innerHTML = this.mapCard(); return; }
    Fight.draw(); // ticking the boss closes its card
    this.markSteps(gi);
    const peek =Compact.on && this.peek?.gi === gi ? this.peek : null;
    const t = peek ? this.stepMap[peek.id] : this.nextTask(gi), nx = this.flat[this.onwardFrom(gi)];
    Tips.show(gi, t);
    Setup.draw();
    Wayfinding.draw();
    if (!t) {
      const way = nx?.travel ? `<span class="nxi"> · hover for the way</span><span class="more"><span class="tn"><b>Pathing:</b> ${this.markup(nx.travel, nx.act)}</span></span>` : '';
      const sleeping = this.steps(gi).filter((s) => this.snoozed[s.id] && !this.done[s.id]);
      const zzz = sleeping.length ? `<span class="nxi" style="display:inline"> · ${sleeping.length} snoozed optional step${sleeping.length > 1 ? 's' : ''} (<a href="#" class="nxwake">wake</a>)</span>` : '';
      // say how to get there (sail, Desert Map, Waypoint), not just where
      const how = this.howTo(nx, z);
      // into the EndGame: say what the first thing to do there is, not just the zone ("Head to EndGame: Travel to the Precursor Tower")
      const first = nx && nx.act !== z.act && this.acts[nx.act].endless ? nx.tasks.find((x) => !this.done[x.id]) : null;
      const go = first ? `Head to <b>${esc(this.acts[nx.act].label)}</b>: ${this.markup(first.text, nx.act)}` : how ? this.markup(how, z.act) : nx ? `head to <b>${esc(nx.name)}</b>` : '';
      el.innerHTML = z.tasks.length ? `<div class="nx alldone">✓ Everything here is done${go ? ` · ${go}` : ''}${way}${zzz}</div>` : '';
      const wk = el.querySelector('.nxwake'); if (wk) wk.onclick = (e) => { e.preventDefault(); sleeping.forEach((x) => delete this.snoozed[x.id]); this.save(); this.render(); };
      return;
    }
    const label = peek ? `Step ${peek.n} of ${peek.of}` : gi === this.cur ? 'Next step' : 'Still to do here';
    // already inside the side trip's zone: say what to do there, not how to get there
    const onTrip = !t.trip && gi === this.cur && t === this.sideTrip(gi);
    const text = onTrip ? `Take the Waypoint, then go back to {loc:${z.name}}` : t.text;
    // beside the next required step, the next optional one in this area (not while stepping through in compact mode)
    // (not on a side trip: you are in another zone for a moment, and this zone's optional steps can wait until you are back)
    const optAll = onTrip || t.optional || t.trip ? [] : this.optList(gi), opt = this.optShown(gi, optAll);
    // with more than one, the card says which it is: the wheel over it goes through them
    const optLabel = optAll.length > 1 && opt ? `Optional here · ${optAll.findIndex((s) => s.id === opt.id) + 1} of ${optAll.length}` : 'Optional here';
    el.innerHTML = this.nxHtml(t, z, label, text, peek && gi === this.cur) + (opt ? this.nxHtml(opt, z, optLabel, opt.text, false, 'opt') : '');
    for (const card of el.querySelectorAll('.nx[data-id]')) {
      const id = card.dataset.id, st = this.stepMap[id];
      const zz = card.querySelector('.snz'); if (zz) zz.onclick = (e) => { e.stopPropagation(); this.snooze(id); };
      card.onclick = (e) => {
        if (e.target.closest('.snz')) return; // anywhere else on the card ticks it: text, tips, background and picture
        const scrolled = Compact.on && this.peek?.id === id ? this.peek : null, was = !!this.done[id]; // only the card of the step you scrolled to
        this.tap(id); this.drawBuffs();
        if (this.optPeek?.id === id && this.done[id]) this.optPeek = null; // ticked: the optional card goes on to the next one to do
        this.render();
        if (scrolled && !was && this.done[id]) this.moveOn(scrolled);
      };
      card.oncontextmenu = (e) => {
        if (this.hint[id]) { e.preventDefault(); this.dismissHint(id); }
        else if (st.count) { e.preventDefault(); this.untap(id); this.render(); }
      };
    }
    const back = el.querySelector('.nxback'); if (back) back.onclick = (e) => { e.preventDefault(); e.stopPropagation(); this.look(this.cur); };
  },
  // one step as a card: the label, the step, its rewards, whether it is worth it and how it gets ticked
  nxHtml(t, z, label, text, back, cls = '') {
    const done = !!this.done[t.id], hinted = !done && !!this.hint[t.id];
    // a Mark ✓ button ends the line (the same one as on the map line): the game log presses it by itself when it can see the step, otherwise you do (the tooltip says which)
    const how = { tick: 'Ticks itself from the game log', suggest: 'Click when done. The game log may suggest it', manual: "Can't be detected automatically: click once you have done it" }[this.detection(t.id)];
    const box = done ? `<span class="nxc mdone" title="Done: click to untick">✓ Done</span>` : `<button class="nxc mhbtn mdonebtn${hinted ? ' maybe' : ''}" title="${how}">Mark ✓</button>`;
    const more = this.moreHtml(t, z);
    return `<div class="nx${cls ? ' ' + cls : ''}${hinted ? ' hint' : ''}${done ? ' ticked' : ''}${t.finale ? ' finale' : ''}" data-id="${esc(t.id)}" title="${done ? 'Click to untick' : 'Click to tick'}">
      ${t.finale ? finaleArt(t) : ''}<span class="nxl">${label}${t.optional && !cls ? ' · optional' : ''}${back ? ' · <a href="#" class="nxback">↩ next step</a>' : ''}${t.optional && !done ? '<button class="snz" title="Not now: hide this optional step. It stays in the list of steps, and you can wake it there.">💤 Snooze</button>' : ''}</span>
      <span class="nxt">${this.pillHtml(t)}${this.markup(text, z.act)}</span>
      ${t.deathsIn && this.lost[t.id] ? `<span class="tries" title="Counted from your first death here, while the app is running">💀 ${this.lost[t.id]} death${this.lost[t.id] === 1 ? '' : 's'} here</span>` : ''}
      ${t.rewards?.length ? `<span class="rw">${t.rewards.map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text, z.act)}</span>`).join('')}</span>` : ''}
      ${done ? '' : this.worthHtml(t)}
      ${more ? `<span class="nxi" title="${more.hint.slice(more.hint.indexOf(' ') + 1)}">${more.hint.slice(0, more.hint.indexOf(' '))}</span>` : ''}${box}${hinted ? '<span class="nxh">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
      ${more ? more.html : ''}
    </div>`;
  },
  // one character's progress, as stored (see Chars)
  snapshot() { return { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }; },
  load(p) {
    p = p || {};
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1)); this.reach = Math.min(p.reach || 0, Math.max(0, this.flat.length - 1)); this.counts = p.counts || {}; this.lost = p.lost || {}; this.settle();
    this.done = p.done || {}; this.hint = p.hint || {}; this.dismissed = p.dismissed || {}; this.snoozed = p.snoozed || {}; this.auto = p.auto || {};
    this.visited = {}; this.points = {}; this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden');
    this.view = this.flat[this.cur]?.act || 0; this.sel = null;
    this.dropDerivedHints(); this.infer(); this.save(); this.render();
  },
  reset() { this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden'); this.cur = 0; this.reach = 0; this.counts = {}; this.lost = {}; this.done = {}; this.hint = {}; this.dismissed = {}; this.snoozed = {}; this.auto = {}; this.view = 0; this.sel = null; this.save(); this.render(); }
};
peers.Campaign = Campaign;

const Chars = (peers.Chars = createChars({ api: window.api, clock, peers }));
peers.Chars = Chars;

const Setup = (peers.Setup = createSetup({ api: window.api, peers }));
peers.Setup = Setup;

const Wayfinding = (peers.Wayfinding = createWayfinding({ api: window.api, peers }));
peers.Wayfinding = Wayfinding;

const Tips = (peers.Tips = createTips({ peers }));
peers.Tips = Tips;

const Vendors = (peers.Vendors = createVendors({ peers }));
peers.Vendors = Vendors;

const { openLightbox, StepCard } = Object.assign(peers, createStepCard({ api: window.api }));
peers.openLightbox = openLightbox;
peers.StepCard = StepCard;


const Timer = (peers.Timer = createTimer({ api: window.api, clock }));
peers.Timer = Timer;

const { Guide, Xp } = Object.assign(peers, createXp({ api: window.api, peers }));
peers.Xp = Xp;
peers.Guide = Guide;


// ═════════════════════════════════════════════════════════════════════════
// REGEX BUILDER
// ═════════════════════════════════════════════════════════════════════════
// the copy button: two overlapping sheets (the usual "copy" sign) with an R on the front one
// the buff badge: two chevrons pointing up, the "rank up" / stat-up sign from games
const BUFF_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z" fill="currentColor"/></svg>';
const Regex = (peers.Regex = createRegex({ api: window.api, peers }));
peers.Regex = Regex;

const { Prices, pretty } = Object.assign(peers, createPrices({ api: window.api, clock, peers }));
peers.pretty = pretty;
peers.Prices = Prices;

// ═════════════════════════════════════════════════════════════════════════
// SETTINGS, HEADER
// ═════════════════════════════════════════════════════════════════════════
// the look: Fantasy (the Path of Exile menu style, fantasy.css) or Minimalist (the plain dark one; 'classic' was its first name)
const applyLook = () => document.body.classList.toggle('fantasy', !['minimalist', 'classic'].includes(store.get('look', 'fantasy')));
applyLook();
async function initSettings() {
  setSettings(await window.api.getSettings());
  $('#ver').textContent = 'v' + S.version;
  $('#logPath').value = S.logPath || '';
  const seeThrough = (v) => document.documentElement.style.setProperty('--alpha', v);
  $('#look').value = ['minimalist', 'classic'].includes(store.get('look', 'fantasy')) ? 'minimalist' : 'fantasy'; $('#look').onchange = () => { store.set('look', $('#look').value); applyLook(); };
  $('#opacity').value = S.opacity || 0.94;
  seeThrough(S.opacity || 0.94);
  $('#ninjaBase').value = S.ninjaBase || '';
  Hotkeys.init();
  $('#logAuto').onclick = async () => { const p = await window.api.autodetectLog(); if (p) { $('#logPath').value = p; toast('Found: ' + p); } else toast('Not found — use Browse…'); };
  $('#logPick').onclick = async () => { const p = await window.api.pickLog(); if (p) $('#logPath').value = p; };
  $('#logApply').onclick = async () => showLog(await window.api.startLog($('#logPath').value.trim()));
  $('#opacity').oninput = (e) => { seeThrough(+e.target.value); window.api.setSettings({ opacity: +e.target.value }); };
  $('#leagueSteps').checked = store.get('leagueSteps', true);
  $('#leagueSteps').onchange = () => { store.set('leagueSteps', $('#leagueSteps').checked); toast('Reloading the route…', 1500); setTimeout(() => location.reload(), 400); };
  $('#warnPerm').checked = store.get('warnPerm', true);
  $('#warnPerm').onchange = () => store.set('warnPerm', $('#warnPerm').checked);
  $('#leaveList').checked = store.get('leaveList', false);
  $('#leaveList').onchange = () => { store.set('leaveList', $('#leaveList').checked); if (!$('#leaveList').checked) { Campaign.leaveGis = []; Campaign.drawLeave(); } };
  $('#resetProgress').onclick =() => { Campaign.reset(); toast('Campaign progress reset'); };
  $('#openData').onclick = () => window.api.openDataFolder();
  $('#saveSettings').onclick = async () => {
    S.ninjaBase = $('#ninjaBase').value.trim() || 'https://poe.ninja/poe2/api/economy';
    await window.api.setSettings({ ninjaBase: S.ninjaBase });
    toast('Saved');
  };
  $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
}
const Hotkeys = (peers.Hotkeys = createHotkeys({ api: window.api, peers }));
peers.Hotkeys = Hotkeys;

const ItemTip = (peers.ItemTip = createItemTip({ api: window.api, peers }));
peers.ItemTip = ItemTip;

const Atlas = (peers.Atlas = createAtlas({ api: window.api, clock, peers }));
peers.Atlas = Atlas;

// Money: see features/money (the guide to earning currency; what it needs is handed in here)
const Money = createMoney({ api: window.api, store, clock: { now: () => Date.now() }, prices: Prices, atlas: Atlas, regex: Regex, itemTip: ItemTip });
peers.Money = Money;

const Update = (peers.Update = createUpdate({ api: window.api, peers }));
peers.Update = Update;

function showLog(st) {
  if (st?.switchedFrom && !showLog.told) { showLog.told = true; toast('Using the game log PoE2 writes to now: ' + st.path, 6000); }
  Xp.logOk = !!st?.ok; Xp.render();
  // only worth a line when something is wrong: without the log, zones do not update by themselves
  $('#logState').textContent = st?.ok ? '' : '○ ' + (st?.error || 'Client.txt not connected') + ' (Settings ⚙)';
  if (st?.ok && st.path) $('#logPath').value = st.path;
}
peers.showLog = showLog;
let ct = false;
// Hot zone: tell the main process where the header buttons are, so they stay clickable in click-through mode.
function sendHotRect() {
  const pad = 6, rs = [$('#bar .ctrl'), $('#btnRx')].filter((e) => !e.classList.contains('hidden')).map((e) => e.getBoundingClientRect()); // the copy-regex button too, while it shows
  const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
  window.api.setHotRect({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 });
}
peers.sendHotRect = sendHotRect;
window.addEventListener('resize', sendHotRect);
$('#btnCT').onclick = () => window.api.setClickThrough(!ct);
$('#btnHide').onclick = () => window.api.minimize(); // the hotkey (Ctrl+Shift+Space) and the tray icon still show/hide it without the taskbar
// timer view when a run is going (running or paused) from any tab, or when collapsing from the timer tab
$('#btnMin').onclick = () => { const timer = !!(Timer.run && Timer.run.end == null); /* the small timer only while a campaign run is going; the Timer tab being open (maps live there now) does not count */ window.api.collapse(true, timer ? 'timer' : 'orb'); };
// The orb: click = open the overlay; press and move = drag (unless pinned); right-click = menu (pin/unpin).
const bubble = $('#bubble');
let orbPress = null, orbPinned = false;
function orbRelease(open) {
  if (!orbPress) return;
  const { dragging, moved } = orbPress; orbPress = null;
  if (dragging) window.api.dragEnd(); else if (open && !moved) window.api.collapse(false);
}
for (const el of $$('.mini')) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    orbPress = { x: e.screenX, y: e.screenY, dragging: false, id: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!orbPress || orbPress.moved) return;
    if (Math.abs(e.screenX - orbPress.x) + Math.abs(e.screenY - orbPress.y) > 5) {
      orbPress.moved = true; // a press that moved is never a click
      if (!orbPinned) { orbPress.dragging = true; window.api.dragStart(); }
    }
  });
  el.addEventListener('pointerup', () => orbRelease(true));
  el.addEventListener('pointercancel', () => orbRelease(false));
  el.addEventListener('lostpointercapture', () => orbRelease(false));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); orbRelease(false); window.api.orbMenu(); });
}
window.addEventListener('blur', () => orbRelease(false));
$('#btnQuit').onclick = () => window.api.quit();

const Trial = (peers.Trial = createTrial({ peers }));
peers.Trial = Trial;

const MapRun = (peers.MapRun = createMapRun({ clock, peers }));

const Fight = (peers.Fight = createFight({ peers }));
peers.Fight = Fight;

// Your zone on the map and your act's tab pulse together. Each is redrawn at its own moments, which would restart its
// animation out of step, so every new one is put on the same clock.
document.addEventListener('animationstart', (e) => {
  if (e.animationName === 'pulse' || e.animationName === 'herePulse') e.target.getAnimations().forEach((a) => (a.startTime = 0));
});

const Builds = (peers.Builds = createBuilds({ api: window.api, peers }));
peers.Builds = Builds;

// The badges in the title bar (level, XP, buffs, copy regex) take you to their place in the app. Compact mode has no tabs,
// so that means the full window first.
async function openInFull(go) {
  if (Compact.on) { await window.api.compact(false); for (let i = 0; i < 20 && Compact.on; i++) await new Promise((r) => setTimeout(r, 50)); }
  go();
}
peers.openInFull = openInFull;

const Compact = (peers.Compact = createCompact({ api: window.api, clock, peers }));
peers.Compact = Compact;

const CharPage = (peers.CharPage = createCharPage({ api: window.api, clock, peers }));

const Juice = (peers.Juice = createJuice());

// ── boot ──────────────────────────────────────────────────────────────────
(async function boot() {
  await initSettings();
  await Guide.init();
  await Campaign.init();
  await Regex.init();
  Xp.init();
  await Timer.init();
  Chars.init();
  Vendors.init();
  Tips.init();
  Setup.init();
  Wayfinding.init();
  CharPage.init();
  Juice.init();
  window.api.onZone((d) => Chars.onZone(d.zone, d.catchup)); // before the next line: a new character's Riverbank must not move the old one's progress
  window.api.onZone((d) => { if (!d.catchup && Chars.live()) Vendors.onZone(d.zone); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onZone(d.zone, d.catchup); Xp.onZoneName(d.zone, d.catchup, d.time); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onEnter(d.zone); });
  window.api.onZone((d) => Trial.onZone(d.zone));
  window.api.onKey((d) => Trial.onKey(d));
  window.api.onNoKey((d) => Trial.onNoKey(d));
  window.api.onPassive((d) => { if (!d.off) Trial.onPassive(); if (Chars.live()) Campaign.onPassive(d); });
  window.api.onSay((d) => Trial.onSay(d));
  window.api.onSay((d) => Fight.onSay(d));
  window.api.onZone((d) => Fight.onZone(d.zone));
  window.api.onCrystals((d) => Trial.onCrystals(d));
  window.api.onSay((d) => { if (Chars.live()) Campaign.onSay(d.who, d.text, d.time); });
  window.api.onReward((d) => { if (Chars.live()) Campaign.onReward(d.text, d.time); });
  window.api.onArea((d) => { Xp.onArea(d); MapRun.onArea(MapRun.adj(d), d.catchup); Timer.onEvent(d); Trial.onArea(d); if (!d.catchup) Campaign.arriving = d; if (Chars.live()) Campaign.onArea(d.id); });
  // replay the last level/area/zone from the log in case they arrived before the listeners above existed
  const cu = await window.api.logCatchup();
  if (cu?.status) showLog(cu.status);
  if (cu) {
    if (cu.level) { Xp.onLevel(cu.level); Chars.onLevel(cu.level); }
    else if (cu.name) { Chars.onLevel({ name: cu.name }); if (Xp.char?.name !== cu.name) Xp.forgetLevel(); }
    else if (cu.fresh) Chars.onFreshLog(); // the log ends at the start of a campaign, with nobody named yet
    if (cu.area) { Xp.onArea(cu.area); MapRun.onArea(MapRun.adj(cu.area), true); Trial.onArea(cu.area); }
    if (cu.zone) { if (Chars.live()) Campaign.onZone(cu.zone.zone, true); Xp.onZoneName(cu.zone.zone, true, cu.zone.time); Trial.onZone(cu.zone.zone); }
  }
  // in the background: look through the log of the current campaign run for steps that look done
  window.api.logScan().then((ev) => { if (Chars.live()) Campaign.replay(ev); }).catch(() => {});
  window.api.onNamed((d) => { Chars.onLevel({ name: d.name }); MapRun.onDeath(); Campaign.onDeath(); if (Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); }); // a death names the character as well
  window.api.onReward((d) => { if (d.who) Chars.onLevel({ name: d.who }); });
  window.api.onLevel((d) => { MapRun.onLevelUp(d); Chars.onLevel(d); Vendors.onLevel(d); Xp.onLevel(d);Timer.onEvent({ lvlName: d.name, level: d.level, time: null }); });
  window.api.onLogStatus(showLog);
  window.api.onRouteStep((d) => Campaign.step(d));
  window.api.onClickThrough((on) => { ct = on; sendHotRect(); $('#btnCT').classList.toggle('on', on); document.body.classList.toggle('ct', on); toast(on ? 'Click-through ON — click ⇱ again or press Ctrl+Shift+X to turn off' : 'Click-through OFF'); });
  window.api.onToast((m) => toast(m, 4000));
  Update.init();
  const applyCollapsed = (c) => { document.body.classList.toggle('collapsed', !!c?.on); document.body.classList.toggle('mini-timer', !!c?.on && c.kind === 'timer'); Timer.tick(); Compact.set(!!c?.compact); };
  Compact.init();
  window.api.onCollapsed(applyCollapsed);
  window.api.onOrbPinned((on) => { orbPinned = on; $$('.mini').forEach((m) => m.classList.toggle('pinned', on)); bubble.title = on ? 'Click to open · right-click to unpin' : 'Click to open · drag to move · right-click to pin'; });
  applyCollapsed(await window.api.isCollapsed()); // in case we started collapsed
  const last = store.get('tab', 'character').replace(/^home$/, 'character');
  if (last !== 'character') $('#tabs [data-tab="' + last + '"]')?.click();
})();

// the tabs: what each does when it is opened and, for the ones that keep prices, when the clock asks them to refresh
tabs.register('prices', { show: () => Prices.ensure().then(() => Prices.open()), freshen: () => Prices.freshen() });
tabs.register('atlas', { show: () => Atlas.show(), freshen: () => Atlas.freshen() });
tabs.register('money', { show: ({ again }) => Money.showTab(again), freshen: () => Money.freshen() });
tabs.register('character', { show: () => CharPage.draw() });

// the Prices list is refreshed once a day while the app stays open (it only asks the server when the saved copy is a day old)
// the open price page asks again every half hour; a hidden or folded window, and every other tab, ask for nothing
setInterval(() => {
  if (document.hidden || document.body.classList.contains('collapsed')) return;
  tabs.freshen((id) => $('#tab-' + id).classList.contains('on'));
}, 60 * 1000);

// the tests reach the objects above by name (until they import them)
Object.assign(window, { Campaign, Money, Atlas, Xp, Prices, esc, initials, pretty });
