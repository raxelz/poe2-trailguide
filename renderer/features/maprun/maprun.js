// The map you are in (how long you have been in it, how many times you died there), the Mapping tab with its history, and the success rate by map.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { iconUrl } from '../../lib/icons.js';
import { WAYSTONE_ART } from './waystones.js';

const CONQ_ID = /^Conquerors_(\w*_Endgame$|Castle_)/i; // the Conquerors' battles of the endgame (Conquerors_Karui_Offence_Endgame, Conquerors_Castle_Maraketh…); the same names without Endgame are the campaign's story zones
const RUN_ID = /^(Map|Conquerors_(\w*_Endgame$|Castle_)|G3_10$|Sanctum_)/i; // the areas that are a run: a map, a Conquerors' battle, the Trial of Chaos or the Trial of the Sekhemas
const BARYA = 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/Sanctum/BalbalaCoin1.webp'; // the Djinn Barya, which opens a Trial of the Sekhemas (poe2db: the trade site has no picture of it)
const ULTIMATUM = 'https://cdn.poe2db.tw/image/Art/2DItems/Maps/UltimatumTrialItem.webp'; // the Inscribed Ultimatum, which opens a Trial of Chaos (poe2db: the trade site has no picture of it)

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createMapRun({ clock, peers, api }) {
// ── the map you are in: how long you have been in it, and how many times you died there ──
// Going to the hideout and back through a portal logs the same map again with the same seed: that is one run, and the clock
// only counts the time spent inside it.
const MapRun = {
  run: store.get('mapRun', null), // { id, seed, spent (ms), since (ms, 0 outside), deaths }
  logMs(t) { const ms = Date.parse(String(t || '').replace(/\//g, '-').replace(' ', 'T')); return Number.isFinite(ms) ? ms : clock.now(); },
  // An Abyssal Depths (Abyss_Depths1, 2, 3...) is a part of the map you went down from: the map's clock runs on, and the time and the deaths in it are counted on their own as well
  inDepths(id) { return /^Abyss_Depths/i.test(String(id)); },
  depOf(r) { return (r?.dep || 0) + (r?.inDep ? Math.max(0, clock.now() - r.inDep) : 0); },
  // The Depths of the runs from before they were counted, read from the log's area loads ({ time, id }, oldest first): each Depths belongs to the map you were in (the newest map
  // load before it, until another map starts or the next run begins), and lasts until the next area load. Only the runs that have no Depths numbers yet (depN missing) are filled,
  // and a Depths you are still in (the last load) is left to the live count. Returns how many runs got at least one Depths.
  applyDepths(evs, extra) {
    const runs = [...this.hist, ...(extra ? [extra] : [])].sort((a, b) => a.at - b.at), ev = evs.map((e) => ({ id: String(e.id || ''), t: this.logMs(e.time) })).filter((e) => e.id && Number.isFinite(e.t));
    let filled = 0;
    runs.forEach((h, k) => {
      if (h.depN !== undefined || !/^Map/i.test(String(h.id))) return;
      let i = -1, best = 30000; ev.forEach((e, j) => { const d = Math.abs(e.t - h.at); if (e.id === h.id && d <= best) { best = d; i = j; } }); // the load that began it (the clock's time is a moment later than the log's)
      if (i < 0) return;
      const stop = runs[k + 1] ? runs[k + 1].at - 1000 : Infinity;
      let dep = 0, n = 0;
      for (let j = i + 1; j < ev.length && ev[j].t < stop; j++) {
        if (RUN_ID.test(ev[j].id) && ev[j].id !== h.id) break; // another map or a trial: this one is over
        if (!this.inDepths(ev[j].id)) continue;
        if (!ev[j + 1]) break; // the Depths you are in now
        dep += Math.max(0, ev[j + 1].t - ev[j].t); n++;
      }
      h.dep = dep; h.depN = n; if (n) filled++;
    });
    return filled;
  },
  // The Conquerors' battles played before they were counted, from the log's events ({ t: 'area' | 'zone' | 'death', time, … }, oldest first). A battle is the same area and seed from its first
  // load to the area loaded after the last time you were in it (the trips out count, as they do live); another run's area ends it; its name is the zone the game named after the load, its
  // deaths the ones between its loads. Battles already in the history (the same area within a minute of the first load) and ones with no way out in the log (still going) are left alone.
  // Returns how many were added.
  applyBattles(evs, now) {
    const ms = (e) => this.logMs(e.time), runs = [];
    let cur = null, here = null; // cur: the battle being built; here: the one the character is in right now
    const leave = (t) => { if (here) { here.out = t; here.spent += Math.max(0, Math.min(t - here.in, 2 * 3600e3)); here = null; } };
    for (const e of evs) {
      if (e.t === 'area') {
        const t = ms(e); leave(t);
        if (!RUN_ID.test(String(e.id))) continue; // a hideout or a town: the battle waits
        if (cur && cur.id === e.id && String(cur.seed) === String(e.seed)) { cur.spent += Math.max(0, Math.min(t - cur.out, 2 * 3600e3)); here = cur; here.in = t; continue; } // back in it (the trip out counts)
        cur = null;
        if (CONQ_ID.test(String(e.id)) && e.level >= 60) { cur = { id: e.id, seed: e.seed, name: '', level: 0, at: t, spent: 0, deaths: 0, in: t, out: t }; runs.push(cur); here = cur; }
      } else if (e.t === 'zone' && here && !here.name) here.name = e.zone;
      else if (e.t === 'death' && here) here.deaths++;
    }
    if (here) runs.pop(); // the one the log ends in: the live count has it
    const have = this.hist.map((h) => ({ id: h.id, at: h.at }));
    const add = runs.filter((r) => !have.some((h) => h.id === r.id && Math.abs(h.at - r.at) < 60000) && (r.spent >= 10000 || r.deaths)).map((r) => ({ id: r.id, name: r.name, level: 0, xp: 0, ups: 0, upTo: 0, spent: r.spent, deaths: r.deaths, dep: 0, depN: 0, depDeaths: 0, done: false, result: '', at: r.at, ex: false }));
    if (!add.length) return 0;
    this.hist.push(...add); this.hist.sort((a, b) => b.at - a.at); this.hist.length = Math.min(this.hist.length, 1000);
    return add.length;
  },
  // once, at the first start with the battles: read them out of the game log
  async fillBattles() {
    const evs = await api.logBattles('');
    if (!evs?.length) return 0; // the log could not be read: try again next time
    const n = this.applyBattles(evs);
    store.set('mapHist', this.hist); store.set('mapConqFill', true); this.draw(); this.drawLast();
    return n;
  },
  stampOf(ms) { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); },
  // once, at the first start with the Depths: read them out of the game log for the maps already in the history
  async fillDepths() {
    const all = [...this.hist, ...(this.run && !this.run.done ? [this.run] : [])];
    if (!all.length) { store.set('mapDepFill', true); return 0; }
    const evs = await api.logAreas(this.stampOf(Math.min(...all.map((h) => h.at)) - 120000));
    if (!evs?.length) return 0; // the log could not be read: try again next time
    const n = this.applyDepths(evs, this.run && this.hist.every((h) => h.at !== this.run.at) ? this.run : null);
    store.set('mapHist', this.hist); this.save(); store.set('mapDepFill', true); this.draw(); this.drawLast();
    return n;
  },
  depFlush(r, end) { if (r?.inDep) { r.dep = (r.dep || 0) + Math.max(0, end - r.inDep); r.inDep = 0; } },
  onArea(d0, catchup) {
    const r = this.run, dep = this.inDepths(d0.id) && !!r && /^Map/i.test(String(r.id)) && !r.done && !!r.since; // (only from a map you are in: a Depths is entered from its map)
    const d = dep ? { ...d0, id: r.id, seed: r.seed, level: r.level } : d0; // in a Depths the run goes on as the map's own
    const map = /^Map/i.test(String(d.id)) || this.isTrial(d); this.ask = false; // (a battle, like a trial, comes with level 0: see adj)
    this.depFlush(r, catchup ? Math.min(r?.beat || r?.inDep || 0, clock.now()) : clock.now()); // the time in the Depths so far (after a restart: up to the last beat)
    // The time in the map so far counts. After a reload or restart (catch-up) it counts up to the last moment this app saw it running (the beat), so a reload in the middle of a map does not lose it; the time the app was closed does not count.
    if (r?.since) { r.spent += Math.max(0, (catchup ? Math.min(r.beat || r.since, clock.now()) : clock.now()) - r.since); r.since = 0; r.left = clock.now(); }
    if (!map) { this.save(); this.drawLast(); return; }
    if (r && r.id === d.id && String(r.seed) === String(d.seed)) { if (!r.since && !r.done) { if (r.left && !catchup) r.spent += Math.max(0, clock.now() - r.left); r.left = 0; r.since = clock.now(); } if (!r.done) r.deaths = Math.max(r.deaths, d.deaths || 0); } // back in the same map: the time out (a trip to the hideout) counts too
    else { this.archive(r); this.run = { id: d.id, seed: d.seed, name: '', level: d.level, xp: this.xpAt(d.raw ?? d.level), ups: 0, upTo: 0, spent: 0, since: catchup ? this.logMs(d.time) : clock.now(), at: catchup ? this.logMs(d.time) : clock.now(), deaths: d.deaths || 0 }; }
    if (dep && this.run === r) { r.inDep = clock.now(); if (!catchup) r.depN = (r.depN || 0) + 1; }
    this.save(); this.draw(); this.drawLast();
    if (!catchup && this.isFav(d.id) && !(r && r.id === d.id && String(r.seed) === String(d.seed))) setTimeout(() => this.favFx(d.id, false), 600); // a map you like: the card shines once as you walk in
  },
  // a finished map goes into the history (the last 1000), unless you were barely in it
  hist: store.get('mapHist', []),
  archive(r) {
    if (!r || r.arch || (r.spent < 10000 && !r.deaths)) return;
    this.hist.unshift({ id: r.id, name: r.name, level: r.level, xp: r.xp, ups: r.ups || 0, upTo: r.upTo || 0, spent: r.spent, deaths: r.deaths, dep: r.dep || 0, depN: r.depN || 0, depDeaths: r.depDeaths || 0, done: !!r.done, result: r.result || '', at: r.at || clock.now(), ex: !!r.ex });
    this.hist.length = Math.min(this.hist.length, 1000); store.set('mapHist', this.hist);
  },
  // what the map was worth to you: the XP % for its area level against your level (the game log has no XP amounts)
  xpAt(a) { const L = peers.Xp.char?.level; return L && a ? Math.round(peers.Xp.mult(L, a) * 100) : 0; },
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
    const L = peers.Xp.char?.level, by = {};
    this.hist.filter((h) => h.spent >= 30000 && !h.ex && h.level >= 65 && h.level <= 80).forEach((h) => (by[h.level - 64] ||= []).push(h));
    const rows = Object.keys(by).map(Number).sort((a, b) => b - a).map((t) => {
      const s = by[t].slice(0, 10), n = s.length, dpm = s.reduce((a, h) => a + (h.deaths || 0), 0) / n, sr = MapRun.rate(s);
      // too many failed maps worsen the verdict (with at least 2 marked runs): under 50% is too hard, under 75% is risky
      const dv = n < 2 ? '' : dpm <= 0.5 ? 'good' : dpm <= 1.2 ? 'warn' : 'bad', v = !dv ? '' : sr.m >= 2 && sr.pct < 50 ? 'bad' : sr.m >= 2 && sr.pct < 75 && dv === 'good' ? 'warn' : dv;
      return { t, n, time: s.reduce((a, h) => a + h.spent, 0) / n, dpm, xp: L ? Math.round(peers.Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0, sr, v };
    });
    // XP counts too: of the comfortable tiers, those with full XP at your level come first (the highest of them wins); with none, the one with the most XP
    const pct = (t) => (L ? Math.round(peers.Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0), fullT = []; for (let t = 1; t <= 16; t++) if (L && pct(t) >= 100) fullT.push(t);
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
  stats(range, tier = '') {
    const live = this.run ? [{ ...this.run, now: !!this.run.since }] : []; // the last map stays in the list while you are in the hideout
    const everyone = live.concat(this.hist.filter((h) => !(this.run && h.at === this.run.at && h.id === this.run.id))).filter((h) => this.tierMatch(h, tier));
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
    const endgame = peers.Campaign.flat.length && peers.Campaign.campaignDone(), inMap = !!this.run && RUN_ID.test(String(this.run.id)) && (!!this.run.since || (!!this.run.done && RUN_ID.test(String(peers.Xp.area?.id || ''))));
    const S = endgame ? this.stats('today') : null, A = endgame && inMap ? this.here() : null, fresh = inMap && this.run.since && clock.now() - this.run.since < 10000, show = endgame && (inMap ? !!A && !!fresh : S.n > 0); // nothing to say: no line. In a map the numbers are there for the first 10 seconds, then they fold away
    this.statsOpen = !!(show && inMap);
    el.classList.toggle('hidden', !show);
    document.body.classList.toggle('mapjoin', show && !this.isFolded()); // the card or the last-map line above and this one are drawn as one box (not once the card has folded away)
    if (!show) return;
    const f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10, b = (v) => '<b>' + v + '</b>', row = (label, tip, parts, long) => '<div class="msr" title="' + esc(tip) + '"><span class="msl' + (long ? ' long' : '') + '">' + label + '</span><span class="msv">' + parts.filter(Boolean).map((p) => '<span>' + p + '</span>').join('') + '</span></div>';
    const tot = (v) => '<span class="ot">(' + b(v) + ')</span>';
    const pin = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2.500 6 2.500 6-2.500v14.500l-6 2.500-6-2.500-6 2.500z"/><path d="M9 3.500v14.500M15 6v14.500"/></svg>'; // a folded map: the maps you have been to
    const small = peers.Compact.on; // the small window: only the top numbers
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
    const tier = this.tierPick(view), S = this.stats(range, tier), { everyone, rows, crows, ms, n } = S;
    const done = crows.filter((h) => !h.now && h.spent >= 30000), fast = done.length >= 2 ? done.reduce((a, h) => (h.spent < a.spent ? h : a)) : null, slow = done.length >= 2 ? done.reduce((a, h) => (h.spent > a.spent ? h : a)) : null;
    const mk = (rows, ms) => { const by = {}; rows.forEach((h) => { const g = (by[h.id] ||= { id: h.id, lv: h.level, name: h.name || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }); g.name = g.name === 'Map' && h.name ? h.name : g.name; g.n++; g.total += ms(h); g.dead += h.deaths || 0; if (h.result === 'win') { g.w++; g.m++; } else if (h.result === 'fail') g.m++; if (!h.now && h.spent >= 30000) g.best = Math.min(g.best, h.spent); }); return by; };
    const by = mk(crows, ms);
    const tg = this.tiers();
    const groups = Object.values(by).sort((a, b) => (this.pos(a.id) - this.pos(b.id)) || b.n - a.n || a.name.localeCompare(b.name));
    const tab = (id, key, items, cur) => '<div class="seg" id="' + id + '">' + items.map(([v, label]) => '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + label + '</button>').join('') + '</div>';
    const bar = '<div class="mhbar">' + tab('mhView', 'v', [['maps', 'Maps'], ['map', 'By map'], ['tier', 'By tier'], ['rated', '👍 👎']], view) + (view === 'rated' ? '' : tab('mhRange', 'r', [['today', 'Today'], ['all', 'All']], range)) + '</div>' + this.tierBar(view, tier);
    const tiles = this.tilesHtml(S);
    const day0 = (h) => { const d = new Date(h.at), t = new Date(); return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === new Date(t.getTime() - 864e5).toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
    const byRow = (g) => '<li><span class="mn">' + this.starHtml(g.id) + this.iconHtml(g.id, g.lv) + esc(g.name) + '</span><span class="mt">' + (g.n ? '×' + g.n : '–') + '</span><span class="mc" title="Average time / fastest run (30 seconds or more)">' + (g.n ? f(g.total / g.n) : 'not played') + '<i class="sl"> / ' + (g.best < Infinity ? f(g.best) : '–') + '</i></span><span class="md' + (g.dead ? ' bad' : '') + '" title="Average deaths a map / ' + g.dead + ' death' + (g.dead === 1 ? '' : 's') + ' in ' + g.n + ' run' + (g.n === 1 ? '' : 's') + '">' + (g.n ? r1(g.dead / g.n) : '–') + '<i class="sl"> / ' + g.dead + '</i></span><span class="ms' + (g.m ? (g.w / g.m < 0.5 ? ' bad' : g.w / g.m < 0.75 ? ' warn' : ' good') : '') + '" title="' + (g.m ? g.w + ' of ' + g.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (g.m ? Math.round((g.w / g.m) * 100) + '%' : '–') + '</span></li>';
    let list = '';
    if (view === 'rated') {
      const SA = this.stats('all'), all = mk(SA.crows, SA.ms);
      const sec = (title, ic, mine, none) => { const g = Object.keys(mine).map((id) => all[id] || { id, name: mine[id] || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)); return '<div class="mhsub">' + ic + ' ' + title + ' <small>' + g.length + '</small></div>' + (g.length ? '<ul class="mhlist mhby">' + this.byHead(false) + g.map(byRow).join('') + '</ul>' : '<div class="muted small">' + none + '</div>'); };
      list = sec('Liked maps', '👍', this.favs, 'Press 👍 on a map card, or in the lists here, to keep the maps you like in this list.') + sec('Disliked maps', '👎', this.dis, 'Press 👎 on a map you would rather skip.') + '<div class="muted small mhfoot">The numbers are from all the runs in your history.</div>';
      el.innerHTML = bar + list; return;
    }
    if (view === 'maps') {
      let last = '';
      list = '<ul class="mhlist"><li class="hd"><span>Map</span><span>Tier</span><span>Time</span><span>Deaths</span></li>' + rows.slice(0, this.limit(range + '|' + tier)).map((h) => {
        const tr = this.rowTrend(h), dl = range === 'all' ? day0(h) : '', head = dl && dl !== last ? '<li class="day">' + esc(dl) + '</li>' : ''; last = dl || last;
        const xk = h.at + ':' + esc(h.id);
        return head + '<li' + (h.now || h.ex ? ' class="' + [h.now ? 'now' : '', h.ex ? 'ex' : ''].filter(Boolean).join(' ') + '"' : '') + '><span class="mn">' + MapRun.starHtml(h.id) + MapRun.iconHtml(h.id, h.level) + esc(h.name || 'Map') + (h.now ? '<em>now</em>' : '') + (h.ex ? '<em class="exon" data-excl="' + xk + '" title="This run is left out of the averages, totals and tier advice. Click to count it again.">⊘ out</em>' : '<em class="exb" data-excl="' + xk + '" title="Leave this run out of the averages, totals and tier advice. It stays in the list.">⊘</em>') + (h.done ? (h.result === 'fail' ? '<em class="fail" data-flip="' + h.at + ':' + esc(h.id) + '" title="You marked this map as failed. Click to change it.">✗</em>' : '<em class="up" data-flip="' + h.at + ':' + esc(h.id) + '" title="' + (h.result === 'win' ? 'You marked this map as a success' : 'You marked this map as done') + '. Click to change it.">✓</em>') : '') + (h.ups ? '<em class="up" title="You levelled up in this map">▲ Lv ' + esc(h.upTo) + '</em>' : '') + (h.xp && h.xp < 100 ? '<em class="xpw ' + peers.Xp.color(h.xp / 100) + '" title="XP for this map’s area level against your level. The game log has no XP amounts.">XP ' + h.xp + '%</em>' : '') + '</span><span class="mt">' + esc(this.tierOf(h.level)) + '</span><span class="mc">' + (h.now ? '<i class="mhlive">' + f(ms(h)) + '</i>' : f(ms(h))) + (h.dep || h.inDep ? ' <i class="mdp' + (h.now && h.inDep ? ' mhdep' : '') + '" title="Time in the Abyssal Depths' + (h.depN > 1 ? ' (' + h.depN + ' visits)' : '') + (h.depDeaths ? ', ' + h.depDeaths + ' death' + (h.depDeaths === 1 ? '' : 's') + ' there' : '') + '. It is part of the map\'s time.">🕳 ' + f(h.now ? this.depOf(h) : h.dep) + '</i>' : '') + tr.t + (tr.pb ? ' <i class="pb" title="Your best time in this map">★</i>' : '') + '</span><span class="md' + (h.deaths ? ' bad' : '') + '">' + (h.deaths || 0) + tr.d + '</span></li>';
      }).join('') + '</ul>' + this.moreBtn(rows.length)
        + (fast ? '<div class="mhsum sub">Fastest <b>' + esc(fast.name || 'Map') + ' ' + f(fast.spent) + '</b>' + (slow && slow !== fast ? ' · slowest <b>' + esc(slow.name || 'Map') + ' ' + f(slow.spent) + '</b>' : '') + '</div>' : '');
    } else if (view === 'map') {
      list = '<ul class="mhlist mhby">' + this.byHead(true) + this.sortGroups(groups).map(byRow).join('') + '</ul>';
    } else {
      list = tg.rows.length
        ? '<ul class="mhlist mhtierl"><li class="hd"><span>Tier</span><span>Runs</span><span>Average</span><span title="Deaths a map">Deaths</span><span>Success</span><span>XP</span></li>' + tg.rows.map((r) => '<li' + (r === tg.sweet ? ' class="sweet"' : '') + '><span class="mn">T' + r.t + (r === tg.sweet ? ' ★' : '') + '</span><span class="mt">' + (r.n < 2 ? '1 run' : '×' + r.n) + '</span><span class="mc">' + f(r.time) + '</span><span class="md ' + r.v + '" title="Up to 0.5 is comfortable, up to 1.2 risky, more is too hard for now. Under 75% success counts as risky, under 50% as too hard.">' + r1(r.dpm) + '</span><span class="ms' + (r.sr.m ? (r.sr.pct < 50 ? ' bad' : r.sr.pct < 75 ? ' warn' : ' good') : '') + '" title="' + (r.sr.m ? r.sr.w + ' of ' + r.sr.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (r.sr.m ? r.sr.pct + '%' : '–') + '</span><span class="mx ' + (r.xp ? peers.Xp.color(r.xp / 100) : '') + '" title="XP for this tier at your level">' + (r.xp ? r.xp + '%' : '') + '</span></li>').join('') + '</ul><div class="muted small">All your maps count here, whatever Today or All says: up to 10 per tier, newest first. The app cannot see the numbers on your gear, so it goes by how your maps went. Swap your gear and it follows.</div>'
        : '<div class="muted small">Play a few maps (30 seconds or more) and each tier shows up here.</div>';
    }
    el.innerHTML = everyone.length
      ? bar + (n ? tiles : '') + (tg.line ? '<div class="mhtier">' + tg.line + '</div>' : '')
        + (view === 'tier' || rows.length ? list : '<div class="muted small">No maps today yet. Pick <b>All</b> to see the older ones.</div>')
        + '<div class="muted small mhfoot">Read from the game log while the app runs. A trip to the hideout and back through the portal counts; time in the hideout after you leave a map for good does not. <a href="#" id="mhClear">Clear history</a></div>'
      : '<div class="muted small">No maps yet. Each map you play shows up here with its time and your deaths, read from the game log.</div>';
    const c = $('#mhClear'); if (c) c.onclick = (e) => { e.preventDefault(); this.hist = []; store.set('mapHist', []); this.draw(); };
    this.bindMore();
  },
  // the Maps list shows the newest 25 runs; the button under it adds 50 older ones, down to the first run in the history. Another range starts again at 25
  shown: 25, shownRange: '',
  // the tier filter of the Maps and By map lists: the waystone tier a run was (its level minus 64), 0 for what has none (the Trial of Chaos). '' is every tier
  tierNo(h) { return h.level >= 65 && h.level <= 80 ? h.level - 64 : 0; },
  tierMatch(h, tier) { return tier === '' || String(this.tierNo(h)) === tier; },
  tierPick(view) { // the tier asked for, when the view has the filter and there are runs of that tier
    const t = store.get('mhTier', ''); return (view === 'maps' || view === 'map') && t !== '' && this.hist.some((h) => String(this.tierNo(h)) === t) ? t : '';
  },
  tierBar(view, tier) {
    if (view !== 'maps' && view !== 'map') return '';
    const n = {}; this.hist.forEach((h) => { n[this.tierNo(h)] = (n[this.tierNo(h)] || 0) + 1; });
    const opts = Object.keys(n).map(Number).sort((a, b) => b - a).map((k) => '<option value="' + k + '"' + (String(k) === tier ? ' selected' : '') + '>' + (k ? 'T' + k : 'No tier (trials, battles)') + ' · ' + n[k] + '</option>').join('');
    return '<div class="mhtier"><label>Tier <select id="mhTier"><option value="">All tiers</option>' + opts + '</select></label></div>';
  },
  // By map: a click on a heading sorts by it, a second click turns it around. Each starts with the best first (fastest, fewest deaths, most runs, A to Z). The choice is kept.
  SORTS: { name: [(g) => g.name.toLowerCase(), 1], runs: [(g) => g.n, -1], avg: [(g) => g.total / g.n, 1], best: [(g) => g.best, 1], dead: [(g) => g.dead / g.n, 1], deadAll: [(g) => g.dead, -1], win: [(g) => (g.m ? g.w / g.m : null), -1] },
  sort: store.get('mhSort', null), // { k, rev } or null: the order of before (liked first, then most runs)
  nextSort(k) { return this.sort && this.sort.k === k ? { k, rev: !this.sort.rev } : { k, rev: false }; },
  setSort(k) { this.sort = this.nextSort(k); store.set('mhSort', this.sort); this.draw(); },
  sortGroups(groups) {
    const def = this.sort && this.SORTS[this.sort.k]; if (!def) return groups;
    const dir = this.sort.rev ? -def[1] : def[1], none = (v) => v == null || v === Infinity || Number.isNaN(v); // nothing to compare (no best time, nothing marked): last, either way
    return groups.slice().sort((a, b) => { const x = def[0](a), y = def[0](b); return none(x) || none(y) ? (none(x) ? 1 : 0) - (none(y) ? 1 : 0) : ((x > y) - (x < y)) * dir || b.n - a.n || a.name.localeCompare(b.name); });
  },
  byHead(live) {
    const ar = (k) => (live && this.sort?.k === k ? '<i class="srt">' + ((this.sort.rev ? -this.SORTS[k][1] : this.SORTS[k][1]) > 0 ? '▲' : '▼') + '</i>' : ''), cell = (k, label, tip) => '<span' + (tip ? ' title="' + tip + '"' : '') + (live ? ' data-mhsort="' + k + '"' : '') + '>' + label + ar(k) + '</span>';
    const pair = (k, l, k2, l2, tip) => (live ? '<span title="' + tip + '" data-mhsort="' + k + '">' + l + ar(k) + ' / <b data-mhsort="' + k2 + '">' + l2 + ar(k2) + '</b></span>' : '<span title="' + tip + '">' + l + ' / ' + l2 + '</span>');
    return '<li class="hd">' + cell('name', 'Map') + cell('runs', 'Runs') + pair('avg', '⏱ Avg', 'best', 'Best', 'Average time / fastest run') + pair('dead', '💀 Avg', 'deadAll', 'Total', 'Average deaths a map / deaths in total') + cell('win', 'Success') + '</li>';
  },
  limit(range) { if (this.shownRange !== range) { this.shownRange = range; this.shown = 25; } return this.shown; },
  moreBtn(total) { const left = total - this.shown; return left > 0 ? '<button class="mhbtn mhmore" id="mhMore" title="Show older runs">Show ' + Math.min(50, left) + ' more <small>(' + left + ' not shown)</small></button>' : ''; },
  bindMore() { const b = $('#mhMore'); if (b) b.onclick = (e) => { e.preventDefault(); this.shown += 50; this.draw(); }; },
  // outside a map (after the campaign), under the next step: the map you left that is not done yet (ongoing, with a Mark complete button), or the last one you finished
  drawLast() {
    this.drawStats();
    const el = $('#lastMap'); if (!el) return;
    // only in the hideout or a town: in another kind of area (a league tower, the Abyss, a Delirium or Breach instance) the last map's card was a stale card that looked like the area you just walked into
    const r = this.run, id = String(peers.Xp.area?.id || ''), show = !!r && peers.Campaign.flat.length && peers.Campaign.campaignDone() && !/^Map|Endgame|^Conquerors_Castle_|^G3_10$|^Sanctum_/i.test(id) && (!id || /hideout|town/i.test(id)) && !this.isFolded();
    el.classList.toggle('hidden', !show);
    if (!show) return;
    if (!this.folding) { el.classList.remove('folding'); el.style.maxHeight = ''; }
    const over = r.done || clock.now() - (r.left || r.beat || r.at || 0) > 3 * 3600000; // not finished, but left a long time ago: no longer ongoing
    el.classList.toggle('fav', this.isFav(r.id)); el.classList.toggle('dis', this.isDis(r.id));
    el.innerHTML = '<span class="lml' + (this.isFav(r.id) ? ' favl' : this.isDis(r.id) ? ' disl' : '') + '">' + (this.isFav(r.id) ? 'Liked' : this.isDis(r.id) ? 'Disliked' : over ? 'Last' : 'Current') + '</span><b>' + this.iconHtml(r.id, r.level) + esc(r.name || 'Map') + '</b><span class="mc" title="' + (over ? 'Time in the map' : 'Time so far. It stands still while you are out, and going back in through the portal adds the time away') + '">⏱ ' + this.f(this.ms()) + '</span><span>' + esc(this.tierOf(r.level)) + '</span>'
      + (r.deaths ? '<span class="md bad">💀 ' + r.deaths + '</span>' : '')
      + '<span class="mbtns">' + this.favBtn(r.id) + this.doneChip(r) + this.btns(r, over) + '</span>';
  },
  // 👍 liked maps (the favorites of before, kept under the same name) and 👎 disliked ones: the kinds of map you rate (by the game's id for the map, the same one By map groups by). { id: name }
  favs: store.get('mapFavs', {}), dis: store.get('mapDis', {}),
  isFav(id) { return !!id && !!this.favs[id]; },
  isDis(id) { return !!id && !!this.dis[id]; },
  pos(id) { return this.isFav(id) ? 0 : this.isDis(id) ? 2 : 1; }, // liked first, disliked last
  favName(id) { const r = this.run, a = peers.Xp.area; return (r && r.id === id && r.name) || (a && a.id === id && a.name) || (this.hist.find((h) => h.id === id && h.name) || {}).name || this.favs[id] || this.dis[id] || ''; },
  // the two thumbs: small in the lists, buttons on the map card
  // the picture before a run's name: the waystone of its tier for a map (tier 1's when the level says none), the Inscribed Ultimatum for the Trial of Chaos, nothing for anything else.
  // level is the one the history keeps (the waystone's tier plus 64). A picture that cannot be loaded is simply left out (lib/icons.js)
  iconHtml(id, level) {
    const chaos = /^G3_10$/.test(String(id)), sek = /^Sanctum_/.test(String(id)), way = /^Map/i.test(String(id)), tier = level >= 65 && level <= 80 ? level - 64 : 1;
    if (!chaos && !sek && !way) return '';
    return '<img class="mk" src="' + iconUrl(chaos ? ULTIMATUM : sek ? BARYA : WAYSTONE_ART[tier - 1]) + '" title="' + (chaos ? 'Trial of Chaos' : sek ? 'Trial of the Sekhemas' : 'Waystone' + (tier > 1 || level >= 65 ? ', tier ' + tier : '')) + '" alt="" loading="lazy">';
  },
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
    if (document.hidden || document.body.classList.contains('collapsed') || peers.Juice.reduced()) return;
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
  // the Trial of Chaos (area G3_10) and the Trial of the Sekhemas (Sanctum_...) are run like a map, but only at their endgame level (in the campaign they are level 38 and 22, a step of the story). They have no tier: level 0 keeps them out of the tier advice
  trialId(id) { return /^(G3_10$|Sanctum_)/.test(String(id)); },
  // a Conquerors' battle (the Karui's offence or defence, the siege of a castle…) is run like a map and has no tier either, so it is treated like a trial: level 0, the log's level kept as raw
  conqId(id) { return CONQ_ID.test(String(id)); },
  isTrial(d) { return (this.trialId(d?.id) || this.conqId(d?.id)) && d.level === 0 && d.raw >= 60; },
  adj(d) {
    if ((this.trialId(d?.id) || this.conqId(d?.id)) && d.level >= 60) return { ...d, level: 0, raw: d.level };
    return d && this.plain(d.id) && this.off() ? { ...d, level: d.level - this.off(), raw: d.level } : d; // level: for the tier; raw: what the game generated (XP uses that)
  },
  // the Trialmaster (Chaos) or the Advisor after the boss (Sekhemas) says it when you win: the run is a success, the clock stops
  onTrialWon() { const r = this.run; if (r && this.trialId(r.id) && r.since && !r.done) this.complete('win'); },
  shift() {
    const old = this.off(), now = (old + 1) % 4, by = old - now; store.set('mapLvOff', now); // 0, 1, 2, 3 levels of bonus (tablets, cleansed areas...)
    if (this.run && this.plain(this.run.id)) { this.run.level += by; this.save(); }
    this.draw(); this.drawLast(); if (peers.Campaign.flat.length && peers.Campaign.mapNow()) peers.Campaign.showZone(peers.Campaign.sel ?? peers.Campaign.cur);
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
  redrawCard() { this.draw(); this.drawLast(); if (peers.Campaign.flat.length && peers.Campaign.mapNow()) peers.Campaign.showZone(peers.Campaign.sel ?? peers.Campaign.cur); },
  // mark as complete: the clock stops, the run goes into the history now (so the averages use it) and stays as it is, even if you go back in
  complete(result) {
    const r = this.run; if (!r) return;
    r.result = result === 'fail' ? 'fail' : 'win'; this.ask = false;
    if (r.done) { const h = this.hist.find((x) => x.at === r.at && x.id === r.id); if (h) { h.result = r.result; store.set('mapHist', this.hist); } this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r)); return; } // already done: only the choice changes
    if (r.since) { r.spent += Math.max(0, clock.now() - r.since); r.since = 0; }
    this.depFlush(r, clock.now());
    r.left = 0; r.done = true; this.archive(r); if (this.hist[0] && this.hist[0].at === r.at && this.hist[0].id === r.id) r.arch = true;
    this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r));
  },
  // the reward for marking a map done: a banner across the card says how it went, with a burst of confetti for a success
  // (a new best time and a death-free run get their own words), or a quiet red shake for a failure
  doneFx(r) {
    if (!r || document.hidden || document.body.classList.contains('collapsed') || peers.Juice.reduced()) return;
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
  onDeath() { if (this.run?.since) { this.run.deaths++; if (this.run.inDep) this.run.depDeaths = (this.run.depDeaths || 0) + 1; this.save(); this.draw(); } },
  n: 0,
  save() { store.set('mapRun', this.run); },
  ms() { const r = this.run; return r ? r.spent + (r.since ? clock.now() - r.since : 0) : 0; },
  depText(r) { return '🕳 Depths ' + this.f(this.depOf(r)) + (r?.depN > 1 ? ' ×' + r.depN : ''); },
  fmt() { const s = Math.floor(this.ms() / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); },
  tick() { const r = this.run; if (r?.since) { r.beat = clock.now(); if (++this.n % 5 === 0) { this.save(); this.drawStats(); } else if (this.statsOpen && clock.now() - r.since >= 10000) this.drawStats(); } const e = $('#mapClock'); if (e) { e.textContent = '⏱ ' + this.fmt(); e.className = 'mclock ' + this.paceClass(r?.id); } const dp = $('#mapDep'); if (dp) dp.textContent = this.depText(r); const l = $('.mhlive'); if (l) l.textContent = this.fmt(); const ld = $('.mhdep'); if (ld && r) ld.textContent = '🕳 ' + this.f(this.depOf(r)); }
};

// one time: the maps saved before this with level 71 or more were saved with the log's level; take the usual extra level off them (a level 71 map was a Tier 6 waystone)
if (!store.get('mapLvFix', false)) {
  const fix = (h) => { if (h && MapRun.plain(h.id) && h.level >= 71) h.level -= 1; };
  MapRun.hist.forEach(fix); fix(MapRun.run); store.set('mapHist', MapRun.hist); MapRun.save(); store.set('mapLvFix', true);
}
setInterval(() => MapRun.tick(), 1000);
if (api?.logAreas && !store.get('mapDepFill', false)) MapRun.fillDepths().catch(() => {});
if (api?.logBattles && !store.get('mapConqFill', false)) MapRun.fillBattles().catch(() => {});
// the Mapping tab draws when you open it (and then every second with the map clock)
$('#tabs [data-tab="mapping"]').addEventListener('click', () => MapRun.draw());
$('#tmMaps').addEventListener('change', (e) => { if (e.target.id === 'mhTier') { store.set('mhTier', e.target.value); MapRun.draw(); } });
$('#tmMaps').addEventListener('click', (e) => { const b = e.target.closest?.('#mhRange [data-r]'), v = e.target.closest?.('#mhView [data-v]'); if (b) { store.set('mapRange', b.dataset.r); MapRun.draw(); } if (v) { store.set('mhView', v.dataset.v); MapRun.draw(); } });
document.addEventListener('click', (e) => { const fv = e.target.closest?.('[data-maprate]'); if (fv) { e.stopPropagation(); MapRun.setRate(fv.dataset.mapid, fv.dataset.maprate); return; } if (e.target.closest?.('[data-tierfix]')) MapRun.shift(); const fl = e.target.closest?.('[data-flip]'); if (fl) { MapRun.flip(fl.dataset.flip); return; } const xl = e.target.closest?.('[data-excl]'); if (xl) { MapRun.exclude(xl.dataset.excl); return; } const b = e.target.closest?.('[data-mapdone],[data-mapchange],[data-mapres],[data-mapcancel]'); if (!b) return; e.stopPropagation(); if ('mapdone' in b.dataset || 'mapchange' in b.dataset) { MapRun.ask = true; MapRun.redrawCard(); } else if ('mapcancel' in b.dataset) { MapRun.ask = false; MapRun.redrawCard(); } else MapRun.complete(b.dataset.mapres); });
// "History" in the map card: the full window, on the Mapping tab
document.addEventListener('click', (e) => { const s = e.target.closest?.('[data-mhsort]'); if (s) MapRun.setSort(s.dataset.mhsort); });
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-maphist]')) return;
  peers.openInFull(() => $('#tabs [data-tab="mapping"]').click());
});
return MapRun;
}
