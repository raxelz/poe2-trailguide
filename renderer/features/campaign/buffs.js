// Campaign tab, permanent buffs: which steps give one, how many you have, the compact line and the Buffs page.
// These methods were moved out of campaign.js as they were (same indentation, so the move can be checked line by line) and are mixed back onto the same object: `this` is still the Campaign.
import { BUFF_ICON } from '../../lib/art.js';
import { $, $$, esc } from '../../lib/dom.js';
import * as perms from './perms.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the methods below; they are measured one by one
export function createBuffs({ clock }) {
return {
  // power-ups = steps that give something that makes the character stronger
  KIND_ORDER: { perm: 0, gem: 1, item: 2, currency: 3, unlock: 4 },
  isPower(t) { return perms.isPower(t); },
  zonePower(z) { return perms.zonePower(z); },
  mainPerms(t) { return perms.mainPerms(t); },
  sumPerms(rewards) { return perms.sumPerms(rewards); },
  permChips(rewards) { return perms.permChips(rewards); },
  // compact mode's top line: how many of this act's permanent buffs you have, e.g. the up chevrons and "3/7" (the full window shows them under the map)
  buffPill(ai) {
    const all = this.permList(), ps = all.filter((p) => p.z.act === ai), got = (p) => !!this.done[p.t.id], n = ps.filter(got).length, el = $('#buffPill');
    // passed on the way (the guide has moved beyond that zone) and not ticked: the player may have missed it
    const gone = (p) => !got(p) && !this.hint[p.t.id] && p.gi !== this.cur && p.gi <= this.maxReach();
    const missed = ps.filter(gone), before = all.filter((p) => p.z.act < ai && gone(p)).length;
    el.classList.toggle('hidden', !ps.length);
    el.classList.toggle('full', !!ps.length && n === ps.length);
    el.classList.toggle('warn', missed.length > 0);
    el.innerHTML = `${BUFF_ICON}<span>${n}/${ps.length}</span>`;
    const label = esc(this.acts[ai]?.label || 'this act');
    $('#buffTip').innerHTML = `<b>${BUFF_ICON} Permanent buffs in ${label}</b>
      <p>Rewards you keep for good (passive points, Spirit, resistances). <b>${n} of ${ps.length}</b> collected in this act.</p>
      ${missed.length
        ? `<p class="warn">⚠ You may have missed:</p><ul>${missed.map((p) => `<li>${p.main.map((r) => this.markup(r.text)).join(', ')} <span class="zn">${esc(p.z.name)}</span></li>`).join('')}</ul>`
        : '<p class="good">✓ Nothing missed so far</p>'}
      ${before ? `<p class="warn">Plus ${before} missed in earlier acts (see the ${BUFF_ICON} Buffs tab).</p>` : ''}
      <p class="go">Click to open the ${BUFF_ICON} Buffs tab.</p>`;
  },
  // act header: total of all permanent buffs in the act
  actSummary(ai) {
    this.buffPill(ai);
    const chips = this.permChips(this.acts[ai].zones.flatMap((z) => z.tasks.flatMap((t) => this.mainPerms(t).map((r) => ({ ...r, done: !!this.done[t.id] })))));
    // when each buff was crossed off, to play that once (what was already obtained when first shown does not animate)
    const seen = (this.permGot ||= {}), first = !seen[ai], got = (seen[ai] ||= {});
    const chip = (c) => {
      if (c.state !== 'done') { delete got[c.text]; return `<span class="perm ${c.state}"${c.state ? ' title="Partly obtained"' : ''}>${esc(c.text)}</span>`; }
      got[c.text] ??= first ? 0 : clock.now();
      const age = clock.now() - got[c.text], just = age < 1500; // a redraw half-way carries on where the animation was
      return `<span class="perm done${just ? ' just' : ''}"${just ? ` style="--t:${-age / 1000}s"` : ''} aria-label="Obtained: ${esc(c.text)}"><i>✓</i><span class="full"><span class="strike">${esc(c.text)}</span></span></span>`;
    };
    if (!chips.length) return '';
    // obtained ones come first, kept together after the label: one can widen on hover without moving out from under the mouse
    const lbl = `<span class="lbl">Buffs in act:</span>`;
    const done = chips.filter((c) => c.state === 'done').map(chip).join(''), todo = chips.filter((c) => c.state !== 'done').map(chip).join('');
    return done ? `<span class="got">${lbl}${done}</span>${todo}` : lbl + todo;
  },
  permList() { return perms.permList(this.flat); },
  // "Buffs" view (chevron icon): every permanent buff of the whole campaign, one card per act; tick them off as you get them.
  // A collected buff shrinks to one green line. An act with everything collected folds away.
  drawBuffs() {
    const list = this.permList(), isGot = (p) => !!this.done[p.t.id];
    const got = list.filter(isGot), left = list.filter((p) => !isGot(p));
    const totals = (label, items, cls) => (items.length ? `<div class="bgroup ${cls}"><span class="lbl">${label}</span>${this.sumPerms(items.flatMap((p) => p.main)).map((c) => `<span class="perm">${esc(c)}</span>`).join('')}</div>` : '');
    const row = (p) => {
      const done = isGot(p), hint = !done && this.hint[p.t.id];
      const missed = !done && p.gi !== this.cur && p.gi <= this.maxReach();
      const cls = [done ? 'done' : '', missed ? 'missed' : '', hint ? 'hint' : '', done && this.auto[p.t.id] ? 'auto' : ''].join(' ');
      const zone = `<a href="#" class="zl" data-gi="${p.gi}" title="Show this zone">${esc(p.z.name)} ↗</a>`;
      const rewards = p.main.map((r) => `<span class="perm">${this.markup(r.text)}</span>`).join('');
      if (done) return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Collected. Click to untick."><span class="rw">${rewards}${zone}</span></li>`;
      return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Click once you have it">
        <span class="rw">${rewards}${p.alt.map((r) => `<span class="alt">or ${this.markup(r.text.replace(/\s*\(alt\)/, ''))}</span>`).join('')}</span>
        <span class="t">${this.markup(p.t.text, p.z.act)} ${zone}</span>
        ${hint ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : missed ? '<span class="gone">You have passed this zone. Tick it if you got it.</span>' : ''}
      </li>`;
    };
    const card = (a, ai) => {
      const ps = list.filter((p) => p.z.act === ai); if (!ps.length) return '';
      const n = ps.filter(isGot).length, complete = n === ps.length;
      // your own opening or closing holds until the act becomes complete (or stops being so)
      const mine = this.buffFold[ai], open = mine && mine.complete === complete ? mine.open : !complete;
      return `<details class="checkcard foldcard bact${complete ? ' complete' : ''}" data-a="${ai}"${open ? ' open' : ''}>
        <summary><span class="hd"><b>${esc(a.label)}</b></span><span class="st">${complete ? `✓ All ${n} collected` : `${n} of ${ps.length} collected`}</span></summary>
        <ol class="blist">${ps.map(row).join('')}</ol>
      </details>`;
    };
    $('#buffs').innerHTML = `
      <div class="bsum"><b>${got.length} of ${list.length}</b> Permanent Buffs Collected${left.length ? '' : ' 🎉'}</div>
      <div class="bbar"><i style="width:${list.length ? (100 * got.length) / list.length : 0}%"></i></div>
      ${totals('Still to get', left, 'togo')}${totals('✓ Collected', got, 'have')}
      ${this.acts.map(card).join('')}`;
    $$('#buffs details.bact').forEach((d) => (d.ontoggle = () => { this.buffFold[d.dataset.a] = { open: d.open, complete: d.classList.contains('complete') }; }));
    $$('#buffs li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zl = e.target.closest('.zl');
      if (zl) { e.preventDefault(); this.showBuffs = false; this.sel = +zl.dataset.gi; this.view = this.flat[this.sel].act; this.render(); return; }
      this.toggleDone(el.dataset.id); this.drawBuffs(); this.drawMap();
      if (this.lastInferred) this.render();
    }));
    $$('#buffs li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); }));
  },
};
}
