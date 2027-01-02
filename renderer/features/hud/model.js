// The on-screen layer's widgets: what each one says, from the snapshot the overlay's page sends (features/hud/hud.js makes it), and the same for arranging them.
// Plain functions of their input, so they are tested on their own; the layer's page (renderer/hud.js) only puts the result on the screen.

export const WIDGETS = [
  ['clock', 'Map clock and deaths'],
  ['map', 'Map name, tier and XP'],
  ['stats', 'Today’s maps'],
  ['trial', 'Trial progress'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// m:ss (h:mm:ss past an hour), the same as the map card's clock
export function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
}

// the map's time now: what the snapshot said at the moment it was made, plus the time since if the clock is running
export const elapsed = (ms, running, at, now) => (running ? ms + Math.max(0, now - at) : ms);

const clockHtml = (snap, now) => {
  const m = snap.map, t = elapsed(m.ms, m.running, snap.at, now), dep = m.dep ? elapsed(m.dep.ms, m.dep.in, snap.at, now) : 0;
  return '<span class="clk ' + esc(m.pace || '') + '">⏱ ' + fmt(t) + '</span>'
      + (m.deaths ? '<span class="dth">💀 ' + m.deaths + '</span>' : '')
      + (m.dep ? '<span class="dep">Depths ' + fmt(dep) + (m.dep.n > 1 ? ' ×' + m.dep.n : '') + '</span>' : '')
      + (m.done ? '<span class="dn ' + (m.result === 'fail' ? 'bad' : 'ok') + '">' + (m.result === 'fail' ? '✗ Failed' : '✓ Done') + '</span>' : '');
};
const mapHtml = (m) => {
  return '<b class="nm">' + esc(m.name || 'Map') + '</b>' + (m.tier ? '<span class="tr">' + esc(String(m.tier).replace(/^Tier /, 'T')) + '</span>' : '')
      + (m.xp ? '<span class="xp ' + esc(m.xp.cls || '') + '">XP ' + m.xp.pct + '%</span>' : '');
};
const statsHtml = (s) => {
  return '<span class="lb">Today</span><span>' + s.n + ' map' + (s.n === 1 ? '' : 's') + '</span><span>avg ' + fmt(s.avg) + '</span><span>💀 ' + (Math.round(s.dead * 10) / 10) + '</span>';
};
const trialHtml = (t) => {
  return '<b class="nm">' + esc(String(t.title).replace(/^Trial of (the )?/, '')) + '</b>' + (t.state && t.state !== 'Trial ongoing' ? '<span class="st">' + esc(t.state) + '</span>' : '')
      + ((t.keys || []).length ? '<span class="ks">' + t.keys.map((k) => '<i class="key ' + esc(String(k.kind).toLowerCase()) + (k.n ? '' : ' none') + '">🗝 ' + k.n + '</i>').join('') + '</span>' : '')
      + (t.crystals ? '<span class="cr">💎 ' + t.crystals + '</span>' : '');
};

// what each widget shows for a snapshot; '' means there is nothing to show (the widget stays away)
export function widgetHtml(id, snap, now) {
  if (!snap) return '';
  if (id === 'clock') return snap.map ? clockHtml(snap, now) : '';
  if (id === 'map') return snap.map ? mapHtml(snap.map) : '';
  if (id === 'stats') return snap.stats && snap.stats.n ? statsHtml(snap.stats) : '';
  if (id === 'trial') return snap.trial ? trialHtml(snap.trial) : '';
  return '';
}

// what the widgets show while you arrange them and the game has nothing to say
export const SAMPLE = {
  at: 0,
  map: { name: 'Cenotes', tier: 'Tier 15', xp: { pct: 100, cls: '' }, ms: 754000, running: false, pace: '', deaths: 1, dep: { ms: 72000, n: 2, in: false }, done: false, result: '' },
  stats: { n: 5, avg: 552000, dead: 0.4 },
  trial: { title: 'Trial of the Sekhemas', state: 'Trial ongoing', keys: [{ kind: 'Gold', n: 2 }, { kind: 'Silver', n: 1 }], crystals: 0 },
};

// the widgets' places for the page: left and top as a share of the screen, the size as a scale
export function placeStyle(w) { return 'left:' + (w.x * 100).toFixed(3) + 'vw;top:' + (w.y * 100).toFixed(3) + 'vh;transform:scale(' + w.s + ')'; }

// a widget dragged by (dx, dy) pixels on a screen of this size, kept on the screen
export function moved(w, dx, dy, screenW, screenH) {
  const c = (v) => Math.min(0.98, Math.max(0, v));
  return { ...w, x: c(w.x + dx / screenW), y: c(w.y + dy / screenH) };
}

// the wheel over a widget: a step bigger or smaller, within 0.5 to 3
export function scaled(w, deltaY) { return { ...w, s: Math.min(3, Math.max(0.5, Math.round((w.s * (deltaY < 0 ? 1.1 : 1 / 1.1)) * 100) / 100)) }; }
