// The Campaign tab: the route through the acts, its steps and zones, what the game log ticks, the permanent buffs and the saved progress of the character.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $ } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { createBuffs } from './buffs.js';
import { createTicking } from './ticking.js';
import { createLogRules } from './logrules.js';
import { createPosition } from './position.js';
import { createRouteMap } from './routemap.js';
import { createCards } from './cards.js';
import { createDeaths } from './deaths.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createCampaign({ api, clock, peers }) {
const Campaign = {
  acts: [], flat: [], cur: 0, alias: {}, view: 0, sel: null, done: {}, hint: {}, dismissed: {}, auto: {}, sayIdx: [], incIdx: [], incTimes: {}, recvIdx: [], inZone: '', areaIdx: [], pointIdx: [], points: {}, visited: {}, needs: {}, zoneIds: {}, lastInferred: 0, leaveGis: [], leaveShown: new Set(), reach: 0, counts: {}, lost: {}, deaths: {}, stepMap: {}, showBuffs: false, buffFold: {},
  async init() {
    this.acts = (await api.data('route')) || [];
    // League steps ("league" in route.json, e.g. "conquerors") are extras for one league. With the switch off they are not part of the
    // route at all: not listed, not suggested, not counted, so they cannot touch the main questline's progress.
    if (!store.get('leagueSteps', true)) for (const act of this.acts) for (const z of act.zones || []) z.tasks = (z.tasks || []).filter((t) => !t.league);
    // (an area the route has since got its own steps for is not added again)
    for (const f of store.get('foundZones', [])) {
      const act = this.acts.find((a) => a.id === f.act);
      if (act && !act.zones.some((z) => this.rawNorm(z.name) === this.rawNorm(f.name) || (z.also || []).some((o) => this.rawNorm(o) === this.rawNorm(f.name)))) act.zones.push(this.foundZone(f)); // (nor one that is part of a zone, "also": saved before the route knew it)
    }
    // "also" in route.json: other areas that are part of a zone (the tombs inside the Cemetery of the Eternals). The game logs them
    // as zones of their own; here they count as the zone they belong to, so being in one is being in the other.
    this.alias = {};
    for (const act of this.acts) for (const z of act.zones || []) for (const o of z.also || []) this.alias[this.rawNorm(o)] = this.rawNorm(z.name);
    this.flat = [];
    this.acts.forEach((a, ai) => a.zones.forEach((z, zi) => this.flat.push({ ...z, act: ai, zi })));
    const p = store.get('progress', {});
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1));
    this.reach = Math.min(p.reach || 0, this.flat.length - 1); this.counts = p.counts || {}; this.lost = p.lost || {}; this.deaths = p.deaths || {}; this.settle();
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
  save() { store.set('progress', { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, deaths: this.deaths, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }); },
  // one character's progress, as stored (see Chars)
  snapshot() { return { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, deaths: this.deaths, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }; },
  load(p) {
    p = p || {};
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1)); this.reach = Math.min(p.reach || 0, Math.max(0, this.flat.length - 1)); this.counts = p.counts || {}; this.lost = p.lost || {}; this.settle();
    this.done = p.done || {}; this.hint = p.hint || {}; this.dismissed = p.dismissed || {}; this.snoozed = p.snoozed || {}; this.auto = p.auto || {};
    this.visited = {}; this.points = {}; this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden');
    this.view = this.flat[this.cur]?.act || 0; this.sel = null;
    this.dropDerivedHints(); this.infer(); this.save(); this.render();
  },
  reset() { this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden'); this.cur = 0; this.reach = 0; this.counts = {}; this.lost = {}; this.deaths = {}; this.done = {}; this.hint = {}; this.dismissed = {}; this.snoozed = {}; this.auto = {}; this.view = 0; this.sel = null; this.save(); this.render(); }
};
// the methods that moved out (see the files next to this one) are mixed back on: `this` is still the Campaign
Object.assign(Campaign, createBuffs({ clock }), createDeaths(), createTicking({ clock }), createLogRules({ clock, peers }), createPosition({ peers }), createRouteMap({ peers }), createCards({ peers }));

return Campaign;
}
