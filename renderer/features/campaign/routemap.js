// Campaign tab, the route map: the zones as nodes, their labels and status, and the markup of a step's text.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { BUFF_ICON, RES_ICONS } from '../../lib/art.js';
import { $, $$, esc } from '../../lib/dom.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createRouteMap({ peers }) {
return {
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
    if (peers.Compact.on && seen?.open && this.done[seen.id]) { this.peek = null; this.moveOn(seen); return; }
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
    this.drawDeaths();
  },
  // how many zones fit side by side without shrinking them (0 width = the tab is hidden: assume the normal layout)
  mapColsFor() {
    const w = $('#map').parentElement?.offsetWidth || 0;
    return !w || w >= 476 ? 4 : w >= 364 ? 3 : 2; // the drawing's width for 4 or 3 columns, plus the box around it
  },
  // in a scrolling map, bring the current zone into view when you move or resize the window
  // (not on every redraw, so your own scrolling stays)
  // Does the pulse on the map say where you are? In the EndGame the position is only the first stop, kept while you play maps and sit in the hideout: there it says nothing
  atStop() { return !(this.campaignDone() && this.cur > this.campaignEnd()) || this.inZone === this.norm(this.flat[this.cur].name); },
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
        ${z.gi === this.cur && this.atStop() ? `<circle class="pulse" cx="${x}" cy="${y}" r="15"/>` : ''}
        <circle class="ring" cx="${x}" cy="${y}" r="20"/>
        ${town ? `<g class="rim"><path d="M${x - 19},${y + 17} V${y - 4} L${x},${y - 22} L${x + 19},${y - 4} V${y + 17} Z"/><rect x="${x - 2.4}" y="${y - 24.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 22})"/></g>` : `<g class="rim"><circle cx="${x}" cy="${y}" r="17"/><circle cx="${x - 12}" cy="${y - 12}" r="5.4"/><circle cx="${x + 12}" cy="${y - 12}" r="5.4"/><circle cx="${x - 12}" cy="${y + 12}" r="5.4"/><circle cx="${x + 12}" cy="${y + 12}" r="5.4"/><rect x="${x - 2.4}" y="${y - 19.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 17})"/><rect x="${x - 2.4}" y="${y + 14.6}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y + 17})"/></g>`}
        ${orn}
        ${shape}
        ${town ? '' : `<circle class="inner" cx="${x}" cy="${y}" r="11.6"/>`}
        ${this.nodeText(z.gi, i, x, town ? y + 3 : y)}
        ${st === 'missed' ? `<g class="miss"><circle cx="${x - 13}" cy="${y + 13}" r="6.5"/><text x="${x - 13}" y="${y + 13.5}">!</text></g>` : ''}
        ${tags.includes('waypoint') ? `<text class="wp" x="${x + 15}" y="${y - 13}">WP</text>` : ''}
        ${peers.Guide.get(z.name)?.great ? `<text class="bolt" x="${x + 16}" y="${y + 9}">⚡</text>` : ''}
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
};
}
