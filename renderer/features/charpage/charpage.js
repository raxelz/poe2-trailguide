// The Character tab: the page about the character you play (who, where you are in the route, the build from the game's build planner, preferences).
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, esc, toast } from '../../lib/dom.js';
import { iconUrl } from '../../lib/icons.js';
import { MOBA } from '../../lib/links.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createCharPage({ api, clock, peers }) {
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
      else if (a === 'switch') peers.Chars.switchTo(b.dataset.name);
      else if (a === 'newchar') peers.Chars.newCharacter();
      else if (a === 'ctab') { this.tab = b.dataset.t; store.set('charTab', this.tab); this.draw(); el.scrollTop = 0; }
      else if (a === 'wset') { this.set = +b.dataset.n; this.draw(); }
      else if (a === 'importbuild') this.importBuild({ download: b.dataset.dl });
      else if (a === 'addbuild') { this.impOpen = true; this.pollDl(true); this.draw(); }
      else if (a === 'closeimp') { this.impOpen = false; this.draw(); }
      else if (a === 'pickbuild') this.importBuild();
      else if (a === 'open') api.open(b.dataset.url);
      else if (a === 'usebuild' || a === 'gamebuild') {
        const mine = store.get('homeBuild', {}); if (a === 'usebuild') mine[peers.Chars.active] = b.dataset.file; else delete mine[peers.Chars.active];
        store.set('homeBuild', mine); this.draw();
      }
    });
    // a build file just downloaded (from Mobalytics, say): offer it at once
    api.onBuildFound && api.onBuildFound((b) => { this.load(); toast('Build file downloaded: “' + b.name + '”', 15000, { label: 'Add to my builds', fn: () => this.importBuild({ download: b.file }) }); });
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
        const mine = store.get('homeBuild', {}), v = e.target.value; if (v === '__game') delete mine[peers.Chars.active]; else mine[peers.Chars.active] = v;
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
    const list = this.dlList(d), cls = peers.Builds.mine(), ent = cls && peers.Builds.CLASSES.find((c) => c[0] === cls); // the guides for your class, when the game log has named it
    const url = MOBA + (ent ? ent[2] : ''), label = ent ? 'Mobalytics: ' + ent[0] + ' builds' : 'Open Mobalytics builds';
    return '<div class="cp-imp">' + (closable ? '<button class="cp-x" data-act="closeimp" aria-label="Close" title="Close">✕</button>' : '') + '<b class="cp-it">' + title + '</b>'
      + '<ol class="cp-steps"><li><span>Open a build guide and press <b>Download Build File</b> (on Mobalytics it is under “Build Planner Export”).</span><button class="cp-btn" data-act="open" data-url="' + esc(url) + '" title="Opens in your browser">' + label + ' ' + this.svg(this.ICON.out) + '</button></li>'
      + '<li><span>The file turns up here by itself. Press <b>Add</b>.</span></li></ol>'
      + (list.length ? '<div class="cp-found"><div class="cp-fl">Found in your Downloads</div>' + this.dlRows(list) + '</div>' : '<div class="cp-wait"><i></i>Waiting for a download…</div>')
      + '<div class="cp-alt">Have the file somewhere else? <button class="cp-link" data-act="pickbuild">Choose a file…</button> or drop it on this page.</div></div>';
  },
  // look in Downloads again (only while the add panel is on screen), and redraw when something new arrived
  async pollDl(force) {
    if (this.polling || !api.buildDownloads || !(force || this.panel)) return;
    this.polling = true;
    try { const l = (await api.buildDownloads()) || []; if (JSON.stringify(l) !== JSON.stringify(this.dl)) { this.dl = l; this.draw(); } } catch {}
    this.polling = false;
  },
  // bring a build file into the game's BuildPlanner folder (a file you pick, or one dropped on the page) and use it for this character
  async importBuild(given) {
    const r = await api.buildImport(given);
    if (!r || r.canceled) return;
    if (!r.ok) { toast(r.error || 'The build could not be imported.', 6000); return; }
    this.impOpen = false;
    if (peers.Chars.active) { const mine = store.get('homeBuild', {}); mine[peers.Chars.active] = r.file; store.set('homeBuild', mine); }
    await this.load();
    toast(r.existed ? '“' + r.name + '” was already in the build planner' + (peers.Chars.active ? '; it is now picked for ' + peers.Chars.active + '.' : '.') : 'Imported “' + r.name + '”' + (peers.Chars.active ? ' and picked it for ' + peers.Chars.active + '.' : '.') + ' The game shows it in its build planner too.', 5000);
  },
  // the build planner's files change rarely: look again at most every 20 seconds
  async load() {
    this.busy = true;
    try { this.data = api.builds ? await api.builds() : { builds: [], active: [] }; } catch { this.data = { builds: [], active: [] }; }
    try { this.dl = (api.buildDownloads && await api.buildDownloads()) || []; } catch { this.dl = []; }
    this.got = clock.now(); this.busy = false; this.draw();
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
    const hit = peers.Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c));
    return hit ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + hit[3] + '"/></svg>' : '<b>' + esc(String(name || '?').charAt(0).toUpperCase()) + '</b>';
  },
  // ── statistics: what the map history knows about you, the things you have earned, and what is worth doing next
  // m:ss, or "2h 10m" for a long time
  long(ms) { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : Math.max(1, m) + 'm'; },
  numbers() {
    const MR = peers.MapRun, H = MR.hist.filter((h) => !h.ex && (h.spent >= 30000 || h.done)); // newest first; barely-entered maps do not count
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
    const S = this.numbers(), A = this.achievements(S), f = (ms) => peers.MapRun.f(ms), r1 = (v) => Math.round(v * 10) / 10, R = A.rank;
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
    const nm = (h) => esc(h.name || 'Map') + (h.level ? ' <small>' + esc(peers.MapRun.tierOf(h.level)) + '</small>' : '');
    const best = (icon, label, val, sub) => val ? '<div class="cp-pb">' + this.ico(icon) + '<small>' + label + '</small><b>' + val + '</b><span>' + (sub || '&nbsp;') + '</span></div>' : '';
    const pbs = [
      best('bolt', 'Fastest map', S.fastest && f(S.fastest.spent), S.fastest && nm(S.fastest)),
      best('hourglass', 'Longest map', S.longest && S.longest !== S.fastest && f(S.longest.spent), S.longest && nm(S.longest)),
      best('skull', 'Toughest map', S.hardest && S.hardest.deaths + (S.hardest.deaths === 1 ? ' death' : ' deaths'), S.hardest && nm(S.hardest)),
      best('star', 'Most played', S.most && '×' + S.most.n, S.most && esc(S.most.name)),
      best('mountain', 'Highest tier', S.topTier && 'T' + S.topTier, S.topTier ? 'cleared' : ''),
      best('flame', 'Best streak', S.best && S.best + (S.best === 1 ? ' win' : ' wins'), S.best && S.streak ? 'now ' + S.streak : 'in a row'),
      best('cal', 'Best day', S.bestDay && S.bestDay + (S.bestDay === 1 ? ' map' : ' maps'), S.today ? 'today ' + S.today : ''),
      best('bolt', 'Speedrun best', peers.Timer.pb && peers.Timer.pb.total >= 60000 ? peers.Timer.fmt(peers.Timer.pb.total) : '', 'whole campaign'),
    ].join('');
    const favs = '<div class="cp-sub2">Liked maps</div>' + (S.favs.length
      ? '<div class="cp-favs">' + S.favs.map((x) => '<span class="cp-fav" title="' + esc(x.name) + '"><i>👍</i><b>' + esc(x.name) + '</b><small>' + (x.n ? '×' + x.n + (x.best < Infinity ? ' · best ' + f(x.best) : '') + (x.m ? ' · ' + Math.round((100 * x.w) / x.m) + '%' : '') : 'not played yet') + '</small></span>').join('') + '</div>'
      : '<div class="muted small">Press the 👍 on a map card to keep the maps you like here.</div>');
    const shelf = '<div class="cp-sub2">Trophies <small>' + A.got + ' of ' + A.total + '</small></div>' + this.badgeDefs() + '<div class="cp-shelf">' + A.shelf.map((r) => '<div class="cp-row' + (r.row.every((m) => m.got) ? ' all' : '') + '"><span class="cp-rl">' + r.k + '<em>' + r.row.filter((m) => m.got).length + ' / ' + r.row.length + '</em></span><div class="cp-meds">' + r.row.map((m) => '<span class="cp-md ' + (m.got ? 'got' : m.next ? 'next' : 'lock') + '" title="' + esc(m.name + ': ' + m.desc) + (m.got ? ' (earned)' : '') + '">' + this.trophy(m) + '<b>' + esc(m.tag) + '</b>' + (m.next ? '<i class="pg"><u style="width:' + Math.round(m.p * 100) + '%"></u></i>' : '') + '<small>' + esc(m.name) + '</small></span>').join('') + '</div></div>').join('') + '</div>';
    return '<section class="cp-card cp-stats">' + banner + tiles + goals + (pbs ? '<div class="cp-sub2">Personal bests</div><div class="cp-pbs">' + pbs + '</div>' : '') + favs + shelf + '</section>';
  },
  // one colour for each class (r, g, b): it tints the emblem frames and the glow
  TINT: { Warrior: '224 100 64', Mercenary: '196 168 92', Ranger: '112 186 92', Huntress: '66 190 172', Sorceress: '92 152 242', Witch: '176 106 232', Monk: '242 192 84', Druid: '128 194 112', Shadow: '146 126 206', Duelist: '226 116 96' },
  tint(cls) { const c = String(cls || '').toLowerCase(), hit = peers.Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c)); return (hit && this.TINT[hit[0]]) || '217 164 65'; },
  // where a character is in the campaign, and how far: the live one from the Campaign, the others from the progress saved when you switched away
  whereIs(n) {
    const snap = n === peers.Chars.active ? peers.Campaign.snapshot() : peers.Chars.progress[n]; if (!snap) return null;
    const z = peers.Campaign.flat[snap.cur]; if (!z) return null;
    const steps = peers.Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    return { act: peers.Campaign.acts[z.act].label, zone: z.name, pct: steps.length ? Math.round((100 * steps.filter((x) => (snap.done || {})[x.id]).length) / steps.length) : 0 };
  },
  roster() {
    const names = Object.keys(peers.Chars.list).filter((n) => !peers.Chars.list[n].temp || n === peers.Chars.active).sort((a, b) => (b === peers.Chars.active) - (a === peers.Chars.active) || (peers.Chars.list[b].seen || 0) - (peers.Chars.list[a].seen || 0));
    const row = (n) => {
      const o = peers.Chars.list[n], on = n === peers.Chars.active, w = this.whereIs(n), cls = o.cls ? this.className(o.cls) : '';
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
    if (!this.busy && (!this.data || clock.now() - this.got > 20000)) this.load();
    const name = peers.Chars.active, c = peers.Chars.list[name] || {}, lv = +(c.level || peers.Xp.char?.level) || 0;
    const z = peers.Campaign.flat[peers.Campaign.cur], t = z ? peers.Campaign.nextTask(peers.Campaign.cur) : null;
    const steps = peers.Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    const done = steps.filter((x) => peers.Campaign.done[x.id]).length, pct = steps.length ? Math.round((100 * done) / steps.length) : 0;

    // ── who you are, where you are, what is next
    let hero;
    if (!name) {
      hero = '<section class="cp-card cp-empty"><span class="cp-badge"><b>?</b></span><div><b>No character yet</b></div><div class="small">It appears here after your first level-up shows in the game log.</div></section>';
    } else {
      hero = '<section class="cp-card cp-hero" style="--cc:' + this.tint(c.cls) + '"><div class="cp-main">'
        + '<div class="cp-top"><span class="cp-badge">' + this.badge(c.cls, name) + '</span>'
        + '<div class="cp-id"><div class="cp-name" title="' + esc(name) + '">' + esc(name) + '</div><div class="cp-sub">' + (lv ? '<span class="cp-pill">Level ' + lv + '</span>' : '') + (c.cls ? '<span>' + esc(c.cls) + '</span>' : '') + '</div></div>'
        + '<div class="cp-ring" role="img" aria-label="' + pct + ' percent of the steps done" title="' + done + ' of ' + steps.length + ' steps done"><svg viewBox="0 0 50 50"><circle class="t" cx="25" cy="25" r="20"/><circle class="v" cx="25" cy="25" r="20" stroke-dasharray="' + (pct * 1.2566).toFixed(1) + ' 125.7"/></svg><b>' + pct + '%</b></div></div>'
        + (z ? '<div class="cp-where"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + this.ICON.pin + '"/></svg><span><b>' + esc(peers.Campaign.acts[z.act].label) + '</b> · ' + esc(z.name) + '</span></div>' : '')
        + (z ? '<button class="cp-next" data-act="campaign" title="Open the Campaign"><span><small>' + (t ? 'NEXT STEP' : 'ALL DONE HERE') + '</small>' + (t ? '<p>' + esc(peers.Campaign.plain(t.text)) + '</p>' : '') + '</span>' + this.svg(this.ICON.go) + '</button>' : '') + '</div>'
        + '</section>';
    }

    // ── the build you picked in the game's build planner
    const d = this.data; this.panel = false;
    let build = '';
    if (!d) build = '<div class="muted small">Looking for the build planner…</div>';
    else if (!d.dir) build = '<div class="muted small">The game\u2019s build planner folder was not found (<code>My Games/Path of Exile 2/BuildPlanner</code>, in Documents on Windows and in Steam\u2019s Proton folder on Linux).</div>';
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
return CharPage;
}
