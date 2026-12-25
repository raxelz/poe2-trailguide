// PoE2 Trailguide — renderer
'use strict';
import { $, $$, esc, toast } from './lib/dom.js';
import { store } from './lib/store.js';
import { S, setSettings } from './lib/state.js';
import { MOBA } from './lib/links.js';
import { iconUrl, initials, installIconFallback } from './lib/icons.js';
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


const Timer = (peers.Timer = createTimer({ api: window.api, clock }));

const { Guide, Xp } = Object.assign(peers, createXp({ api: window.api, peers }));


// ═════════════════════════════════════════════════════════════════════════
// REGEX BUILDER
// ═════════════════════════════════════════════════════════════════════════
// the copy button: two overlapping sheets (the usual "copy" sign) with an R on the front one
// the buff badge: two chevrons pointing up, the "rank up" / stat-up sign from games
const BUFF_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z" fill="currentColor"/></svg>';
const Regex = (peers.Regex = createRegex({ api: window.api, peers }));

const { Prices, pretty } = Object.assign(peers, createPrices({ api: window.api, clock, peers }));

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

// ── the map you are in: how long you have been in it, and how many times you died there ──
// Going to the hideout and back through a portal logs the same map again with the same seed: that is one run, and the clock
// only counts the time spent inside it.
const MapRun = {
  run: store.get('mapRun', null), // { id, seed, spent (ms), since (ms, 0 outside), deaths }
  logMs(t) { const ms = Date.parse(String(t || '').replace(/\//g, '-').replace(' ', 'T')); return Number.isFinite(ms) ? ms : Date.now(); },
  onArea(d, catchup) {
    const map = /^Map/i.test(String(d.id)), r = this.run; this.ask = false;
    // The time in the map so far counts. After a reload or restart (catch-up) it counts up to the last moment this app saw it running (the beat), so a reload in the middle of a map does not lose it; the time the app was closed does not count.
    if (r?.since) { r.spent += Math.max(0, (catchup ? Math.min(r.beat || r.since, Date.now()) : Date.now()) - r.since); r.since = 0; r.left = Date.now(); }
    if (!map) { this.save(); this.drawLast(); return; }
    if (r && r.id === d.id && String(r.seed) === String(d.seed)) { if (!r.since && !r.done) { if (r.left && !catchup) r.spent += Math.max(0, Date.now() - r.left); r.left = 0; r.since = Date.now(); } if (!r.done) r.deaths = Math.max(r.deaths, d.deaths || 0); } // back in the same map: the time out (a trip to the hideout) counts too
    else { this.archive(r); this.run = { id: d.id, seed: d.seed, name: '', level: d.level, xp: this.xpAt(d.raw ?? d.level), ups: 0, upTo: 0, spent: 0, since: catchup ? this.logMs(d.time) : Date.now(), at: catchup ? this.logMs(d.time) : Date.now(), deaths: d.deaths || 0 }; }
    this.save(); this.draw(); this.drawLast();
    if (!catchup && this.isFav(d.id) && !(r && r.id === d.id && String(r.seed) === String(d.seed))) setTimeout(() => this.favFx(d.id, false), 600); // a map you like: the card shines once as you walk in
  },
  // a finished map goes into the history (the last 1000), unless you were barely in it
  hist: store.get('mapHist', []),
  archive(r) {
    if (!r || r.arch || (r.spent < 10000 && !r.deaths)) return;
    this.hist.unshift({ id: r.id, name: r.name, level: r.level, xp: r.xp, ups: r.ups || 0, upTo: r.upTo || 0, spent: r.spent, deaths: r.deaths, done: !!r.done, result: r.result || '', at: r.at || Date.now(), ex: !!r.ex });
    this.hist.length = Math.min(this.hist.length, 1000); store.set('mapHist', this.hist);
  },
  // what the map was worth to you: the XP % for its area level against your level (the game log has no XP amounts)
  xpAt(a) { const L = Xp.char?.level; return L && a ? Math.round(Xp.mult(L, a) * 100) : 0; },
  onLevelUp(d) { const r = this.run; if (r?.since) { r.ups = (r.ups || 0) + 1; r.upTo = d.level; this.save(); this.draw(); } },
  setName(id, name) { if (this.run && this.run.id === id && !this.run.name) { this.run.name = name; this.save(); this.drawStats(); } },
  // how many of the runs you marked were a success (runs marked only as done, or not at all, do not count)
  rate(arr) { const w = arr.filter((h) => h.result === 'win').length, m = w + arr.filter((h) => h.result === 'fail').length; return { w, m, pct: m ? Math.round((w / m) * 100) : null }; },
  tierOf(l) { return l >= 65 && l <= 80 ? 'T' + (l - 64) : l ? 'Area ' + l : ''; },
  // m:ss (h:mm:ss past an hour)
  f(ms) { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); },
  // your average in this kind of map, once you have two earlier runs of it (barely-entered ones do not count)
  avgFor(id) { const t = this.hist.filter((h) => h.id === id && h.spent >= 30000 && !h.ex); return t.length >= 2 ? { avg: t.reduce((a, h) => a + h.spent, 0) / t.length, n: t.length } : null; },
  // the clock turns amber once this map takes longer than your average for it, red at one and a half times
  paceClass(id) { const p = this.avgFor(id), m = this.ms(); return !p ? '' : m > p.avg * 1.5 ? 'slow' : m > p.avg ? 'late' : ''; },
  // change like on a stock ticker. Less is better for time and deaths, so down is green and up is red
  trend(cur, base, fmt, tip, min) {
    const d = cur - base; if (!Number.isFinite(d) || Math.abs(d) < min) return '';
    return ' <i class="tr ' + (d < 0 ? 'good' : 'bad') + '" title="' + esc(tip) + '">' + (d < 0 ? '▼' : '▲') + fmt(Math.abs(d)) + '</i>';
  },
  // what a finished map is compared with: your earlier runs of the same map, or else of the same tier (the last 10)
  base(h) {
    const ok = this.hist.filter((x) => x !== h && x.at < h.at && x.spent >= 30000 && !x.ex), same = ok.filter((x) => x.id === h.id), set = (same.length ? same : ok.filter((x) => x.level === h.level)).slice(0, 10);
    return set.length ? { best: same.length ? Math.min(...same.map((x) => x.spent)) : 0, what: same.length ? 'this map' : 'tier ' + this.tierOf(h.level), n: set.length, time: set.reduce((a, x) => a + x.spent, 0) / set.length, dead: set.reduce((a, x) => a + (x.deaths || 0), 0) / set.length } : null;
  },
  rowTrend(h) {
    if (h.now || h.ex || h.spent < 30000) return { t: '', d: '' };
    const b = this.base(h); if (!b) return { t: '', d: '' };
    const tip = 'Against your ' + b.n + ' earlier run' + (b.n === 1 ? '' : 's') + ' of ' + b.what + (b.best ? ' (your best was ' + this.f(b.best) + ')' : '');
    return { pb: !!b.best && h.spent < b.best, t: this.trend(h.spent, b.time, (v) => this.f(v), tip + ': ' + this.f(b.time) + ' on average', Math.max(10000, b.time * 0.05)), d: this.trend(h.deaths || 0, b.dead, (v) => String(Math.round(v)), tip + ': ' + (Math.round(b.dead * 10) / 10) + ' deaths on average', 0.5) };
  },
  // the summary line against what came before: today against the maps before today, or the last 10 against the 10 before
  sumTrend(range, everyone, rows) {
    const none = { t: '', d: '' }, ok = (h) => !h.now && !h.ex && h.spent >= 30000, mean = (a, k) => a.reduce((s, h) => s + (h[k] || 0), 0) / a.length;
    let cur, prev, tip;
    if (range === 'all') { const a = everyone.filter(ok), k = Math.min(10, Math.floor(a.length / 2)); if (k < 2) return none; cur = a.slice(0, k); prev = a.slice(k, 2 * k); tip = 'The last ' + k + ' maps against the ' + k + ' before'; }
    else { const d0 = new Date(); d0.setHours(0, 0, 0, 0); cur = rows.filter(ok); prev = everyone.filter((h) => ok(h) && h.at < d0.getTime()).slice(0, 10); if (!cur.length || prev.length < 2) return none; tip = 'Today against your ' + prev.length + ' maps before today'; }
    return { t: this.trend(mean(cur, 'spent'), mean(prev, 'spent'), (v) => this.f(v), tip + '. Average time was ' + this.f(mean(prev, 'spent')) + '.', Math.max(10000, mean(prev, 'spent') * 0.05)), d: this.trend(mean(cur, 'deaths'), mean(prev, 'deaths'), (v) => (Math.round(v * 10) / 10) + '/map', tip + '. Deaths a map were ' + (Math.round(mean(prev, 'deaths') * 10) / 10) + '.', 0.1) };
  },
  // which waystone tier suits you: from how your last maps at each tier went (the app cannot see your gear's numbers, only how it does)
  tiers() {
    const L = Xp.char?.level, by = {};
    this.hist.filter((h) => h.spent >= 30000 && !h.ex && h.level >= 65 && h.level <= 80).forEach((h) => (by[h.level - 64] ||= []).push(h));
    const rows = Object.keys(by).map(Number).sort((a, b) => b - a).map((t) => {
      const s = by[t].slice(0, 10), n = s.length, dpm = s.reduce((a, h) => a + (h.deaths || 0), 0) / n, sr = MapRun.rate(s);
      // too many failed maps worsen the verdict (with at least 2 marked runs): under 50% is too hard, under 75% is risky
      const dv = n < 2 ? '' : dpm <= 0.5 ? 'good' : dpm <= 1.2 ? 'warn' : 'bad', v = !dv ? '' : sr.m >= 2 && sr.pct < 50 ? 'bad' : sr.m >= 2 && sr.pct < 75 && dv === 'good' ? 'warn' : dv;
      return { t, n, time: s.reduce((a, h) => a + h.spent, 0) / n, dpm, xp: L ? Math.round(Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0, sr, v };
    });
    // XP counts too: of the comfortable tiers, those with full XP at your level come first (the highest of them wins); with none, the one with the most XP
    const pct = (t) => (L ? Math.round(Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0), fullT = []; for (let t = 1; t <= 16; t++) if (L && pct(t) >= 100) fullT.push(t);
    const good = rows.filter((r) => r.v === 'good'), full = good.filter((r) => !r.xp || r.xp >= 100), sweet = (full.length ? full : good.slice().sort((a, b) => b.xp - a.xp || b.t - a.t))[0] || null; // rows are highest first
    const r1 = (v) => Math.round(v * 10) / 10, dm = (v) => r1(v) + (r1(v) === 1 ? ' death a map' : ' deaths a map'), byT = (t) => rows.find((r) => r.t === t);
    const fullTxt = L >= 55 && fullT.length ? ' At level ' + L + ', <b>T' + fullT[0] + '–T' + fullT[fullT.length - 1] + '</b> give full XP.' : '';
    let line = '';
    if (sweet) {
      const up = byT(sweet.t + 1), nx = sweet.t + 1, nxXp = pct(nx);
      line = 'Best tier for your gear: <b>T' + sweet.t + '</b> <span class="muted">(' + dm(sweet.dpm) + ', ' + this.f(sweet.time) + ' average' + (sweet.sr.m >= 2 ? ', ' + sweet.sr.pct + '% success' : '') + (sweet.xp ? ', ' + sweet.xp + '% XP' : '') + ')</span>.'
        + (sweet.t >= 16 ? '' : nxXp && nxXp < sweet.xp ? ' <b>T' + nx + '</b> would cut your XP to ' + nxXp + '%.' : !up ? ' Try <b>T' + nx + '</b> next' + (nxXp ? ' (' + nxXp + '% XP)' : '') + '.' : up.n < 2 ? ' T' + up.t + ': only one run so far.' : up.v === 'good' ? '' : ' T' + up.t + ' was harder (' + dm(up.dpm) + (up.sr.m >= 2 && up.sr.pct < 75 ? ', ' + up.sr.pct + '% success' : '') + ').')
        + (sweet.xp && sweet.xp < 100 ? ' At your level it only gives ' + sweet.xp + '% XP.' : '') + fullTxt;
    } else {
      const hard = rows.filter((r) => r.n >= 2).sort((a, b) => a.t - b.t)[0];
      if (hard) line = 'No tier is comfortable yet: <b>T' + hard.t + '</b> costs ' + dm(hard.dpm) + (hard.sr.m >= 2 && hard.sr.pct < 75 ? ' and only ' + hard.sr.pct + '% succeed' : '') + '.' + (hard.t > 1 ? ' Try <b>T' + (hard.t - 1) + '</b>.' : '') + fullTxt;
      else if (fullTxt) line = fullTxt.trim() + ' Play a few maps and this shows which one suits your gear.';
    }
    return { rows, sweet, line };
  },
  // the numbers for a range: the maps in it (the one you are in first), their totals, and how they changed against what came before
  stats(range) {
    const live = this.run ? [{ ...this.run, now: !!this.run.since }] : []; // the last map stays in the list while you are in the hideout
    const everyone = live.concat(this.hist.filter((h) => !(this.run && h.at === this.run.at && h.id === this.run.id)));
    const day = new Date().toDateString(), rows = range === 'all' ? everyone : everyone.filter((h) => new Date(h.at).toDateString() === day);
    const ms = (h) => (h.now ? this.ms() : h.spent), crows = rows.filter((h) => !h.ex), n = crows.length; // runs you left out stay in the list but not in the numbers
    const total = crows.reduce((a, h) => a + ms(h), 0), dead = crows.reduce((a, h) => a + (h.deaths || 0), 0), ups = crows.reduce((a, h) => a + (h.ups || 0), 0);
    // maps an hour: from when the first map started to when the last one ended (the time between maps counts)
    const span = n ? Math.max(...crows.map((h) => h.at + ms(h))) - Math.min(...crows.map((h) => h.at)) : 0, perHour = range === 'today' && n >= 2 && span >= 600000 ? n / (span / 3600000) : 0; // only for a day: across days it would mean nothing
    return { everyone, rows, crows, ms, n, total, dead, ups, perHour, st: this.sumTrend(range, everyone, crows) };
  },
  // three tiles: how many maps, the average time (the total small under it), the deaths a map (the total small under it)
  tilesHtml(S) {
    const { n, total, dead, ups, perHour, st } = S, f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10;
    const sr = this.rate(S.crows.filter((h) => !h.now)); // the Success tile only shows once you have marked a map
    // a tile: the number big, then up to two small lines under it
    const tile = (label, val, lines, tip) => '<div class="mht"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + label + '</small><b>' + val + '</b>' + [0, 1].map((i) => '<span>' + (lines[i] || '&nbsp;') + '</span>').join('') + '</div>';
    return '<div class="mhtiles' + (sr.m ? ' four' : '') + '">'
      + tile('Maps', n, [ups ? ups + ' level-up' + (ups === 1 ? '' : 's') : '', perHour ? r1(perHour) + ' an hour' : ''], 'Maps an hour: from the first map you entered to the end of the last one, the time between maps counts')
      + tile('Average time', f(total / n), ['<b>' + f(total) + '</b>' + (sr.m ? '' : ' in total'), st.t.trim()], sr.m ? 'Average time. The small number under it is the total time of these maps.' : '')
      + tile('Deaths a map', r1(dead / n), ['<b>' + dead + '</b>' + (sr.m ? ' total' : ' in total'), st.d.trim()])
      + (sr.m ? tile('Success', sr.pct + '%', ['<b>' + sr.w + '</b> of ' + sr.m + ' marked'], 'Maps you marked as a success, out of the ones you marked Success or Failed') : '')
      + '</div>';
  },
  // your average in the kind of map you are in: earlier runs of the same map (the last 10), or else of the same tier
  here() {
    const r = this.run, ok = this.hist.filter((h) => h.spent >= 30000 && !h.ex && !(h.at === r.at && h.id === r.id)), same = ok.filter((h) => h.id === r.id);
    const set = (same.length ? same : ok.filter((h) => h.level === r.level)).slice(0, 10); if (!set.length) return null;
    const dead = set.reduce((a, h) => a + (h.deaths || 0), 0);
    return { what: same.length ? (r.name || 'this map') : this.tierOf(r.level) + ' maps', n: set.length, avg: set.reduce((a, h) => a + h.spent, 0) / set.length, dead, perMap: dead / set.length, best: Math.min(...set.map((h) => h.spent)), sr: this.rate(set) };
  },
  // under the next step, in the endgame, two compact lines. Current: today's maps. Map statistic (inside a map): the averages for this kind of map. A click anywhere on it opens the history.
  drawStats() {
    const el = $('#mapStats'); if (!el) return;
    const endgame = Campaign.flat.length && Campaign.campaignDone(), inMap = !!this.run && /^Map/i.test(String(this.run.id)) && (!!this.run.since || (!!this.run.done && /^Map/i.test(String(Xp.area?.id || ''))));
    const S = endgame ? this.stats('today') : null, A = endgame && inMap ? this.here() : null, fresh = inMap && this.run.since && Date.now() - this.run.since < 10000, show = endgame && (inMap ? !!A && !!fresh : S.n > 0); // nothing to say: no line. In a map the numbers are there for the first 10 seconds, then they fold away
    this.statsOpen = !!(show && inMap);
    el.classList.toggle('hidden', !show);
    document.body.classList.toggle('mapjoin', show && !this.isFolded()); // the card or the last-map line above and this one are drawn as one box (not once the card has folded away)
    if (!show) return;
    const f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10, b = (v) => '<b>' + v + '</b>', row = (label, tip, parts, long) => '<div class="msr" title="' + esc(tip) + '"><span class="msl' + (long ? ' long' : '') + '">' + label + '</span><span class="msv">' + parts.filter(Boolean).map((p) => '<span>' + p + '</span>').join('') + '</span></div>';
    const tot = (v) => '<span class="ot">(' + b(v) + ')</span>';
    const pin = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2.500 6 2.500 6-2.500v14.500l-6 2.500-6-2.500-6 2.500z"/><path d="M9 3.500v14.500M15 6v14.500"/></svg>'; // a folded map: the maps you have been to
    const small = Compact.on; // the small window: only the top numbers
    const cur = !inMap && S.n ? row('Today', 'Your maps today. Click to open the history.', small ? ['total ' + pin + ' ' + b(S.n), 'avg ⏱ ' + b(f(S.total / S.n)), 'avg 💀 ' + b(r1(S.dead / S.n))] : ['total ' + pin + ' ' + b(S.n), 'avg ⏱ ' + b(f(S.total / S.n)) + S.st.t + ' ' + tot(f(S.total)), '💀 ' + b(r1(S.dead / S.n)) + '/map' + S.st.d.replace('/map<', '<') + ' ' + tot(S.dead)]) : '';
    // in a map: the statistics for this kind of map (the same map, or else the same tier), under the card that shows the run you are in
    const name = A && /maps$/.test(A.what) ? '' : this.run?.name || '', label = 'Stats', // the map and its tier are on the card above: the label does not repeat them
      map = !inMap ? '' : A ? row(label, 'Your last ' + A.n + ' run' + (A.n === 1 ? '' : 's') + ' of ' + (name ? 'this map' : 'this tier') + '. Click to open the history.', ['total ' + pin + ' ' + b(A.n), 'avg ⏱ ' + b(f(A.avg)), 'avg 💀 ' + b(r1(A.perMap)), !small && A.sr.m ? '✓ ' + b(A.sr.pct + '%') : '']) : '';
    el.innerHTML = cur + map;
  },
  // the Mapping tab. Top: which view (Maps, By map, By tier) and which range (Today, All). Then four numbers, the tier advice, and one list at a time.
  draw() {
    this.drawLast();
    const el = $('#tmMaps'); if (!el || !$('#tab-mapping').classList.contains('on')) return;
    const range = store.get('mapRange', 'today'), view = store.get('mhView', 'maps'), f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10;
    const S = this.stats(range), { everyone, rows, crows, ms, n } = S;
    const done = crows.filter((h) => !h.now && h.spent >= 30000), fast = done.length >= 2 ? done.reduce((a, h) => (h.spent < a.spent ? h : a)) : null, slow = done.length >= 2 ? done.reduce((a, h) => (h.spent > a.spent ? h : a)) : null;
    const mk = (rows, ms) => { const by = {}; rows.forEach((h) => { const g = (by[h.id] ||= { id: h.id, name: h.name || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }); g.name = g.name === 'Map' && h.name ? h.name : g.name; g.n++; g.total += ms(h); g.dead += h.deaths || 0; if (h.result === 'win') { g.w++; g.m++; } else if (h.result === 'fail') g.m++; if (!h.now && h.spent >= 30000) g.best = Math.min(g.best, h.spent); }); return by; };
    const by = mk(crows, ms);
    const tg = this.tiers();
    const groups = Object.values(by).sort((a, b) => (this.pos(a.id) - this.pos(b.id)) || b.n - a.n || a.name.localeCompare(b.name));
    const tab = (id, key, items, cur) => '<div class="seg" id="' + id + '">' + items.map(([v, label]) => '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + label + '</button>').join('') + '</div>';
    const bar = '<div class="mhbar">' + tab('mhView', 'v', [['maps', 'Maps'], ['map', 'By map'], ['tier', 'By tier'], ['rated', '👍 👎']], view) + (view === 'rated' ? '' : tab('mhRange', 'r', [['today', 'Today'], ['all', 'All']], range)) + '</div>';
    const tiles = this.tilesHtml(S);
    const day0 = (h) => { const d = new Date(h.at), t = new Date(); return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === new Date(t.getTime() - 864e5).toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
    const byHead = '<li class="hd"><span>Map</span><span>Runs</span><span title="Average time / fastest run">⏱ Avg / Best</span><span title="Average deaths a map / deaths in total">💀 Avg / Total</span><span>Success</span></li>';
    const byRow = (g) => '<li><span class="mn">' + this.starHtml(g.id) + esc(g.name) + '</span><span class="mt">' + (g.n ? '×' + g.n : '–') + '</span><span class="mc" title="Average time / fastest run (30 seconds or more)">' + (g.n ? f(g.total / g.n) : 'not played') + '<i class="sl"> / ' + (g.best < Infinity ? f(g.best) : '–') + '</i></span><span class="md' + (g.dead ? ' bad' : '') + '" title="Average deaths a map / ' + g.dead + ' death' + (g.dead === 1 ? '' : 's') + ' in ' + g.n + ' run' + (g.n === 1 ? '' : 's') + '">' + (g.n ? r1(g.dead / g.n) : '–') + '<i class="sl"> / ' + g.dead + '</i></span><span class="ms' + (g.m ? (g.w / g.m < 0.5 ? ' bad' : g.w / g.m < 0.75 ? ' warn' : ' good') : '') + '" title="' + (g.m ? g.w + ' of ' + g.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (g.m ? Math.round((g.w / g.m) * 100) + '%' : '–') + '</span></li>';
    let list = '';
    if (view === 'rated') {
      const SA = this.stats('all'), all = mk(SA.crows, SA.ms);
      const sec = (title, ic, mine, none) => { const g = Object.keys(mine).map((id) => all[id] || { id, name: mine[id] || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)); return '<div class="mhsub">' + ic + ' ' + title + ' <small>' + g.length + '</small></div>' + (g.length ? '<ul class="mhlist mhby">' + byHead + g.map(byRow).join('') + '</ul>' : '<div class="muted small">' + none + '</div>'); };
      list = sec('Liked maps', '👍', this.favs, 'Press 👍 on a map card, or in the lists here, to keep the maps you like in this list.') + sec('Disliked maps', '👎', this.dis, 'Press 👎 on a map you would rather skip.') + '<div class="muted small mhfoot">The numbers are from all the runs in your history.</div>';
      el.innerHTML = bar + list; return;
    }
    if (view === 'maps') {
      let last = '';
      list = '<ul class="mhlist"><li class="hd"><span>Map</span><span>Tier</span><span>Time</span><span>Deaths</span></li>' + rows.slice(0, 25).map((h) => {
        const tr = this.rowTrend(h), dl = range === 'all' ? day0(h) : '', head = dl && dl !== last ? '<li class="day">' + esc(dl) + '</li>' : ''; last = dl || last;
        const xk = h.at + ':' + esc(h.id);
        return head + '<li' + (h.now || h.ex ? ' class="' + [h.now ? 'now' : '', h.ex ? 'ex' : ''].filter(Boolean).join(' ') + '"' : '') + '><span class="mn">' + MapRun.starHtml(h.id) + esc(h.name || 'Map') + (h.now ? '<em>now</em>' : '') + (h.ex ? '<em class="exon" data-excl="' + xk + '" title="This run is left out of the averages, totals and tier advice. Click to count it again.">⊘ out</em>' : '<em class="exb" data-excl="' + xk + '" title="Leave this run out of the averages, totals and tier advice. It stays in the list.">⊘</em>') + (h.done ? (h.result === 'fail' ? '<em class="fail" data-flip="' + h.at + ':' + esc(h.id) + '" title="You marked this map as failed. Click to change it.">✗</em>' : '<em class="up" data-flip="' + h.at + ':' + esc(h.id) + '" title="' + (h.result === 'win' ? 'You marked this map as a success' : 'You marked this map as done') + '. Click to change it.">✓</em>') : '') + (h.ups ? '<em class="up" title="You levelled up in this map">▲ Lv ' + esc(h.upTo) + '</em>' : '') + (h.xp && h.xp < 100 ? '<em class="xpw ' + Xp.color(h.xp / 100) + '" title="XP for this map’s area level against your level. The game log has no XP amounts.">XP ' + h.xp + '%</em>' : '') + '</span><span class="mt">' + esc(this.tierOf(h.level)) + '</span><span class="mc">' + (h.now ? '<i class="mhlive">' + f(ms(h)) + '</i>' : f(ms(h))) + tr.t + (tr.pb ? ' <i class="pb" title="Your best time in this map">★</i>' : '') + '</span><span class="md' + (h.deaths ? ' bad' : '') + '">' + (h.deaths || 0) + tr.d + '</span></li>';
      }).join('') + '</ul>'
        + (fast ? '<div class="mhsum sub">Fastest <b>' + esc(fast.name || 'Map') + ' ' + f(fast.spent) + '</b>' + (slow && slow !== fast ? ' · slowest <b>' + esc(slow.name || 'Map') + ' ' + f(slow.spent) + '</b>' : '') + '</div>' : '');
    } else if (view === 'map') {
      list = '<ul class="mhlist mhby">' + byHead + groups.map(byRow).join('') + '</ul>';
    } else {
      list = tg.rows.length
        ? '<ul class="mhlist mhtierl"><li class="hd"><span>Tier</span><span>Runs</span><span>Average</span><span title="Deaths a map">Deaths</span><span>Success</span><span>XP</span></li>' + tg.rows.map((r) => '<li' + (r === tg.sweet ? ' class="sweet"' : '') + '><span class="mn">T' + r.t + (r === tg.sweet ? ' ★' : '') + '</span><span class="mt">' + (r.n < 2 ? '1 run' : '×' + r.n) + '</span><span class="mc">' + f(r.time) + '</span><span class="md ' + r.v + '" title="Up to 0.5 is comfortable, up to 1.2 risky, more is too hard for now. Under 75% success counts as risky, under 50% as too hard.">' + r1(r.dpm) + '</span><span class="ms' + (r.sr.m ? (r.sr.pct < 50 ? ' bad' : r.sr.pct < 75 ? ' warn' : ' good') : '') + '" title="' + (r.sr.m ? r.sr.w + ' of ' + r.sr.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (r.sr.m ? r.sr.pct + '%' : '–') + '</span><span class="mx ' + (r.xp ? Xp.color(r.xp / 100) : '') + '" title="XP for this tier at your level">' + (r.xp ? r.xp + '%' : '') + '</span></li>').join('') + '</ul><div class="muted small">All your maps count here, whatever Today or All says: up to 10 per tier, newest first. The app cannot see the numbers on your gear, so it goes by how your maps went. Swap your gear and it follows.</div>'
        : '<div class="muted small">Play a few maps (30 seconds or more) and each tier shows up here.</div>';
    }
    el.innerHTML = everyone.length
      ? bar + (n ? tiles : '') + (tg.line ? '<div class="mhtier">' + tg.line + '</div>' : '')
        + (view === 'tier' || rows.length ? list : '<div class="muted small">No maps today yet. Pick <b>All</b> to see the older ones.</div>')
        + '<div class="muted small mhfoot">Read from the game log while the app runs. A trip to the hideout and back through the portal counts; time in the hideout after you leave a map for good does not. <a href="#" id="mhClear">Clear history</a></div>'
      : '<div class="muted small">No maps yet. Each map you play shows up here with its time and your deaths, read from the game log.</div>';
    const c = $('#mhClear'); if (c) c.onclick = (e) => { e.preventDefault(); this.hist = []; store.set('mapHist', []); this.draw(); };
  },
  // outside a map (after the campaign), under the next step: the map you left that is not done yet (ongoing, with a Mark complete button), or the last one you finished
  drawLast() {
    this.drawStats();
    const el = $('#lastMap'); if (!el) return;
    // only in the hideout or a town: in another kind of area (a league tower, the Abyss, a Delirium or Breach instance) the last map's card was a stale card that looked like the area you just walked into
    const r = this.run, id = String(Xp.area?.id || ''), show = !!r && Campaign.flat.length && Campaign.campaignDone() && !/^Map|Endgame/i.test(id) && (!id || /hideout|town/i.test(id)) && !this.isFolded();
    el.classList.toggle('hidden', !show);
    if (!show) return;
    if (!this.folding) { el.classList.remove('folding'); el.style.maxHeight = ''; }
    const over = r.done || Date.now() - (r.left || r.beat || r.at || 0) > 3 * 3600000; // not finished, but left a long time ago: no longer ongoing
    el.classList.toggle('fav', this.isFav(r.id)); el.classList.toggle('dis', this.isDis(r.id));
    el.innerHTML = '<span class="lml' + (this.isFav(r.id) ? ' favl' : this.isDis(r.id) ? ' disl' : '') + '">' + (this.isFav(r.id) ? 'Liked' : this.isDis(r.id) ? 'Disliked' : over ? 'Last' : 'Current') + '</span><b>' + esc(r.name || 'Map') + '</b><span class="mc" title="' + (over ? 'Time in the map' : 'Time so far. It stands still while you are out, and going back in through the portal adds the time away') + '">⏱ ' + this.f(this.ms()) + '</span><span>' + esc(this.tierOf(r.level)) + '</span>'
      + (r.deaths ? '<span class="md bad">💀 ' + r.deaths + '</span>' : '')
      + '<span class="mbtns">' + this.favBtn(r.id) + this.doneChip(r) + this.btns(r, over) + '</span>';
  },
  // 👍 liked maps (the favorites of before, kept under the same name) and 👎 disliked ones: the kinds of map you rate (by the game's id for the map, the same one By map groups by). { id: name }
  favs: store.get('mapFavs', {}), dis: store.get('mapDis', {}),
  isFav(id) { return !!id && !!this.favs[id]; },
  isDis(id) { return !!id && !!this.dis[id]; },
  pos(id) { return this.isFav(id) ? 0 : this.isDis(id) ? 2 : 1; }, // liked first, disliked last
  favName(id) { const r = this.run, a = Xp.area; return (r && r.id === id && r.name) || (a && a.id === id && a.name) || (this.hist.find((h) => h.id === id && h.name) || {}).name || this.favs[id] || this.dis[id] || ''; },
  // the two thumbs: small in the lists, buttons on the map card
  starHtml(id) { if (!id) return ''; const mk = (d, on, ic, t) => '<i class="mfavx ' + d + (on ? ' on' : '') + '" data-maprate="' + d + '" data-mapid="' + esc(id) + '" title="' + t + '">' + ic + '</i>'; return mk('up', this.isFav(id), '👍', this.isFav(id) ? 'A map you like. Click to take the like off' : 'Like this map') + mk('down', this.isDis(id), '👎', this.isDis(id) ? 'A map you dislike. Click to take the dislike off' : 'Dislike this map'); },
  favBtn(id) { const mk = (d, on, ic, t) => '<button class="mhbtn mfav ' + d + (on ? ' on' : '') + '" data-maprate="' + d + '" data-mapid="' + esc(id) + '" title="' + t + '">' + ic + '</button>'; return '<span class="mrate">' + mk('up', this.isFav(id), '👍', this.isFav(id) ? 'A map you like. Click to take the like off' : 'Like this map') + mk('down', this.isDis(id), '👎', this.isDis(id) ? 'A map you dislike. Click to take the dislike off' : 'Dislike this map') + '</span>'; },
  setRate(id, dir) {
    if (!id) return;
    const mine = dir === 'up' ? this.favs : this.dis, other = dir === 'up' ? this.dis : this.favs, on = !mine[id];
    if (on) { mine[id] = this.favName(id) || 'Map'; delete other[id]; } else delete mine[id]; // a map is liked or disliked, not both
    store.set('mapFavs', this.favs); store.set('mapDis', this.dis);
    this.redrawCard(); this.drawStats();
    if (on && dir === 'up') requestAnimationFrame(() => this.favFx(id, true));
  },
  // the flourish for a like: the thumb pops in and sends out gold sparks, and a shine sweeps across the card (the shine alone when you walk into a favorite)
  favFx(id, sparks) {
    if (document.hidden || document.body.classList.contains('collapsed') || Juice.reduced()) return;
    document.querySelectorAll('[data-maprate="up"]').forEach((b) => {
      if (b.dataset.mapid !== id || !sparks) return;
      b.classList.add('fxon');
      { const s = document.createElement('span'); s.className = 'favburst'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<i style="--a:' + a + 'deg"></i>').join(''); b.appendChild(s); setTimeout(() => s.remove(), 900); }
      setTimeout(() => b.classList.remove('fxon'), 1000);
    });
    for (const c of [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')]) if (c) { c.classList.remove('fxshine'); void c.offsetWidth; c.classList.add('fxshine'); setTimeout(() => c.classList.remove('fxshine'), 1400); }
  },
  // the log's area level can be one higher than the waystone's tier suggests (the monsters are one level lower). A click on the tier on the map card shifts it by one, for this map and the next ones.
  off() { return store.get('mapLvOff', 1); }, // levels the log's area level is above the waystone's: your Tier 6 waystone logged level 71, so 1 until you say otherwise
  plain(id) { return /^Map/i.test(String(id)) && !/^Map(Uber|Unique)/i.test(String(id)); }, // the boss and unique maps have fixed levels
  adj(d) { return d && this.plain(d.id) && this.off() ? { ...d, level: d.level - this.off(), raw: d.level } : d; }, // level: for the tier; raw: what the game generated (XP uses that)
  shift() {
    const old = this.off(), now = (old + 1) % 4, by = old - now; store.set('mapLvOff', now); // 0, 1, 2, 3 levels of bonus (tablets, cleansed areas...)
    if (this.run && this.plain(this.run.id)) { this.run.level += by; this.save(); }
    this.draw(); this.drawLast(); if (Campaign.flat.length && Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur);
  },
  ask: false, // the Mark done button was clicked: Success / Failed is on offer
  // 7 seconds after a map is marked done, its card slowly folds away; the numbers stay in the line below it and in History
  folded: (() => { const r = store.get('mapRun', null); return r && r.done ? r.at + ':' + r.id : ''; })(), foldT: 0, folding: false, // a map that was already marked done when the app started has folded away long ago
  key(r) { return r ? r.at + ':' + r.id : ''; },
  isFolded() { const r = this.run; return !!r && !!r.done && !r.since && !this.ask && this.folded === this.key(r); },
  scheduleFold() { clearTimeout(this.foldT); this.folded = ''; this.folding = false; const k = this.key(this.run); this.foldT = setTimeout(() => this.fold(k), 7000); },
  fold(k) {
    const r = this.run; if (!r || this.key(r) !== k || !r.done || this.ask) return;
    const els = [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')].filter(Boolean);
    if (els.some((e) => e.matches(':hover'))) { this.foldT = setTimeout(() => this.fold(k), 3000); return; } // not while the mouse is on it
    if (!els.length) { this.folded = k; this.drawStats(); return; }
    this.folding = true; els.forEach((e) => { e.style.maxHeight = e.offsetHeight + 'px'; void e.offsetHeight; e.classList.add('folding'); });
    this.foldT = setTimeout(() => { this.folding = false; if (this.key(this.run) !== k) return; this.folded = k; this.redrawCard(); }, 1700);
  },
  doneChip(r) { return !r?.done || this.ask ? '' : r.result === 'fail' ? '<span class="mdone fail" data-mapchange title="You marked this map as failed. Click to change it.">✗ Failed ▾</span>' : r.result === 'win' ? '<span class="mdone" data-mapchange title="You marked this map as a success. Click to change it.">✓ Success ▾</span>' : '<span class="mdone" data-mapchange title="You marked this map as done. Click to say whether it was a success or a failure.">✓ Done ▾</span>'; },
  // the buttons of the map card and of the Current / Last line: Mark done (then Success / Failed / cancel)
  btns(r, over) {
    if (!r || (!r.done && over)) return '';
    if (this.ask) return '<button class="mhbtn mwin" data-mapres="win" title="You beat the map">✓ Success</button><button class="mhbtn mfail" data-mapres="fail" title="You died out, ran out of time or gave up">✗ Failed</button><button class="mhbtn" data-mapcancel title="' + (r.done ? 'Keep it as it is' : 'Not done yet') + '">×</button>';
    if (r.done) return '';
    return '<button class="mhbtn mdonebtn" data-mapdone title="Stops the clock and saves this map in your history as done">Mark ✓</button>';
  },
  // a click on the ✓ / ✗ of a map in the list: success becomes failed and the other way round
  flip(key) {
    const i = key.indexOf(':'), at = +key.slice(0, i), id = key.slice(i + 1), r = this.run, h = this.hist.find((x) => x.at === at && x.id === id), to = (h?.result || r?.result) === 'win' ? 'fail' : 'win';
    if (h) { h.result = to; store.set('mapHist', this.hist); }
    if (r && r.at === at && r.id === id) { r.result = to; this.save(); }
    this.redrawCard();
  },
  // leave a run out of the numbers (or count it again): it stays in the history
  exclude(key) {
    const i = key.indexOf(':'), at = +key.slice(0, i), id = key.slice(i + 1), r = this.run, h = this.hist.find((x) => x.at === at && x.id === id), to = !(h ? h.ex : r?.ex);
    if (h) { h.ex = to; store.set('mapHist', this.hist); }
    if (r && r.at === at && r.id === id) { r.ex = to; this.save(); }
    this.redrawCard();
  },
  redrawCard() { this.draw(); this.drawLast(); if (Campaign.flat.length && Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); },
  // mark as complete: the clock stops, the run goes into the history now (so the averages use it) and stays as it is, even if you go back in
  complete(result) {
    const r = this.run; if (!r) return;
    r.result = result === 'fail' ? 'fail' : 'win'; this.ask = false;
    if (r.done) { const h = this.hist.find((x) => x.at === r.at && x.id === r.id); if (h) { h.result = r.result; store.set('mapHist', this.hist); } this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r)); return; } // already done: only the choice changes
    if (r.since) { r.spent += Math.max(0, Date.now() - r.since); r.since = 0; }
    r.left = 0; r.done = true; this.archive(r); if (this.hist[0] && this.hist[0].at === r.at && this.hist[0].id === r.id) r.arch = true;
    this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r));
  },
  // the reward for marking a map done: a banner across the card says how it went, with a burst of confetti for a success
  // (a new best time and a death-free run get their own words), or a quiet red shake for a failure
  doneFx(r) {
    if (!r || document.hidden || document.body.classList.contains('collapsed') || Juice.reduced()) return;
    const win = r.result !== 'fail', t = this.f(r.spent);
    const earlier = this.hist.filter((x) => x.id === r.id && x.at !== r.at && x.spent >= 30000 && !x.ex), best = earlier.length ? Math.min(...earlier.map((x) => x.spent)) : 0;
    const text = !win ? '✗ Map failed · ' + t : best && r.spent >= 30000 && r.spent < best ? '★ New best time · ' + t : r.spent >= 30000 && !r.deaths ? '✓ Flawless · ' + t : '✓ Map complete · ' + t;
    const gold = win && /^★/.test(text);
    for (const c of [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')]) {
      if (!c) continue;
      c.querySelectorAll('.mbanner, .mconf').forEach((x) => x.remove());
      c.classList.remove('fxwin', 'fxfail'); void c.offsetWidth; c.classList.add(win ? 'fxwin' : 'fxfail');
      const b = document.createElement('span'); b.className = 'mbanner' + (win ? '' : ' bad') + (gold ? ' gold' : ''); b.textContent = text; b.setAttribute('aria-hidden', 'true'); c.appendChild(b);
      let conf = null;
      if (win) {
        conf = document.createElement('span'); conf.className = 'mconf'; conf.setAttribute('aria-hidden', 'true');
        const cols = gold ? ['#ffd966', '#fff3c4', '#ffb347', '#ffe9a0'] : ['#9af09a', '#ffd966', '#fff3c4', '#7fe0f5', '#6cbf6a'];
        conf.innerHTML = Array.from({ length: gold ? 26 : 18 }, (_, i) => { const a = (Math.random() < 0.5 ? -38 : 142) + Math.random() * 76, d = 60 + Math.random() * 130; return '<i style="--a:' + a.toFixed(0) + 'deg;--d:' + d.toFixed(0) + 'px;--c:' + cols[i % cols.length] + ';--s:' + (4 + Math.random() * 5).toFixed(1) + 'px;--t:' + (Math.random() * 0.18).toFixed(2) + 's"></i>'; }).join('');
        c.appendChild(conf);
      }
      setTimeout(() => { c.classList.remove('fxwin', 'fxfail'); b.remove(); if (conf) conf.remove(); }, 2300);
    }
  },
  onDeath() { if (this.run?.since) { this.run.deaths++; this.save(); this.draw(); } },
  n: 0,
  save() { store.set('mapRun', this.run); },
  ms() { const r = this.run; return r ? r.spent + (r.since ? Date.now() - r.since : 0) : 0; },
  fmt() { const s = Math.floor(this.ms() / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); },
  tick() { const r = this.run; if (r?.since) { r.beat = Date.now(); if (++this.n % 5 === 0) { this.save(); this.drawStats(); } else if (this.statsOpen && Date.now() - r.since >= 10000) this.drawStats(); } const e = $('#mapClock'); if (e) { e.textContent = '⏱ ' + this.fmt(); e.className = 'mclock ' + this.paceClass(r?.id); } const l = $('.mhlive'); if (l) l.textContent = this.fmt(); }
};
peers.MapRun = MapRun;
// one time: the maps saved before this with level 71 or more were saved with the log's level; take the usual extra level off them (a level 71 map was a Tier 6 waystone)
if (!store.get('mapLvFix', false)) {
  const fix = (h) => { if (h && MapRun.plain(h.id) && h.level >= 71) h.level -= 1; };
  MapRun.hist.forEach(fix); fix(MapRun.run); store.set('mapHist', MapRun.hist); MapRun.save(); store.set('mapLvFix', true);
}
setInterval(() => MapRun.tick(), 1000);
// the Mapping tab draws when you open it (and then every second with the map clock)
$('#tabs [data-tab="mapping"]').addEventListener('click', () => MapRun.draw());
$('#tmMaps').addEventListener('click', (e) => { const b = e.target.closest?.('#mhRange [data-r]'), v = e.target.closest?.('#mhView [data-v]'); if (b) { store.set('mapRange', b.dataset.r); MapRun.draw(); } if (v) { store.set('mhView', v.dataset.v); MapRun.draw(); } });
document.addEventListener('click', (e) => { const fv = e.target.closest?.('[data-maprate]'); if (fv) { e.stopPropagation(); MapRun.setRate(fv.dataset.mapid, fv.dataset.maprate); return; } if (e.target.closest?.('[data-tierfix]')) MapRun.shift(); const fl = e.target.closest?.('[data-flip]'); if (fl) { MapRun.flip(fl.dataset.flip); return; } const xl = e.target.closest?.('[data-excl]'); if (xl) { MapRun.exclude(xl.dataset.excl); return; } const b = e.target.closest?.('[data-mapdone],[data-mapchange],[data-mapres],[data-mapcancel]'); if (!b) return; e.stopPropagation(); if ('mapdone' in b.dataset || 'mapchange' in b.dataset) { MapRun.ask = true; MapRun.redrawCard(); } else if ('mapcancel' in b.dataset) { MapRun.ask = false; MapRun.redrawCard(); } else MapRun.complete(b.dataset.mapres); });
// "History" in the map card: the full window, on the Mapping tab
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-maphist]')) return;
  openInFull(() => $('#tabs [data-tab="mapping"]').click());
});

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

// ═════════════════════════════════════════════════════════════════════════
// CHARACTER — the page about the character you play: who, where you are in the route, the build from the game's build planner, preferences
// ═════════════════════════════════════════════════════════════════════════
const CharPage = {
  data: null, got: 0, busy: false, sig: '', tab: store.get('charTab', 'chars'), open: { cpGear: true, cpSkills: true },
  ICON: {
    pin: 'M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
    go: 'M5 12h14M13 6l6 6-6 6',
    out: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    dl: 'M12 4v10M7.500 10l4.500 4.500L16.500 10M5 19h14',
  },
  svg: (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>',
  init() {
    const el = $('#character');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'campaign' || a === 'settings' || a === 'mapping') $('#tabs [data-tab="' + a + '"]').click();
      else if (a === 'switch') Chars.switchTo(b.dataset.name);
      else if (a === 'newchar') Chars.newCharacter();
      else if (a === 'ctab') { this.tab = b.dataset.t; store.set('charTab', this.tab); this.draw(); el.scrollTop = 0; }
      else if (a === 'wset') { this.set = +b.dataset.n; this.draw(); }
      else if (a === 'importbuild') this.importBuild({ download: b.dataset.dl });
      else if (a === 'addbuild') { this.impOpen = true; this.pollDl(true); this.draw(); }
      else if (a === 'closeimp') { this.impOpen = false; this.draw(); }
      else if (a === 'pickbuild') this.importBuild();
      else if (a === 'open') window.api.open(b.dataset.url);
      else if (a === 'usebuild' || a === 'gamebuild') {
        const mine = store.get('homeBuild', {}); if (a === 'usebuild') mine[Chars.active] = b.dataset.file; else delete mine[Chars.active];
        store.set('homeBuild', mine); this.draw();
      }
    });
    // a build file just downloaded (from Mobalytics, say): offer it at once
    window.api.onBuildFound && window.api.onBuildFound((b) => { this.load(); toast('Build file downloaded: “' + b.name + '”', 15000, { label: 'Add to my builds', fn: () => this.importBuild({ download: b.file }) }); });
    // a file dropped anywhere else must not make the window open it
    addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());
    // drop a build file anywhere on the page to import it
    let depth = 0; const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    el.addEventListener('dragenter', (e) => { if (hasFile(e)) { depth++; el.classList.add('dropping'); } });
    el.addEventListener('dragleave', (e) => { if (hasFile(e) && --depth <= 0) { depth = 0; el.classList.remove('dropping'); } });
    el.addEventListener('dragover', (e) => { if (hasFile(e)) e.preventDefault(); });
    el.addEventListener('drop', async (e) => {
      if (!hasFile(e)) return; e.preventDefault(); depth = 0; el.classList.remove('dropping');
      for (const f of [...e.dataTransfer.files].slice(0, 5)) { if (f.size > 2e6) { toast('“' + f.name + '” is too big for a build file.', 4000); continue; } await this.importBuild({ name: f.name, text: await f.text() }); }
    });
    el.addEventListener('change', (e) => {
      if (e.target.dataset.act === 'buildsel') {
        const mine = store.get('homeBuild', {}), v = e.target.value; if (v === '__game') delete mine[Chars.active]; else mine[Chars.active] = v;
        store.set('homeBuild', mine); this.draw(); return;
      }
    });
    // point at an item: its name and the stats the build lists for it, in a small card by it
    const tip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cpFloat', className: 'hidden' }));
    el.addEventListener('mouseover', (e) => {
      const t = e.target.closest?.('[data-tip]'), x = t && this.tips[+t.dataset.tip]; if (!x) { tip.classList.add('hidden'); return; }
      tip.innerHTML = '<small>' + esc(x.label) + '</small><b>' + esc(x.name || 'Nothing listed for this slot') + '</b>' + (x.from > 1 || x.req ? '<div class="lvl">' + (x.from > 1 && x.from === x.req ? 'Wear it from level ' + x.from + ' (the level it needs)' : (x.from > 1 ? 'The build wears it from level ' + x.from : '') + (x.from > 1 && x.req ? ' · ' : '') + (x.req ? 'needs level ' + x.req : '')) + '</div>' : '') + (x.mods.length ? '<ul>' + x.mods.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>' : '');
      tip.classList.remove('hidden');
      const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (r.bottom + h + 6 > innerHeight ? Math.max(4, r.top - h - 6) : r.bottom + 6) + 'px';
    });
    el.addEventListener('mouseleave', () => tip.classList.add('hidden'));
    el.addEventListener('scroll', () => tip.classList.add('hidden'), true);
    el.addEventListener('toggle', (e) => { if (e.target.id) this.open[e.target.id] = e.target.open; }, true);
    setInterval(() => { if ($('#tab-character').classList.contains('on')) { this.pollDl(); this.draw(); } }, 2000);
    this.draw();
  },
  // build files waiting in the Downloads folder that are not in the planner yet, each with an Add button
  dlList(d) { const have = (x) => d.builds.some((b) => b.name === x.name && b.asc === x.asc); return (this.dl || []).filter((x) => !have(x)); },
  dlRows(list) { return list.map((x) => '<div class="cp-frow"><span><b>' + esc(x.name) + '</b><small>' + esc(this.className(x.asc)) + ' · ' + new Date(x.time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</small></span><button class="cp-btn main" data-act="importbuild" data-dl="' + esc(x.file) + '">Add</button></div>').join(''); },
  foundHtml(d) { const list = this.dlList(d); return list.length ? '<div class="cp-found"><div class="cp-fl">Found in your Downloads</div>' + this.dlRows(list) + '</div>' : ''; },
  // the way to add a build: get the file from a guide, it turns up here by itself (the file picker is the last resort)
  importPanel(d, title, closable) {
    this.panel = true;
    const list = this.dlList(d), cls = Builds.mine(), ent = cls && Builds.CLASSES.find((c) => c[0] === cls); // the guides for your class, when the game log has named it
    const url = MOBA + (ent ? ent[2] : ''), label = ent ? 'Mobalytics: ' + ent[0] + ' builds' : 'Open Mobalytics builds';
    return '<div class="cp-imp">' + (closable ? '<button class="cp-x" data-act="closeimp" aria-label="Close" title="Close">✕</button>' : '') + '<b class="cp-it">' + title + '</b>'
      + '<ol class="cp-steps"><li><span>Open a build guide and press <b>Download Build File</b> (on Mobalytics it is under “Build Planner Export”).</span><button class="cp-btn" data-act="open" data-url="' + esc(url) + '" title="Opens in your browser">' + label + ' ' + this.svg(this.ICON.out) + '</button></li>'
      + '<li><span>The file turns up here by itself. Press <b>Add</b>.</span></li></ol>'
      + (list.length ? '<div class="cp-found"><div class="cp-fl">Found in your Downloads</div>' + this.dlRows(list) + '</div>' : '<div class="cp-wait"><i></i>Waiting for a download…</div>')
      + '<div class="cp-alt">Have the file somewhere else? <button class="cp-link" data-act="pickbuild">Choose a file…</button> or drop it on this page.</div></div>';
  },
  // look in Downloads again (only while the add panel is on screen), and redraw when something new arrived
  async pollDl(force) {
    if (this.polling || !window.api.buildDownloads || !(force || this.panel)) return;
    this.polling = true;
    try { const l = (await window.api.buildDownloads()) || []; if (JSON.stringify(l) !== JSON.stringify(this.dl)) { this.dl = l; this.draw(); } } catch {}
    this.polling = false;
  },
  // bring a build file into the game's BuildPlanner folder (a file you pick, or one dropped on the page) and use it for this character
  async importBuild(given) {
    const r = await window.api.buildImport(given);
    if (!r || r.canceled) return;
    if (!r.ok) { toast(r.error || 'The build could not be imported.', 6000); return; }
    this.impOpen = false;
    if (Chars.active) { const mine = store.get('homeBuild', {}); mine[Chars.active] = r.file; store.set('homeBuild', mine); }
    await this.load();
    toast(r.existed ? '“' + r.name + '” was already in the build planner' + (Chars.active ? '; it is now picked for ' + Chars.active + '.' : '.') : 'Imported “' + r.name + '”' + (Chars.active ? ' and picked it for ' + Chars.active + '.' : '.') + ' The game shows it in its build planner too.', 5000);
  },
  // the build planner's files change rarely: look again at most every 20 seconds
  async load() {
    this.busy = true;
    try { this.data = window.api.builds ? await window.api.builds() : { builds: [], active: [] }; } catch { this.data = { builds: [], active: [] }; }
    try { this.dl = (window.api.buildDownloads && await window.api.buildDownloads()) || []; } catch { this.dl = []; }
    this.got = Date.now(); this.busy = false; this.draw();
  },
  // what the build says to wear at your level: the newest entry of each slot whose level range holds it
  gearFor(b, lv) {
    const by = new Map();
    for (const g of b.gear) if (g.item && (!lv || (g.from <= lv && lv <= g.to)) && (!by.has(g.slot) || g.from > by.get(g.slot).from)) by.set(g.slot, g);
    return [...by.values()];
  },
  // "Body Armour 1" -> "Body Armour" when there is no second one
  slotNames(gear) {
    const base = (s) => String(s).replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ');
    const n = {}; gear.forEach((g) => { const k = base(g.slot).replace(/ \d+$/, ''); n[k] = (n[k] || 0) + 1; });
    return gear.map((g) => { const k = base(g.slot).replace(/ \d+$/, ''); return n[k] > 1 ? base(g.slot) : k; });
  },
  // the gear as the game's equipment screen shows it: weapons at the sides, helm / body armour / belt down the middle,
  // rings and amulet beside the body, gloves and boots below. Slots the build has nothing for stay as empty frames.
  AREA: { w1: '1 / 1 / 5 / 3', w2: '1 / 7 / 5 / 9', helm: '1 / 4 / 3 / 6', body: '3 / 4 / 6 / 6', belt: '6 / 4 / 7 / 6', ring1: '4 / 3 / 5 / 4', amulet: '3 / 6 / 4 / 7', ring2: '4 / 6 / 5 / 7', gloves: '5 / 2 / 7 / 4', boots: '5 / 6 / 7 / 8' },
  LAYOUT_NAME: { w1: 'Weapon', w2: 'Off hand', helm: 'Helm', body: 'Body armour', belt: 'Belt', ring1: 'Ring', ring2: 'Ring', amulet: 'Amulet', gloves: 'Gloves', boots: 'Boots' },
  gearHtml(gear, names, lv) {
    const slot = {}, rest = []; this.tips = [];
    const tipOf = (label, g) => { this.tips.push({ label, name: g ? g.item : '', mods: g ? g.mods || [] : [], from: g ? g.from : 0, req: g ? g.req : 0 }); return this.tips.length - 1; };
    // weapon sets: Weapon1 + Offhand1 are set I, Weapon2 + Offhand2 set II, Weapon3 + Offhand3 set III
    const sets = new Set(gear.map((g) => (String(g.slot).toLowerCase().match(/^(?:weapon|offhand)(\d)$/) || [])[1]).filter(Boolean).map(Number));
    const list = [...sets].sort(), now = sets.has(this.set) ? this.set : list[0];
    gear.forEach((g, i) => {
      const k = String(g.slot).toLowerCase(), e = { g, label: names[i] }, ws = k.match(/^(weapon|offhand)(\d)$/);
      if (ws) { if (+ws[2] === now) slot[ws[1] === 'weapon' ? 'w1' : 'w2'] = e; return; }
      const key = /^mainhand/.test(k) ? 'w1' : /^helm/.test(k) ? 'helm' : /^body/.test(k) ? 'body' : /^gloves/.test(k) ? 'gloves' : /^boots/.test(k) ? 'boots'
        : /^belt/.test(k) ? 'belt' : /^amulet/.test(k) ? 'amulet' : /^ring1$/.test(k) ? 'ring1' : /^ring2$/.test(k) ? 'ring2' : '';
      if (key && !slot[key]) slot[key] = e; else rest.push(e);
    });
    const ROMAN = ['', 'I', 'II', 'III', 'IV'];
    const tabs = list.length > 1 ? '<div class="cp-sets" role="tablist" aria-label="Weapon set"><span>Weapon set</span>' + list.map((n) => '<button role="tab" aria-selected="' + (n === now) + '" class="' + (n === now ? 'on' : '') + '" data-act="wset" data-n="' + n + '">' + (ROMAN[n] || n) + '</button>').join('') + '</div>' : '';
    const tile = (e, cls, area) => {
      const big = !/^(ring1|ring2|amulet)$/.test(area), name = e ? e.g.item : '';
      return '<div class="cp-eq ' + area + (e ? '' : ' empty') + '" style="grid-area:' + this.AREA[area] + '" ' + 'data-tip="' + (e ? tipOf(e.label, e.g) : tipOf(this.LAYOUT_NAME[area], null)) + '"' + '>'
        + '<span class="cp-ph">' + this.slotIcon(e ? e.label : this.LAYOUT_NAME[area], name) + '</span>'
        + (e && e.g.art ? '<img src="' + esc(iconUrl(e.g.art)) + '" alt="" loading="lazy">' : '')
        + (e && big ? '<em>' + esc(name) + '</em>' : '') + (e && e.g.from > 1 ? '<i class="cp-lv" title="The build wears this from level ' + e.g.from + '">' + e.g.from + '</i>' : '') + '</div>';
    };
    const main = Object.keys(this.AREA).map((a) => tile(slot[a], '', a)).join('');
    const more = rest.length ? '<div class="cp-eqx">' + rest.map((e) => '<div class="cp-eq small" data-tip="' + tipOf(e.label, e.g) + '"><span class="cp-ph">' + this.slotIcon(e.label, e.g.item) + '</span>' + (e.g.art ? '<img src="' + esc(iconUrl(e.g.art)) + '" alt="" loading="lazy">' : '') + '</div>').join('') + '</div>' : '';
    return '<details id="cpGear"' + (this.open.cpGear ? ' open' : '') + '><summary>Recommended gear <small>' + (lv ? 'for level ' + lv : '') + '</small></summary>' + tabs + '<div class="cp-equip">' + main + '</div>' + more + '</details>';
  },
  // the build's skills, each with the support gems it is set up with (the ones that hold at your level, like the gear)
  skillsHtml(b, lv) {
    const list = (b.skills || []).filter((s) => !lv || (s.from <= lv && lv <= s.to));
    if (!list.length) return '';
    const gem = (g, cls) => '<span class="cp-gem ' + cls + '">' + (g.art ? '<img src="' + esc(iconUrl(g.art)) + '" alt="" loading="lazy">' : '') + '</span>';
    const rows = list.map((s) => '<li class="cp-sk"><div class="cp-skm">' + gem(s, 'big') + '<b>' + esc(s.name) + '</b></div>'
      + (s.supports.length ? '<div class="cp-sups">' + s.supports.map((g) => '<span class="cp-sup">' + gem(g, '') + esc(g.name) + '</span>').join('') + '</div>' : '') + '</li>').join('');
    return '<details id="cpSkills"' + (this.open.cpSkills ? ' open' : '') + '><summary>Skills and support gems <small>' + (lv ? 'for level ' + lv : '') + '</small></summary><ul class="cp-sklist">' + rows + '</ul></details>';
  },
  // a small picture for each slot (the game's item art is not on this computer), chosen from the slot's name or the item
  SLOT_ICON: {
    weapon: 'M6 18L18 6M15 4h5v5M5 15l4 4M3 21l3-3',
    shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
    helm: 'M5 15a7 7 0 0114 0v4H5zM5 15h14M10 15v4M14 15v4',
    body: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-2 3-4 3S9 6 8 4z',
    gloves: 'M7 21v-5L5 10V6l2 3V4h2v5V3h2v6V4h2v6l3-2 1 3-3 8v3z',
    boots: 'M9 3h6v9l5 3v4H5v-4l4-2z',
    amulet: 'M6 4c0 6 3 9 6 9s6-3 6-9M12 13v2M12 15l-2.5 3L12 21l2.5-3z',
    belt: 'M3 9h18v6H3zM10 9v6h4V9',
    ring: 'M12 9a5 5 0 100 10 5 5 0 000-10zM9.5 8L12 4l2.5 4',
    other: 'M5 5h14v14H5z',
  },
  slotIcon(label, item) {
    const l = String(label).toLowerCase(), t = /shield|buckler|focus|quiver/i.test(item) ? 'shield'
      : /weapon|hand|sword|bow|staff|wand|sceptre|spear|mace|axe/.test(l) ? 'weapon' : /helm|head|hat/.test(l) ? 'helm' : /body|chest|armour|armor/.test(l) ? 'body'
      : /glove/.test(l) ? 'gloves' : /boot/.test(l) ? 'boots' : /amulet|neck/.test(l) ? 'amulet' : /belt/.test(l) ? 'belt' : /ring/.test(l) ? 'ring' : /shield|off/.test(l) ? 'shield' : 'other';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + this.SLOT_ICON[t] + '"/></svg>';
  },
  className: (a) => String(a).replace(/\d+$/, ''),
  // the class symbol from the Guides tab; the first letter of the name when the class is not known
  badge(cls, name) {
    const c = String(cls || '').toLowerCase();
    const hit = Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c));
    return hit ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + hit[3] + '"/></svg>' : '<b>' + esc(String(name || '?').charAt(0).toUpperCase()) + '</b>';
  },
  // ── statistics: what the map history knows about you, the things you have earned, and what is worth doing next
  // m:ss, or "2h 10m" for a long time
  long(ms) { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : Math.max(1, m) + 'm'; },
  numbers() {
    const MR = MapRun, H = MR.hist.filter((h) => !h.ex && (h.spent >= 30000 || h.done)); // newest first; barely-entered maps do not count
    const n = H.length, ok = H.filter((h) => h.done && h.result !== 'fail'), fin = H.filter((h) => h.done).length, sr = MR.rate(H);
    const time = H.reduce((a, h) => a + h.spent, 0), dead = H.reduce((a, h) => a + (h.deaths || 0), 0);
    const flawless = H.filter((h) => h.result === 'win' && !h.deaths).length;
    const res = H.filter((h) => h.result === 'win' || h.result === 'fail');
    let streak = 0; for (const h of res) { if (h.result === 'win') streak++; else break; }
    let best = 0, run = 0; for (const h of res.slice().reverse()) { run = h.result === 'win' ? run + 1 : 0; best = Math.max(best, run); }
    const timed = H.filter((h) => h.spent >= 30000 && h.result !== 'fail');
    const pick = (a, f) => a.reduce((x, h) => (x === null || f(h, x) ? h : x), null);
    const fastest = pick(timed, (h, x) => h.spent < x.spent), longest = pick(timed, (h, x) => h.spent > x.spent), hardest = pick(H.filter((h) => h.deaths > 0), (h, x) => h.deaths > x.deaths || (h.deaths === x.deaths && h.spent > x.spent));
    const by = {}; H.forEach((h) => { const g = (by[h.id] ||= { id: h.id, name: h.name || 'Map', n: 0, best: Infinity, w: 0, m: 0 }); if (h.name) g.name = h.name; g.n++; if (h.spent >= 30000 && h.result !== 'fail') g.best = Math.min(g.best, h.spent); if (h.result === 'win') { g.w++; g.m++; } else if (h.result === 'fail') g.m++; });
    const most = Object.values(by).sort((a, b) => b.n - a.n)[0] || null;
    const days = {}; H.forEach((h) => { const k = new Date(h.at).toDateString(); days[k] = (days[k] || 0) + 1; });
    const today = days[new Date().toDateString()] || 0, bestDay = Math.max(0, ...Object.values(days));
    const topTier = Math.max(0, ...ok.filter((h) => h.level >= 65 && h.level <= 80).map((h) => h.level - 64));
    const favs = Object.entries(MR.favs).map(([id, name]) => ({ id, name: (by[id] && by[id].name) || name, n: by[id] ? by[id].n : 0, best: by[id] ? by[id].best : Infinity, w: by[id] ? by[id].w : 0, m: by[id] ? by[id].m : 0 }));
    return { n, fin, sr, time, dead, flawless, streak, best, fastest, longest, hardest, most, today, bestDay, topTier, favs, ups: H.reduce((a, h) => a + (h.ups || 0), 0) };
  },
  // the things to earn: each kind has levels, in order. cur is where you are on that kind of thing.
  achievements(S) {
    const kinds = [
      { k: 'Maps', ic: 'map', cur: S.n, show: (v) => v, steps: [[1, 'First Steps', 'Play your first map'], [10, 'Waystone Walker', 'Play 10 maps'], [25, 'Cartographer', 'Play 25 maps'], [50, 'Pathfinder', 'Play 50 maps'], [100, 'Centurion', 'Play 100 maps'], [250, 'Atlas Master', 'Play 250 maps']], left: (d) => d + (d === 1 ? ' map' : ' maps') },
      { k: 'Flawless', ic: 'shield', cur: S.flawless, show: (v) => v, steps: [[1, 'Flawless', 'Win a map without dying'], [5, 'Untouchable', 'Win 5 maps without dying'], [15, 'Ghost', 'Win 15 maps without dying'], [40, 'Immortal', 'Win 40 maps without dying']], left: (d) => d + (d === 1 ? ' flawless win' : ' flawless wins') },
      { k: 'Streak', ic: 'flame', cur: S.best, show: (v) => v, steps: [[3, 'On a Roll', 'Win 3 maps in a row'], [5, 'Hot Streak', 'Win 5 maps in a row'], [10, 'Unstoppable', 'Win 10 maps in a row'], [20, 'Legend', 'Win 20 maps in a row']], left: (d) => d + (d === 1 ? ' more win' : ' more wins') + ' in a row' },
      { k: 'Tier', ic: 'mountain', cur: S.topTier, show: (v) => (v ? 'T' + v : '–'), steps: [[5, 'Rising', 'Clear a tier 5 map'], [10, 'High Tier', 'Clear a tier 10 map'], [15, 'Apex', 'Clear a tier 15 map'], [16, 'Summit', 'Clear a tier 16 map']], tag: (v) => 'T' + v, left: (d, need) => 'a clear at T' + need },
      { k: 'Favorites', ic: 'star', cur: S.favs.length, show: (v) => v, steps: [[1, 'Favorite Pick', 'Like a map'], [3, 'Connoisseur', 'Like 3 maps'], [6, 'Curator', 'Like 6 maps']], left: (d) => d + (d === 1 ? ' more like' : ' more likes') },
      { k: 'Time', ic: 'hourglass', cur: S.time / 3600000, show: (v) => this.long(v * 3600000), steps: [[1, 'Hour of Power', 'Spend 1 hour in maps'], [5, 'Marathon', 'Spend 5 hours in maps'], [20, 'Dedicated', 'Spend 20 hours in maps'], [50, 'No Life', 'Spend 50 hours in maps']], tag: (v) => v + 'h', left: (d) => this.long(d * 3600000) + ' more' },
    ];
    let got = 0, total = 0; const next = [], shelf = [];
    for (const [ci, kd] of kinds.entries()) {
      let first = true; const row = [];
      for (const [i, [need, name, desc]] of kd.steps.entries()) {
        total++; const g = kd.cur >= need, isNext = !g && first;
        if (g) got++; else if (first) { first = false; next.push({ name, desc, cur: kd.cur, need, p: kd.cur / need, kd }); }
        row.push({ ci, ic: kd.ic, lv: Math.round((i * 5) / Math.max(1, kd.steps.length - 1)), need, name, desc, got: g, next: isNext, p: Math.min(1, kd.cur / need), tag: kd.tag ? kd.tag(need) : String(need) });
      }
      shelf.push({ k: kd.k, row });
    }
    next.sort((a, b) => b.p - a.p);
    // your rank: the highest title for the number of maps you have played, and how far it is to the next one
    const mk = kinds[0].steps, earned = mk.filter(([need]) => S.n >= need), nx = mk.find(([need]) => S.n < need), last = earned[earned.length - 1], prev = last ? last[0] : 0;
    const rank = { name: last ? last[1] : 'Newcomer', next: nx ? nx[1] : '', left: nx ? nx[0] - S.n : 0, p: nx ? (S.n - prev) / (nx[0] - prev) : 1 };
    return { got, next: next.slice(0, 3), total, shelf, rank };
  },
  // each picture is a path in a 24 × 24 box, drawn as a line
  HOF: {
    trophy: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 20h8',
    map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    check: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l3 3 5-6',
    clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
    skull: 'M12 3a8 8 0 00-5 14v3h10v-3a8 8 0 00-5-14zM9.5 12h.01M14.5 12h.01M10 17v3M14 17v3',
    shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2.200 2.200L15 10',
    bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
    hourglass: 'M7 3h10M7 21h10M8 3c0 5 4 5 4 9s-4 4-4 9M16 3c0 5-4 5-4 9s4 4 4 9',
    star: 'M12 3.500l2.700 5.600 6.100.8-4.500 4.300 1.100 6.100L12 17.300l-5.400 3 1.100-6.100L3.200 9.900l6.100-.8z',
    mountain: 'M3 20l6-11 4 6 3-4 5 9z',
    flame: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  },
  ico: (n) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CharPage.HOF[n] + '"/></svg>',
  // six badge shapes (in a 48 × 52 box) from the simplest to the grandest, and the metal each is made of
  BADGE: [
    'M24 4a20 20 0 1 0 .01 0z',
    'M24 3l18 10.500v24L24 48 6 37.500v-24z',
    'M7 8h34v18c0 11-8 18-17 22-9-4-17-11-17-22z',
    'M7 13l6-8 5 6 6-9 6 9 5-6 6 8v14c0 11-8 17-17 21-9-4-17-10-17-21z',
    'M24 2l19 14-7 30H12L5 16z',
    'M24 1l4.500 14L41 7l-5.500 13.500L49 26l-13.500 5.500L41 45l-12.500-8L24 51l-4.500-14L7 45l5.500-13.500L-1 26l13.500-5.500L7 7l12.500 8z',
  ],
  // one colour for each kind of trophy (Maps gold, Flawless steel, Streak ember, Tier sapphire, Favorites ruby, Time amethyst): the shape says how far you got
  BADGE_METAL: [['#ffe9a0', '#b27a1c'], ['#f1f4f8', '#7c8594'], ['#ffc27a', '#c4491a'], ['#9fdcff', '#2a64ad'], ['#ffa3b3', '#a42846'], ['#e3c4ff', '#6a3aa8']],
  // the gradients are drawn once for all the badges
  badgeDefs() { return '<svg class="bd-defs" width="0" height="0" aria-hidden="true"><defs>' + this.BADGE_METAL.map((m, i) => '<linearGradient id="bdm' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + m[0] + '"/><stop offset="1" stop-color="' + m[1] + '"/></linearGradient>').join('') + '</defs></svg>'; },
  trophy(m) {
    const shape = this.BADGE[m.lv], st = m.got ? 'got' : m.next ? 'next' : 'lock';
    return '<svg class="bd lv' + m.lv + ' cat' + m.ci + ' ' + st + '" viewBox="-2 0 52 52" aria-hidden="true"><path class="f" d="' + shape + '"' + (m.got ? ' fill="url(#bdm' + m.ci + ')"' : '') + '/>'
      + '<path class="in" d="' + shape + '" transform="translate(24 26) scale(.78) translate(-24 -26)"/>'
      + '<g class="ic" transform="translate(12 14)"><path d="' + this.HOF[m.ic] + '"/></g></svg>';
  },
  statsHtml() {
    const S = this.numbers(), A = this.achievements(S), f = (ms) => MapRun.f(ms), r1 = (v) => Math.round(v * 10) / 10, R = A.rank;
    // what to do next: the streak, then the day, then the goal that is nearest
    const nudge = [];
    if (!S.n) nudge.push('Enter your first map: your numbers, records and trophies start here.');
    else {
      if (S.streak >= 2) nudge.push('<b>' + S.streak + ' wins in a row.</b> Keep it going!');
      if (S.today && S.bestDay > S.today) nudge.push('<b>' + (S.bestDay - S.today) + ' more map' + (S.bestDay - S.today === 1 ? '' : 's') + '</b> to match your best day (' + S.bestDay + ').');
      else if (S.today > 1 && S.today === S.bestDay) nudge.push('<b>Your best day so far: ' + S.today + ' maps.</b> One more and it grows!');
      const n0 = A.next[0]; if (n0) nudge.push('<b>' + n0.kd.left(Math.ceil(n0.need - n0.cur), n0.need) + '</b> to ' + esc(n0.name) + '.');
    }
    const ring = '<div class="cp-ring" role="img" aria-label="' + Math.round(R.p * 100) + ' percent of the way to ' + esc(R.next) + '" title="' + (R.next ? R.left + ' more map' + (R.left === 1 ? '' : 's') + ' to ' + esc(R.next) : 'Top rank') + '"><svg viewBox="0 0 50 50"><circle class="t" cx="25" cy="25" r="20"/><circle class="v" cx="25" cy="25" r="20" stroke-dasharray="' + (R.p * 125.7).toFixed(1) + ' 125.7"/></svg><b>' + (R.next ? Math.round(R.p * 100) + '%' : '★') + '</b></div>';
    const banner = '<div class="cp-rank"><span class="cp-rk">' + this.ico('trophy') + '</span><div class="cp-rkt"><small>Your rank</small><b>' + esc(R.name) + '</b>' + nudge.slice(0, 2).map((x) => '<p>' + x + '</p>').join('') + '</div>' + ring + '</div>';
    const tile = (cls, icon, label, val, sub, tip) => '<div class="cp-t ' + cls + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + this.ico(icon) + '<small>' + label + '</small><b>' + val + '</b><span>' + (sub || '&nbsp;') + '</span></div>';
    const tiles = '<div class="cp-tiles">'
      + tile('', 'map', 'Maps', S.n, S.today ? S.today + ' today' : '')
      + tile('', 'check', 'Finished', S.fin, S.sr.m ? S.sr.w + ' won · ' + (S.sr.m - S.sr.w) + ' lost' : 'marked done', 'Maps you marked as done (Success or Failed)')
      + tile(S.sr.m ? (S.sr.pct >= 75 ? 'good' : S.sr.pct >= 50 ? 'warn' : 'bad') : '', 'shield', 'Success', S.sr.m ? S.sr.pct + '%' : '–', S.sr.m ? 'of ' + S.sr.m + ' marked' : 'mark a map', 'Maps you marked Success, out of the ones you marked Success or Failed')
      + tile('', 'clock', 'Time', S.n ? this.long(S.time) : '–', S.n ? 'avg ' + f(S.time / S.n) : '')
      + tile('', 'skull', 'Deaths', S.dead, S.n ? r1(S.dead / S.n) + ' a map' : '')
      + tile('', 'star', 'Flawless', S.flawless, 'won, no deaths', 'Maps you won without dying')
      + '</div>';
    const goals = A.next.length ? '<div class="cp-sub2">Next goals</div><ul class="cp-goals">' + A.next.map((g) => '<li title="' + esc(g.desc) + '"><span><b>' + esc(g.name) + '</b><small>' + esc(g.desc) + '</small></span><em>' + g.kd.show(Math.floor(g.cur * 10) / 10) + ' / ' + g.kd.show(g.need) + '</em><div class="cp-bar"><i style="width:' + Math.round(g.p * 100) + '%"></i></div></li>').join('') + '</ul>' : '';
    const nm = (h) => esc(h.name || 'Map') + (h.level ? ' <small>' + esc(MapRun.tierOf(h.level)) + '</small>' : '');
    const best = (icon, label, val, sub) => val ? '<div class="cp-pb">' + this.ico(icon) + '<small>' + label + '</small><b>' + val + '</b><span>' + (sub || '&nbsp;') + '</span></div>' : '';
    const pbs = [
      best('bolt', 'Fastest map', S.fastest && f(S.fastest.spent), S.fastest && nm(S.fastest)),
      best('hourglass', 'Longest map', S.longest && S.longest !== S.fastest && f(S.longest.spent), S.longest && nm(S.longest)),
      best('skull', 'Toughest map', S.hardest && S.hardest.deaths + (S.hardest.deaths === 1 ? ' death' : ' deaths'), S.hardest && nm(S.hardest)),
      best('star', 'Most played', S.most && '×' + S.most.n, S.most && esc(S.most.name)),
      best('mountain', 'Highest tier', S.topTier && 'T' + S.topTier, S.topTier ? 'cleared' : ''),
      best('flame', 'Best streak', S.best && S.best + (S.best === 1 ? ' win' : ' wins'), S.best && S.streak ? 'now ' + S.streak : 'in a row'),
      best('cal', 'Best day', S.bestDay && S.bestDay + (S.bestDay === 1 ? ' map' : ' maps'), S.today ? 'today ' + S.today : ''),
      best('bolt', 'Speedrun best', Timer.pb && Timer.pb.total >= 60000 ? Timer.fmt(Timer.pb.total) : '', 'whole campaign'),
    ].join('');
    const favs = '<div class="cp-sub2">Liked maps</div>' + (S.favs.length
      ? '<div class="cp-favs">' + S.favs.map((x) => '<span class="cp-fav" title="' + esc(x.name) + '"><i>👍</i><b>' + esc(x.name) + '</b><small>' + (x.n ? '×' + x.n + (x.best < Infinity ? ' · best ' + f(x.best) : '') + (x.m ? ' · ' + Math.round((100 * x.w) / x.m) + '%' : '') : 'not played yet') + '</small></span>').join('') + '</div>'
      : '<div class="muted small">Press the 👍 on a map card to keep the maps you like here.</div>');
    const shelf = '<div class="cp-sub2">Trophies <small>' + A.got + ' of ' + A.total + '</small></div>' + this.badgeDefs() + '<div class="cp-shelf">' + A.shelf.map((r) => '<div class="cp-row' + (r.row.every((m) => m.got) ? ' all' : '') + '"><span class="cp-rl">' + r.k + '<em>' + r.row.filter((m) => m.got).length + ' / ' + r.row.length + '</em></span><div class="cp-meds">' + r.row.map((m) => '<span class="cp-md ' + (m.got ? 'got' : m.next ? 'next' : 'lock') + '" title="' + esc(m.name + ': ' + m.desc) + (m.got ? ' (earned)' : '') + '">' + this.trophy(m) + '<b>' + esc(m.tag) + '</b>' + (m.next ? '<i class="pg"><u style="width:' + Math.round(m.p * 100) + '%"></u></i>' : '') + '<small>' + esc(m.name) + '</small></span>').join('') + '</div></div>').join('') + '</div>';
    return '<section class="cp-card cp-stats">' + banner + tiles + goals + (pbs ? '<div class="cp-sub2">Personal bests</div><div class="cp-pbs">' + pbs + '</div>' : '') + favs + shelf + '</section>';
  },
  // one colour for each class (r, g, b): it tints the emblem frames and the glow
  TINT: { Warrior: '224 100 64', Mercenary: '196 168 92', Ranger: '112 186 92', Huntress: '66 190 172', Sorceress: '92 152 242', Witch: '176 106 232', Monk: '242 192 84', Druid: '128 194 112', Shadow: '146 126 206', Duelist: '226 116 96' },
  tint(cls) { const c = String(cls || '').toLowerCase(), hit = Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c)); return (hit && this.TINT[hit[0]]) || '217 164 65'; },
  // where a character is in the campaign, and how far: the live one from the Campaign, the others from the progress saved when you switched away
  whereIs(n) {
    const snap = n === Chars.active ? Campaign.snapshot() : Chars.progress[n]; if (!snap) return null;
    const z = Campaign.flat[snap.cur]; if (!z) return null;
    const steps = Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    return { act: Campaign.acts[z.act].label, zone: z.name, pct: steps.length ? Math.round((100 * steps.filter((x) => (snap.done || {})[x.id]).length) / steps.length) : 0 };
  },
  roster() {
    const names = Object.keys(Chars.list).filter((n) => !Chars.list[n].temp || n === Chars.active).sort((a, b) => (b === Chars.active) - (a === Chars.active) || (Chars.list[b].seen || 0) - (Chars.list[a].seen || 0));
    const row = (n) => {
      const o = Chars.list[n], on = n === Chars.active, w = this.whereIs(n), cls = o.cls ? this.className(o.cls) : '';
      return '<button class="cp-rc' + (on ? ' on' : '') + '" style="--cc:' + this.tint(o.cls) + '" data-act="switch" data-name="' + esc(n) + '" aria-pressed="' + on + '" title="' + esc(n) + (on ? ' (selected)' : ' (click to switch)') + '">'
        + '<span class="pt">' + this.badge(o.cls, n) + '</span>'
        + '<span class="ri"><b>' + esc(n) + '</b>'
        + '<em>' + (o.level ? 'Level ' + o.level : 'New') + (cls ? ' <i>' + esc(cls) + '</i>' : '') + '</em>'
        + (w ? '<span class="wh">' + this.svg(this.ICON.pin) + esc(w.act) + ' · ' + esc(w.zone) + '</span><span class="pb" title="' + w.pct + '% of the campaign steps done"><u style="width:' + w.pct + '%"></u></span>' : '<span class="wh">No steps yet</span>') + '</span>'
        + (on ? '<span class="sel">Selected</span>' : '<span class="go" aria-hidden="true">›</span>')
        + '</button>';
    };
    return '<div class="cp-h"><span>Your characters <small>' + names.length + '</small></span><button class="cp-link" data-act="newchar">＋ New character</button></div><div class="cp-roster">' + names.map(row).join('') + '</div>';
  },
  draw() {
    const el = $('#character'); if (!el) return;
    if (!this.busy && (!this.data || Date.now() - this.got > 20000)) this.load();
    const name = Chars.active, c = Chars.list[name] || {}, lv = +(c.level || Xp.char?.level) || 0;
    const z = Campaign.flat[Campaign.cur], t = z ? Campaign.nextTask(Campaign.cur) : null;
    const steps = Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    const done = steps.filter((x) => Campaign.done[x.id]).length, pct = steps.length ? Math.round((100 * done) / steps.length) : 0;

    // ── who you are, where you are, what is next
    let hero;
    if (!name) {
      hero = '<section class="cp-card cp-empty"><span class="cp-badge"><b>?</b></span><div><b>No character yet</b></div><div class="small">It appears here after your first level-up shows in the game log.</div></section>';
    } else {
      hero = '<section class="cp-card cp-hero" style="--cc:' + this.tint(c.cls) + '"><div class="cp-main">'
        + '<div class="cp-top"><span class="cp-badge">' + this.badge(c.cls, name) + '</span>'
        + '<div class="cp-id"><div class="cp-name" title="' + esc(name) + '">' + esc(name) + '</div><div class="cp-sub">' + (lv ? '<span class="cp-pill">Level ' + lv + '</span>' : '') + (c.cls ? '<span>' + esc(c.cls) + '</span>' : '') + '</div></div>'
        + '<div class="cp-ring" role="img" aria-label="' + pct + ' percent of the steps done" title="' + done + ' of ' + steps.length + ' steps done"><svg viewBox="0 0 50 50"><circle class="t" cx="25" cy="25" r="20"/><circle class="v" cx="25" cy="25" r="20" stroke-dasharray="' + (pct * 1.2566).toFixed(1) + ' 125.7"/></svg><b>' + pct + '%</b></div></div>'
        + (z ? '<div class="cp-where"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + this.ICON.pin + '"/></svg><span><b>' + esc(Campaign.acts[z.act].label) + '</b> · ' + esc(z.name) + '</span></div>' : '')
        + (z ? '<button class="cp-next" data-act="campaign" title="Open the Campaign"><span><small>' + (t ? 'NEXT STEP' : 'ALL DONE HERE') + '</small>' + (t ? '<p>' + esc(Campaign.plain(t.text)) + '</p>' : '') + '</span>' + this.svg(this.ICON.go) + '</button>' : '') + '</div>'
        + '</section>';
    }

    // ── the build you picked in the game's build planner
    const d = this.data; this.panel = false;
    let build = '';
    if (!d) build = '<div class="muted small">Looking for the build planner…</div>';
    else if (!d.dir) build = '<div class="muted small">The game\u2019s build planner folder was not found (<code>Documents\\My Games\\Path of Exile 2\\BuildPlanner</code>).</div>';
    else {
      const own = name && store.get('homeBuild', {})[name], mine = own && d.builds.find((b) => b.file === own);
      const pick = name && d.active.find((a) => a.character.toLowerCase() === name.toLowerCase()), sel = mine || (pick && d.builds.find((b) => b.file === pick.file));
      // the build's name is the picker: one list of every build in the planner (and a way back to the game's own pick)
      const pickerOf = (cur) => d.builds.length > 1 || !cur
        ? '<select class="cp-bsel" data-act="buildsel" aria-label="Choose your build">' + (cur ? '' : '<option value="" selected disabled>Choose a build…</option>')
          + d.builds.map((b) => '<option value="' + esc(b.file) + '"' + (cur && cur.file === b.file ? ' selected' : '') + '>' + esc(b.name) + ' · ' + esc(this.className(b.asc)) + '</option>').join('')
          + (mine ? '<option value="__game">↩ Use the game’s pick' + (pick && d.builds.find((b) => b.file === pick.file) ? ': ' + esc(d.builds.find((b) => b.file === pick.file).name) : '') + '</option>' : '') + '</select>'
        : '<div class="cp-bname">' + esc(cur.name) + '</div>';
      if (sel) {
        const gear = this.gearFor(sel, lv), names = this.slotNames(gear);
        build = (this.impOpen ? this.importPanel(d, 'Add a build', true) : this.foundHtml(d)) + '<div class="cp-bhead"><div class="cp-bmain">' + pickerOf(sel)
          + '<div class="cp-meta"><span class="cp-pick' + (mine ? ' mine' : '') + '" title="' + (mine ? 'You chose this build here. Pick the game’s own again from the list.' : 'This is the build the game says you use. Its settings file is only saved now and then, so choose another from the list if it is out of date.') + '">' + (mine ? 'Picked here' : 'Picked in the game') + '</span><b>' + esc(this.className(sel.asc)) + '</b>' + (sel.author ? '<span>by ' + esc(sel.author) + '</span>' : '') + (sel.passives ? '<span>' + sel.passives + ' passive points</span>' : '') + '</div></div>'
          + '<button class="cp-btn" data-act="addbuild" title="Add another build">' + this.svg(this.ICON.dl) + 'Import</button>'
          + (sel.link ? '<button class="cp-icon" data-act="open" data-url="' + esc(sel.link) + '" title="Open the guide in your browser" aria-label="Open the guide in your browser">' + this.svg(this.ICON.out) + '</button>' : '') + '</div>'
          + (gear.length ? this.gearHtml(gear, names, lv) : '') + this.skillsHtml(sel, lv);
      } else build = this.importPanel(d, name ? 'No build picked for ' + esc(name) + ' yet' : 'No build yet', false)
        + (d.builds.length ? '<div class="cp-or"><span>or use one the game already has</span></div>' + pickerOf(null) : '');
    }

    // three pages under the Character tab: who you are, the build, the Hall of Fame
    const tabs = [['chars', 'Characters'], ['build', 'Build'], ['fame', 'Hall of Fame']], at = tabs.some((x) => x[0] === this.tab) ? this.tab : 'chars';
    const bar = '<div class="seg cp-tabs" role="tablist" aria-label="Character">' + tabs.map((x) => '<button role="tab" aria-selected="' + (x[0] === at) + '" class="' + (x[0] === at ? 'on' : '') + '" data-act="ctab" data-t="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    const page = at === 'build' ? '<section class="cp-card">' + build + '</section>'
      : at === 'fame' ? '<div class="cp-h"><span>Your mapping</span><button class="cp-link" data-act="mapping">Mapping →</button></div>' + this.statsHtml()
      : hero + this.roster();
    const html = bar + page;
    if (html !== this.sig) { this.sig = html; el.innerHTML = html; }
  },
};
peers.CharPage = CharPage;

// ═════════════════════════════════════════════════════════════════════════
// JUICE — ticking a step off should feel good. Whatever ticks it (a click, or the game log by itself), a step that turns
// done gets a short flourish: its circle flips over to a tick with a ring and a few sparks, the row flashes green, a map
// node pops and sends out a ring, the count ("3 of 8 done") bumps, and finishing a zone's steps gives the whole list a glow.
// It watches the page instead of being called from every place that ticks, so nothing can be forgotten. A list that is
// drawn for the first time, or another zone's list, plays nothing: only a change in front of you does.
// ═════════════════════════════════════════════════════════════════════════
const Juice = {
  reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  // watch the done state of the items under root; opt.burst(el) adds the extras, opt.after(count, sameList) runs after each look
  watch(root, pick, opt = {}) {
    if (!root) return;
    let seen = new Set(), ids = null, queued = false;
    const key = (e) => (e.dataset.id !== undefined ? e.dataset.id : 'g' + e.dataset.gi);
    const isDone = opt.done || ((e) => e.classList.contains('done'));
    const sweep = () => {
      queued = false;
      const els = [...root.querySelectorAll(pick)], cur = new Set(els.map(key));
      const same = !!ids && cur.size > 0 && [...cur].filter((k) => ids.has(k)).length >= Math.max(1, cur.size / 2);
      ids = cur;
      let popped = 0;
      if (!same) seen = new Set(els.filter(isDone).map(key)); // another list: nothing to celebrate
      else for (const e of els) { const k = key(e); if (!isDone(e)) seen.delete(k); else if (!seen.has(k)) { seen.add(k); if (this.pop(e, popped, opt)) popped++; } }
      if (opt.after) opt.after(popped, same);
    };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(sweep); } }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sweep();
  },
  pop(e, n, opt) {
    if (document.hidden || document.body.classList.contains('collapsed') || this.reduced() || n > 7) return false; // a pile of ticks at once (the log catching up): the first few play, in turn
    const d = n * 0.09;
    e.style.setProperty('--d', d + 's'); e.classList.add('just');
    const extra = opt.burst && opt.burst(e, d);
    setTimeout(() => { e.classList.remove('just'); e.style.removeProperty('--d'); if (extra) extra.remove(); }, 1500 + d * 1000);
    return true;
  },
  // six sparks flying out from the step's circle
  sparks(li, d) {
    const b = document.createElement('span'); b.className = 'tkburst'; b.style.setProperty('--d', d + 's'); b.setAttribute('aria-hidden', 'true');
    b.innerHTML = [0, 60, 120, 180, 240, 300].map((a) => '<i style="--a:' + (a + 15) + 'deg"></i>').join('');
    li.appendChild(b); return b;
  },
  // a ring spreading out from a map node
  ring(g, d) {
    const r = g.querySelector('.ring'); if (!r) return null;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'tkring'); c.setAttribute('cx', r.getAttribute('cx')); c.setAttribute('cy', r.getAttribute('cy')); c.style.setProperty('--d', d + 's');
    g.appendChild(c); return c;
  },
  // the step card at the top (the only place you see steps in compact mode, where the list is hidden): it slides up with a green
  // glow, and a tick badge pops on it with sparks. Whether you clicked the card or the log ticked a step, the card you see now is the answer
  card() {
    const c = document.querySelector('#nextStep .nx:not(.opt):not(.mapnow)');
    if (!c || document.hidden || document.body.classList.contains('collapsed') || this.reduced()) return;
    c.querySelectorAll('.tkchk, .tkburst').forEach((x) => x.remove());
    const chk = document.createElement('span'); chk.className = 'tkchk'; chk.textContent = '✓'; chk.setAttribute('aria-hidden', 'true');
    c.classList.remove('nxjust'); void c.offsetWidth; c.classList.add('nxjust'); c.appendChild(chk);
    const sp = this.sparks(c, 0);
    setTimeout(() => { c.classList.remove('nxjust'); chk.remove(); sp.remove(); }, 1300);
  },
  init() {
    let finished = null;
    this.watch($('#route'), 'li[data-id]', {
      burst: (li, d) => this.sparks(li, d),
      after: (popped, same) => {
        const box = $('#routeBox'), fin = !!box?.classList.contains('finished');
        if (same && popped && fin && finished === false && !this.reduced()) { box.classList.add('celebrate'); setTimeout(() => box.classList.remove('celebrate'), 1700); }
        if (same && popped) this.card();
        finished = fin;
      },
    });
    this.watch($('#buffs'), 'li[data-id]', {});
    this.watch($('#map'), '.node[data-gi]', { done: (g) => /\b(done|recdone|complete)\b/.test(g.getAttribute('class') || ''), burst: (g, d) => this.ring(g, d) });
    // the count bumps when it changes
    const n = $('#routeN'); let last = n ? n.textContent : '';
    if (n) new MutationObserver(() => { if (n.textContent !== last) { const had = last; last = n.textContent; if (had && n.textContent && !this.reduced()) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); setTimeout(() => n.classList.remove('bump'), 500); } } }).observe(n, { childList: true, characterData: true, subtree: true });
  },
};
peers.Juice = Juice;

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
