// PoE2 Trailguide — renderer
// This file only makes the objects of the page and starts them: each lives in features/<name>/ (what it does, made by a createX({ api, clock, peers })
// function), the ones that start things in boot.js, the small shared pieces in lib/.
'use strict';
import { esc } from './lib/dom.js';
import { store } from './lib/store.js';
import { initials, installIconFallback } from './lib/icons.js';
import { createTabRegistry, wireTabBar } from './lib/tabs.js';
import { syncPulses } from './lib/pulse.js';
import { registerTabs, boot } from './boot.js';
import { createMoney } from './features/money/money.js';
import { createXp } from './features/xp/xp.js';
import { createStepCard } from './features/campaign/stepcard.js';
import { createChars } from './features/chars/chars.js';
import { createSetup } from './features/campaign/setup.js';
import { createWayfinding } from './features/campaign/wayfinding.js';
import { createTips } from './features/campaign/tips.js';
import { createVendors } from './features/campaign/vendors.js';
import { createHotkeys } from './features/settings/hotkeys.js';
import { createSettings } from './features/settings/settings.js';
import { createTitleBar } from './features/titlebar/titlebar.js';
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
import { createCrafting } from './features/crafting/crafting.js';
import { createMapRun } from './features/maprun/maprun.js';
import { createCharPage } from './features/charpage/charpage.js';
import { createJuice } from './features/juice/juice.js';
import { createTour } from './features/tour/tour.js';
import { createBackup } from './features/backup/backup.js';
import { createHud } from './features/hud/hud.js';
import { createCampaign } from './features/campaign/campaign.js';
installIconFallback();
const peers = {}; // the objects of the page by name: the modules made below are handed this (named peers, not parts: some code has a local list of parts), to reach the others they work with
const clock = { now: () => Date.now() };
const api = window.api;
const tabs = createTabRegistry(); // what each tab does when it is opened or refreshed (registerTabs, below)

wireTabBar({ api, tabs });

peers.Campaign = createCampaign({ api, clock, peers });
peers.Chars = createChars({ api, clock, peers });
peers.Setup = createSetup({ api, peers });
peers.Wayfinding = createWayfinding({ api, peers });
peers.Tips = createTips({ peers });
peers.Vendors = createVendors({ peers });
Object.assign(peers, createStepCard({ api }));
peers.Timer = createTimer({ api, clock });
Object.assign(peers, createXp({ api, peers }));
peers.Regex = createRegex({ api, peers });
Object.assign(peers, createPrices({ api, clock, peers }));
Object.assign(peers, createSettings({ api, peers }));
peers.Hotkeys = createHotkeys({ api, peers });
peers.ItemTip = createItemTip({ api, peers });
peers.Atlas = createAtlas({ api, clock, peers });
peers.Crafting = createCrafting({ api });
// Money: see features/money (the guide to earning currency; what it needs is handed in here)
peers.Money = createMoney({ api, store, clock, prices: peers.Prices, atlas: peers.Atlas, regex: peers.Regex, itemTip: peers.ItemTip });
peers.Update = createUpdate({ api, peers });
Object.assign(peers, createTitleBar({ api, peers }));
peers.Trial = createTrial({ peers });
peers.MapRun = createMapRun({ clock, peers, api });
peers.Fight = createFight({ peers });
syncPulses();
peers.Builds = createBuilds({ api, peers });
peers.Compact = createCompact({ api, clock, peers });
peers.CharPage = createCharPage({ api, clock, peers });
peers.Juice = createJuice();
peers.Tour = createTour();
peers.Backup = createBackup({ api });
peers.Hud = createHud({ api, clock, peers }); // the on-screen layer: what its widgets say (see main/hud.js)

registerTabs({ tabs, peers });
boot({ api, peers });

// the tests reach the objects above by name (window.__peers.Campaign, …), the way the page's own code does through peers
window.__peers = { ...peers, esc, initials };
