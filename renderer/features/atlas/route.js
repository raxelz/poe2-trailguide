// A farming route on a league page of the Atlas: the passives to take in the order you would take them, numbered on the tree (the ones on the way to a passive too, since each costs a
// point), with the choice to make at each, why, and what to do in the game (tablets, waystone, building the Temple) to tick off. The tree shows the route: the number inside each node,
// a star where the guides agree, the choice under the node. The methods are mixed onto the Atlas object: `this` is the Atlas tab. The route is `route` of a page in data/atlas.json.
import { $$, esc } from '../../lib/dom.js';
import { marksOf } from './tree.js';

const nz = (x) => String(x).replace(/’/g, "'");

// the node of a page's tree with this name (a small passive that sits on the tree many times has no single node)
function nodeOf(tree, name) {
  const all = (tree?.nodes || []).filter((n) => n[1] && nz(n[1]) === nz(name));
  return all.length === 1 ? all[0] : null;
}

// "Choose Amanamu or Ulaman" -> the choices of the node that the advice names
const advised = (node, advice) => (node?.[6] || []).map(([c]) => c).filter((c) => advice && nz(advice).includes(nz(c)));

// the choice of a "pick one" passive that the guides rank first
function bestChoice(m, mark) {
  const options = mark?.pick ? (m.nodes || []).find((n) => m.id + '|' + n.name === mark.pick)?.options || [] : [];
  return mark?.choices?.map((i) => options[i]).filter((o) => o?.rec).sort((a, b) => a.rec.rank - b.rec.rank)[0]?.name || '';
}

// the nodes to take, in order, to reach each target from the start of the tree: for a target, the shortest way from what is planned already (the start and the route so far)
// to it, the target last. Each node is planned once. -> one list of node ids for each target
export function waysTo(tree, targets) {
  const adj = new Map(), planned = new Set([tree.nodes.find((n) => n[4] === 3)?.[0]]);
  for (const [a, b] of tree.edges) { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); }
  return targets.map((target) => {
    const from = new Map([...planned].map((id) => [id, null])), queue = [...planned];
    while (queue.length && !from.has(target)) { const at = queue.shift(); for (const next of adj.get(at) || []) if (!from.has(next)) { from.set(next, at); queue.push(next); } }
    const way = [];
    for (let at = target; from.has(at) && !planned.has(at); at = from.get(at)) way.unshift(at);
    way.forEach((id) => planned.add(id));
    return way;
  });
}

export function createAtlasRoute() {
  return {
    // the key of a thing to do in the game (no passive to take): ticked in the list, saved like the passives you take
    todoKey(m, si, j) { return m.id + '|route|' + si + '|' + j; },
    // the route with what you have done: for each step its passives in the order to take them (the ones on the way too, with the choice you made and the one it names)
    // and its things to do
    routeSteps(m) {
      const tree = this.treeOf(m), marks = tree ? marksOf(m, tree.nodes) : new Map(), by = new Map((tree?.nodes || []).map((n) => [n[0], n]));
      const ways = tree ? waysTo(tree, (m.route.steps || []).flatMap((s) => (s.take || []).map((t) => nodeOf(tree, t[0])).filter(Boolean).map((n) => n[0]))) : [];
      let w = 0;
      const item = (node, spec) => {
        const mark = marks.get(node[0]), best = bestChoice(m, mark), advice = spec ? spec[1] : best ? 'Choose ' + best : '';
        const want = advised(node, advice), mine = mark?.choices ? node[6].find((_, i) => this.isChosen(mark, i))?.[0] : '';
        const on = !!(mark && this.isMarked(mark)) && (!want.length || !mine || want.includes(mine));
        const effect = String(node[5] || '').replace(/\s+/g, ' ');
        return { name: node[1], advice, why: spec ? spec[2] : effect.length > 150 ? effect.slice(0, 147).replace(/\s+\S*$/, '') + '…' : effect, node, mark, want, mine, on, off: !!mark && this.isMarked(mark) && !on, main: !!spec };
      };
      return (m.route.steps || []).map((s, si) => {
        const took = (s.take || []).flatMap((t) => {
          if (!nodeOf(tree, t[0])) return [{ name: t[0], advice: t[1], why: t[2], node: null, want: [], on: false, main: true }];
          return ways[w++].map((id, i, way) => item(by.get(id), i === way.length - 1 ? t : null));
        });
        const did = (s.todo || []).map(([label, text], j) => ({ label, text, key: this.todoKey(m, si, j), on: !!this.taken[this.todoKey(m, si, j)] }));
        return { ...s, si, took, did, done: took.every((t) => t.on) && did.every((t) => t.on) };
      });
    },
    // one passive of a step: its number on the tree, what to do there (a choice or just take it), why, and the choices to press
    routeRow(m, t, k) {
      const rec = t.node && t.mark?.pick ? (m.nodes || []).find((n) => m.id + '|' + n.name === t.mark.pick)?.options : null;
      const chips = t.node?.[6] ? `<div class="rchips">${t.node[6].map(([c], i) => {
        const o = rec?.[t.mark.choices[i]], star = t.want.includes(c) ? '★ ' : '', on = this.isChosen(t.mark, i);
        return `<button type="button" class="rchip${on ? ' on' : ''}${t.want.includes(c) ? ' adv' : ''}" data-rnode="${t.node[0]}" data-rchoice="${i}" aria-pressed="${on}"${o?.note ? ` title="${esc(o.note)}"` : ''}>${star}${esc(c)}</button>`;
      }).join('')}</div>` : '';
      const warn = t.off ? `<p class="atdo atgate">You chose ${esc(t.mine)}; this route says ${esc(t.want.join(' or '))}.</p>` : '';
      const press = t.node && !t.node[6] ? ` data-rnode="${t.node[0]}"` : '';
      const tag = !t.node ? '<em class="atrec" title="Not on this page\'s tree">not on the tree</em>' : t.node[6] ? (t.main ? '' : '<em class="atrec">choose one</em>') : t.main ? `<em class="atrec first">${esc(t.advice || 'Take it')}</em>` : '<em class="atrec">on the way</em>';
      return `<div class="atopt atli rrow${t.on ? ' on' : ''}${t.main ? '' : ' way'}"${press}><div class="aoh"><span class="rn">${t.on ? '✓' : k}</span><b>${esc(t.name)}</b>${tag}</div>`
        + `<div class="aos"><span>${esc(t.why || '')}</span></div>${chips}${warn}</div>`;
    },
    routeCard(m, s, cur, k0) {
      const open = s.si === cur, n = s.took.filter((t) => t.on).length + s.did.filter((t) => t.on).length, all = s.took.length + s.did.length;
      let k = k0;
      const rows = s.took.map((t) => this.routeRow(m, t, t.node ? ++k : '•')).join('');
      const todo = s.did.map((d) => `<div class="atopt atli rtodo${d.on ? ' on' : ''}" data-take="${esc(d.key)}"><div class="aoh"><i class="nd${d.on ? ' on' : ''}"></i><b>${esc(d.label)}</b></div><div class="aos"><span>${esc(d.text)}</span></div></div>`).join('');
      return `<details class="atstep${open ? ' cur' : ''}${s.done ? ' done' : ''}" data-step="${s.si}"${open ? ' open' : ''}><summary><span class="atsn">${s.done ? '✓' : s.si + 1}</span><b>${esc(s.title)}</b><small>${s.done ? 'done' : n + ' of ' + all}</small></summary>`
        + (s.why ? `<p class="atdo">${esc(s.why)}</p>` : '') + `<div class="atbranch">${rows}${todo}</div></details>`;
    },
    // the whole route: a line on where you are, the tree with the route on it, and the steps
    routeHtml(m) {
      const rt = m.route, steps = this.routeSteps(m), cur = steps.findIndex((s) => !s.done), total = steps.length, doneN = steps.filter((s) => s.done).length;
      const here = cur < 0 ? 'Every step is done.' : `Step ${cur + 1} of ${total}: <b>${esc(steps[cur].title)}</b>`;
      const bar = `<div class="rbar" role="img" aria-label="${doneN} of ${total} steps done"><i style="width:${Math.round((doneN / total) * 100)}%"></i></div>`;
      const source = rt.video ? `<p class="atsrc muted small">Route from ${rt.by ? esc(rt.by) + ': ' : ''}<a href="#" data-url="${esc(rt.video[1])}">${esc(rt.video[0])}</a>${rt.src ? '; ' + esc(rt.src) : ''}.</p>` : '';
      let k = 0;
      const cards = steps.map((s) => { const c = this.routeCard(m, s, cur, k); k += s.took.filter((t) => t.node).length; return c; }).join('');
      const onTree = steps.some((s) => s.took.some((t) => t.node));
      const tree = !this.treeOf(m) ? '' : onTree ? this.treeHtml(m, steps.map((s) => ({ take: s.took.filter((t) => t.node).map((t) => [t.node[0], t.name, t.advice]) })), cur, { numbered: true }) : this.treeHtml(m); // no passive in the route: the whole tree, as on the other pages
      return `<div class="atroute"><h4 class="atrefh"><span>${esc(rt.title)}</span> ${esc(rt.blurb || '')}</h4><p class="atdo rhere">${here}</p>${bar}`
        + (onTree ? tree : '') + cards + (onTree ? '' : tree) + (rt.tips || []).map((t) => `<p class="atdo attip">\u{1F4A1} ${esc(t)}</p>`).join('') + source + '</div>';
    },
    // the rows that name a passive: pressing a choice picks it, pressing the row takes the passive (the things to do are ticked by the list's own handler)
    bindRoute() {
      const m = this.page(); if (!m?.route) return;
      $$('#atBody .rchip').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); this.pickChoice(m, +b.dataset.rnode, +b.dataset.rchoice); }));
      $$('#atBody .rrow[data-rnode]').forEach((r) => (r.onclick = (e) => { if (e.target.closest('a, button')) return; this.pressNode(m, +r.dataset.rnode); }));
    },
  };
}
