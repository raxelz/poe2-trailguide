// Starting up: what happens once the objects of the page are made (app.js makes them, this starts them).
//   registerTabs      what each tab does when it is opened and, for the ones that keep prices, when the clock asks them to refresh
//   boot              read the settings, start every object, connect the events of the game log to the objects that follow them, replay what the log
//                     said before the listeners were there, and open the tab you were on
// The code below is moved from app.js as it was; only the connection to the game (api) and the other objects of the page (peers) is handed in.
import { $, toast } from './lib/dom.js';
import { store } from './lib/store.js';

// the tabs: what each does when it is opened and, for the ones that keep prices, when the clock asks them to refresh
export function registerTabs({ tabs, peers }) {
  const { Prices, Atlas, Money, CharPage, Crafting } = peers;
  tabs.register('prices', { show: () => Prices.ensure().then(() => Prices.open()), freshen: () => Prices.freshen() });
  tabs.register('atlas', { show: () => Atlas.show(), freshen: () => Atlas.freshen() });
  tabs.register('crafting', { show: () => Crafting.show() });
  tabs.register('money', { show: ({ again }) => Money.showTab(again), freshen: () => Money.freshen() });
  tabs.register('character', { show: () => CharPage.draw() });

  // the Prices list is refreshed once a day while the app stays open (it only asks the server when the saved copy is a day old)
  // the open price page asks again every half hour; a hidden or folded window, and every other tab, ask for nothing
  setInterval(() => {
    if (document.hidden || document.body.classList.contains('collapsed')) return;
    tabs.freshen((id) => $('#tab-' + id).classList.contains('on'));
  }, 60 * 1000);
}

// The game's events (api.onZone ...) wait while `held.busy` is true and are handed over, in the order they came, when it is false again.
// Used while the look through the log runs in slices: the page is free to answer clicks meanwhile, but the Campaign must not be changed by two things at once.
function holdWhileBusy(held, api) {
  const hold = (cb) => (...a) => (held.busy ? held.queue.push(() => cb(...a)) : cb(...a));
  // The proxy stands in front of an empty object, not of `api`: the real window.api comes from the preload frozen (read-only, not configurable),
  // and a proxy may not answer differently from the object it wraps for such properties.
  return new Proxy({}, { get: (_, key) => (typeof key === 'string' && /^on[A-Z]/.test(key) ? (cb) => api[key](hold(cb)) : api[key]) });
}
const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function boot({ api: connection, peers }) {
  const held = { busy: false, queue: [] }, api = holdWhileBusy(held, connection);
  const { Prices, Guide, Campaign, Regex, Xp, Timer, Chars, Vendors, Tips, Setup, Wayfinding, CharPage, Juice, Trial, Fight, MapRun, Update, Compact, TitleBar, Tour, Hud, initSettings, showLog } = peers;
  await initSettings();
  Hud.init();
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
  api.onZone((d) => Chars.onZone(d.zone, d.catchup)); // before the next line: a new character's Riverbank must not move the old one's progress
  api.onZone((d) => { if (!d.catchup && Chars.live()) Vendors.onZone(d.zone); });
  api.onZone((d) => { if (Chars.live()) Campaign.onZone(d.zone, d.catchup); Xp.onZoneName(d.zone, d.catchup, d.time); });
  api.onZone((d) => { if (Chars.live()) Campaign.onEnter(d.zone); });
  api.onZone((d) => Trial.onZone(d.zone));
  api.onKey((d) => Trial.onKey(d));
  api.onNoKey((d) => Trial.onNoKey(d));
  api.onPassive((d) => { if (!d.off) Trial.onPassive(); if (Chars.live()) Campaign.onPassive(d); });
  api.onSay((d) => Trial.onSay(d));
  api.onSay((d) => Fight.onSay(d));
  api.onZone((d) => Fight.onZone(d.zone));
  api.onCrystals((d) => Trial.onCrystals(d));
  api.onSay((d) => { if (Chars.live()) Campaign.onSay(d.who, d.text, d.time); });
  api.onReward((d) => { if (Chars.live()) Campaign.onReward(d.text, d.time); });
  api.onArea((d) => { Xp.onArea(d); MapRun.onArea(MapRun.adj(d), d.catchup); Timer.onEvent(d); Trial.onArea(d); if (!d.catchup) Campaign.arriving = d; if (Chars.live()) Campaign.onArea(d.id); Compact.syncMap(); });
  // replay the last level/area/zone from the log in case they arrived before the listeners above existed
  const cu = await api.logCatchup();
  if (cu?.status) showLog(cu.status);
  if (cu) {
    if (cu.level) { Xp.onLevel(cu.level); Chars.onLevel(cu.level); }
    else if (cu.name) { Chars.onLevel({ name: cu.name }); if (Xp.char?.name !== cu.name) Xp.forgetLevel(); }
    else if (cu.fresh) Chars.onFreshLog(); // the log ends at the start of a campaign, with nobody named yet
    if (cu.area) { Xp.onArea(cu.area); MapRun.onArea(MapRun.adj(cu.area), true); Trial.onArea(cu.area); Timer.seeArea(cu.area.id); }
    if (cu.zone) { if (Chars.live()) Campaign.onZone(cu.zone.zone, true); Xp.onZoneName(cu.zone.zone, true, cu.zone.time); Trial.onZone(cu.zone.zone); }
  }
  // in the background: look through the log of the current campaign run for steps that look done
  // It works a slice at a time (a 13,000-line log used to keep the page busy for two seconds); what the game says meanwhile waits and is handed over afterwards.
  api.logScan().then(async (ev) => {
    if (!Chars.live()) return;
    held.busy = true;
    try { await Campaign.replayInTurns(ev, nextTurn); } finally {
      held.busy = false;
      for (const later of held.queue.splice(0)) { try { later(); } catch (e) { console.error(e); } }
    }
  }).catch(() => {});
  api.onNamed((d) => { Chars.onLevel({ name: d.name }); if (!d.time) return; // no time: not a death, only the name of who is playing, sent when the log is opened
    MapRun.onDeath(); Campaign.onDeath(); if (Chars.live()) Campaign.countDeath(Xp.area); if (Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); }); // a death names the character as well
  api.onReward((d) => { if (d.who) Chars.onLevel({ name: d.who }); });
  api.onLevel((d) => { MapRun.onLevelUp(d); Chars.onLevel(d); Vendors.onLevel(d); Xp.onLevel(d);Timer.onEvent({ lvlName: d.name, level: d.level, time: null }); });
  api.onLogStatus(showLog);
  api.onPortfolioAdd((text) => Prices.folioAdd(text));
  api.onWaystoneCheck((text) => api.waycheckShow(Regex.checkWaystone(text))); // the waystone check key: judged here, shown by the mouse
  api.onWaystonePrice((text) => api.priceWaystone(Regex.checkWaystone(text))); // a waystone price-checked: the verdict goes up in the popup
  api.onOpenWaystoneRules(() => { if (Compact.on) $('#btnCompact').click(); $('#tabs [data-tab="regex"]')?.click(); $('#rxMode [data-m="waystone"]')?.click(); }); // the price check popup's button: to the page where the waystone marks are
  api.onRouteStep((d) => Campaign.step(d));
  api.onClickThrough(TitleBar.onClickThrough);
  api.onToast((m) => toast(m, 4000));
  Update.init();
  const applyCollapsed = (c) => { document.body.classList.toggle('collapsed', !!c?.on); document.body.classList.toggle('mini-timer', !!c?.on && c.kind === 'timer'); Timer.tick(); Compact.set(!!c?.compact); };
  Compact.init();
  api.onCollapsed(applyCollapsed);
  api.onOrbPinned(TitleBar.onOrbPinned);
  applyCollapsed(await api.isCollapsed()); // in case we started collapsed
  const last = store.get('tab', 'character').replace(/^home$/, 'character');
  if (last !== 'character') $('#tabs [data-tab="' + last + '"]')?.click();
  Tour.init(); // last, so the tab it points at is the one you see
}
