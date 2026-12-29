// Settings, header: the look, the settings page (log path, see-through, price source, the checkboxes, reset) and the line in the header about the game log.
// The code below is moved from app.js as it was; only the connection to the game (api) and the other objects of the page (peers) is handed in.
import { $, $$, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { S, setSettings } from '../../lib/state.js';

export function createSettings({ api, peers }) {
  // the look: Fantasy (the Path of Exile menu style, fantasy.css) or Minimalist (the plain dark one; 'classic' was its first name)
  const applyLook = () => document.body.classList.toggle('fantasy', !['minimalist', 'classic'].includes(store.get('look', 'fantasy')));
  applyLook();
  async function initSettings() {
    setSettings(await api.getSettings());
    $('#ver').textContent = 'v' + S.version;
    $('#logPath').value = S.logPath || '';
    const seeThrough = (v) => document.documentElement.style.setProperty('--alpha', v);
    $('#look').value = ['minimalist', 'classic'].includes(store.get('look', 'fantasy')) ? 'minimalist' : 'fantasy'; $('#look').onchange = () => { store.set('look', $('#look').value); applyLook(); };
    $('#opacity').value = S.opacity || 0.94;
    seeThrough(S.opacity || 0.94);
    $('#ninjaBase').value = S.ninjaBase || '';
    peers.Hotkeys.init();
    $('#logAuto').onclick = async () => { const p = await api.autodetectLog(); if (p) { $('#logPath').value = p; toast('Found: ' + p); } else toast('Not found — use Browse…'); };
    $('#logPick').onclick = async () => { const p = await api.pickLog(); if (p) $('#logPath').value = p; };
    $('#logApply').onclick = async () => showLog(await api.startLog($('#logPath').value.trim()));
    $('#opacity').oninput = (e) => { seeThrough(+e.target.value); api.setSettings({ opacity: +e.target.value }); };
    $('#leagueSteps').checked = store.get('leagueSteps', true);
    $('#leagueSteps').onchange = () => { store.set('leagueSteps', $('#leagueSteps').checked); toast('Reloading the route…', 1500); setTimeout(() => location.reload(), 400); };
    $('#warnPerm').checked = store.get('warnPerm', true);
    $('#warnPerm').onchange = () => store.set('warnPerm', $('#warnPerm').checked);
    $('#leaveList').checked = store.get('leaveList', false);
    $('#leaveList').onchange = () => { store.set('leaveList', $('#leaveList').checked); if (!$('#leaveList').checked) { peers.Campaign.leaveGis = []; peers.Campaign.drawLeave(); } };
    $('#resetProgress').onclick =() => { peers.Campaign.reset(); toast('Campaign progress reset'); };
    $('#openData').onclick = () => api.openDataFolder();
    $('#backupSave').onclick = () => peers.Backup.save();
    $('#backupLoad').onclick = () => peers.Backup.restore();
    $('#reportBtn').onclick = () => api.reportProblem();
    $('#tourBtn').onclick = () => peers.Tour.start();
    $('#saveSettings').onclick = async () => {
      S.ninjaBase = $('#ninjaBase').value.trim() || 'https://poe.ninja/poe2/api/economy';
      await api.setSettings({ ninjaBase: S.ninjaBase });
      toast('Saved');
    };
    $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); api.open(a.dataset.url); }));
  }
  function showLog(st) {
    if (st?.switchedFrom && !showLog.told) { showLog.told = true; toast('Using the game log PoE2 writes to now: ' + st.path, 6000); }
    peers.Xp.logOk = !!st?.ok; peers.Xp.render();
    // only worth a line when something is wrong: without the log, zones do not update by themselves
    $('#logState').textContent = st?.ok ? '' : '○ ' + (st?.error || 'Client.txt not connected') + ' (Settings ⚙)';
    if (st?.ok && st.path) $('#logPath').value = st.path;
  }
  return { initSettings, showLog };
}
