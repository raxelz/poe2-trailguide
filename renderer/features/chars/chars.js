// The characters of this install: which one is playing, switching between them, and each one's own saved progress.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, $$, esc, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

// eslint-disable-next-line max-lines-per-function -- one factory around the objects below; their methods are measured one by one
export function createChars({ api, clock, parts }) {
// ═════════════════════════════════════════════════════════════════════════
// CHARACTERS: which character the campaign progress belongs to
// The game log names a character only when it levels up, dies or gets a reward, so: the last named character is assumed,
// a different name asks "switch?", and entering The Riverbank after the campaign was under way means a new character.
// ═════════════════════════════════════════════════════════════════════════
const Chars = {
  list: {}, active: null, latest: null, ignored: [], progress: {}, archive: {}, pending: null, open: false,
  init() {
    this.list = store.get('chars', {}); this.active = store.get('activeChar', null);
    this.ignored = store.get('charIgnored', []); this.progress = store.get('charProgress', {}); this.archive = store.get('charArchive', {});
    // click outside closes the list (composedPath, because the clicked element may already have been redrawn away)
    document.addEventListener('click', (e) => { if (this.open && !e.composedPath().some((el) => el.id === 'charBar')) { this.open = false; this.draw(); } });
    this.draw();
  },
  persist() { store.set('chars', this.list); store.set('activeChar', this.active); store.set('charIgnored', this.ignored); store.set('charProgress', this.progress); store.set('charArchive', this.archive); },
  // should log events change the tracked progress right now? Not while the log shows a different character, or while we ask about a new one.
  live() { return !(this.pending && this.pending.type === 'new') && (!this.latest || !this.active || this.latest === this.active); },
  // a level-up line names a character (the catch-up at startup sends the newest one)
  onLevel(d) {
    if (!d || !d.name) return;
    const n = d.name;
    if (!d.level && n === this.latest && this.list[n]) return; // already known
    if (this.ignored.includes(n) && n !== this.active) return; // someone else's level-up (a party member): not ours, never ask about it again
    this.latest = n;
    const known = !!this.list[n];
    const c = (this.list[n] ||= {}); c.cls = d.cls || c.cls; if (d.level) c.level = d.level; c.seen = clock.now(); delete c.temp; // a death or a reward names the character but has no level
    if (!this.active) { this.active = n; }
    else if (n !== this.active && !known && this.list[this.active]?.temp) { // the placeholder made at The Riverbank now has its real name
      const old = this.active; delete this.list[old]; this.active = n; // its progress is the live one, nothing stored under the old name
      parts.Tips.rename(old, n);
      toast('Tracking ' + n);
    } else if (n !== this.active) this.pending = { type: 'name', name: n };
    this.persist(); this.draw();
  },
  // The Riverbank is where every character starts; nobody comes back to it
  onZone(name, catchup) {
    if (catchup || !this.active || (this.pending && this.pending.type === 'new')) return;
    if (parts.Campaign.norm(name) !== 'riverbank' || parts.Campaign.maxReach() === 0) return;
    this.pending = { type: 'new' }; this.draw();
  },
  // At startup the log may end with a campaign that has only just begun (no level-up yet), so the app was not running when
  // The Riverbank was entered. If a different character's campaign is under way here, ask the same question as for a live start.
  onFreshLog() {
    const c = this.list[this.active];
    if (this.active && !c?.temp && parts.Campaign.maxReach() > 0) { this.pending = { type: 'new' }; this.draw(); }
    else parts.Xp.forgetLevel(); // an unnamed new character: the stored level is from the one before
  },
  newName() { let i = 1; while (this.list['New character' + (i > 1 ? ' ' + i : '')]) i++; return 'New character' + (i > 1 ? ' ' + i : ''); },
  switchTo(name, fresh) {
    if (name === this.active) { this.pending = null; this.open = false; this.draw(); return; }
    if (this.active) this.progress[this.active] = parts.Campaign.snapshot();
    this.active = name; this.pending = null; this.open = false;
    parts.Campaign.load(fresh ? null : this.progress[name]); delete this.progress[name];
    const c = this.list[name]; if (c && c.level && !c.temp) parts.Xp.onLevel({ name, level: c.level });
    if (fresh && c && c.temp) this.latest = name; // nothing is known about the log's character yet: this is the one being played
    this.persist(); this.draw();
    // the startup scan only covers the log's current character
    if (!fresh && name === this.latest) api.logScan().then((ev) => parts.Campaign.replay(ev)).catch(() => {});
    toast('Now tracking ' + name);
  },
  newCharacter() { const n = this.newName(); this.list[n] = { temp: true, seen: clock.now() }; this.switchTo(n, true); parts.Xp.forgetLevel(); },
  stay() { const p = this.pending; this.pending = null; if (p && p.type === 'name') { this.ignored.push(p.name); delete this.list[p.name]; this.latest = this.active; } this.persist(); this.draw(); },
  // Hiding a character keeps everything about it (its progress too) in the archive, so nothing is lost: Settings > Characters
  // brings it back. A hidden name is also ignored by the log, so a friend's level-ups don't ask to switch again.
  hide(name) {
    if (name === this.active || !this.list[name]) return;
    this.archive[name] = { info: this.list[name], progress: this.progress[name] || null };
    delete this.list[name]; delete this.progress[name]; if (!this.ignored.includes(name)) this.ignored.push(name);
    this.open = false; this.persist(); this.draw();
    toast('Hid ' + name + '. You can bring it back in Settings › Characters.', 9000, { label: 'Undo', fn: () => this.restore(name) });
  },
  restore(name) {
    const a = this.archive[name];
    this.list[name] = a?.info || { seen: clock.now() };
    if (a?.progress) this.progress[name] = a.progress;
    delete this.archive[name]; this.ignored = this.ignored.filter((x) => x !== name);
    this.persist(); this.draw();
  },
  // the saved progress goes for good; the name stays ignored by the log
  erase(name) { delete this.archive[name]; this.persist(); this.draw(); },
  // everything that is hidden: archived characters, and names that were told "stay" (no progress was ever saved for those)
  hidden() { return [...new Set([...Object.keys(this.archive), ...this.ignored])].filter((n) => !this.list[n] && n !== this.active); },
  manage() {
    const box = $('#charManage'); if (!box) return;
    const names = Object.keys(this.list).sort((a, b) => (this.list[b].seen || 0) - (this.list[a].seen || 0)), hid = this.hidden();
    const row = (inner) => `<div class="mrow">${inner}</div>`;
    box.innerHTML =
      '<div class="muted small">Characters the app has seen in your game log. Hiding one removes it from the list at the top, but keeps its saved progress: you can bring it back any time.</div>' +
      '<h4>Tracked</h4>' + (names.length ? names.map((n) => row(`<span class="mn">${n === this.active ? '✓ ' : ''}${this.label(n)}${n === this.active ? ' <span class="muted">· tracking now</span>' : ''}</span>${n === this.active ? '' : `<button data-hide="${esc(n)}">Hide</button>`}`)).join('') : '<div class="muted small">None yet. The game log names your character at its first level-up.</div>') +
      '<h4>Hidden</h4>' + (hid.length ? hid.map((n) => { const a = this.archive[n], c = a?.info || {}; return row(`<span class="mn"><b>${esc(n)}</b>${c.cls ? `<span class="ccls"> · ${esc(c.cls)}</span>` : ''}${c.level ? ' · Lv ' + c.level : ''}${a?.progress ? '' : ' <span class="muted">· no saved progress</span>'}</span><button data-restore="${esc(n)}" class="primary">Restore</button>${a ? `<button data-erase="${esc(n)}" title="Delete its saved progress for good">Delete</button>` : ''}`); }).join('') : '<div class="muted small">Nothing hidden.</div>');
    $$('#charManage [data-hide]').forEach((b) => (b.onclick = () => this.hide(b.dataset.hide)));
    $$('#charManage [data-restore]').forEach((b) => (b.onclick = () => { this.restore(b.dataset.restore); toast('Restored ' + b.dataset.restore); }));
    $$('#charManage [data-erase]').forEach((b) => (b.onclick = () => { if (confirm('Delete the saved progress of ' + b.dataset.erase + ' for good? This cannot be undone.')) this.erase(b.dataset.erase); }));
  },
  label(n) { const c = this.list[n] || {}; return `<b>${esc(n)}</b>${c.cls ? `<span class="ccls"> · ${esc(c.cls)}</span>` : ''}${c.level ? ' · Lv ' + c.level : ''}`; },
  // the character and the list to switch are in the title bar; the "is this a new one?" question is on the Campaign tab
  draw() {
    const bar = $('#charBar'), ask = $('#charAsk'); if (!bar || !ask) return;
    const names = Object.keys(this.list).sort((a, b) => (this.list[b].seen || 0) - (this.list[a].seen || 0));
    let h = this.active
      ? `<button class="charbtn" id="charBtn" title="Which character the campaign progress belongs to. Click to switch."><span class="lbl">Tracking</span><span class="who">${this.label(this.active)}</span><span>▾</span></button>`
      : '<span class="nochar" title="No character seen yet: the game log names it at your first level-up.">No character yet</span>';
    if (this.open) h += `<div class="charlist">${names.map((n) => `<div class="crow ${n === this.active ? 'on' : ''}" data-n="${esc(n)}"><span class="cm">${n === this.active ? '✓ ' : ''}${this.label(n)}</span>${n === this.active ? '' : '<button class="cx" title="Hide this character. Its progress is kept, and you can bring it back in Settings › Characters">✕</button>'}</div>`).join('')}<div class="crow" id="charNew"><span class="cm">＋ Start a new character</span></div><div class="crow" id="charMgr"><span class="cm muted">⚙ Manage characters…</span></div></div>`;
    bar.innerHTML = h;
    parts.Builds.draw(); // it marks your character's class
    const p = this.pending;
    ask.innerHTML = p?.type === 'name' ? `<div class="charnew"><span>New character in the log: ${this.label(p.name)}. Track it instead of ${esc(this.active)}?</span><button id="charYes">Switch</button><button id="charNo">Stay</button></div>`
      : p?.type === 'new' ? `<div class="charnew"><span>You just entered The Riverbank, the start of the campaign. Is this a new character?</span><button id="charYes">New character</button><button id="charNo">Same one</button></div>` : '';
    const btn = $('#charBtn'); if (btn) btn.onclick = () => { this.open = !this.open; this.draw(); };
    $$('#charBar .crow[data-n]').forEach((r) => (r.onclick = (e) => { if (e.target.closest('.cx')) this.hide(r.dataset.n); else this.switchTo(r.dataset.n); }));
    const nw = $('#charNew'); if (nw) nw.onclick = () => this.newCharacter();
    const mg = $('#charMgr'); if (mg) mg.onclick = () => { this.open = false; this.draw(); $('#tabs [data-tab="settings"]').click(); $('#setChars').open = true; $('#setChars').scrollIntoView(); };
    const y = $('#charYes'); if (y) y.onclick = () => (p.type === 'name' ? this.switchTo(p.name) : this.newCharacter());
    const no = $('#charNo'); if (no) no.onclick = () => (p.type === 'name' ? this.stay() : (this.pending = null, this.draw()));
    this.manage();
    parts.Vendors.draw(); // a reminder belongs to the character that levelled up
  }
};
return Chars;
}
