// The "update available" button (checks the latest GitHub release).
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, toast } from '../../lib/dom.js';
import { S } from '../../lib/state.js';
import { store } from '../../lib/store.js';

export function createUpdate({ api, parts }) {
// ── "update available" button (checks the latest GitHub release) ──
const Update = {
  info: null,
  init() {
    api.onUpdate((u) => this.set(u));
    api.updateGet().then((u) => this.set(u));
    $('#btnUpd').onclick = () => this.open();
    $('#updX').onclick = () => $('#updBox').classList.add('hidden');
    $('#updDl').onclick = () => this.get();
    api.onUpdateProgress((p) => { $('#updDl').textContent = `Updating… ${Math.round(p * 100)}%`; });
    // the first start after an update says so, once the other start-up messages have had their turn
    const was = store.get('version', null);
    if (was && was !== S.version) setTimeout(() => toast('✓ Updated to version ' + S.version, 5000), 4000);
    store.set('version', S.version);
    $('#updPage').onclick = () => api.updatePage();
    $('#updSkip').onclick = () => { if (this.info) api.updateSkip(this.info.version); $('#updBox').classList.add('hidden'); $('#btnUpd').classList.add('hidden'); };
    $('#updCheck').onclick = async () => {
      if (this.info && !this.info.skipped) { this.open(); return; } // an update is already known: show it
      const btn = $('#updCheck'); btn.disabled = true; btn.textContent = 'Checking…';
      const r = await api.updateCheck(); btn.disabled = false;
      if (!r.ok) { this.line('', 'Could not check: ' + r.error + '. Are you online?'); btn.textContent = 'Try again'; }
      else if (r.update) { this.set({ ...r.update, skipped: false }); this.open(); }
      else { this.checked = new Date(); this.paint(); toast('✓ You have the latest version (' + r.current + ')'); }
    };
    this.paint();
  },
  line(cls, text) { const c = $('#updCard'); c.classList.remove('ok', 'new'); if (cls) c.classList.add(cls); $('#updLine').textContent = text; },
  // the card at the top of Settings: up to date, or the new version with one clear button
  paint() {
    const u = this.info && !this.info.skipped ? this.info : null, btn = $('#updCheck');
    if (u) {
      $('#updState').textContent = `Version ${u.version} is available`;
      this.line('new', `You have ${u.current}. Click to update.`);
      btn.textContent = '⬆ Update'; return;
    }
    $('#updState').textContent = this.checked ? 'You are up to date' : 'Updates';
    $('#updCard .upic').textContent = this.checked ? '✓' : '⬆';
    const t = this.checked ? ' · checked at ' + this.checked.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    this.line(this.checked ? 'ok' : '', 'You have version ' + S.version + t);
    btn.textContent = 'Check for updates';
  },
  set(u) {
    this.info = u || null;
    this.paint();
    const b = $('#btnUpd');
    if (!u || u.skipped) { b.classList.add('hidden'); return; }
    b.textContent = '⬆ ' + u.version; b.title = `Version ${u.version} is available (you have ${u.current}) — click for details`;
    b.classList.remove('hidden'); parts.sendHotRect(); // keep it clickable in click-through mode
    if (!this.told) { this.told = true; toast(`Update ${u.version} available — click ⬆ at the top`, 5000); }
  },
  open() {
    const u = this.info; if (!u) return;
    $('#updTitle').textContent = `Version ${u.version} is available`;
    $('#updSub').textContent = `You have ${u.current}` + (u.size ? ` · download ${Math.max(1, Math.round(u.size / 1048576))} MB` : '');
    // the notes are written in Markdown: drop its symbols
    $('#updNotes').textContent = (u.notes || '').replace(/\*\*|`/g, '').replace(/^#+ /gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim() || u.name || '';
    $('#updDl').disabled = false;
    $('#updDl').textContent = u.patch ? '⬆ Update now' : '⬇ Download';
    $('#updHow').textContent = u.patch ? 'The app restarts by itself. Your settings and progress stay as they are.'
      : 'After downloading: extract the zip, then delete the old folder. Your settings, hotkeys and personal bests carry over.';
    $('#updBox').classList.remove('hidden');
  },
  // update in place if this release allows it, otherwise download it in the browser
  async get() {
    if (!this.info?.patch) { api.updateDownload(); toast('Download started in your browser'); $('#updBox').classList.add('hidden'); return; }
    $('#updDl').disabled = true; $('#updDl').textContent = 'Updating…';
    const r = await api.updateInstall();
    if (r.ok) { $('#updDl').textContent = 'Restarting…'; return; }
    this.info = { ...this.info, patch: null, size: 0 };
    this.open();
    toast(`The app couldn't update itself (${r.error}). Use Download instead.`, 7000);
  }
};
return Update;
}
