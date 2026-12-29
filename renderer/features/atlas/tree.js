// The trees of the Atlas tab, as they are in the game (node places and links from data/atlas-tree.json). A node is pressed to mark it taken,
// the same mark as in the list under the tree, and a node with choices offers them under the tree; on Core the route you follow is drawn too. The methods are mixed onto the Atlas object:
// `this` is the Atlas tab.
import { $, $$, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { backdrop } from './backdrop.js';

const nz = (x) => String(x).replace(/’/g, "'");
// by the node's kind: small, notable (a bigger circle), keystone (a diamond), the start. The same on every tree and whether or not a node carries a number: the biggest that
// still leaves room between neighbours (the closest two nodes of any tree are 155 apart), so a number fits inside even the smallest
const RADIUS = [48, 64, 72, 70];

// name -> the key of its mark in the list under the tree (an option wins over a passive of the same name)
function listKeys(m) {
  const keys = new Map(), passives = m.nodes || [];
  for (const n of passives) keys.set(nz(n.name), m.id + '|' + n.name);
  for (const n of passives) for (const o of n.options || []) keys.set(nz(o.name), m.id + '|' + n.name + '|' + o.name);
  return keys;
}

// What pressing each node of a page's tree marks:
//   { pick: key, choices: [index] }   a "pick one" passive: the same pick as in the list, one index of its options for each choice
//   { take: key }                     a passive that is taken or not
//   { take: key, choices: [key] }     a passive taken with one of its choices
// A small passive that sits on the tree many times has a mark for each of its places.
export function marksOf(m, nodes) {
  const keys = listKeys(m), count = new Map(), marks = new Map();
  for (const [, name] of nodes) count.set(name, (count.get(name) || 0) + 1);
  for (const [id, name, , , , , choices] of nodes) {
    if (!name) continue;
    const picked = choices && (m.nodes || []).find((n) => nz(n.name) === nz(name) && /pick one/i.test(n.kind || ''));
    const take = count.get(name) > 1 ? m.id + '|#' + id : keys.get(nz(name)) || m.id + '|' + name;
    if (picked) marks.set(id, { pick: m.id + '|' + picked.name, choices: choices.map(([c]) => picked.options.findIndex((o) => o.name === c)) });
    else marks.set(id, choices ? { take, choices: choices.map(([c]) => m.id + '|' + name + ': ' + c) } : { take });
  }
  return marks;
}

const ordinal = (rank) => ['', '1st', '2nd', '3rd'][rank] || rank + 'th';

// node id -> what the guides like best there, from the rankings in the list: the best ranked choice of a "pick one" node, or a ranked passive
export function guidePicks(m, marks) {
  const passives = new Map(), listed = new Map();
  for (const n of m.nodes || []) {
    passives.set(m.id + '|' + n.name, n);
    listed.set(m.id + '|' + n.name, n); // a passive with a rank of its own (no options to rank)
    for (const o of n.options || []) listed.set(m.id + '|' + n.name + '|' + o.name, o);
  }
  const picks = new Map();
  for (const [id, mark] of marks) {
    const offered = mark.pick ? mark.choices.map((i) => passives.get(mark.pick).options[i]) : [listed.get(mark.take)];
    const [best] = offered.filter((o) => o?.rec).sort((a, b) => a.rec.rank - b.rec.rank);
    if (best) picks.set(id, { text: 'Guides: ' + ordinal(best.rec.rank) + (mark.pick ? ', ' + best.name : ''), best: mark.pick ? best.name : '' });
  }
  return picks;
}

// a choice a route makes is a guide's pick too, even where the page ranks nothing: it gets a star (and no line of its own in the tooltip, the route's own line is there)
function routePicks(picks, advice) {
  for (const [id, a] of Object.entries(advice)) if (/^Choose /.test(a) && !picks.has(+id)) picks.set(+id, { quiet: true });
}

// Core has its route to show: what gets a star there are the passives the Money tab's guides ask for ("money" in data/atlas.json)
export function moneyPicks(m, nodes) {
  const asked = new Map((m.money || []).map((p) => [nz(p.node), p]));
  return new Map(nodes.filter((n) => asked.has(nz(n[1]))).map((n) => [n[0], { text: 'Money tab, ' + asked.get(nz(n[1])).why, choice: asked.get(nz(n[1])).choice }]));
}

// the box around some nodes, with room to spare
function box(nodes, pad = 120) {
  const xs = nodes.map((n) => n[2]), ys = nodes.map((n) => n[3]), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) - x + pad, h: Math.max(...ys) - y + pad };
}

// on a route, what you see first: the start of the tree and the step you are on
function focus(nodes, step) {
  const near = nodes.filter((n) => n[4] === 3 || (step && (step.ids ? step.ids.has(n[0]) : step.take.some((t) => nz(t[1]) === nz(n[1])))));
  const b = box(near, 0), tight = !!step?.ids; // a route to farm: all of it, close, so that the numbers can be read
  const w = tight ? Math.max(760, b.w + 460) : Math.max(1100, b.w + 700), h = tight ? Math.max(640, b.h + 520) : Math.max(900, b.h + 700);
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}

// a five-pointed star (the glyph is not centred: it sits high in its line) round a middle (x, y), its points as far out as R; the box round it is centred, since the top
// point is further from the middle of a star than the bottom ones are
function starSvg(x, y, R) {
  const dy = (R - R * Math.cos(Math.PI / 5)) / 2, p = (i) => { const a = (Math.PI / 5) * i - Math.PI / 2, d = i % 2 ? R * 0.382 : R; return `${(x + d * Math.cos(a)).toFixed(1)},${(y + dy + d * Math.sin(a)).toFixed(1)}`; };
  return `<polygon class="atstar" points="${Array.from({ length: 10 }, (_, i) => p(i)).join(' ')}"/>`;
}

// what the guides say about a node: a star on its upper right corner (on the edge of a circle, on the middle of the upper right side of a diamond). The words are in its tooltip.
function guideSvg(x, y, r, kind, guide) {
  const d = r * (kind === 2 ? 0.62 : 0.72);
  return guide ? starSvg(x + d, y - d, r * 0.5) : '';
}

// the number of a passive, inside its node: as high as the node's radius, a little smaller for two digits
function numberSvg(x, y, r, n) {
  const f = Math.round(String(n).length > 1 ? r * 0.85 : r);
  return `<text class="atnum" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" style="font-size:${f}px;stroke-width:${Math.round(f * 0.16)}px">${n}</text>`;
}

// a notable is a circle, a keystone a diamond
function shapeSvg(kind, x, y, r) {
  return kind === 2 ? `<rect x="${x - r * 0.85}" y="${y - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" transform="rotate(45 ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${r}"/>`;
}

// the tooltip of a node, as html for the page to show in the colours of the Atlas page: its name, what it does, the choices (a star on the one the route or the guides pick,
// and what each does), and what the route and the guides say
function tipHtml({ name, kind, state, point, chosen, effect, choices, advice, guide }) {
  if (kind === 3) return '<b class="tth">The start of the tree</b>';
  const named = /^Choose /.test(advice || ''), pick = (c) => (named ? nz(advice).includes(nz(c)) : c === (guide?.best ?? guide?.choice));
  const short = (t) => (t.length > 130 ? t.slice(0, 127).replace(/\s+\S*$/, '') + '…' : t);
  const where = [point ? 'point ' + point : '', state === 'got' ? 'taken' : ''].filter(Boolean).join(', ');
  return `<b class="tth">${esc(name)}</b>${where ? `<small>${where}</small>` : ''}`
    + (chosen ? `<p class="ttc">Your choice: <b>${esc(chosen)}</b></p>` : '') + (effect ? `<p class="ttfx">${esc(effect)}</p>` : '')
    + (choices?.length ? `<ul class="ttch">${choices.map(([c, t]) => `<li${pick(c) ? ' class="pick"' : ''}><i>${pick(c) ? '★' : '•'}</i><span><b>${esc(c)}</b>${t && nz(t) !== nz(c) ? ' ' + esc(short(t.replace(/\s+/g, ' '))) : ''}</span></li>`).join('')}</ul>` : '')
    + (advice ? `<p class="ttr">This route: ${esc(advice)}</p>` : '') + (guide?.text ? `<p class="ttg">★ ${esc(guide.text)}</p>` : '');
}

function nodeSvg([id, name, x, y, kind, effect], { state, point, chosen, guide, advice, fresh, numbered, choices }) {
  const num = point && (state === 'now' || !!numbered); // the number of the step's passive stands in the node
  const r = RADIUS[kind];
  const tip = tipHtml({ name, kind, state, point, chosen, effect, choices, advice, guide });
  const shape = shapeSvg(kind, x, y, r);
  const press = name && kind !== 3 ? ` tnode" data-node="${id}` : '';
  return `<g class="tn ${state}${fresh ? ' pop' : ''}${press}" data-tip="${esc(tip)}">${shape}${num ? numberSvg(x, y, r, point) : ''}${guideSvg(x, y, r, kind, !!guide)}</g>`;
}

// around a node that was just taken: a ring going out, and rays too from one with a star
function burstSvg([, , x, y, kind], star) {
  const r = RADIUS[kind];
  const ray = (a) => [1.5, 2.6].map((d) => `${Math.round(x + r * d * Math.cos(a))} ${Math.round(y + r * d * Math.sin(a))}`).join('L');
  const rays = star ? `<path d="${Array.from({ length: 8 }, (_, i) => 'M' + ray((i * Math.PI) / 4)).join('')}"/>` : '';
  return `<circle cx="${x}" cy="${y}" r="${r}"/>${rays}`;
}

const legend = (kinds, star) => `<div class="atmapk">${kinds.map(([k, l]) => `<span><i class="k ${k}"></i>${l}</span>`).join('')}${star ? `<span><i class="atstar">★</i> ${star}</span>` : ''}</div>`;
const ROUTE_KEY = [['now', 'this step'], ['plan', 'later steps'], ['got', 'taken'], ['off', 'not in this route']];
const PLAIN_KEY = [['got', 'taken'], ['off', 'not taken']];

// eslint-disable-next-line max-lines-per-function -- one factory around the object below; its methods are measured one by one
export function createAtlasTree({ api }) {
  return {
    trees: undefined, // data/atlas-tree.json: asked for when a page is first drawn, false when there is none
    views: {}, // per page: the part of the tree you have moved or zoomed to
    mapId: '', mf: null, mfocus: null, mroute: null, mdrag: false,
    choosing: null, // the node whose choices are open under the tree
    lit: null, // the page last drawn and its taken nodes, to know which are new
    treeOf(m) {
      if (this.trees === undefined) {
        this.trees = null;
        api.data('atlas-tree').then((t) => { this.trees = t?.trees || false; if (this.trees) this.draw(); });
      }
      return (this.trees && this.trees[m.id]) || null;
    },
    isMarked(mark) {
      if (!mark) return false;
      return mark.pick ? this.sel[mark.pick] !== undefined : !!this.taken[mark.take];
    },
    isChosen(mark, i) {
      return mark.pick ? this.sel[mark.pick] === mark.choices[i] : !!(this.taken[mark.take] && this.taken[mark.choices[i]]);
    },
    // a small passive that is on the tree more than once: [how many of them you have taken, how many there are], else null
    spread(m, name) {
      const places = (this.treeOf(m)?.nodes || []).filter((n) => !n[6] && nz(n[1]) === nz(name));
      return places.length > 1 ? [places.filter((n) => this.taken[m.id + '|#' + n[0]]).length, places.length] : null;
    },
    markOf(m, id) { const tree = this.treeOf(m); return tree && marksOf(m, tree.nodes).get(id); },
    // a node is pressed: it is taken or dropped, or, when it has choices, they are shown (and hidden again)
    pressNode(m, id) {
      const mark = this.markOf(m, id);
      if (!mark) return;
      if (mark.choices) this.choosing = this.choosing === id ? null : id;
      else {
        if (this.taken[mark.take]) delete this.taken[mark.take]; else this.taken[mark.take] = true;
        store.set('atlasTaken', this.taken);
      }
      this.draw();
    },
    // one of the choices under the tree is pressed: it replaces the node's other one; pressed again, it is dropped
    pickChoice(m, id, i) {
      const mark = this.markOf(m, id);
      if (!mark?.choices) return;
      const was = this.isChosen(mark, i);
      if (mark.pick) {
        if (was) delete this.sel[mark.pick]; else this.sel[mark.pick] = mark.choices[i];
        this.exp.delete(mark.pick);
        store.set('atlasSel', this.sel);
      } else {
        [mark.take, ...mark.choices].forEach((k) => delete this.taken[k]);
        if (!was) this.taken[mark.take] = this.taken[mark.choices[i]] = true;
        store.set('atlasTaken', this.taken);
      }
      this.draw();
    },
    // the nodes taken (or given another choice) since this page's tree was last drawn: the ones to animate
    justLit(page, taken) {
      const before = this.lit?.page === page ? this.lit.taken : null;
      this.lit = { page, taken };
      return new Set(before ? [...taken].filter(([id, choice]) => before.get(id) !== choice).map(([id]) => id) : []);
    },
    // the choices of the node that is open, under the tree
    choicesHtml(m, tree, marks) {
      const node = tree.nodes.find((n) => n[0] === this.choosing), mark = node && marks.get(node[0]);
      if (!mark?.choices) return '';
      const options = mark.pick ? (m.nodes || []).find((n) => m.id + '|' + n.name === mark.pick)?.options : null;
      const rows = node[6].map(([name, effect], i) => {
        const listed = options?.[mark.choices[i]], note = effect || listed?.note || '', on = this.isChosen(mark, i);
        return `<button type="button" class="atchoice${on ? ' on' : ''}" data-choice="${i}" aria-pressed="${on}"><b>${esc(name)}</b>${listed ? this.recTag(listed) : ''}${note ? `<span>${esc(note)}</span>` : ''}</button>`;
      });
      return `<div class="atchoices" data-of="${node[0]}"><h4>${esc(node[1])} <span class="muted">(choose one)</span></h4>${rows.join('')}</div>`;
    },
    // the tree of a page; with a route's steps (Core), the route is drawn on it and the step you are on is numbered
    treeHtml(m, steps = null, cur = -1, opts = {}) {
      const tree = this.treeOf(m); if (!tree) return '';
      const stepOf = {}, points = {}, advice = {}, keyOf = (n) => (opts.numbered ? n[0] : nz(n[1])); let k = 0; // a route to farm names the nodes by id (a small passive is on a tree many times); Core's names them
      (steps || []).forEach((st, i) => st.take.forEach((t) => { const key = opts.numbered ? t[0] : nz(t[1]); stepOf[key] = i; points[key] = ++k; advice[key] = t[2]; }));
      const marks = marksOf(m, tree.nodes), picks = steps && !opts.numbered ? moneyPicks(m, tree.nodes) : guidePicks(m, marks);
      if (opts.numbered) routePicks(picks, advice);
      const stateOf = (n) => {
        const step = stepOf[keyOf(n)];
        if (n[4] === 3) return 'root';
        if (this.isMarked(marks.get(n[0]))) return 'got';
        return step === undefined ? 'off' : step === cur ? 'now' : 'plan';
      };
      // what each choice of a node does: the tree's own text, else the note of the same option in the list
      const choiceNotes = (n) => {
        const mark = marks.get(n[0]), options = mark?.pick ? (m.nodes || []).find((x) => m.id + '|' + x.name === mark.pick)?.options : null;
        return n[6] ? n[6].map(([c, e], i) => [c, e || options?.[mark.choices[i]]?.note || '']) : null;
      };
      const states = new Map(tree.nodes.map((n) => [n[0], stateOf(n)])), by = new Map(tree.nodes.map((n) => [n[0], n]));
      const chosen = (n) => { const mark = marks.get(n[0]); return mark?.choices ? n[6].find((_, i) => this.isChosen(mark, i))?.[0] : ''; };
      const fresh = this.justLit(m.id, new Map(tree.nodes.filter((n) => states.get(n[0]) === 'got').map((n) => [n[0], chosen(n) || ''])));
      const edges = tree.edges.map(([a, b]) => {
        const on = states.get(a) !== 'off' && states.get(b) !== 'off', flow = on && (fresh.has(a) || fresh.has(b));
        const [A, B] = (fresh.has(a) && !fresh.has(b) ? [b, a] : [a, b]).map((id) => by.get(id)); // drawn towards the new node
        return `<line class="te${on ? ' on' : ''}${flow ? ' flow" pathLength="1' : ''}" x1="${A[2]}" y1="${A[3]}" x2="${B[2]}" y2="${B[3]}"/>`;
      });
      const nodes = tree.nodes.map((n) => nodeSvg(n, { state: states.get(n[0]), point: points[keyOf(n)], chosen: chosen(n), guide: picks.get(n[0]), advice: advice[keyOf(n)], fresh: fresh.has(n[0]), numbered: opts.numbered, choices: choiceNotes(n) }));
      const bursts = [...fresh].map((id) => burstSvg(by.get(id), picks.has(id)));
      this.mapId = m.id;
      this.mf = box(tree.nodes); // the whole tree
      this.mfocus = this.mf; // by default the whole tree fits in the box, in the middle
      this.mroute = steps ? focus(tree.nodes, opts.numbered ? { ids: new Set(steps.flatMap((s) => s.take.map((t) => t[0]))) } : steps[cur]) : null; // the part a route is on, for the button that goes there
      const v = this.views[m.id] || this.mfocus;
      return `<div class="atmap"><svg viewBox="${v.x} ${v.y} ${v.w} ${v.h}" style="aspect-ratio:${(this.mf.w / this.mf.h).toFixed(3)}" role="img" aria-label="The ${esc(m.name)} Atlas tree">${backdrop(m.id, this.mf, tree.nodes.find((n) => n[4] === 3))}${edges.join('')}${nodes.join('')}${bursts.length ? `<g class="atburst">${bursts.join('')}</g>` : ''}</svg>`
        + `<div class="attt" hidden></div><div class="atzoom"><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" data-z="reset" title="${steps ? 'Back to your step' : 'Reset the view'}" aria-label="${steps ? 'Back to your step' : 'Reset the view'}">◎</button><button type="button" data-z="all" title="Whole tree" aria-label="Show the whole tree">⛶</button></div>`
        + legend(steps ? ROUTE_KEY : PLAIN_KEY, picks.size && (steps && !opts.numbered ? 'the Money tab’s pick' : 'the guides’ pick')) + this.choicesHtml(m, tree, marks)
        + `<p class="muted small">Hover a node to see what it does, press it to mark it. Ctrl+scroll or + / − to zoom, drag to move around.</p></div>`;
    },
    // zoom (+ − buttons, the wheel over the map) and move (drag) the tree: this changes the part of the drawing in view
    bindMap() {
      const box = $('#atBody .atchoices'), page = this.page();
      $$('#atBody .atchoice').forEach((b) => (b.onclick = () => this.pickChoice(page, +box.dataset.of, +b.dataset.choice)));
      const svg = $('#atBody .atmap svg'), F = this.mf, id = this.mapId; if (!svg || !F) return;
      const view = () => this.views[id] || this.mfocus || F;
      const show = () => svg.setAttribute('viewBox', `${view().x} ${view().y} ${view().w} ${view().h}`);
      const at = (cx, cy) => { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
      // zoom by a factor around a point of the drawing (the middle when none is given): that point stays where it is on screen
      const zoom = (f, p) => {
        const v = view(), c = p || { x: v.x + v.w / 2, y: v.y + v.h / 2 }, w = Math.min(F.w * 1.05, Math.max(F.w / 12, v.w / f)), k = w / v.w;
        this.views[id] = { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k }; show();
      };
      $$('#atBody .atzoom button').forEach((b) => (b.onclick = () => {
        if (b.dataset.z === 'reset') { if (this.mroute) this.views[id] = { ...this.mroute }; else delete this.views[id]; show(); } else if (b.dataset.z === 'all') { delete this.views[id]; show(); } else zoom(b.dataset.z === 'in' ? 1.4 : 1 / 1.4);
      }));
      svg.addEventListener('wheel', (e) => {
        const ctrl = e.ctrlKey || e.metaKey; // Ctrl+wheel (also a pinch on a trackpad) zooms
        if (!ctrl && view().h >= F.h) return; // the whole height is in view: the wheel scrolls the page as usual
        e.preventDefault();
        if (ctrl) { zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, at(e.clientX, e.clientY)); return; }
        const v = view(), m = svg.getScreenCTM(); if (!m) return; // the plain wheel moves up and down (Shift: sideways)
        const nv = { ...v }; if (e.shiftKey) nv.x += (e.deltaY || e.deltaX) / m.a; else nv.y += e.deltaY / m.d;
        nv.y = Math.max(F.y - v.h * 0.25, Math.min(F.y + F.h - v.h * 0.75, nv.y)); this.views[id] = nv; show();
      }, { passive: false });
      this.bindDrag(svg, view, id);
      this.bindTip(svg);
    },
    // the tooltip of a node: a box in the colours of the page that follows the pointer (the browser's own cannot take them)
    bindTip(svg) {
      const tip = $('#atBody .atmap .attt'), box = svg.parentElement; if (!tip) return;
      const hide = () => { tip.hidden = true; };
      svg.addEventListener('pointermove', (e) => {
        const g = e.buttons ? null : e.target.closest?.('.tn[data-tip]');
        if (!g) { hide(); return; }
        if (tip.dataset.of !== g.dataset.tip) { tip.innerHTML = g.dataset.tip; tip.dataset.of = g.dataset.tip; }
        tip.hidden = false;
        const b = box.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
        let x = e.clientX - b.left + 16, y = e.clientY - b.top + 16;
        if (x + w > b.width - 4) x = e.clientX - b.left - w - 16;
        if (y + h > b.height - 4) y = e.clientY - b.top - h - 16;
        tip.style.left = Math.max(4, x) + 'px'; tip.style.top = Math.max(4, y) + 'px';
      });
      svg.addEventListener('pointerleave', hide); svg.addEventListener('pointerdown', hide);
    },
    bindDrag(svg, view, id) {
      let drag = null;
      svg.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, v: { ...view() }, moved: false, id: e.pointerId }; });
      svg.addEventListener('pointermove', (e) => {
        if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(drag.id); } catch {} svg.classList.add('drag'); }
        const m = svg.getScreenCTM(); if (!m) return;
        const v = { ...drag.v, x: drag.v.x - dx / m.a, y: drag.v.y - dy / m.d };
        this.views[id] = v; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
      });
      const end = () => { if (drag && drag.moved) { this.mdrag = true; setTimeout(() => (this.mdrag = false), 0); } drag = null; svg.classList.remove('drag'); };
      svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    },
  };
}
