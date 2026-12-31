// Campaign tab, the cards: the zone you are in, the next step, the list of steps with their pictures and tips, and the "anything missed?" box.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { finaleArt, TICK_ICON } from '../../lib/art.js';
import { $, $$, esc } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createCards({ peers }) {
return {
  pillHtml(t) {
    if (!t.count) return '';
    const done = !!this.done[t.id], c = done ? t.count : (this.counts[t.id] || 0);
    return `<span class="cntp ${done ? 'full' : c ? 'part' : ''}">${c}/${t.count}</span>`;
  },
  refreshPill(el, id) {
    const t = this.stepMap[id], pill = el.querySelector('.cntp'); if (!t || !pill) return;
    const done = !!this.done[id], c = done ? t.count : (this.counts[id] || 0);
    pill.textContent = c + '/' + t.count; pill.classList.toggle('full', done); pill.classList.toggle('part', !done && c > 0);
  },
  // How to get to the zone "nx" from where you stand ("z"), in words: the route's own step for it ("Talk to Makoru on the ship and
  // sail to X", "Use the Desert Map → travel to X", "Teleport to X"), or a Waypoint for a zone you have been to. null: just walk on.
  howTo(nx, z) {
    if (!nx || !z) return null;
    const town = (z.tags || []).includes('town'), ni = this.flat.indexOf(nx);
    const dest = /(?:sail to|travel to|teleport to|waypoint to|exit to|return to|enter|ascend to|path towards the|go back to)\s+\{loc:([^}]+)\}/i;
    const starts = /^(Use|Talk|Take|Teleport|Sail|Travel|Go back to the ship)/i;
    const found = [];
    this.flat.forEach((x, xi) => { if (xi !== ni) x.tasks.forEach((t) => {
      const m = !t.optional && starts.test(t.text) && dest.exec(t.text);
      if (m && this.norm(m[1]) === this.norm(nx.name)) found.push({ xi, at: t.at && this.flat.find((y) => y.id === t.at), text: t.text.slice(0, m.index + m[0].length) });
    }); });
    // in town, the step for it; anywhere else, only a trip made from a town (the Desert Map, the ship): go back there first
    const hit = found.filter((f) => f.xi < ni && (town || f.at)).pop() || found.find((f) => town || f.at);
    if (hit) { const how = hit.text.charAt(0).toLowerCase() + hit.text.slice(1); return town || !hit.at ? how : `go back to {loc:${hit.at.name}}, then ${how}`; }
    if ((nx.tags || []).includes('waypoint') && this.visited['z:' + nx.id] && (town || this.flat[ni - 1] !== z)) return `take the Waypoint to {loc:${nx.name}}`;
    return null;
  },
  // ── "Before you leave" checklist (setting "leaveList"): when the log moves you on, list what you might have missed in the
  // zone(s) you just left (pickups and bosses that aren't ticked) so you can tick what you did do, or go back for the rest.
  // a note is a hint where to look (👀); one that starts with a bold label (Location: …) is a little fact sheet and needs no icon
  nearIcon(t) { return String(t.near).startsWith('{b:') ? '' : '👀 '; },
  leaveItems(gi) { return this.flat[gi].tasks.filter((t) => this.isPower(t) || t.boss); },
  openLeave(from, to) {
    if (!store.get('leaveList', false)) return;
    let added = false;
    for (let g = from; g < to; g++) {
      if (this.leaveShown.has(g)) continue; // each zone is only offered once (portals back and forth don't repeat it)
      this.leaveShown.add(g);
      if (this.leaveItems(g).some((t) => !this.done[t.id]) && !this.leaveGis.includes(g)) { this.leaveGis.push(g); added = true; }
    }
    if (added) this.drawLeave();
  },
  drawLeave() {
    const box = $('#leaveBox'), gis = this.leaveGis;
    if (!gis.length) { box.classList.add('hidden'); return; }
    const best = (t) => Math.min(9, ...(t.rewards || []).map((r) => this.KIND_ORDER[r.kind] ?? 9));
    const row = (t) => `<li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''}">
        <span class="rw">${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen" style="grid-column:2">✔ Detected as potentially done: tick it to confirm</span>' : ''}
      </li>`;
    const sorted = (gi) => this.leaveItems(gi).slice().sort((a, b) => (a.optional ? 1 : 0) - (b.optional ? 1 : 0) || best(a) - best(b));
    const left = gis.reduce((n, g) => n + this.leaveItems(g).filter((t) => !this.done[t.id]).length, 0);
    const hinted = gis.flatMap((g) => this.leaveItems(g)).filter((t) => this.hint[t.id] && !this.done[t.id]);
    box.innerHTML = `<div class="between row" style="margin:0"><h4>Before you move on: anything missed?</h4><button id="lvX" title="Close" style="background:transparent;border:none;color:var(--muted)">✕</button></div>
      <div class="muted small">Tick what you did get. Whatever stays unticked can still be picked up: the previous area is a waypoint away.</div>
      ${gis.map((g) => `<div class="lz">${esc(this.flat[g].name)}</div><ul class="blist">${sorted(g).map(row).join('')}</ul>`).join('')}
      <div class="lbtns">${hinted.length ? `<button id="lvHints">Tick the ${hinted.length} detected</button>` : ''}<button id="lvDone">${left ? 'Close' : '✓ All done, close'}</button></div>`;
    box.classList.remove('hidden');
    const close = () => { this.leaveGis = []; box.classList.add('hidden'); };
    $('#lvX').onclick = close; $('#lvDone').onclick = close;
    const lh = $('#lvHints'); if (lh) lh.onclick = () => { hinted.forEach((t) => this.toggleDone(t.id)); this.refreshAfterLeave(); };
    $$('#leaveBox li[data-id]').forEach((el) => (el.onclick = () => { this.tap(el.dataset.id); this.refreshAfterLeave(); }));
    $$('#leaveBox li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); this.drawLeave(); }));
  },
  refreshAfterLeave() { this.render(); this.drawLeave(); },
  // reward / area pictures, in data/wiki: from poe2wiki.net (CC BY-NC 3.0) unless "credit" and "url" say otherwise.
  // "crop": for a tall picture, how far down (0-100 %) the part the small version shows is (the full one opens on click)
  picUrl(f) { return 'p4data://wiki/' + encodeURIComponent(f); },
  picHtml(img) { return `<span class="pic${img.icon ? ' ico' : ''}" data-f="${esc(img.file)}" data-cap="${esc(img.cap || '')}" data-src="${esc(img.page || '')}" data-credit="${esc(img.credit || '')}" data-url="${esc(img.url || '')}"><img src="${this.picUrl(img.file)}" alt="" loading="lazy"${img.crop ? ` style="object-fit:cover;object-position:50% ${+img.crop}%"` : ''}><em>${esc(img.label || img.cap || '')}</em></span>`; },
  mapCard() {
    if (peers.MapRun.isFolded()) return ''; // marked done a few seconds ago: the card has folded away (the numbers stay in the line below and in History)
    const here = this.mapNow(), L = peers.Xp.manual.char || peers.Xp.char?.level, r = peers.MapRun.run, inDep = !!r && peers.MapRun.inDepths(here.id);
    const a = inDep ? { id: r.id, name: r.name, level: r.level + (peers.MapRun.plain(r.id) ? peers.MapRun.off() : 0) } : here; // down an Abyssal Depths the card is still the map's own
    const m = L && a.level ? peers.Xp.mult(L, a.level) : 1, d = r?.id === a.id ? r.deaths : 0;
    const dep = r?.id === a.id && (inDep || r.dep) ? `<span class="mdep" id="mapDep" title="Time in the Abyssal Depths${r.depN > 1 ? ' (' + r.depN + ' visits)' : ''}. It is part of the map's time above.${r.depDeaths ? ' You died ' + r.depDeaths + ' time' + (r.depDeaths === 1 ? '' : 's') + ' there.' : ''}">${peers.MapRun.depText(r)}</span>` : '';
    const xp = L && a.level && m < 0.999 ? `<span class="gs ${peers.Xp.color(m)}" title="Area ${a.level} against your level ${L}">XP ${Math.round(m * 100)}%</span>` : '';
    const off = peers.MapRun.plain(a.id) ? peers.MapRun.off() : 0, tier = /^Map/i.test(a.id) && a.level >= 65 && a.level <= 80 ? `<span class="tierfix" data-tierfix title="The game log says area level ${a.level}. Your waystones have been one tier below that map level plus 64 (a Tier 6 waystone opened level 71), so this is Tier ${a.level - 64 - off}${off === 1 ? '' : ` (${off} level${off === 1 ? '' : 's'} taken off the log's level)`}. If a map is not that tier, click here to change it by one level (0 to 3). It applies to the next maps too.">Tier ${a.level - 64 - off}${off === 1 ? '' : ' · −' + off}</span>` : `<span>Area ${a.level}</span>`;
    const pv = peers.MapRun.avgFor(a.id);
    const fav = peers.MapRun.isFav(a.id), dis = peers.MapRun.isDis(a.id);
    return `<div class="nx mapnow${fav ? ' fav' : ''}${dis ? ' dis' : ''}"><span class="lml mname${fav ? ' favl' : ''}${dis ? ' disl' : ''}" title="${fav ? 'A map you like' : dis ? 'A map you dislike' : 'The map you are in'}">${peers.MapRun.iconHtml(a.id, a.level - (peers.MapRun.plain(a.id) ? peers.MapRun.off() : 0))}${esc(a.name || 'Map')}${a.level ? `<small> lvl ${a.level}</small>` : ''}</span><span class="mclock ${peers.MapRun.paceClass(a.id)}" id="mapClock" title="${pv ? 'Your average for this map: ' + peers.MapRun.f(pv.avg) + ' (from ' + pv.n + ' runs). The clock turns amber when you are past it, red at one and a half times. ' : ''}Time on this map, including trips to the hideout and back${r?.dep || inDep ? ' and the Abyssal Depths' : ''}">⏱ ${peers.MapRun.fmt()}</span>${dep}${tier}${d ? `<span class="mdeath" title="Times you died in this map">💀 ${d} ${d > 1 ? 'deaths' : 'death'}</span>` : ''}${xp}<span class="mbtns">${peers.MapRun.favBtn(a.id)}${peers.MapRun.doneChip(r)}${peers.MapRun.btns(r, false)}</span></div>`;
  },
  showZone(gi) {
    const z = this.flat[gi]; if (!z) return;
    const isCur = gi === this.cur;
    if (isCur && !(peers.Compact.on && this.peek) && this.mapNow()) { // in a map: no steps, no route; just where you are
      $('#actSum').innerHTML = '';
      $('#nowTitle').classList.add('hidden'); $('#nowTitle').innerHTML = ''; // the map card below says the name and level
      $('#nextStep').innerHTML = this.mapCard();
      for (const id of ['route', 'zoneNotes', 'zoneGuide']) $('#' + id).innerHTML = '';
      $('#routeBox').classList.add('hidden');
      peers.Fight.draw(); peers.Tips.show(gi, null); peers.Setup.draw(); peers.Wayfinding.draw();
      return;
    }
    $('#actSum').innerHTML = this.actSummary(z.act);
    // moved by hand (hotkey, arrows) away from where the game last saw you: offer the way back instead of "you are here"
    const game = isCur && this.real != null && this.real !== this.cur ? this.flat[this.real] : null;
    $('#nowTitle').classList.toggle('hidden', isCur && !game && /hideout/i.test(String(peers.Xp.area?.id || '') + ' ' + (peers.Xp.area?.name || '')));
    $('#nowTitle').innerHTML = `${esc(z.name)}${z.level ? `<span class="lv">lvl ${esc(z.level)}</span>` : ''}${game ? `<a href="#" id="backHere" class="setcur" title="The game log says you are in ${esc(game.name)}">↩ back to ${esc(game.name)}</a>` : isCur ? '<span class="here">YOU ARE HERE</span>' : `<a href="#" id="backCur" class="setcur" title="Back to the zone you are in">↩ back to ${esc(this.flat[this.cur].name)}</a><a href="#" id="setCur" class="setcur" title="Mark this as the zone you are in">set as current</a>`}<div class="zlv">${peers.Guide.line(z.name, peers.Xp.manual.char || peers.Xp.char?.level)}</div>${this.statusHtml(gi)}`;
    // one list, in the order to do things: the zone's steps and a town's errands (those first, if you have come back)
    const route = z.tasks.concat(this.errands(gi)); // everything done in this town, in the order it came up: its own steps, then each later trip back
    const li = (t) => `
      <li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${t.optional && this.snoozed[t.id] && !this.done[t.id] ? 'snoozed' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''} ${this.auto[t.id] && this.done[t.id] ? 'auto' : ''} ${t.finale ? 'finale' : ''}" ${this.auto[t.id] && this.done[t.id] ? 'title="Ticked automatically from the game log. Click to untick."' : ''}>
        ${t.finale ? finaleArt(t) : ''}
        ${t.optional || t.rewards?.length ? `<span class="rw">${t.optional ? '<span class="opttag" title="You can skip this one">Optional</span>' : ''}${t.optional && !this.done[t.id] ? (this.snoozed[t.id] ? '<button class="snz wake" title="Offer this step again">Snoozed · Wake</button>' : '<button class="snz" title="Not now: stop offering this optional step. It stays here, and you can wake it.">💤 Snooze</button>') : ''}${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>` : ''}
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}${this.detection(t.id) === 'manual' ? `<span class="hand" title="The app can't detect this step. Click it once you have done it.">${TICK_ICON}tick it yourself</span>` : ''}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
        ${[].concat(t.img || []).map((i) => this.picHtml(i)).join('')}
        ${t.near ? `<span class="tn">${this.nearIcon(t)}${this.markup(t.near)}</span>` : ''}
        ${peers.Wayfinding.ways(t, z).map((w) => `<span class="tn">${w}</span>`).join('')}
        ${this.afterTips(t, z).map((x) => `<span class="tn">${x}</span>`).join('')}
      </li>`;
    // the route always ends with where to go next: its own last step if that names the next zone, otherwise an extra row
    const to = this.onwardFrom(gi), nx = this.flat[to], plain = (s) => String(s).toLowerCase().replace(/\{\w+:|\}/g, '').replace(/\bthe /g, '');
    const later = this.acts[z.act + 1];
    const onward = z.found ? '' // nobody knows the way through these yet
      : !nx ? (later ? `Next: <b>${esc(later.label)}</b>` : this.acts[z.act].endless ? '' : 'Campaign complete — off to the Atlas! 📍') // the EndGame never ends: "endless" in route.json
      : route.length && (to === gi + 1 || route[route.length - 1].at) && plain(route[route.length - 1].text).includes(plain(nx.name)) ? ''
        : `Next: <b>${esc(nx.name)}</b>${nx.act !== z.act ? ' — ' + esc(this.acts[nx.act].label) : ''}`;
    $('#route').innerHTML = route.map(li).join('') + (onward ? `<li class="onward"${nx ? ' title="Click to look at that zone"' : ''}><span class="t">${onward}</span></li>` : '');
    $('#zoneNotes').innerHTML = (z.travel ? [{ type: 'tip', text: 'Pathing: ' + z.travel }] : []).concat(z.notes || []).map((n) => `<div class="note ${esc(n.type)}">${this.noteHtml(n.text, z.act)}</div>`).join('');
    const tip = peers.Guide.get(z.name)?.note; // the guide's level is under the zone name; its advice goes here
    $('#zoneGuide').innerHTML = tip ? `<div class="guide"><div class="gn">${esc(tip)}</div></div>` : '';
    const box = $('#routeBox');
    box.classList.toggle('hidden', !route.length && !onward && !(z.notes || []).length);
    box.open = store.get('stepsOpen', true) || route.some((t) => this.hint[t.id] && !this.done[t.id]); // open it if a step in there looks done
    box.ontoggle = () => store.set('stepsOpen', box.open);
    this.drawNext(gi);
    $$('#zonePic .pic, #route .pic').forEach((p) => (p.onclick = (e) => { e.stopPropagation(); peers.openLightbox(p); }));
    peers.StepCard.hide(); // the step it belonged to has been redrawn
    $$('#route li[data-id]').forEach((el) => { el.onmouseenter = () => peers.StepCard.wait(el); el.onmouseleave = el.onmousedown = () => peers.StepCard.hide(); });
    $$('#route li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zz = e.target.closest('.snz');
      if (zz) { e.stopPropagation(); const sid = el.dataset.id; if (this.snoozed[sid]) this.wake(sid); else this.snooze(sid); return; }
      if (e.target.closest('a, .pic')) return;
      const id = el.dataset.id; this.tap(id); this.refreshPill(el, id);
      el.classList.toggle('done', !!this.done[id]); el.classList.remove('hint'); el.querySelector('.seen')?.remove(); this.drawMap(); $('#actSum').innerHTML = this.actSummary(z.act);
      if (this.lastInferred) this.render(); // other steps now look done too
      const zs = $('#nowTitle .zst'); if (zs) zs.outerHTML = this.statusHtml(gi);
      this.drawNext(gi);
    }));
    $$('#route li[data-id]').forEach((el) => (el.oncontextmenu = (e) => {
      const id = el.dataset.id;
      if (el.classList.contains('hint')) { e.preventDefault(); this.dismissHint(id); } // a suggestion: dismiss it
      else if (this.stepMap[id]?.count) { e.preventDefault(); this.untap(id); this.refreshPill(el, id); this.drawNext(gi); } // a counted step: one less
    }));
    const on = $('#route li.onward');
    if (on && nx) on.onclick = () => { this.sel = to === this.cur ? null : to; this.view = nx.act; this.render(); };
    const sc = $('#setCur'); if (sc) sc.onclick = (e) => { e.preventDefault(); this.go(gi); };
    const back = $('#backHere'); if (back) back.onclick = (e) => { e.preventDefault(); this.go(this.real, true, true); };
    const home = $('#backCur'); if (home) home.onclick = (e) => { e.preventDefault(); this.look(this.cur); };
  },
  // Marks, in the list of steps, the one you are on and how far you have got
  markSteps(gi) {
    const z = this.flat[gi], items = $$('#route li[data-id]'), next = this.nextTask(gi);
    items.forEach((el) => {
      el.classList.toggle('done', !!this.done[el.dataset.id]);
      el.classList.toggle('now', el.dataset.id === next?.id && !this.done[el.dataset.id]);
    });
    const finished = z.tasks.length > 0 && !next;
    $('#routeN').textContent = !items.length ? '' : finished ? '✓ all done' : `${items.filter((el) => this.done[el.dataset.id]).length} of ${items.length} done`;
    $('#routeBox').classList.toggle('finished', finished);
  },
  // The tips that come after a step. A boss step gets them as one block, "Fighting X:" in bold with a bullet per tip, the same
  // as the fight tips in wayfinding.json; any other step keeps its light bulb.
  afterTips(t, z) {
    const list = t.notesAfter || [];
    const boss = t.boss && /\{boss:([^}]+)\}/.exec(t.text);
    if (!list.length || !boss) return list.map((n) => `💡 ${this.markup(n.text, z.act)}`);
    return [`<b>Fighting ${esc(boss[1].split(',')[0].trim())}:</b>\n${list.map((n) => '• ' + this.markup(n.text, z.act)).join('\n')}`];
  },
  // A zone's tip: a leading "Pathing:" or "Fighting X:" is in bold
  noteHtml(text, act) {
    return this.markup(text, act).replace(/^((?:Pathing|Fighting [^:]+):)/, '<b>$1</b>');
  },
  // Compact mode, on hovering the step: its picture, how to spot it, and tips (a boss also gets the zone's warnings)
  moreHtml(t, z) {
    const pics = [].concat(t.img || []).map((i) => this.picHtml(i)).join('');
    const tips = [
      ...(z.travel && z.tasks[0]?.id === t.id ? [`<b>Pathing:</b> ${this.markup(z.travel, z.act)}`] : []),
      ...(t.near ? [`${this.nearIcon(t)}${this.markup(t.near, z.act)}`] : []),
      ...peers.Wayfinding.ways(t, z),
      ...this.afterTips(t, z),
      ...(t.boss ? (z.notes || []).filter((n) => n.type === 'warning').map((n) => `⚠ ${this.markup(n.text, z.act)}`) : []),
    ].map((x) => `<span class="tn">${x}</span>`).join('');
    return pics || tips ? { hint: pics ? '📷 hover to see it' : '💡 hover for tips', html: `<span class="more">${tips}${pics}</span>` } : null;
  },
  // "what do I do now", in large type right under the zone name; a click ticks it, like in the lists below
  drawNext(gi) {
    const el = $('#nextStep'), z = this.flat[gi]; if (!el || !z) return;
    peers.MapRun.drawLast();
    if (gi === this.cur && !(peers.Compact.on && this.peek) && this.mapNow()) { el.innerHTML = this.mapCard(); return; }
    peers.Fight.draw(); // ticking the boss closes its card
    this.markSteps(gi);
    const peek =peers.Compact.on && this.peek?.gi === gi ? this.peek : null;
    const t = peek ? this.stepMap[peek.id] : this.nextTask(gi), nx = this.flat[this.onwardFrom(gi)];
    peers.Tips.show(gi, t);
    peers.Setup.draw();
    peers.Wayfinding.draw();
    if (!t) {
      const way = nx?.travel ? `<span class="nxi"> · hover for the way</span><span class="more"><span class="tn"><b>Pathing:</b> ${this.markup(nx.travel, nx.act)}</span></span>` : '';
      const sleeping = this.steps(gi).filter((s) => this.snoozed[s.id] && !this.done[s.id]);
      const zzz = sleeping.length ? `<span class="nxi" style="display:inline"> · ${sleeping.length} snoozed optional step${sleeping.length > 1 ? 's' : ''} (<a href="#" class="nxwake">wake</a>)</span>` : '';
      // say how to get there (sail, Desert Map, Waypoint), not just where
      const how = this.howTo(nx, z);
      // into the EndGame: say what the first thing to do there is, not just the zone ("Head to EndGame: Travel to the Precursor Tower")
      const first = nx && nx.act !== z.act && this.acts[nx.act].endless ? nx.tasks.find((x) => !this.done[x.id]) : null;
      const go = first ? `Head to <b>${esc(this.acts[nx.act].label)}</b>: ${this.markup(first.text, nx.act)}` : how ? this.markup(how, z.act) : nx ? `head to <b>${esc(nx.name)}</b>` : '';
      // at the very end of the route (nowhere left to head, nothing snoozed) "everything is done" says nothing the step lists do not, and takes up room
      el.innerHTML = z.tasks.length && (go || way || zzz) ? `<div class="nx alldone">✓ Everything here is done${go ? ` · ${go}` : ''}${way}${zzz}</div>` : '';
      const wk = el.querySelector('.nxwake'); if (wk) wk.onclick = (e) => { e.preventDefault(); sleeping.forEach((x) => delete this.snoozed[x.id]); this.save(); this.render(); };
      return;
    }
    const label = peek ? `Step ${peek.n} of ${peek.of}` : gi === this.cur ? 'Next step' : 'Still to do here';
    // already inside the side trip's zone: say what to do there, not how to get there
    const onTrip = !t.trip && gi === this.cur && t === this.sideTrip(gi);
    const text = onTrip ? `Take the Waypoint, then go back to {loc:${z.name}}` : t.text;
    // beside the next required step, the next optional one in this area (not while stepping through in compact mode)
    // (not on a side trip: you are in another zone for a moment, and this zone's optional steps can wait until you are back)
    const optAll = onTrip || t.optional || t.trip ? [] : this.optList(gi), opt = this.optShown(gi, optAll);
    // with more than one, the card says which it is: the wheel over it goes through them
    const optLabel = optAll.length > 1 && opt ? `Optional here · ${optAll.findIndex((s) => s.id === opt.id) + 1} of ${optAll.length}` : 'Optional here';
    el.innerHTML = this.nxHtml(t, z, label, text, peek && gi === this.cur) + (opt ? this.nxHtml(opt, z, optLabel, opt.text, false, 'opt') : '');
    for (const card of el.querySelectorAll('.nx[data-id]')) {
      const id = card.dataset.id, st = this.stepMap[id];
      for (const zz of card.querySelectorAll('.snz')) zz.onclick = (e) => { e.stopPropagation(); this.snooze(id); };
      card.onclick = (e) => {
        if (e.target.closest('.snz')) return; // anywhere else on the card ticks it: text, tips, background and picture
        const scrolled = peers.Compact.on && this.peek?.id === id ? this.peek : null, was = !!this.done[id]; // only the card of the step you scrolled to
        this.tap(id); this.drawBuffs();
        if (this.optPeek?.id === id && this.done[id]) this.optPeek = null; // ticked: the optional card goes on to the next one to do
        this.render();
        if (scrolled && !was && this.done[id]) this.moveOn(scrolled);
      };
      card.oncontextmenu = (e) => {
        if (this.hint[id]) { e.preventDefault(); this.dismissHint(id); }
        else if (st.count) { e.preventDefault(); this.untap(id); this.render(); }
      };
    }
    const back = el.querySelector('.nxback'); if (back) back.onclick = (e) => { e.preventDefault(); e.stopPropagation(); this.look(this.cur); };
  },
  // one step as a card: the label, the step, its rewards, whether it is worth it and how it gets ticked
  nxHtml(t, z, label, text, back, cls = '') {
    const done = !!this.done[t.id], hinted = !done && !!this.hint[t.id];
    // a Mark ✓ button ends the line (the same one as on the map line): the game log presses it by itself when it can see the step, otherwise you do (the tooltip says which)
    const how = { tick: 'Ticks itself from the game log', suggest: 'Click when done. The game log may suggest it', manual: "Can't be detected automatically: click once you have done it" }[this.detection(t.id)];
    const box = done ? `<span class="nxc mdone" title="Done: click to untick">✓ Done</span>` : `<button class="nxc mhbtn mdonebtn${hinted ? ' maybe' : ''}" title="${how}">Mark ✓</button>`;
    const more = this.moreHtml(t, z);
    // an optional step: the full window says so in the label, with Snooze beside it; compact mode (little room) puts "Optional" among the rewards and Snooze under Mark ✓
    const snoozeTip = 'Not now: hide this optional step. It stays in the list of steps, and you can wake it there.', canSnooze = t.optional && !done;
    const optTag = t.optional && !cls ? '<span class="opttag co" title="You can skip this one">Optional</span>' : '';
    const rewards = (t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text, z.act)}</span>`).join('');
    return `<div class="nx${cls ? ' ' + cls : ''}${hinted ? ' hint' : ''}${done ? ' ticked' : ''}${t.finale ? ' finale' : ''}" data-id="${esc(t.id)}" title="${done ? 'Click to untick' : 'Click to tick'}">
      ${t.finale ? finaleArt(t) : ''}<span class="nxl">${label}${t.optional && !cls ? '<span class="fo"> · optional</span>' : ''}${back ? ' · <a href="#" class="nxback">↩ next step</a>' : ''}${canSnooze ? `<button class="snz fo" title="${snoozeTip}">💤 Snooze</button>` : ''}</span>
      <span class="nxt">${this.pillHtml(t)}${this.markup(text, z.act)}</span>
      ${t.deathsIn && this.lost[t.id] ? `<span class="tries" title="Counted from your first death here, while the app is running">💀 ${this.lost[t.id]} death${this.lost[t.id] === 1 ? '' : 's'} here</span>` : ''}
      <span class="nxbr co"></span>${rewards || optTag ? `<span class="rw">${optTag}${rewards}</span>` : ''}
      ${done ? '' : this.worthHtml(t)}
      ${more ? `<span class="nxi" title="${more.hint.slice(more.hint.indexOf(' ') + 1)}">${more.hint.slice(0, more.hint.indexOf(' '))}</span>` : ''}<span class="nxact">${box}${canSnooze ? `<button class="snz co nxc mhbtn" title="${snoozeTip}">Snooze</button>` : ''}</span>${hinted ? '<span class="nxh">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
      ${more ? more.html : ''}
    </div>`;
  },
};
}
