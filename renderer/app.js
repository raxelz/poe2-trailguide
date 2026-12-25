// PoE2 Trailguide — renderer
'use strict';
import { $, $$, esc, toast } from './lib/dom.js';
import { store } from './lib/store.js';
import { S, setSettings } from './lib/state.js';
import { initials, installIconFallback } from './lib/icons.js';
import { createMoney } from './features/money/money.js';
import { createTabRegistry } from './lib/tabs.js';
import { createXp } from './features/xp/xp.js';
import { createStepCard } from './features/campaign/stepcard.js';
import { createChars } from './features/chars/chars.js';
import { createSetup } from './features/campaign/setup.js';
import { createWayfinding } from './features/campaign/wayfinding.js';
import { createTips } from './features/campaign/tips.js';
import { createVendors } from './features/campaign/vendors.js';
import { createHotkeys } from './features/settings/hotkeys.js';
import { createItemTip } from './features/prices/itemtip.js';
import { createUpdate } from './features/update/update.js';
import { createTrial } from './features/trial/trial.js';
import { createFight } from './features/campaign/fight.js';
import { createBuilds } from './features/builds/builds.js';
import { createCompact } from './features/compact/compact.js';
import { createTimer } from './features/timer/timer.js';
import { createRegex } from './features/regex/regex.js';
import { createPrices } from './features/prices/prices.js';
import { createAtlas } from './features/atlas/atlas.js';
import { createMapRun } from './features/maprun/maprun.js';
import { createCharPage } from './features/charpage/charpage.js';
import { createJuice } from './features/juice/juice.js';
import { createCampaign } from './features/campaign/campaign.js';
installIconFallback();
const peers = {}; // the objects of the page by name: the modules made below are handed this (named peers, not parts: some code has a local list of parts), to reach the others they work with
const clock = { now: () => Date.now() };


const tabs = createTabRegistry(); // what each tab does when it is opened or refreshed: they register near the end of this file
// ── tabs ──────────────────────────────────────────────────────────────────
$$('#tabs button').forEach((b) => b.addEventListener('click', () => {
  const again = $('#tab-' + b.dataset.tab)?.classList.contains('on'); // pressed while it is already the open tab
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  // Regex and Timer are pages of the Tools tab: its button stays lit on all three, and the little switch on each page shows where you are
  $('#toolsTab').classList.toggle('on', ['tools', 'regex', 'timer'].includes(b.dataset.tab));
  $$('.toolsnav button').forEach((x) => x.classList.toggle('on', x.dataset.tool === b.dataset.tab));
  tabs.show(b.dataset.tab, { again });
  store.set('tab', b.dataset.tab);
}));
// the switch on the Tools pages, and the cards on its start page
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-tool]'); if (g) { $('#tabs [data-tab="' + g.dataset.tool + '"]')?.click(); return; }
  const u = e.target.closest('.tcard[data-url]'); if (u) window.api.open(u.dataset.url);
});

// ═════════════════════════════════════════════════════════════════════════
// CAMPAIGN
// ═════════════════════════════════════════════════════════════════════════

const Campaign = (peers.Campaign = createCampaign({ api: window.api, clock, peers }));

const Chars = (peers.Chars = createChars({ api: window.api, clock, peers }));

const Setup = (peers.Setup = createSetup({ api: window.api, peers }));

const Wayfinding = (peers.Wayfinding = createWayfinding({ api: window.api, peers }));

const Tips = (peers.Tips = createTips({ peers }));

const Vendors = (peers.Vendors = createVendors({ peers }));

Object.assign(peers, createStepCard({ api: window.api }));


const Timer = (peers.Timer = createTimer({ api: window.api, clock }));

const { Guide, Xp } = Object.assign(peers, createXp({ api: window.api, peers }));


const Regex = (peers.Regex = createRegex({ api: window.api, peers }));

const { Prices, pretty } = Object.assign(peers, createPrices({ api: window.api, clock, peers }));

// ═════════════════════════════════════════════════════════════════════════
// SETTINGS, HEADER
// ═════════════════════════════════════════════════════════════════════════
// the look: Fantasy (the Path of Exile menu style, fantasy.css) or Minimalist (the plain dark one; 'classic' was its first name)
const applyLook = () => document.body.classList.toggle('fantasy', !['minimalist', 'classic'].includes(store.get('look', 'fantasy')));
applyLook();
async function initSettings() {
  setSettings(await window.api.getSettings());
  $('#ver').textContent = 'v' + S.version;
  $('#logPath').value = S.logPath || '';
  const seeThrough = (v) => document.documentElement.style.setProperty('--alpha', v);
  $('#look').value = ['minimalist', 'classic'].includes(store.get('look', 'fantasy')) ? 'minimalist' : 'fantasy'; $('#look').onchange = () => { store.set('look', $('#look').value); applyLook(); };
  $('#opacity').value = S.opacity || 0.94;
  seeThrough(S.opacity || 0.94);
  $('#ninjaBase').value = S.ninjaBase || '';
  Hotkeys.init();
  $('#logAuto').onclick = async () => { const p = await window.api.autodetectLog(); if (p) { $('#logPath').value = p; toast('Found: ' + p); } else toast('Not found — use Browse…'); };
  $('#logPick').onclick = async () => { const p = await window.api.pickLog(); if (p) $('#logPath').value = p; };
  $('#logApply').onclick = async () => showLog(await window.api.startLog($('#logPath').value.trim()));
  $('#opacity').oninput = (e) => { seeThrough(+e.target.value); window.api.setSettings({ opacity: +e.target.value }); };
  $('#leagueSteps').checked = store.get('leagueSteps', true);
  $('#leagueSteps').onchange = () => { store.set('leagueSteps', $('#leagueSteps').checked); toast('Reloading the route…', 1500); setTimeout(() => location.reload(), 400); };
  $('#warnPerm').checked = store.get('warnPerm', true);
  $('#warnPerm').onchange = () => store.set('warnPerm', $('#warnPerm').checked);
  $('#leaveList').checked = store.get('leaveList', false);
  $('#leaveList').onchange = () => { store.set('leaveList', $('#leaveList').checked); if (!$('#leaveList').checked) { Campaign.leaveGis = []; Campaign.drawLeave(); } };
  $('#resetProgress').onclick =() => { Campaign.reset(); toast('Campaign progress reset'); };
  $('#openData').onclick = () => window.api.openDataFolder();
  $('#saveSettings').onclick = async () => {
    S.ninjaBase = $('#ninjaBase').value.trim() || 'https://poe.ninja/poe2/api/economy';
    await window.api.setSettings({ ninjaBase: S.ninjaBase });
    toast('Saved');
  };
  $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
}
const Hotkeys = (peers.Hotkeys = createHotkeys({ api: window.api, peers }));

const ItemTip = (peers.ItemTip = createItemTip({ api: window.api, peers }));

const Atlas = (peers.Atlas = createAtlas({ api: window.api, clock, peers }));

// Money: see features/money (the guide to earning currency; what it needs is handed in here)
const Money = createMoney({ api: window.api, store, clock: { now: () => Date.now() }, prices: Prices, atlas: Atlas, regex: Regex, itemTip: ItemTip });
peers.Money = Money;

const Update = (peers.Update = createUpdate({ api: window.api, peers }));

function showLog(st) {
  if (st?.switchedFrom && !showLog.told) { showLog.told = true; toast('Using the game log PoE2 writes to now: ' + st.path, 6000); }
  Xp.logOk = !!st?.ok; Xp.render();
  // only worth a line when something is wrong: without the log, zones do not update by themselves
  $('#logState').textContent = st?.ok ? '' : '○ ' + (st?.error || 'Client.txt not connected') + ' (Settings ⚙)';
  if (st?.ok && st.path) $('#logPath').value = st.path;
}
peers.showLog = showLog;
let ct = false;
// Hot zone: tell the main process where the header buttons are, so they stay clickable in click-through mode.
function sendHotRect() {
  const pad = 6, rs = [$('#bar .ctrl'), $('#btnRx')].filter((e) => !e.classList.contains('hidden')).map((e) => e.getBoundingClientRect()); // the copy-regex button too, while it shows
  const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
  window.api.setHotRect({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 });
}
peers.sendHotRect = sendHotRect;
window.addEventListener('resize', sendHotRect);
$('#btnCT').onclick = () => window.api.setClickThrough(!ct);
$('#btnHide').onclick = () => window.api.minimize(); // the hotkey (Ctrl+Shift+Space) and the tray icon still show/hide it without the taskbar
// timer view when a run is going (running or paused) from any tab, or when collapsing from the timer tab
$('#btnMin').onclick = () => { const timer = !!(Timer.run && Timer.run.end == null); /* the small timer only while a campaign run is going; the Timer tab being open (maps live there now) does not count */ window.api.collapse(true, timer ? 'timer' : 'orb'); };
// The orb: click = open the overlay; press and move = drag (unless pinned); right-click = menu (pin/unpin).
const bubble = $('#bubble');
let orbPress = null, orbPinned = false;
function orbRelease(open) {
  if (!orbPress) return;
  const { dragging, moved } = orbPress; orbPress = null;
  if (dragging) window.api.dragEnd(); else if (open && !moved) window.api.collapse(false);
}
for (const el of $$('.mini')) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    orbPress = { x: e.screenX, y: e.screenY, dragging: false, id: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!orbPress || orbPress.moved) return;
    if (Math.abs(e.screenX - orbPress.x) + Math.abs(e.screenY - orbPress.y) > 5) {
      orbPress.moved = true; // a press that moved is never a click
      if (!orbPinned) { orbPress.dragging = true; window.api.dragStart(); }
    }
  });
  el.addEventListener('pointerup', () => orbRelease(true));
  el.addEventListener('pointercancel', () => orbRelease(false));
  el.addEventListener('lostpointercapture', () => orbRelease(false));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); orbRelease(false); window.api.orbMenu(); });
}
window.addEventListener('blur', () => orbRelease(false));
$('#btnQuit').onclick = () => window.api.quit();

const Trial = (peers.Trial = createTrial({ peers }));

const MapRun = (peers.MapRun = createMapRun({ clock, peers }));

const Fight = (peers.Fight = createFight({ peers }));

// Your zone on the map and your act's tab pulse together. Each is redrawn at its own moments, which would restart its
// animation out of step, so every new one is put on the same clock.
document.addEventListener('animationstart', (e) => {
  if (e.animationName === 'pulse' || e.animationName === 'herePulse') e.target.getAnimations().forEach((a) => (a.startTime = 0));
});

peers.Builds = createBuilds({ api: window.api, peers });

// The badges in the title bar (level, XP, buffs, copy regex) take you to their place in the app. Compact mode has no tabs,
// so that means the full window first.
async function openInFull(go) {
  if (Compact.on) { await window.api.compact(false); for (let i = 0; i < 20 && Compact.on; i++) await new Promise((r) => setTimeout(r, 50)); }
  go();
}
peers.openInFull = openInFull;

const Compact = (peers.Compact = createCompact({ api: window.api, clock, peers }));

const CharPage = (peers.CharPage = createCharPage({ api: window.api, clock, peers }));

const Juice = (peers.Juice = createJuice());

// ── boot ──────────────────────────────────────────────────────────────────
(async function boot() {
  await initSettings();
  await Guide.init();
  await Campaign.init();
  await Regex.init();
  Xp.init();
  await Timer.init();
  Chars.init();
  Vendors.init();
  Tips.init();
  Setup.init();
  Wayfinding.init();
  CharPage.init();
  Juice.init();
  window.api.onZone((d) => Chars.onZone(d.zone, d.catchup)); // before the next line: a new character's Riverbank must not move the old one's progress
  window.api.onZone((d) => { if (!d.catchup && Chars.live()) Vendors.onZone(d.zone); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onZone(d.zone, d.catchup); Xp.onZoneName(d.zone, d.catchup, d.time); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onEnter(d.zone); });
  window.api.onZone((d) => Trial.onZone(d.zone));
  window.api.onKey((d) => Trial.onKey(d));
  window.api.onNoKey((d) => Trial.onNoKey(d));
  window.api.onPassive((d) => { if (!d.off) Trial.onPassive(); if (Chars.live()) Campaign.onPassive(d); });
  window.api.onSay((d) => Trial.onSay(d));
  window.api.onSay((d) => Fight.onSay(d));
  window.api.onZone((d) => Fight.onZone(d.zone));
  window.api.onCrystals((d) => Trial.onCrystals(d));
  window.api.onSay((d) => { if (Chars.live()) Campaign.onSay(d.who, d.text, d.time); });
  window.api.onReward((d) => { if (Chars.live()) Campaign.onReward(d.text, d.time); });
  window.api.onArea((d) => { Xp.onArea(d); MapRun.onArea(MapRun.adj(d), d.catchup); Timer.onEvent(d); Trial.onArea(d); if (!d.catchup) Campaign.arriving = d; if (Chars.live()) Campaign.onArea(d.id); });
  // replay the last level/area/zone from the log in case they arrived before the listeners above existed
  const cu = await window.api.logCatchup();
  if (cu?.status) showLog(cu.status);
  if (cu) {
    if (cu.level) { Xp.onLevel(cu.level); Chars.onLevel(cu.level); }
    else if (cu.name) { Chars.onLevel({ name: cu.name }); if (Xp.char?.name !== cu.name) Xp.forgetLevel(); }
    else if (cu.fresh) Chars.onFreshLog(); // the log ends at the start of a campaign, with nobody named yet
    if (cu.area) { Xp.onArea(cu.area); MapRun.onArea(MapRun.adj(cu.area), true); Trial.onArea(cu.area); }
    if (cu.zone) { if (Chars.live()) Campaign.onZone(cu.zone.zone, true); Xp.onZoneName(cu.zone.zone, true, cu.zone.time); Trial.onZone(cu.zone.zone); }
  }
  // in the background: look through the log of the current campaign run for steps that look done
  window.api.logScan().then((ev) => { if (Chars.live()) Campaign.replay(ev); }).catch(() => {});
  window.api.onNamed((d) => { Chars.onLevel({ name: d.name }); MapRun.onDeath(); Campaign.onDeath(); if (Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); }); // a death names the character as well
  window.api.onReward((d) => { if (d.who) Chars.onLevel({ name: d.who }); });
  window.api.onLevel((d) => { MapRun.onLevelUp(d); Chars.onLevel(d); Vendors.onLevel(d); Xp.onLevel(d);Timer.onEvent({ lvlName: d.name, level: d.level, time: null }); });
  window.api.onLogStatus(showLog);
  window.api.onRouteStep((d) => Campaign.step(d));
  window.api.onClickThrough((on) => { ct = on; sendHotRect(); $('#btnCT').classList.toggle('on', on); document.body.classList.toggle('ct', on); toast(on ? 'Click-through ON — click ⇱ again or press Ctrl+Shift+X to turn off' : 'Click-through OFF'); });
  window.api.onToast((m) => toast(m, 4000));
  Update.init();
  const applyCollapsed = (c) => { document.body.classList.toggle('collapsed', !!c?.on); document.body.classList.toggle('mini-timer', !!c?.on && c.kind === 'timer'); Timer.tick(); Compact.set(!!c?.compact); };
  Compact.init();
  window.api.onCollapsed(applyCollapsed);
  window.api.onOrbPinned((on) => { orbPinned = on; $$('.mini').forEach((m) => m.classList.toggle('pinned', on)); bubble.title = on ? 'Click to open · right-click to unpin' : 'Click to open · drag to move · right-click to pin'; });
  applyCollapsed(await window.api.isCollapsed()); // in case we started collapsed
  const last = store.get('tab', 'character').replace(/^home$/, 'character');
  if (last !== 'character') $('#tabs [data-tab="' + last + '"]')?.click();
})();

// the tabs: what each does when it is opened and, for the ones that keep prices, when the clock asks them to refresh
tabs.register('prices', { show: () => Prices.ensure().then(() => Prices.open()), freshen: () => Prices.freshen() });
tabs.register('atlas', { show: () => Atlas.show(), freshen: () => Atlas.freshen() });
tabs.register('money', { show: ({ again }) => Money.showTab(again), freshen: () => Money.freshen() });
tabs.register('character', { show: () => CharPage.draw() });

// the Prices list is refreshed once a day while the app stays open (it only asks the server when the saved copy is a day old)
// the open price page asks again every half hour; a hidden or folded window, and every other tab, ask for nothing
setInterval(() => {
  if (document.hidden || document.body.classList.contains('collapsed')) return;
  tabs.freshen((id) => $('#tab-' + id).classList.contains('on'));
}, 60 * 1000);

// the tests reach the objects above by name (until they import them)
Object.assign(window, { Campaign, Money, Atlas, Xp, Prices, esc, initials, pretty });
