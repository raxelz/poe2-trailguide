// The level and XP badges in the title bar, and the zone-by-zone level guide (GuyThatDies' campaign EXP guide) they compare with.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, esc, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createXp({ api, parts }) {
// ═════════════════════════════════════════════════════════════════════════
// XP PENALTY
// ═════════════════════════════════════════════════════════════════════════
// recommended levels per zone (GuyThatDies' campaign-EXP guide)
const Guide = {
  z: {}, async init() { this.z = (await api.data('levels'))?.zones || {}; },
  norm(n) { return String(n || '').toLowerCase().replace(/\s*\(.*?\)|\s*—.*$/g, '').replace(/^the /, '').trim(); },
  get(name) { const n = this.norm(name); for (const k in this.z) if (this.norm(k) === n) return this.z[k]; return null; },
  // compare the character level with the guide's entry level
  status(g, L) { if (!g?.lvl || !L) return ''; const diff = L - g.lvl; return diff >= 0 ? 'good' : diff >= -1 ? 'warn' : 'bad'; },
  line(name, L) {
    const g = this.get(name); if (!g) return '';
    const st = this.status(g, L);
    const lvl = g.lvl ? `<b>Guide: be Lv ${g.lvl}</b>${L ? ` <span class="gs ${st}">${st === 'good' ? '✓ you are ' + L : st === 'warn' ? 'you are ' + L + ' — close' : 'you are ' + L + ' — level a bit first'}</span>` : ''}` : '';
    return (g.great ? '<span class="great">⚡ great EXP zone</span>' : '') + lvl;
  },
  html(name, L) {
    const g = this.get(name); if (!g) return '';
    return `<div class="guide">${this.line(name, L)}${g.note ? `<div class="gn">${esc(g.note)}</div>` : ''}</div>`;
  }
};

const Xp = {
  logOk: null,
  char: store.get('xp.char', null),   // { name, level }
  area: store.get('xp.area', null),   // { level, id, name }
  manual: { char: null, area: null },
  safe(L) { return 3 + Math.floor(L / 16); },
  // PoE2 experience multiplier (poe2wiki.net "Experience"; GuyThatDies' campaign-EXP guide, valid up to level 65):
  // ((L + 5) / (L + 5 + d^2.5))^1.3, d = levels outside the threshold 3 + floor(L / 16)
  mult(L, A) {
    const d = Math.max(Math.abs(L - A) - this.safe(L), 0);
    if (!d) return 1;
    return Math.max(0.01, Math.pow((L + 5) / (L + 5 + Math.pow(d, 2.5)), 1.3));
  },
  color(m) { return m >= 0.999 ? 'good' : m >= 0.7 ? 'warn' : 'bad'; },
  init() {
    $('#xpLvlIn').oninput = (e) => { this.manual.char = +e.target.value || null; this.render(); };
    $('#xpAreaIn').oninput = (e) => { this.manual.area = +e.target.value || null; this.render(); };
    $('#xpPill').onclick = () => parts.openInFull(() => {
      $('#tabs [data-tab="settings"]').click();
      $('#setAbout').open = true;
      $('#xpHow').open = true;
      $('#xpHow').scrollIntoView();
    });
    this.render();
  },
  onLevel(d) { this.char = { name: d.name, level: d.level }; store.set('xp.char', this.char); this.manual.char = null; this.render(); if (parts.Campaign.flat.length) parts.Campaign.showZone(parts.Campaign.sel ?? parts.Campaign.cur); },
  // a new character has no level until its first level-up; the old one's would be wrong
  forgetLevel() { this.char = null; store.set('xp.char', null); this.manual.char = null; this.render(); },
  onArea(d) { this.area = { level: d.level, id: d.id, name: '', time: d.time || '' }; this.manual.area = null; this.pendingName = true; store.set('xp.area', this.area); this.render(); },
  // time: when the log said so. A scene line older than the area cannot be its name: the hideout's line is still the newest one when the game has only just logged the new map (a reload then replays the log), and the map's own line follows a moment later
  onZoneName(n, quiet, time) { if (this.area && this.pendingName && !(time && this.area.time && time < this.area.time)) { this.area.name = n; parts.MapRun.setName(this.area.id, n); parts.MapRun.draw(); this.pendingName = false; store.set('xp.area', this.area); this.render(); if (!quiet) this.warn(); if (parts.Campaign.flat.length) parts.Campaign.showZone(parts.Campaign.sel ?? parts.Campaign.cur); } },
  // short warning when you walk into an area that costs XP
  warn() {
    const L = this.char?.level, A = this.area?.level; if (!L || !A) return;
    const m = this.mult(L, A);
    if (m < 0.999) toast(`⚠ XP ${Math.round(m * 100)}% here — area ${A} vs your level ${L} (${A > L ? 'too high' : 'too low'})`, 4000);
  },
  source() {
    const el = $('#xpSource'); if (!el) return;
    if (this.logOk === false) { el.innerHTML = '<span class="bad">○ Game log not connected</span> <span class="muted">— set the Client.txt path under ⚙ so level and area level update by themselves.</span>'; return; }
    if (this.logOk === null) { el.textContent = ''; return; }
    el.innerHTML = '<span class="okc">● Reading from the game log</span> <span class="muted">— ' +
      (this.char?.level ? 'level ' + this.char.level + (this.char.name ? ' (' + esc(this.char.name) + ')' : '') : 'no level-up found yet; fills in at your next level-up') + ' · ' +
      (this.area?.level ? 'area ' + this.area.level : 'enter any area') + '</span>';
  },
  render() {
    this.source();
    const L = this.manual.char || this.char?.level, A = this.manual.area || this.area?.level;
    if (document.activeElement !== $('#xpLvlIn')) $('#xpLvlIn').value = L || '';
    if (document.activeElement !== $('#xpAreaIn')) $('#xpAreaIn').value = A || '';
    $('#xpChar').textContent = L ? `${this.char?.name && !this.manual.char ? this.char.name + ' · ' : ''}Lv ${L}` : 'unknown — level up once or type it below';
    $('#xpArea').textContent = A ? `${this.area?.name && !this.manual.area ? this.area.name + ' · ' : ''}Lv ${A}` : 'enter an area';
    // your level, next to the XP badge in compact mode (the full window has it by your character's name)
    $('#lvPill').innerHTML = `${LV_ICON}<span>${esc(this.char?.level)}</span>`;
    $('#lvTip').innerHTML = `<b>Your level: ${esc(this.char?.level)}</b><p class="go">Click to open your Character page.</p>`;
    $('#lvPill').classList.toggle('hidden', !this.char?.level);
    const pill = $('#xpPill');
    if (!L || !A) { $('#xpPct').textContent = '—'; $('#xpCard').className = 'xpcard'; $('#xpVerdict').textContent = ''; pill.classList.add('hidden'); this.renderTables(L); return; }
    const m = this.mult(L, A), c = this.color(m), s = this.safe(L), diff = A - L;
    $('#xpPct').textContent = Math.round(m * 100) + '%';
    $('#xpCard').className = 'xpcard ' + c;
    $('#xpVerdict').textContent = (L > 65 ? '(rough estimate above level 65) ' : '') + (m >= 0.999
      ? (diff > 0 ? `${diff} above you — full XP, good spot` : diff < 0 ? `${-diff} below you — still full XP (${s + diff >= 1 ? s + diff + ' more and it drops' : 'at the edge'})` : 'same level — full XP')
      : (diff > 0 ? `${diff - s} level${diff - s > 1 ? 's' : ''} too high — survive it or level a bit first` : `${-diff - s} level${-diff - s > 1 ? 's' : ''} too low — move on to a higher area`));
    pill.innerHTML = `${XP_ICON}<span>${Math.round(m * 100)}%</span>`; pill.className = 'pill xp ' + c;
    this.renderTip(L, A, m);
    this.renderTables(L, A);
  },
  // the sum behind the badge, shown while the mouse is over it
  renderTip(L, A, m) {
    const s = this.safe(L), out = Math.abs(A - L) - s;
    $('#xpTip').innerHTML = `<b class="${this.color(m)}">${Math.round(m * 100)}% XP in this area</b>
      <dl><dt>Your level</dt><dd>${L}</dd><dt>Area level</dt><dd>${A}</dd><dt>Full XP</dt><dd>areas ${Math.max(1, L - s)}–${Math.min(100, L + s)}</dd></dl>
      <p>That’s your level ±${s}: 3, plus 1 for every 16 levels.</p>
      ${out > 0 ? `<p class="${this.color(m)}">This area is ${out} level${out > 1 ? 's' : ''} too ${A > L ? 'high' : 'low'}.${L > 65 ? ' The % is a rough estimate above level 65.' : ''}</p>` : ''}
      <p class="go">Click to open the XP guide.</p>`;
  },
  renderRule(L) {
    const bands = [[1, 15], [16, 31], [32, 47], [48, 63], [64, 79], [80, 95], [96, 100]];
    $('#xpRule').innerHTML = bands.map(([a, b]) => `<span class="${L >= a && L <= b ? 'on' : ''}"><b>±${this.safe(a)}</b><small>Lv ${a}${b > a ? '–' + b : '+'}</small></span>`).join('');
  },
  renderTables(L, A) {
    this.renderRule(L);
    if (!L) { $('#xpRange').innerHTML = $('#xpBars').innerHTML = $('#xpMaps').innerHTML = '<div class="muted small">Needs your character level.</div>'; return; }
    const s = this.safe(L), lo = Math.max(1, L - s), hi = Math.min(100, L + s);
    $('#xpRange').innerHTML = `<div class="xprange"><b>Area level ${lo} – ${hi}</b> <span class="muted">(±${s} around Lv ${L})</span></div>`
      + (this.area?.name && !this.manual.area ? Guide.html(this.area.name, L) : '');
    let rows = '';
    for (let a = Math.max(1, L - s - 6); a <= Math.min(100, L + s + 6); a++) {
      const m = this.mult(L, a);
      rows += `<div class="xpbar ${a === A ? 'cur' : ''}"><span class="al">${a}</span><span class="track"><i class="${this.color(m)}" style="width:${Math.max(1, m * 100)}%"></i></span><span class="pc">${Math.round(m * 100)}%</span></div>`;
    }
    $('#xpBars').innerHTML = rows;
    // waystone tier → area level (tier 1 = 65 … tier 16 = 80)
    const tiers = []; for (let t = 1; t <= 16; t++) { const a = 64 + t, m = this.mult(L, a); tiers.push({ t, a, m }); }
    const ok = tiers.filter((x) => x.m >= 0.999);
    $('#xpMaps').innerHTML = L < 55 ? '<span class="muted">Comes into play once you reach the endgame (area level 65+).</span>'
      : ok.length ? `Full XP: <b>Tier ${ok[0].t}–${ok[ok.length - 1].t}</b> <span class="muted">(area ${ok[0].a}–${ok[ok.length - 1].a})</span>` + `<div class="tiers">${tiers.map((x) => `<span class="${this.color(x.m)}" title="area ${x.a}: ${Math.round(x.m * 100)}% XP">T${x.t}</span>`).join('')}</div>`
      : `<span class="bad">No waystone tier gives full XP at Lv ${L}.</span><div class="tiers">${tiers.map((x) => `<span class="${this.color(x.m)}" title="area ${x.a}: ${Math.round(x.m * 100)}% XP">T${x.t}</span>`).join('')}</div>`;
  }
};

// level: a medal; XP: the letters "XP" drawn as a small emblem
const LV_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 7 2.2 11.4 6 9.7l3.8 1.7L8.5 7Z" fill="currentColor"/><circle cx="6" cy="4.5" r="3.4" fill="currentColor"/></svg>';
const XP_ICON = '<svg class="hb" width="22" height="14" viewBox="0 0 18 12" aria-hidden="true"><text x="9" y="9.7" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing=".3" fill="currentColor">XP</text></svg>';
return { Guide, Xp };
}
