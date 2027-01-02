// The on-screen layer, from the overlay's page: works out what the widgets should say (the map's clock, its name and tier, today's maps, the Trial you are in) and sends it
// to the layer about once a second while the layer is on, and runs its switch and "Arrange" button in Settings. The layer itself is main/hud.js and renderer/hud.js.
import { $, toast } from '../../lib/dom.js';
import { S } from '../../lib/state.js';
import { store } from '../../lib/store.js';

export function createHud({ api, clock, peers }) {
  const Hud = {
    on: false, edit: false, timer: 0, seen: undefined, known: false, plateT: 0,
    // what each widget needs, as plain numbers and words (renderer/features/hud/model.js turns them into what you see)
    // the map you are in: its name and tier, the XP it costs, the clock, the deaths and the Depths
    mapPart(run, here) {
      const MR = peers.MapRun, off = MR.plain(run.id) ? MR.off() : 0, raw = (run.level || 0) + off, L = peers.Xp.manual.char || peers.Xp.char?.level, m = L && raw ? peers.Xp.mult(L, raw) : 1;
      const tier = /^Map/i.test(run.id) && raw >= 65 && raw <= 80 ? 'Tier ' + (raw - 64 - off) : raw ? 'Area ' + raw : '';
      return {
        name: run.name || here.name || 'Map', tier, xp: raw && m < 0.999 ? { pct: Math.round(m * 100), cls: peers.Xp.color(m) } : null,
        ms: MR.ms(), running: !!run.since, pace: MR.paceClass(run.id), deaths: run.deaths || 0,
        dep: run.dep || run.inDep ? { ms: MR.depOf(run), n: run.depN || 0, in: !!run.inDep } : null,
        done: !!run.done, result: run.result || '',
      };
    },
    snapshot() {
      const MR = peers.MapRun, run = MR.run, here = peers.Campaign.mapNow?.(), endgame = peers.Campaign.flat.length && peers.Campaign.campaignDone();
      const snap = { at: clock.now(), map: null, stats: null, trial: null };
      if (here && run) snap.map = this.mapPart(run, here);
      if (endgame) { const S = MR.stats('today'); if (S.n) snap.stats = { n: S.n, avg: S.total / S.n, dead: S.dead / S.n }; }
      snap.trial = this.trial();
      return snap;
    },
    // the Trial you are in: the Trial of Chaos (how far you are) or the Trial of the Sekhemas (keys and Death Crystals)
    trial() {
      const T = peers.Trial; if (!(T.on || T.chaos) || !peers.Chars.live()) return null;
      if (T.chaos) { const c = T.chaos; return { title: 'Trial of Chaos', state: c.won ? 'Blessing received' : c.stage === 'final' ? 'Final trial' : c.stage === 'half' ? 'Halfway' : 'Trial ongoing', keys: [], crystals: 0 }; }
      const rank = (k) => ['gold', 'silver', 'bronze'].indexOf(k.toLowerCase()) >>> 0;
      return { title: 'Trial of the Sekhemas', state: T.bossDown ? 'Boss defeated' : 'Trial ongoing', keys: Object.keys(T.keys).sort((a, b) => rank(a) - rank(b)).map((k) => ({ kind: k, n: T.held(k) })), crystals: T.crystals || 0 };
    },
    // a map has started (a run we had not seen, with the layer on): the panel folds to its icon, since the widgets say what the panel would. Once per map: opening it again stays open.
    // The run that is going when the layer turns on (or the app starts) is not a start.
    watch(snap) {
      const run = snap.map ? peers.MapRun.run : null;
      if (run && this.seen !== undefined && run !== this.seen && !this.edit && store.get('hudCollapse', true)) api.collapse(true, 'orb');
      this.seen = run || (this.seen === undefined ? null : this.seen);
    },
    push() { if (!this.on) { this.seen = undefined; return; } const snap = this.snapshot(); this.watch(snap); api.hudPush(snap); },
    // the layer was turned on or off, or put into arranging (here, or by the hotkey or the tray)
    status(s) {
      const was = this.on, known = this.known; this.on = !!s?.on; this.edit = !!s?.edit; this.known = true;
      // the layer was just turned on (not: it was already on when the app started): the panel goes to the top-left of the screen as the icon
      if (known && !was && this.on && store.get('hudCollapse', true)) api.collapse(true, 'orb', true);
      const sw = $('#hudOn'); if (sw) sw.checked = this.on;
      const hb = $('#btnHud'); if (hb) hb.classList.toggle('on', this.on);
      const pl = $('#hudPlate'); if (pl && s && s.opacity !== undefined && document.activeElement !== pl) pl.value = String(s.opacity);
      const eb = $('#hudEditBtn'); if (eb) eb.textContent = this.edit ? 'Done arranging' : 'Arrange the widgets…';
      if (this.on) this.push();
    },
    async init() {
      api.onHudStatus((s) => this.status(s));
      this.status(await api.hudStatus());
      const hb = $('#btnHud'), key = (S.hotkeys?.hud || '').replace(/Control/g, 'Ctrl'), arr = (S.hotkeys?.hudEdit || '').replace(/Control/g, 'Ctrl');
      if (hb) {
        // a click turns the layer on or off; a right-click arranges the widgets (the layer is click-through, so they cannot be dragged until then)
        hb.onclick = async () => { this.status(await api.hudSet(!this.on)); if (this.on) toast('On-screen widgets ON — right-click ▣ to move them (' + (arr || 'Ctrl+Shift+L') + ')', 6000); };
        hb.oncontextmenu = async (e) => { e.preventDefault(); this.status(await api.hudEdit(!this.edit)); };
        hb.title = 'On-screen widgets: the map’s clock and more, drawn over the game' + (key ? ' (' + key + ')' : '') + '. Right-click to move them.';
      }
      const cb = $('#hudCollapse'); if (cb) { cb.checked = store.get('hudCollapse', true); cb.onchange = () => store.set('hudCollapse', cb.checked); }
      const pl = $('#hudPlate'); if (pl) pl.oninput = () => { clearTimeout(this.plateT); this.plateT = setTimeout(() => api.hudOpacity(+pl.value), 200); };
      const sw = $('#hudOn'); if (sw) sw.onchange = async () => this.status(await api.hudSet(sw.checked));
      const eb = $('#hudEditBtn'); if (eb) eb.onclick = async () => this.status(await api.hudEdit(!this.edit));
      const rs = $('#hudResetBtn'); if (rs) rs.onclick = () => api.hudReset();
      this.timer = setInterval(() => this.push(), 1000);
    },
  };
  return Hud;
}
