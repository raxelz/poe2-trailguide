// The run timer: start, pause, split by act, and the history of runs.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { showOn } from '../../lib/icons.js';
import { S } from '../../lib/state.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createTimer({ api, clock }) {
// ═════════════════════════════════════════════════════════════════════════
// SPEEDRUN TIMER — splits per act, driven by the area IDs in the game log (G1_… = Act 1, G2_… = Act 2, …)
// ═════════════════════════════════════════════════════════════════════════
const Timer = {
  ACTS: 6,
  run: store.get('timer.run2', null),  // { start, act, splits: {act: elapsed ms}, end (elapsed ms), char, last, g11, paused, pausedAt }
  pb: store.get('timer.pb2', null),    // { total, splits: {act: elapsed ms} }
  best: store.get('timer.best2', {}),  // best single segment per act (ms)
  ms(stamp) { if (!stamp) return clock.now(); const m = String(stamp).match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : clock.now(); },
  actOf(id) { const m = /^G(\d+)_/.exec(id || ''); return m ? +m[1] : null; },
  // cs = show hundredths (1:23:45.67)
  fmt(ms, signed, cs) {
    const neg = ms < 0, a = Math.abs(ms), t = Math.floor(a / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    const body = h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
    return (signed ? (neg ? '−' : '+') : '') + body + (cs ? '.' + String(Math.floor((a % 1000) / 10)).padStart(2, '0') : '');
  },
  // run time at wall-clock moment t, without paused time
  el(t) { const r = this.run; if (!r) return 0; if (r.end != null) return r.end; return Math.max(0, (r.pausedAt ?? t) - r.start - (r.paused || 0)); },
  save() { store.set('timer.run2', this.run); store.set('timer.pb2', this.pb); store.set('timer.best2', this.best); },
  async init() {
    showOn('#tStart', 'play', 'Start'); showOn('#tSplit', 'split', 'Split'); showOn('#tFinish', 'stop', 'Finish'); showOn('#tReset', 'reset', 'Reset');
    showOn('#mtStop', 'stop'); showOn('#ctStop', 'stop');
    $('#tStart').onclick = () => this.start(clock.now());
    $('#tPause').onclick = () => this.togglePause();
    $('#tSplit').onclick = () => this.split(clock.now());
    $('#tFinish').onclick = () => this.finish(clock.now());
    $('#tReset').onclick = () => this.reset();
    $('#tClearPb').onclick = (e) => { e.preventDefault(); this.pb = null; this.best = {}; this.save(); this.render(); toast('Personal best cleared'); };
    api.onTimer((cmd) => ({ pause: () => this.togglePause(), finish: () => this.finish(clock.now()), split: () => this.split(clock.now()), reset: () => this.reset() }[cmd]?.()));
    // runs that older versions started by themselves are dropped: the timer now only runs when you start it
    if (this.run && this.run.end == null && !this.run.manual) this.run = null;
    // catch up with the log: continue a running run (and learn which act you are in)
    try {
      const evs = await api.logAreas(this.run && this.run.end == null ? this.run.last : null);
      for (const e of evs) this.onEvent(e, true);
    } catch {}
    // a run that went quiet for over 12 hours (and isn't paused) was abandoned
    if (this.run && this.run.end == null && !this.run.pausedAt && this.run.last && clock.now() - this.ms(this.run.last) > 12 * 3600e3) this.run = null;
    this.save(); this.render();
    setInterval(() => this.tick(), 47);
    $('#mtPlay').onclick = (e) => { e.stopPropagation(); this.togglePause(); };
    $('#mtStop').onclick = (e) => { e.stopPropagation(); if (this.run && this.run.end == null) this.finish(clock.now()); };
    $('#ctPlay').onclick = () => this.togglePause();
    $('#ctStop').onclick = () => this.finish(clock.now());
    $('#ctHide').onclick = () => { this.showInCompact(false); toast('Timer hidden. Turn it back on in the Timer tab or in Settings', 4000); };
    $$('#tCompact').forEach((box) => (box.onchange = () => this.showInCompact(box.checked)));
    this.showInCompact(store.get('timer.compact', true));
  },
  // one setting with two checkboxes (Timer tab and Settings) and the ✕ on the compact timer
  showInCompact(on) { store.set('timer.compact', on); $$('#tCompact').forEach((box) => (box.checked = on)); this.render(); },
  // where the log last put you, as read at start-up: a manual start begins in that act even when the log no longer holds the campaign's start to replay
  seeArea(id) { this.seenAct ||= this.actOf(id) || undefined; },
  start(t, quiet) {
    const act = this.seenAct || 1;
    this.run = { manual: true, start: t, act, splits: {}, end: null, char: null, last: null, g11: t, paused: 0, pausedAt: null };
    this.save(); this.render(); if (!quiet) toast('⏱ Timer started — Act ' + act);
  },
  reset() { this.run = null; this.save(); this.render(); toast('⏱ Timer reset'); },
  togglePause() {
    const r = this.run; if (!r || r.end != null) { this.start(clock.now()); return; }   // nothing running → start a run
    const now = clock.now();
    if (r.pausedAt) { r.paused = (r.paused || 0) + (now - r.pausedAt); r.pausedAt = null; toast('▶ Timer resumed'); }
    else { r.pausedAt = now; toast('⏸ Timer paused'); }
    this.save(); this.render();
  },
  // close every act up to (not including) `toAct` at wall-clock time t
  advance(toAct, t, quiet) {
    const r = this.run, e = this.el(t);
    while (r.act < toAct && r.act <= this.ACTS) {
      r.splits[r.act] = e;
      const seg = e - (r.act > 1 ? r.splits[r.act - 1] : 0);
      if (!this.best[r.act] || seg < this.best[r.act]) this.best[r.act] = seg;
      if (!quiet) toast(`⏱ Act ${r.act} done in ${this.fmt(seg)} — total ${this.fmt(e)}`, 4000);
      r.act++;
    }
    if (r.act > this.ACTS) this.finish(t, quiet);
    this.save(); this.render();
  },
  split(t) { if (!this.run || this.run.end != null) return; this.advance(this.run.act + 1, t); },
  finish(t, quiet) {
    const r = this.run; if (!r || r.end != null) return;
    const e = this.el(t);
    if (r.act <= this.ACTS && r.splits[r.act] == null) { r.splits[r.act] = e; const seg = e - (r.act > 1 ? r.splits[r.act - 1] : 0); if (!this.best[r.act] || seg < this.best[r.act]) this.best[r.act] = seg; }
    r.end = e; r.pausedAt = null;
    const newPb = e < 24 * 3600e3 && (!this.pb || e < this.pb.total);
    if (newPb) this.pb = { total: e, splits: { ...r.splits }, char: r.char };
    this.save(); this.render();
    if (!quiet) toast(newPb ? `🏆 New personal best: ${this.fmt(e)}` : `⏹ Finished in ${this.fmt(e)}`, 6000);
  },
  // one log event: { id, time } for an area load, or { lvlName, level } for a level-up
  onEvent(ev, quiet) {
    // live events use the moment they arrive (sub-second); catch-up uses the log's whole-second timestamps
    const logT = this.ms(ev.time), t = !quiet && Math.abs(clock.now() - logT) < 3000 ? clock.now() : logT;
    // the timer never starts by itself: you start it (button or hotkey); once running it splits acts automatically
    if (ev.lvlName) {
      const r = this.run;
      if (r && r.end == null && !r.char) { r.char = ev.lvlName; this.save(); }
      return;
    }
    if (!ev.id) return;
    const n = this.actOf(ev.id);
    if (n) this.seenAct = n; // remember where you are, so a manual start begins in the right act
    if (!this.run || this.run.end != null) return;
    this.run.last = ev.time || this.run.last;
    if (n && n > this.run.act) this.advance(n, t, quiet);
    else if (/^Map/i.test(ev.id) && this.run.act >= 4) this.finish(t, quiet);   // first endgame map
    else this.save();
  },
  // fast tick: only the clock text (hundredths); the full table every ~half second
  tick() {
    const r = this.run, body = document.body.classList;
    const vis = $('#tab-timer').classList.contains('on') || body.contains('mini-timer') || (body.contains('compact') && r && r.end == null);
    if (!vis) return;
    if (++this.n % 10 === 0) return this.render();
    if (!r || r.end != null || r.pausedAt) return;
    const txt = this.fmt(this.el(clock.now()), false, true);
    $('#tTotal').textContent = txt; $('#mtTime').textContent = txt; $('#ctTime').textContent = txt;
  },
  n: 0,
  render() {
    const r = this.run, now = clock.now(), total = this.el(now), paused = !!r?.pausedAt;
    $('#tTotal').textContent = this.fmt(total, false, true);
    $('#tTotal').className = paused ? 'paused' : r && r.end != null ? (this.pb && this.pb.total === r.end ? 'pb' : 'done') : r ? 'running' : '';
    $('#tState').textContent = !r ? 'Press ▶ Start when you begin your run'
      : r.end != null ? 'Finished' + (r.char ? ' · ' + r.char : '')
      : (paused ? '⏸ PAUSED · ' : '') + `Act ${Math.min(r.act, this.ACTS)}` + (r.char ? ' · ' + r.char : '');
    const idle = !r || r.end != null, play = idle || paused ? 'play' : 'pause';
    showOn('#tPause', play, idle ? 'Start' : paused ? 'Resume' : 'Pause');
    let rows = '';
    for (let a = 1; a <= this.ACTS; a++) {
      const done = r && r.splits[a] != null, cur = r && r.end == null && r.act === a;
      const prev = r ? (a > 1 ? r.splits[a - 1] ?? null : 0) : null;
      const cum = done ? r.splits[a] : cur ? total : null;
      const seg = cum != null && prev != null ? cum - prev : null;
      const pbc = this.pb?.splits?.[a];
      let delta = '';
      if (cum != null && pbc != null && (done || cum > pbc - 60000)) { const d = cum - pbc; delta = `<span class="${d <= 0 ? 'ahead' : 'behind'}">${this.fmt(d, true)}</span>`; }
      const gold = done && this.best[a] && Math.abs(seg - this.best[a]) < 1000 ? ' gold' : '';
      rows += `<tr class="${cur ? 'cur' : ''}${done ? ' done' : ''}"><td>Act ${a}</td><td class="${gold}">${seg != null ? this.fmt(seg, false, true) : '—'}</td><td>${cum != null ? this.fmt(cum, false, true) : pbc != null ? '<span class="muted">' + this.fmt(pbc, false, true) + '</span>' : '—'}</td><td>${delta}</td></tr>`;
    }
    $('#tSplits tbody').innerHTML = rows;
    const sob = Object.values(this.best).reduce((x, y) => x + y, 0), h = S.hotkeys || {};
    $('#tPbInfo').innerHTML = (this.pb ? `Personal best <b>${this.fmt(this.pb.total)}</b>${this.pb.char ? ' (' + esc(this.pb.char) + ')' : ''}${sob ? ' · sum of best acts ' + this.fmt(sob) : ''}` : 'No personal best yet.')
      + `<br>Hotkeys: ${[['start / pause', h.timerPause], ['stop', h.timerFinish], ['split', h.timerSplit], ['reset', h.timerReset]].filter((x) => x[1]).map((x) => '<b>' + esc(x[1]) + '</b> ' + x[0]).join(' · ') || 'none set'} (change under ⚙)`;
    // mini timer (collapsed form)
    $('#mtAct').textContent = !r ? 'READY' : r.end != null ? 'DONE' : paused ? 'PAUSED' : 'ACT ' + Math.min(r.act, this.ACTS);
    $('#mtTime').textContent = this.fmt(total, false, true);
    showOn('#mtPlay', play); showOn('#ctPlay', play);
    const a = r ? (r.end != null ? Math.max(1, ...Object.keys(r.splits).map(Number)) : r.act) : 0, pbc = this.pb?.splits?.[a];
    $('#mtDelta').innerHTML = r && pbc != null ? `<span class="${total - pbc <= 0 ? 'ahead' : 'behind'}">${this.fmt(total - pbc, true)}</span>` : '';
    $('#miniTimer').classList.toggle('running', !!r && r.end == null && !paused);
    $('#miniTimer').classList.toggle('paused', paused);
    // compact mode shows the same as one line, only while a run is going (or paused). A finished run is not kept up there: its time is in the toast and on the Timer tab
    const done = !!r && r.end != null;
    $('#compactTimer').classList.toggle('hidden', !r || done || !store.get('timer.compact', true));
    $('#compactTimer').classList.toggle('done', done);
    $('#ctStop').classList.toggle('hidden', done);
    $('#ctPlay').title = done ? 'Start a new run' : 'Pause / resume';
    $('#compactTimer').classList.toggle('paused', paused);
    for (const [to, from] of [['#ctAct', '#mtAct'], ['#ctTime', '#mtTime']]) $(to).textContent = $(from).textContent;
    $('#ctDelta').innerHTML = $('#mtDelta').innerHTML;
  }
};
return Timer;
}
