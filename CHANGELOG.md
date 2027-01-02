# Changelog

## 0.17.20

### Added
- **A background opacity slider for the widgets**, ⚙ → On-screen widgets (and on the arranging bar, to see it live): the dark plate behind each widget, from none (the default: only the text, with a dark outline) to solid.

### Changed
- **The on-screen widgets are small one-line chips** (about 12 px, a faint plate, no frame), starting as a tight stack just right of the panel's icon at the top left.
- **The panel folds to its icon, in the top-left of the screen, when you turn the widgets on**, and still folds when a map starts. If you pinned the icon somewhere, that is where it stays. The switch under ⚙ → On-screen widgets covers both.

### Fixed
- **The Conquerors' battles of the endgame are runs now.** The siege of a castle (Lazarin Castle, Morukoa Castle…) and the other endgame battles (the Karui's offence and defence, the Faridun and Picts ones, the docks, the goblin camp…) were not seen as maps: no card, no clock, no deaths, nothing in the Mapping tab, the compact mode or the on-screen widgets. They are now run like a map, with no tier (they are under "No tier (trials, battles)" in the tier filter). The campaign's own story zones with the same names are unchanged. **The battles you played before are added to your history**, once, the first time it starts: the app reads the game log for each battle (its name, the time from the first load to the last time you left it, the trips to the hideout included, and your deaths in it), and leaves out ones that are already in the history and the one you are in.

## 0.17.19

### Added
- **Waystone check, in the price check.** Price check a waystone (`Ctrl+Shift+C`) and the popup shows a verdict above the prices: **red** (“Skip it”: it has a mod you marked **−**), **yellow** (“Below your minimum”: no such mod, but a number at its top is under a minimum you picked) or **green** (“Good to run”). It lists the mods you rule out, the mods you want and what is below your minimum, using the marks and minimums from Tools → Regex → Waystones. Until you mark something it says “No rules set yet”, with a **Set up the rules** button that opens the app at Tools → Regex → Waystones. A waystone that is not identified says so. You can also give the check a key of its own under ⚙ → Hotkeys, for a small card by the mouse with no popup; that card takes no clicks and goes away after a few seconds.
- **Dots on the Waystones page.** A **red** dot on a mod means it is bad for nearly every build (reduced maximum resistances, less recovery, penetrating resistances, extra chaos damage, the Enfeeble, Temporal Chains and Elemental Weakness curses); **amber** means it is bad if it hits your weak spot (the other extra damage, crits, speed, ailments, flask charges, cooldowns, the burning, chilled and shocked ground); a **green** dot by a group's name means more is better. Hover a button for the reason. **− the red ones** marks every red mod with **−**, and clears them when they all are.
- **Search the trade site for waystones from the Waystones page.** The **Search the trade site ↗** button (next to Copy) opens the trade site with what you marked: waystones with a mod marked **−** are left out, mods marked **+** are required, and a picked minimum (drop chance, item rarity, pack size, monster rarity, monster effectiveness, revives) is the site’s own minimum filter. **Corrupted** is a filter too. It works with your saved presets: pick the preset, then press the button. The site refuses a search with too many mods (“Query is too complex”, and it takes fewer when you are not logged in): the search then keeps the ones that matter most (required mods, then the red, then the amber, then the rest) and draws the marks it left out dashed (hover one for why). It also says which marks the site cannot search (Delirious, slower cooldowns and your own Exclude and Custom terms).
- **Regex for waystones and tablets** (Tools → Regex → **Waystones** / **Tablets**). On a waystone, click the mods your build cannot run and the search leaves those waystones out; add minimums for drop chance, item rarity, pack size, monster rarity, effectiveness or revives. On tablets, pick the kinds and the mods you want, any of them or all of them, and how many uses are left. Both keep their own presets. The mods are taken from the game's data, and each search word is chosen to match its mod only.
- **Every mod button can ask for a mod or rule it out**, on all four Regex pages. Each has a **+** and a **−**. Clicking the name goes through both and then clears (on Waystones it starts with ruling out), and a right click goes straight to the second one. Presets remember both.

### Fixed
- **Linux:** the item hotkeys (price check, portfolio) often found no item, because the copy was pressed while the hotkey was still held. The app now presses it again until the item arrives.

## 0.17.18

### Added
- **On-screen widgets: the overlay over the game itself.** A second window that covers the whole screen, see-through and click-through, with only the small widgets you want drawn on it, each where you put it, so you play with the map's numbers right where you look instead of in a rectangle. It is off until you turn it on (⚙ → **On-screen widgets**, `Ctrl+Shift+H`, or the tray icon). The widgets: **the map's clock and deaths** (with the Depths time and the Done / Failed mark), **the map's name, tier and XP %**, **today's maps** (how many, the average time and the deaths per map) and **the Trial you are in** (the keys and the Death Crystals of the Sekhemas, or how far the Trial of Chaos has gone). A widget with nothing to say stays away.
- **A ▣ button in the header** (next to ⊟) turns the widgets on and off; it is lit while they are on, and a right-click on it arranges them (the layer is click-through, so they can only be dragged while arranging).
- **The panel folds to its icon when a map starts**, while the widgets are on (the widgets say what the panel would). Once per map: open it again and it stays open. A switch under ⚙ → On-screen widgets turns this off.
- **Arrange them by dragging.** **Arrange the widgets…** (`Ctrl+Shift+L`) makes the layer take the mouse for a moment: every widget shows (with a sample where there is nothing to say yet), drag one where you want it, scroll over it to make it bigger or smaller, tick which ones show, and press **Done** (or Esc) to click through again. Places are kept as a share of the screen. The layer opens on the screen the overlay is on.

## 0.17.17

### Added
- **A Doryani page (Doryani’s Science) in the Atlas tab.** The 12 passives of his grid by row with what each does, the first four points in the order the guides recommend (Stitch the Flesh, Evolutionary Pressure, Improved Calibration, Disengaged Safeties), and the setups for Citadels and Pinnacle drops, opening the Atlas faster, Essences, a new biome and Azmeri Spirits. How points are earned is in the intro (three from Corrupted Nexus maps, the fourth from the Immured Fury). Like Hilda’s, the passives name no items, so nothing is priced. Where the guides disagree, or do not say (which row opens with which point, the order inside a row), the page says so.

## 0.17.16

### Added
- **The Abyssal Depths are tracked as a part of the map you go down from.** The map's card stays while you are down there (it used to show the quest's steps), its clock keeps running, and the time in the Depths is counted on its own as well: a **🕳 Depths m:ss** next to the clock (with ×2 for a second visit), and the deaths there count for the map and are told apart on the card's tooltip. The Maps list shows the Depths time next to the map's time, and the history keeps it.
- **The Depths you went down before are added to your history.** The first time it starts, the app reads the game log for the maps already in the history and gives each the time and the number of visits to the Depths you went down from it (the deaths down there are not in the log's lines it reads, so those are only counted from now on). It does this once, and leaves alone any run that already has its Depths numbers.

## 0.17.15

### Fixed
- **The Market tab's compact form scrolls.** It showed the first three results and no more. The list is now three results tall and scrolls under the mouse wheel, through all of the results, with a slim scrollbar; the window stays the same size.

## 0.17.13

### Fixed
- **A map version of the Precursor Tower was shown as the quest's tower**: no map card, no clock, no deaths, and no run in the Mapping tab. The tower maps (Grass, Swamp…) have the same name on the screen as the quest's own tower (area level 65), so the app took them for it. The quest's tower is now told by its area, and the others are maps like any other.

## 0.17.12

### Added
- **The Trial of the Sekhemas is a run in the Mapping tab too**, at its endgame level (area level 60 and up; the one in Act 2 is a step of the story and is not counted). Its time and deaths are kept in the history and in By map, and the Advisor's line after the boss (“I knew you would succeed!”) marks it a success and stops the clock. Its picture is the Djinn Barya, the item that opens it. It has no tier, so it is left out of the tier advice, and it is under “No tier (trials)” in the tier filter.

## 0.17.11

### Added
- **The top of the Market tab stays in view while you scroll.** The rates, the season bands (or, in the Portfolio, your net worth and its graph), the league, type and unit pickers and the page buttons (Market, Heatmap, Flips, Portfolio…) are now pinned at the top, so you can change page or unit from anywhere in a long list.
- **A compact mode for the Market tab.** Press compact (⊟, or its hotkey) while you are on the Market tab and the small window shows the Market: the rates, the search box and the first three results of the list (the sort order and unit you chose still apply). Pressed on any other tab it is the campaign's compact form, as before. Leaving compact brings back the Market page you were on (the heatmap, the portfolio…). When you go into a map, a **Switch to mapping mode** button turns up at the top of it: it switches to the campaign's compact form, which has the map's card (the clock and the deaths).

### Fixed
- **Regal Shards were priced at about 35 Exalted.** poe.ninja prices an item from the market it trades most in, and for the Regal Shard that was a handful of shards sold for Divines in one day (7 of them), which is not what they sell for (a bit over a quarter of an Exalted). A cheap currency priced like that is now checked against its Exalted market, and when that says it is worth at least 5 times less, the price from the middle of the last 7 days in Exalted is used. Its week of change is left out, because poe.ninja's was for the thin market. Prices you saved before keep the old figure in the portfolio's history.

## 0.17.9

### Added
- **The Trial of Chaos is tracked.** Until now only the Trial of the Sekhemas was: the Trial of Chaos has no map in its name, so the Mapping tab skipped it. At its endgame level (area level 60 and up; yours were 75 to 80) it is now a run like a map: its card has the clock and your deaths, it goes into the Mapping history as **The Trial of Chaos** (with no waystone tier, so it stays out of the tier advice), and the Trialmaster's line about the Altar after a win marks the run a **success** and stops the clock. If you leave without winning, mark it Failed on the card. While you are inside, a card shows how far you are from what the Trialmaster says (**Halfway**, **Your final trial begins**, then **Blessing received**) and, after the win, how many Ascendancy passives you take. The game log has no rooms or modifiers for this trial, so that is all it can show. In Act 3 (level 38) it is still only a step of the route; it gets the card, but not a run.
- **The game's own picture before each run's name in the Mapping tab**: the waystone of the map's tier for a map, and the Inscribed Ultimatum (the item that opens it) for the Trial of Chaos. It is in the history, the By map list, the Current / Last line and the card of the run you are in. The 16 waystone pictures are the ones the official trade site lists for each tier (poe2db shows other art for them); the Inscribed Ultimatum comes from poe2db, as the trade site has no picture of it. They go through the app's picture cache; if one cannot be loaded (offline, the first time), the name has no picture.

- **Sort By map by any column.** Press a heading (Map, Runs, Avg time, Best, Avg deaths, Total, Success) to sort by it, best first; press it again to turn the order around. An arrow shows the way it is sorted, and the choice is kept.
- **A tier filter in the Maps and By map views.** A Tier choice under the buttons lists the tiers you have runs of (with how many) and "No tier (trials)"; the numbers, the list and the By map rows are then made from that tier only.

### Fixed
- **The Mapping tab's Maps list stopped at your 25 newest runs**, so older ones (all the earlier history) could not be reached there, only counted in the totals and in By map. A **Show 50 more** button under the list now adds older runs until the whole history is there.

## 0.17.8

### Added
- **Back up and restore your data** (⚙ Settings → Backup). One file holds your characters, campaign progress, timer records, portfolio, saved items, price history, alerts and settings. Use it to keep a copy, or to move to another PC. Your trade site sign-in is not in the file, and neither are things about one PC, such as where the game log is or where the windows were left. Restoring replaces what is saved in the app.

### Fixed
- **The speedrun timer could start at Act 1 when you were in a later act.** It happened when the game log no longer held your start in The Riverbank, for example after the log was deleted mid-campaign. The timer now also takes your act from the area the log last showed. If that was a hideout or a map, it still starts at Act 1.

## 0.17.7

### Added
- **Save your own Regex presets** (Tools → Regex → My presets). Pick what you want, press **＋ Save what is picked** and give it a name, such as "Caster boots". A preset keeps the buttons, your custom terms and what you exclude, and Vendor and Relics each have their own. Press one to take it and again to clear; while it is picked you can rename or delete it. To change one, save under the same name.

## 0.17.6

### Added
- **Guides → Farming**: creators who make farming videos, MisoxShiru for Abyss, Fubgun for Ritual and the Temple, and XTheFarmerX for crafting.
- **Farming routes on the Atlas**: the Abyss, Ritual and Temple pages now have a route made from a creator’s video (MisoxShiru for Abyss, Fubgun for Ritual and for the Temple’s snake chain), and **Delirium, Expedition and Breach have one made from the written guides their page cites** (Maxroll for Delirium, guides-factory for Expedition, Maxroll and poe2fun for Breach). Only what a guide says is in them: Maxroll names four Delirium passives and says to fill in the rest, so that route has four. Hilda has no tree, only her grid, so she has no route.
- **The Abyss route now takes Redviles’ video into account** (Guides → Farming lists it): the faction pick is **Ulaman** (it was “Amanamu or Ulaman”: Redviles, Maxroll and the page’s own notes agree that 1.0 made Amanamu’s Void omens no longer guaranteed, so the line that said it always drops them is gone), two new numbered steps (**Lord of the Pit → Agitation**, which Maxroll and Redviles both name, and **Shadow of Undeath** and **Blessing of the Source** for the Heart of the Well jewel), his three budget setups (including Hilda’s 8% effect per kind of tablet), and a note on where his Depths-chance tablets differ from MisoxShiru’s advice to skip them. The passives to take are **numbered inside their nodes on the tree**, in the order you would take them: the ones on the way to a passive count too, since each costs a point. The choice to make is under the node, with a ★ where the guides agree. Under the tree are its steps: each says why, lets you make the choice right there, and ticks off what you do in the game (tablets, waystone, building the Temple). The step you are on is open, finished ones fold away, and if you choose something else than the route says, it tells you. What you pick is the same mark as in the list below.
- **The ★ sits on the upper right corner of a node**, as on the Campaign’s nodes, and **hovering a node lists its choices**, with a ★ on the one the route or the guides pick and what each does. There are no words on the tree any more: they are in the tooltip, which is drawn in the colours of the Atlas page you are on.
- **An Atlas tree opens whole, in the middle of its box**, as tall as its shape needs. The ◎ button goes to your step (on a route) and the ⛶ button back to the whole tree.
- **The Atlas trees draw three kinds of node the same size everywhere**: small, notable and keystone (a diamond), big enough that a number fits inside.
- **Core → Ritual farm**: a route for the base tree from Fubgun’s Ritual video: summoning circles, rogue exiles and pack size.
- **Ritual: Invigorated Sacrifices** gets a Guides tag on its 50% damage, 10% more Favours option, which Fubgun calls the best.
- **Crafting tab**: crafting methods from creators, each with its steps and the video it comes from. It starts with XTheFarmerX’s amulet method (Auric Gold, Ancient Collarbone and Omen of Sinistral Necromancy cycling for a tier 1 Spirit roll).

## 0.17.3

### Added
- **Every league page of the Atlas now draws its tree**, like Core does: Abyss, Ritual, Breach, Delirium, Expedition and Temple. The nodes sit and link as in the game. Hover one to see what it does and press it to mark it: the same mark as in the list under the tree. A node with choices offers them under the tree, and for a "pick one" passive your choice is your pick in the list.
- A small passive that is on a tree many times (such as Depths Chance) is marked on the tree, node by node, and the list counts them: "3 of 17 taken on the tree". Marks you made on these in the list before are not carried over.

### Changed
- Each tree is drawn in the colour of its page's button: Core blue, Abyss green, Ritual red, Breach purple, and so on.
- Behind each tree is a pattern after the look of its content: cracks for Abyss, a summoning circle for Ritual, a shattered mirror for Delirium and so on.
- Taking a node is animated: it pops and sends out a ring, and its link runs to it. A node with a star also spins it and throws rays.
- On Core, a node shows the choice your route asks for (such as Rarity), and the passives the Money tab's guides ask for have a star and their choice.
- Delirium's two first picks, until now only in the text, carry the **Guides** tag and a star.
- A star inside a node marks what the guides have a view on in a league tree, and the choices under the tree carry the same **Guides** tags as the list.
- Hovering a node of the Core tree also says what it does.
- The mouse wheel scrolls the page over a tree that is shown whole.

## 0.17.0

### Getting started and reporting problems
- **A short tour on a fresh install** shows where the main things are. Replay it from Settings → About.
- **Deaths per act**: the Campaign tab counts where each character dies, by act and area.
- **Report a problem**, under Settings → About, opens a GitHub issue with your app version and system filled in.

### Linux and macOS
- **The app now has Linux (x64) and macOS (Apple Silicon) downloads.** **Both are experimental: they have only been checked by the automated tests (the macOS run has not finished yet), and nobody has played PoE2 with them yet; only Windows has been tried with the game.** Please report what does not work (Settings → About → Report a problem).
- **Linux:** for PoE2 through Steam Proton. The app finds the game log and your builds in your Steam libraries. Price check needs `xdotool` (or `ydotool`).
- **macOS:** open it once, then allow it under System Settings → Privacy & Security. Price check also needs Accessibility permission. New versions are downloaded by hand.
- Windows works as before.

### Regex builder
- **A new "% increased damage" group:** any, elemental, fire, cold, lightning, chaos, attack, melee, projectile and minion. Spell and physical damage stay under Offence.
- **One-hand sword and Two-hand sword** next to the other weapon types. "Sword" still finds both.

### League
- **The app follows the current league** unless you pick one yourself. If you had picked a different league before, pick it once more.
- **The poe.ninja builds link for a gem no longer opens Standard.**

## 0.16.80

### Changed
- **Price check: the base is searched by default.** The "Base: …" box under a rare item (a belt, a ring, a sword…) is now ticked when the window opens, so the price is that of the same kind of item and not of every base of its type; untick it to search them all. An unidentified unique is searched by its base too.

## 0.16.79

### Fixed
- **Portfolio: a row's little chart told another story than its %.** The chart began one day after the day the % is measured from, so an item that fell 22% over the range could show a green rising line. The chart now starts from the same price as the %.

## 0.16.78

### Added
- **Portfolio: one "＋ Add item" button, and "🗑 Clear all".** The line over the table is now the range, a filter box, **＋ Add item**, **▤ Group** and **🗑 Clear all** (with their names on them instead of bare icons). Add item opens a window: paste an item copied in the game (it takes what you last copied when it opens, or use "Paste from clipboard"), or add one by name and how many. Clear all asks before it removes everything, and the Activity page keeps a line for each position removed.
- **Market: you choose how far back the change and the chart look.** A new box next to the sort order (1 to 7 days, 14, 30, 60 days or the season; 7 as before) sets the Change column, the little chart in each row, the sort order (Gainers first, Fallers first, Biggest move), the Heatmap, the gainers and losers on top and the Rising / Falling lists in Flips. It is remembered.
- **The app now writes down the prices it sees, once a day.** poe.ninja sends only 7 days with every price, so longer ranges are worked out from the app's own saved prices (per league, in the unit you show, kept up to 400 days; the app asks for every list once a day while the Market is open, from poe.ninja's one-day cache, so the whole market is written down and not only the page that is open). It starts from the day you update: the first week, 14 days and longer show the week; from then each row says how many days it really covers ("in 12 days"), and the box's tooltip says how many days are saved.

## 0.16.77

### Fixed
- **Inside the Blighted Crypt or the Den of Pleasure the next step used to vanish** (the tracker went back to the EndGame, because the game names those areas and the route had no stop for them). They now count as part of The Hallowed Tombs and the Fallen Estates, so the card of the Blighted Crypt step stays, and "Find and enter Den of Pleasure" ticks itself when you go in, followed by "Defeat Armando" (with pictures of him and of his Book of Specialisation). The Blighted Crypt step is suggested when Elwynian says "Let's not tell Cedrus about this little excursion" on the way out (the game writes nothing else when the Gemcrust Skull is used).
- **Compact mode, the card of an optional step:** "Optional" is a tag beside the reward and "Worth it", not in the label; Snooze is under Mark ✓ and looks the same; the light bulb is gone (pointing at the card shows its tips, as before); the label no longer leaves a wide gap before the step.

## 0.16.76

### Fixed
- **The Great White One (Shark Pit, Whakapanu Island) was marked "safe to skip", and the permanent buff it leads to was not in the route.** Its Shark Fin is taken to Kaimana on the ship in Kingsmarch for a Lesson: Kaom's (30% increased Global Armour, Evasion and Energy Shield) or Rakiata's (15% of Armour also applies to Elemental Damage, Deflection Rating from Evasion, faster Energy Shield recharge), one of the two, for good. The fight is now marked "worth it", and a step in Kingsmarch (after Singing Caverns) tells you to hand the fin in and pick, listed among the permanent buffs with the warning that it cannot be changed. The game writes nothing to its log when you take a Lesson, so this step is ticked by hand. Whakapanu Island is marked on the route map as a zone with a permanent buff (a "link" reward on the fight points to Kaimana's step; it is not counted twice).
- **Permanent buffs the route did not have (checked against Mobalytics and Outputlag, both for 1.0).** New optional steps, each listed among the permanent buffs and ticked from the log when the game logs the reward: **Blighted Crypt** (Act 5, off The Hallowed Tombs; kill Blighted Revulsion and use the Gemcrust Skull: +40 Spirit, which makes the 100 Spirit of a finished campaign) and **Den of Pleasure** (Act 5, off the Fallen Estates; kill Armando and use his Book of Specialisation: +2 Weapon Set Passive Skill Points).
- **The Goddess of Justice (Abandoned Prison) is a permanent buff, not a "currency" reward**, so the zone gets the permanent-buff mark and the Buffs tab lists it (+30% Life or Mana Recovery from Flasks, pick one).
- **The Valley of the Titans relic altar also gives +1 Charm Slot**, and **the Trials of the Ancestors list one pick per trial** (Tawhoa: Lightning Resistance or Dexterity, Tasalio: Cold or Intelligence, Ngamahu: Fire or Strength) instead of one pick for all three.

## 0.16.75

### Fixed
- **The tracker stayed in the EndGame (Precursor Tower) while a character that had finished the campaign went back to do Act 3.** Once the campaign is done, its old zones counted as visits, so Aggorat (and the rest of an act you do again, for its passive points, say) was never followed. Only the old towns are visits now, and only when you come to them from the EndGame: the other zones of the campaign are followed, and so is that act's town while you are in the act. The next hideout or map takes the tracker back to the EndGame. In a map or the hideout, the route map no longer pulses on the first EndGame stop (Precursor Tower) as if you were there: it only pulses in the zone of that stop.
- **A Magic item was priced by Rare ones too.** With "Rarity: Same as item (Magic)" the search used "any rarity but unique", so a Magic pair of gloves showed Rare gloves among the listings. A Magic item is now searched as Magic (a Rare one is still searched with the Magic ones, as before).
- **The card of a hovered listing is beside the price check window, not on top of its listings.** It was drawn inside the window over the list; it is now a small window on the right of the price check window, or on the left when the screen has no room on the right, level with the row you point at.

## 0.16.74

### New
- **A portfolio: point at an item in the game and press Ctrl+Shift+Z to add it.** The app presses Ctrl+C for you (like the price check), reads the item and keeps it in **Market → 💼 Portfolio**, laid out like a brokerage account: flat and dense, on a backing that follows the opacity setting (like the other cards), and with the unit (the Divine Orb, or whatever you show prices in) as a small picture after every amount. At the top, **Net worth** and **Today** (what it changed in the last day), then a grid: the **change over the range you picked**, your **biggest holding**, and the **best and worst mover**. Five tabs: **Positions** (pick 1 to 7 days (from the 7 days every price carries), 14 days, 30 days or the season; one graph of everything's worth through it, switchable between **Value** and **Performance**, which is % since the start, with the scale on both sides and a line above it that tells the day and the value (or the %) of the point you hover; a table of Item, Last price, change (with a small graph of the item's own over the range), Count and Worth; the kind of each position as a tag in its own colour under its name, and a switch to **group by kind** (a header for each kind says how many positions it has, what they are worth and their share; the Allocation bars have the kind's colour too); the base currencies you hold, under it as "Currency on hand"), **Allocation** (the share of each kind of thing and your ten biggest positions) **Activity** (every add, count change and removal, with the time and the price) and **Losers** and **Gainers** (the positions of yours that lost, or gained, value over the range you pick, in the same table as the Positions, so a row opens its details and its count can be changed or taken out there, with one more column for how much the count you hold lost or gained; every column sorts, the biggest move first to begin with: the items to think about selling, and the ones that are working. Items with no history for the range, which is everything but the currency exchange past 7 days, are counted and not judged). Under the graph and above the filter, a bar to **add by name**: type an item that has a price (the box offers the names), say how many, press Add; or add what you last copied. Press any column title to sort it (again for the other way; the sort, range and view are remembered), and press a position to open its details right under it (opening and sorting only draw what changed, so they answer at once): last price, count (editable), worth, today, the range's change, the highs and lows for the range and the season, its own graph, and a Remove button. The key **sets** the count rather than adding to it: a stack of currency says how many there are, so pressing it again on the same item makes the count what the stack holds (the message says "is now N (was M)", or "already N"). Text that gives no stack size (the game's copy of a Cryptic Key has none) leaves the count you typed as it is, and a new one starts at 1 and says so. Adding by name adds to the count. In the Count column an arrow up and an arrow down change it (Shift: ten), or press the number and type a new one in its row (Enter keeps it, Esc leaves it), reaching zero takes the row out, and a ✕ takes a row out at once. The **overview** at the top (net worth and its change over the range at the left of the graph, with the value / performance switch; it is as tall as the three bands at the top of the Market page, and it sits under the same rates line; the league, type and unit pickers and the page buttons come right under it, as on the Market, Heatmap and Flips pages), the currency on hand and each kind of the grouped table can be **folded away** with a press and opened again (it is remembered). A filter box above the table finds a position by name or kind, on Positions and on Losers, whose tab shows how many positions lost value and whose line says "N of M positions lost value over <range>". There is no profit and loss: the app cannot know what you paid for anything, so it shows what you hold is worth and how that moved. The graph shows what you hold *now* would have been worth on each day: the app does not know what you held before you added it. Shown in another unit than the Divine (the box at the top of the Market), every price is measured in that unit at each day's rate, so the unit itself is always worth exactly 1 and never "changes" (an Exalted Orb used to show as losing 17% in Exalted Orbs). The 7 days come with every price; 14 days and longer need each item's own price history, which poe.ninja only has for the currency exchange, so other items are left out of the graph, and it says how many. Rares and what poe.ninja does not list have no price (a 💲 button opens the price check for them). There is also a button to add the item you last copied yourself. The key can be changed under ⚙ → Hotkeys. **Keep Ctrl and Shift held and press Z again and again** to add one item after another: the copy the app does lets go of Shift for its Ctrl+C and puts it back (the game used to see Ctrl+Shift+C and copy nothing; the price check key gets the same). If you press it with no item under the mouse, the overlay tells you so. The page is drawn again only when something it shows changed (opening it again with nothing new costs nothing and keeps your place), the prices of one load are indexed once, and prices and histories that arrive in bursts are drawn once per burst, so it never holds up the app.

### Changed
- **The price check key is now Ctrl+Shift+C, not Ctrl+D.** With WASD movement, Ctrl+D walked the character to the right (and closed the inventory) every time you priced something. C is not a movement key or a skill key, and the other keys of the app (Ctrl+Shift+X click-through, Ctrl+Shift+Z portfolio) are in the same corner. It is only the default: a key you already saved stays as it is, and every one can be changed under ⚙ → Hotkeys.
- **The type filters say "All item types"** (they said "All types").
- **The portfolio's three rows over the table are one line:** a box for the range (1 day … Season), the box you type in (it filters the table, and ＋ adds the item with exactly that name, as many as the number says), the count, 📋 for the item you last copied, and ▤ for grouping by kind. The ⤢ Full button at the top of the Market is only its picture now, so the league name has room.
- **The Market pages are in a new order, and "List" is now called "Market":** Market, Heatmap, Flips, Portfolio, Favorites, Alerts.
- **The unit picker shows the currencies' pictures, and Mirror of Kalandra is a unit.** The box at the top of the Market (and the ones in Atlas and Money) lists Divine, Exalted, Chaos and Mirror, each with its picture. The pictures are downloaded once, kept on disk and shown from there; they are not downloaded again.

### Fixed
- **Opening the portfolio fetched the price history of every position again ("Loading the price history… 72 of 118").** The disk cache of poe.ninja's answers held 80 and the portfolio alone needs a history per position (about 4 KB each) beside the price lists, so they pushed each other out as fast as they came in. It now holds 500 (about 2 MB for the histories): the histories are fetched once a day and then read from disk, also after a restart.
- **The Market page opens at once.** Drawing its 250 rows took about 150 ms, most of it formatting the dates of the small charts (a new date formatter for every one of ~2,000 dates); one formatter, and each day worked out once, brings it to about 30 ms.
- **The price check priced a Normal belt (and other Normal gear) by the Magic ones.** "Same as item (Normal)" searched every rarity that is not unique, so a plain Heavy Belt with 2 charm slots was priced at the cheapest blue belt, a fraction of what it sells for. A Normal item is now searched as Normal, and its implicit lines (charm slots, stun threshold) count by default, since they are all that tell it from another of its base. The game writes "Has 2 Charm Slots" where the trade site lists "Has # Charm Slot", so that line was never found ("Not searchable"); it is now.
- **The price check searched In Person listings too, which are full of 1 Exalted bait.** A belt that sells for 20-30 Exalted showed as "worth 1 Exalted": listings priced at 1 sit at the top of a price-ordered list. The trade site's own search shows Instant Buyout listings only, and so does the price check now (also for the Waystone prices of the Money tab and for new alerts). A new "Listings" choice under the filters brings the In Person ones back, and when nothing is listed with Instant Buyout, the In Person ones are shown with a note.
- **No more "✓ Everything here is done" line at the very end.** When the route is over (the last zone of the endgame, everything ticked, nothing snoozed) there is nothing to head to next, so the line only took room. It still shows while there is somewhere to go. In compact mode the window now shrinks down to its header bar there (a window with nothing to show used to stay as tall as it was).

### Starting up
- **The page no longer stops for a moment while it replays your game log, and the main process is stuck for less time.** After the overlay opens, the page looks through the log for steps you already did. It did this in one go, which kept the page busy for about 0.15 seconds (a click or a scroll in that time waited); it is now done in small pieces with a turn for the page in between, and what happens in the game meanwhile waits and is handled right after, in order. The longest time the page was busy went from about 0.155 seconds to nothing worth measuring (the longest piece is about 15 ms). In the main process, the first look through the log (learning the names of friends, ticking what was done, finding the zone) and the run scan are also done in pieces, so the app answers the page and the hotkeys while it reads; What is left of being stuck while starting is about 0.05 seconds: making the window itself, sending the long list of what the log said to the page, and the update check. Everything ends up exactly the same: the old and the new way were compared on your real log and cuts of it plus made-up ones (108 comparisons of what the log reports and what the scan finds, 21 of what the page saves after the replay), and every one was identical.
- **The part of the app that answers the page, the hotkeys and the tray no longer gets stuck for long while the overlay opens.** When the window opens, the page asks for your area list (for the speedrun timer) and your builds, and the app tidies its picture folder. Each of these was done in one piece, so for up to about 0.1 seconds nothing else was answered: not the page, not a hotkey, not the tray. They now give everything else a turn every few thousand lines, every build file and every couple of hundred pictures, and the picture tidy-up waits until the window is up. The longest time the app was stuck while starting went from about 0.12 seconds to about 0.07 seconds (what is left is loading the program itself, making the window and the first look at the game log). Your areas and builds come out exactly the same: the old and the new way gave identical answers in 56 comparisons on a real game log, a real build folder and 8 made-up logs.

### Under the hood
- **`npm start` runs the app as "PoE2 Trailguide (dev)" with its own icon, not as "Electron".** Task Manager and the taskbar showed the generic Electron name and icon for a run from source (the download has its own). `scripts/dev.js` makes a copy of Electron once, every file a hard link to the real one and only the exe copied and given the icon and name, and starts it; `TRAILGUIDE_DEV` tells the app it is still not the release, so edits still reload it.
- New tests: the portfolio (reading an item, adding and merging, counts, prices, the list), the key, the page's handling of it, `94-portfolio` (the whole tab with fake prices), `93-route-end` (the line at the end of the route; the old code fails it), and the page replay in pieces (the same saved result, no piece longer than 100 ms).
- The start-up tool (`npx electron scripts/perf/startup.js --my-data`) now also prints every time the main process was stuck for more than 40 milliseconds, and the longest.
- New tests check that the area list, the build list and the picture tidy-up really give the rest of the program turns (the old way fails them).

## 0.16.73

### Starting up
- **The overlay no longer freezes for a couple of seconds right after it opens.** A moment after the window appears, the app looks through your game log (Client.txt) for steps you already did. With a long log (about 13,000 lines of this campaign, which is normal after a few sessions) that took the page about 2 seconds, during which nothing could be clicked and the window did not redraw. The cause was the zone names being cleaned up again and again, for every line, in every step of that look-through; each name is now cleaned up once, and the repeated searches through the route are done once per name. The same look-through now takes about 0.15 seconds. What it ticks and suggests is exactly the same: it was run before and after on your real log and on made-up ones, and the saved result was identical every time.

### Under the hood
- A new test, `log-replay`, runs that look-through on made-up log lines (saves what it ticks, and fails if 50,000 lines keep the page busy for more than 0.3 seconds).
- `npx electron scripts/perf/startup.js --my-data --profile` starts the real app in a profile of its own (your running copy is not touched, nothing of yours is changed) and prints a timeline: when the window appears, every time the page could not react for more than 50 ms, how long the main process was busy answering each call, and CPU profiles to read with `node scripts/perf/profile-top.js`.

## 0.16.72

### Under the hood
- **Nothing changes for you in this version.** The last of the long page file (`renderer/app.js`) is tidied up: it went from about 280 lines to about 75 and now only makes the parts of the page, in order. The settings page and the game-log line in the header moved to a file of their own, so did the header buttons with the click-through zone and the orb, the tab bar's clicks, the little step that keeps the pulsing marks in step, and the start-up: reading the settings, starting every part, connecting each event of the game log (zone, area, level, a line spoken, a reward…) to the parts that follow it, and replaying what the log said before they were listening. The code was moved as it was: a check reads the old file and the new ones and finds every line again, and a second check runs the old and the new start-up with the same pretend game and the same pretend parts, for every event and every answer the log catch-up can give, and finds the same calls in the same order (it fails when any one connection is left out). That start-up check is now a test (`renderer-boot`). The parts used to be put on the browser's `window` for the tests to find; they are now in one place, `window.__peers`, which the UI tests use.

## 0.16.71

### Under the hood
- **Nothing changes for you in this version.** The Campaign tab's code was one object of 120 methods in a single 1,200-line file. It is now split by what the methods do, into six files next to a short main one: ticking steps (a click, what the game log ticks, hints), what the game log says (which line belongs to which step), where you are in the route, the route map, the cards (the zone, the next step, the step list, the "anything missed?" box) and the permanent buffs. The methods are the same text as before and still work on the same object; a check reads the old file and the new ones and finds every method once, with the same text. The buff badge drawing moved to the shared drawn art, and two comments that had been left in the wrong file went back to the Regex tool.

## 0.16.70

### Under the hood
- **Nothing changes for you in this version.** The Campaign tab (the route through the acts, what the game log ticks off, the permanent buffs and the saved progress), the largest part of the page at about 1,200 lines, moved out of the one long file into a file of its own. It was moved as it was and checked the same way as before: a check reads the new file back and finds the text it was cut from, apart from the connection to the game, the clock and the other parts of the page that it is now handed. The long file is now only what ties the parts together, the settings, the title bar and the start-up.

## 0.16.69

### Under the hood
- **Nothing changes for you in this version.** Three more parts of the page moved out of the one long file into a file each: the Mapping tab with the map you are in (how long, how many deaths, the history), the Character tab, and the small flourish when a step is ticked off. They were moved as they were and checked the same way as before: a check reads each new file back and finds the text it was cut from, apart from the connection to the game, the clock and the other parts of the page that each one is now handed. The Mapping tab's one-second clock and its click handlers start when the part is made, at the same place as before.

## 0.16.68

### Under the hood
- **Nothing changes for you in this version.** Four more parts of the page moved out of the one long file into a file each: the run timer, the Regex tool, the Market tab (poe.ninja prices, search, favourites, movers, flips, charts) and the Atlas tab. They were moved as they were and checked the same way as in the last version: a check reads each new file back and finds the text it was cut from, apart from the three things they are now handed (the connection to the game, the clock and the other parts of the page). The list of the page's parts is now called `peers`, because `parts` was also the name of a list of pieces inside the Regex and log-scan code.

## 0.16.67

### Under the hood
- **Nothing changes for you in this version.** Fourteen parts of the page that all lived in one very long file (`renderer/app.js`) now have a file each: the level and XP badges with the level guide, the characters, compact mode, the Trial of the Sekhemas, the update button, the build guides, the hotkey editor, the Market's hover card, and the Campaign tab's setup list, way-finding, tips, vendor reminder, boss-fight card and step card (with the picture viewer). The code was moved as it was: a check reads each new file back, undoes the three small rewrites (the page's connection to the game, the clock, and the other parts by name) and finds the same text it was cut from. Each part is now handed the connection to the game and the clock it needs, instead of reaching for them itself, and the tests make each one from fakes.

## 0.16.66

### Under the hood
- **Nothing changes for you in this version.** The part of the app that brings your settings and progress over from the old name (“P4wny PoE2 Companion”) the first time it starts under the new one has moved out of `main.js` into `main/firstrun.js`. The tests run it on a real temporary disk: what is copied and in which order, which caches are left out, and the cases where nothing is copied.

## 0.16.65

### Endgame quest
- **The last part of the Origin Tower now ticks from the game.** Placing the Origin Spark and Cradle in the Precursor Reactor, placing the Origin Core and defeating the Arbiter of Divinity were never ticked, because nothing in the route listened for them. They now tick from the lines the game writes (Doryani's "Good. Now... stand back.", Tecrod's "You have done well... servant." and the Arbiter's last words, or Doryani's question after the kill), and the steps before them in the chain tick with them. Deaths in the Arbiter's arena are counted on the boss step, like the Arbiter of Ash's. Starting the app again reads the log of the last days, so a fight you already won should tick then.
- **Pictures for the Origin Tower, the Patriarch and Matriarch Halls** (their Atlas nodes, Phyx, Phya, the Ancient Curiosities, the reactor, the way up and the Origin Core's place), and a picture of the boss fight in the Twisted Domain in the Atlas guide's Xesht step.

## 0.16.64

### Under the hood
- **Nothing changes for you in this version.** The part of the app that watches its own files when it is run from source (`npm start`: a changed page or data file reloads the windows, a changed main-process file restarts the app, and a file saved half-way is left alone) has moved out of `main.js` into `main/devwatch.js`. The installed app never used it. The tests run it on a pretend disk and clock, including several saves close together, a file that was only read, and files that do not parse.

## 0.16.63

### Starting up
- **A copy that fails to start no longer hides in the background.** If something goes wrong while the app starts, or no window has opened 20 seconds after the start, you now get a message saying so and the app quits (the details go to errors.log). Before, the app could stay alive without a window, and the next start then came up blank: Act 1, no buffs, setup ticks gone, and nothing it did was saved, because the hidden copy was still holding your saved progress.
- **Starting next to a copy that is still running asks first.** If another copy of the app is still alive, for example one stuck without a window, you are told which process it is and how to close it, and can choose to quit or to start anyway. A copy that is just restarting itself (an update, or the dev reload) is waited for up to three seconds, so that case does not ask.

### Under the hood
- Starting safely lives in `main/health.js` with its own tests, which run it on a pretend disk, process list, dialog and clock.

## 0.16.62

### Under the hood
- **Nothing changes for you in this version.** Serving the pictures the page asks for (the item and gem icons, which are downloaded once and kept on disk, and the reward pictures in the Campaign tab) and keeping the icon folder to 4,000 pictures have moved out of `main.js` into `main/assets.js`. The tests run it on a pretend disk and network, including a picture asked for many times at once, a host that does not answer, an answer that is too small or too big, and names that try to leave the folder.

## 0.16.61

### Under the hood
- **Nothing changes for you in this version.** Making the windows (the overlay, the economy tracker and the small menu of the collapsed icon) and showing or hiding the overlay have moved out of `main.js` into `main/windows.js`: how each window looks, where it opens, remembering where you left it, loading the overlay page again after it crashes (at most twice a minute), and bringing the economy window forward when it is already open. The tests give it a pretend window, menu and clock, so they can crash the page twice in a row, close a window while its position is about to be saved, and press every entry of the icon menu.

## 0.16.60

### Under the hood
- **Nothing changes for you in this version.** The list of what the page can ask of the main process (check for updates, read and change settings, the log, the data files and builds, the window and the icon) has moved out of `main.js` into `main/ipc.js`, grouped by what they are about, instead of 39 lines among everything else. The tests give it a pretend `ipcMain` and pretend pieces, and check which channel calls what and how the page's answer is shaped (a true or a false, text, a number, only web links opened, a cancelled file dialog, a failing read of the builds).

## 0.16.59

### Under the hood
- **Nothing changes for you in this version.** The data files (route, mods, vendor and the rest, where a copy in your own data folder wins over the one shipped with the app), the “open the data folder” button, removing a downloaded hover-card list that is older than the one in an update, and the once-a-month download of a fresh one have moved out of `main.js` into `main/data.js`. The tests run it on a pretend disk and network, including a name that tries to leave the folder, the 30-day line, a failed try that must not be repeated and an answer that is too short.

## 0.16.58

### Under the hood
- **Nothing changes for you in this version.** Your saved settings (what each setting is when nothing is saved, reading `settings.json`, filling in whatever is missing, writing it back and what happens when the page changes some) have moved out of `main.js` into `main/settings.js`. They used to exist only after the app had finished starting, so anything that asked earlier would have crashed; they now start as the defaults. The tests run it on a pretend disk, including a missing, broken or half-filled file and a disk that refuses the write.

## 0.16.57

### Under the hood
- **Nothing changes for you in this version.** The global hotkeys and the tray icon’s menu have moved out of `main.js` into `main/hotkeys.js` and `main/tray.js`: which key does what and the order they are claimed in, telling you which keys another program already holds, the check behind the Settings “hotkey taken” marks, and the tray menu (its labels with your keys, the ticks for compact, pinned and click-through, and what each entry does). They are handed a pretend key list, tray and menu in the tests, so the tests can try a key that is taken, one that is invalid and one set for two things.

## 0.16.56

### Under the hood
- **Nothing changes for you in this version.** What the overlay window looks like and where it sits has moved out of `main.js` into `main/overlay.js`: collapsing to the small icon or timer and opening it again, compact mode and its height following what it shows, keeping the icon on a screen, pinning and dragging it, click-through with the header buttons that stay clickable, and remembering where the window was left. It is handed the window, the screens, the timers and the clock, so the tests can move a pretend window around and try the edges (a window half off the screen, a drag that runs for 20 seconds, collapsing while click-through is on).

## 0.16.55

### Under the hood
- **Nothing changes for you in this version.** The update check has moved out of `main.js` into `main/update.js`: asking GitHub for the latest release every few hours, deciding whether it is newer than the version you run, the “skip this version” choice, the download link, and installing the small update patch and restarting. It is handed GitHub, the updater and the page instead of reaching for them, so the tests can try a release with no assets, a failed answer, two installs at once and a failed install.

## 0.16.54

### Builds
- Importing a build whose file is named like a Windows serial or printer port (COM1 to COM9, LPT1 to LPT9) now works: the app saves it as “Build COM1” instead of using a name Windows refuses. Before, only the names CON, PRN, AUX and NUL were handled.

## 0.16.53

### Under the hood
- **Nothing changes for you in this version.** The build planner has moved out of `main.js` into `main/builds.js`: finding the game’s build folder (Documents, OneDrive or the usual game folder), reading the `.build` files in it into the lists of gear, skills and supports with their pictures and levels, importing a build from the page, from Downloads or from a file you pick, and noticing a build you just downloaded. It is handed the file system, the folders and the clock, so the tests can run it on temporary folders.

## 0.16.52

### Under the hood
- **Nothing changes for you in this version.** Finding where the game’s log file (Client.txt) is has moved out of `main.js` into `main/logfiles.js`: the usual Steam and standalone folders on drives C to H, using the newest log when there are several installs, and the startup rule that swaps the saved log for another install’s only when the saved one is over an hour older than the newest and was last used over a day ago. It is handed the file system and the clock, so the tests can try every edge of that rule.

## 0.16.51

### Under the hood
- **Nothing changes for you in this version.** Reading the game’s log file (Client.txt) has moved out of `main.js` into `main/logtail.js`: working out who is playing and where when the app starts (the “catch-up”), following new lines as the game writes them, the scan of the current character’s run for the “potentially done” hints, and the list of area loads for the speedrun timer. It is handed the file system and a way to send events to the page instead of reaching for them, so the tests can run it on real temporary log files, including logs several steps long. Finding where the log file is stays in `main.js` for now.

## 0.16.50

### Under the hood
- **Nothing changes for you in this version.** The rules that say what a line of the game’s log file (Client.txt) means (a zone you entered, a level-up, a reward, something an NPC said, a key, a new area, which names are friends sharing your instance and so are not you) have moved out of `main.js` into `main/logparse.js`, with a test for each kind of line. Reading the file and watching it for new lines is still in `main.js`; that is next.

## 0.16.49

### Under the hood
- **Nothing changes for you in this version.** The first piece of `main.js` (the part of the app that is not the page) has moved into its own file with its own tests: `main/ninja.js`, which keeps poe.ninja’s price lists for a day, asks the server “has it changed?” before downloading again, makes one request at a time per address, holds the manual refresh buttons back for 15 minutes, and saves what it knows to disk so a restart does not start from nothing. It is handed the clock, the network and the disk instead of reaching for them, so the tests can check each rule.

## 0.16.48

### Under the hood
- **Nothing changes for the installed app.** Fixes a problem for anyone running from source (`npm start`): since 0.16.40 the auto-reload refused to reload the page after editing `app.js` (it printed “Not reloading, app.js: Cannot use import statement outside a module”) and never noticed edits inside `renderer/lib` or `renderer/features`. It now understands the page’s modules and watches those folders too.

## 0.16.47

### Under the hood
- **Nothing changes for you in this version.** The project now has a code checker (ESLint, `npm run lint`) that runs on every pull request. It fails on real mistakes (a name that does not exist, code that can never run) and it counts the long functions, long files and tangled functions so that the refactor can only make them fewer: the number of warnings allowed is written in `package.json` and is lowered whenever a step removes some. Its first run found nine variables that nothing used (left over from earlier edits); they are removed.

## 0.16.46

### Under the hood
- **Nothing changes for you in this version.** The campaign’s permanent-buff arithmetic (which steps give one, adding “+10% Cold Resistance” rewards together, putting passive points before Spirit before Life, and how much of each you have) is now its own file with its own tests, instead of living inside the 1,200-line `Campaign` block of code.

## 0.16.45

### Under the hood
- **Nothing changes for you in this version.** The campaign’s rules for matching a line of your game log to a step of the route (a reward you received, something a character said, a zone you entered, an area you loaded) are now their own file, no longer buried in the 1,250-line `Campaign` block of code, and have tests of their own: which act and zone a line counts for, what happens to a step you ticked, unticked or dismissed, and zones the route uses twice.

## 0.16.44

### Under the hood
- **Nothing changes for you in this version.** The Market tab’s code that reads poe.ninja’s answers (the lists, the price history) and the code that draws the small price charts in each row are now separate files with their own tests, instead of being mixed into the code that fetches and draws the page. The week-long chart now also has a test that its prices are worked back from today’s price.

## 0.16.43

### Under the hood
- **Nothing changes for you in this version.** The first pieces of the Market tab’s 800-line block of code have moved into their own files with their own tests: how a price and a percentage are written, which currency is shown and how a price is converted into it, the week’s change worked out in that currency, the colour of a heat-map tile, and the flip finder. The Market tab, Money and the Atlas still use them the same way.

## 0.16.42

### Under the hood
- **Nothing changes for you in this version.** Which tab does what when you open it (and which ones refresh their prices on the half-hour timer) used to be two long `if … else if` chains. Each tab now registers itself in one small list, so adding a tab no longer means finding and editing those chains. Two new checks make sure that pressing the Money tab again still takes you back to its start page, and that coming back from another tab leaves you where you were.

## 0.16.41

### Under the hood
- **Nothing changes for you in this version.** The Money tab’s code is no longer one 340-line block inside `app.js`: its rules (what counts as done, learned, earned), its background waystone price lookup and its drawing now live in separate files under `renderer/features/money`, and the tab is given what it needs (the app’s api, saved settings, the clock, the market prices) instead of reaching for them. The waystone lookup and the rules now have their own tests.

## 0.16.40

### Under the hood
- **Nothing changes for you in this version.** The page’s code is now loaded as modules, and its small shared helpers (finding elements, remembering settings, icons and the drawn pictures) have moved out of the 4,900-line `app.js` into their own files with their own tests. This is the first step of splitting the code into parts that can be changed one at a time without breaking the others.

## 0.16.39

### Under the hood
- **Nothing changes for you in this version.** It adds the tests that will make the next clean-up of the code safe: they open every tab, play part of the campaign, and check the prices, the log reading and the Money tab, and fail if anything is drawn or worked out differently from now on. They run on every pull request.

## 0.16.38

### Money
- **The Money start page has a highlight of top sellers instead of “Try this first”.** It shows the dearest items right now (with prices) of the way you hover over, starting on the essences, in a box that never changes size, and it stays on the last way you hovered. Press a way for its page, which still has its top sellers at the top. Ways with no price list (Doryani’s waystones, weapon bases, exceptional items) say so. The Army battle currencies and Expedition lists were not loaded before and now are.
- **Doryani’s waystones show the price of normal waystones by tier** (tiers 9 to 16, dearest first, in Exalted), on the highlight and at the top of its page. poe.ninja has no waystone list, so this asks the trade site by itself in the background while the Money tab is open (one search a tier, within the app’s trade-site limits, about a minute), uses the middle of the five cheapest listings of each tier, keeps the answer for the next visit and looks again when it is more than an hour old.
- **Gold into Exalted Orbs shows all four salvage materials**: Armourer’s Scrap, Blacksmith’s Whetstone, Arcanist’s Etcher and Glassblower’s Bauble, with today’s prices.
- **The ways are split by how you sell**: the ones you sell straight to the Currency Exchange (materials, essences, gems, Army currencies, Expedition) and the ones you list on the marketplace and wait for a buyer (Doryani’s waystones, flasks, weapon bases, exceptional items).
- **The Money tab has less on top.** The short intro and the Start / My progress / Words bar are gone (My progress is removed); **Words** is a small link on the top row, next to “Prices in”. The small picture of a way that chases a list (Army currencies, Expeditions, essences) is now the dearest item on that list today.
- **Press the Money tab again to get back to the start page** from inside a way (no need for All ways). The unit choice (Prices in) and the Watch link share one top row, and the banner and caption above them are removed.
- **Each way is one page.** The idea, all the steps (press a step's number to tick it), the prices and your stash, what you earned and the quiz are on the same page, under the pictures and headline, with no more stepping through with Back and Next. Your ticked steps and quiz answers are kept.
- **Prices are asked for only by the page that is open, every half hour.** Market, Money and Atlas ask poe.ninja again every 30 minutes while they are on screen (the dearest essences, gems and battle currencies in the Money guides follow). A folded or hidden window and every other tab ask for nothing and use what the app has kept. Opening Money or Atlas no longer loads the whole Market in the background: that happens when you open the Market tab. The app itself still only goes to poe.ninja when its copy is 15 minutes old, with a “has it changed?” request first.

## 0.16.37

### Price check
- **Tower shields, targes and crest shields are searched in the right category.** The trade site has separate categories for them (Tower Shield, Targe, Crest Shield), and the game copies them as Item Class “Tower Shields” and so on. The app did not know those classes, so it searched the base alone (any rarity, none of your mods), and then, once it matched them to “Shields”, searched a category that finds none of them (“0 listed”). It now uses the right category, and also reads the trade site’s own category list, so a class added later is matched by name. A category the site does not have is never sent. The Item Class of each copied item is written to pricecheck.log. Restart the app for this one.
- **Price check searches Instant Buyout and In Person, like the trade site’s default.** It searched only sellers who are online in person, so every instant-buyout listing was missing and some items showed “0 listed” while the market had many. Alerts you already set keep their old search; set them again to use the new one.

- **Price check: listings far below the market price are dimmed, and the Chaos, Exalted and Divine icons have a word next to them.** A Cryptic Key showed listings at “1” (Exalted) while it is worth about 50 Exalted (3.7 Chaos, from poe.ninja): the cheapest listings on the trade site are price-fixers. Listings priced at a quarter of the poe.ninja price or less are now faded and say “far below the market price”, and every price shows ex, chaos or div after the icon (the three icons look alike at that size, so the headline in Chaos read like Exalted). Restart the app.
- **Auric Gold and the other army forgemarks and bloodmarks have a price now.** poe.ninja lists them in a currency exchange list the app never asked for (Forgemarks: Auric Gold, Eternal Gold, Undying Hide, Incurable Hide, the Bloodvials, the Irons and more), so the price check fell back to the trade site’s cheapest listings and said Auric Gold was worth 3 Exalted. It is about 1.7 Divine (about 500 Exalted) on poe.ninja, and the in-game exchange showed 391 to 1. The Market tab has the new list too (category Forgemarks). Restart the app for the price check.
- **The price check no longer trusts only the 10 cheapest listings.** For an item with many listings (more than 25) it now also looks at every tenth listing down the first hundred and gives the middle of those, in one unit, instead of the middle of the cheapest few. Auric Gold showed “3 Exalted” from listings asking 1 to 10 Exalted, while 76 of its 452 listings ask a Divine or more. When the cheapest are far below the rest, the box says so (“Asking prices vary a lot”) and shows the range. This is a better guess, not a true price: listings are asking prices, not sales, and Auric Gold is not on poe.ninja’s exchange. Restart the app for this one.

### Mapping
- **A map entered while the app reloads is no longer named after the hideout.** When the app starts or reloads just as you load into a map, it replays the log. The newest scene line it had then was still the hideout’s (the map’s own line comes a moment later), so the map card said “Shoreline Hideout lvl 72 · Tier 7”. A scene line older than the area it would name is now ignored, so the map’s own line names it. (This map’s scene line is “Vaal City”: the game logs that for MapOverlook, so the card now says that.)
- **No more stale “Last map” card in other kinds of area.** Walking into a league tower (the Chayula tower, for example) or another instance that is not a normal map showed the card of the map you had just left (its time, “done” and the Mark done buttons), so it looked like the new area was already done and at 38 minutes. That card now shows only in the hideout or a town. Those areas are still not timed as maps.

### Route
- **The Arbiter of Ash has a short fight guide, a picture and four suggested charms** (Dousing, Ruby and Stone Charm, and the unique For Utopia, with their pictures) on the “Defeat Arbiter of Ash” step: the fire damage, Flame Seed and Bullet Hell (cannot be dodge-rolled), Hallways, and Phase 2 from about 55% life with the baiting Flame Seeds that can one-shot you. It comes from one 0.5-era guide and says so; it is not checked in 1.0 yet.
- **Defeat Arbiter of Ash counts your deaths** (💀 N deaths here, on the step card, saved with your progress). It counts from the first death after you update.
- **Defeat Arbiter of Ash ticks itself when he falls** (from his last spoken line), and **Investigate the Fourth Edict** has a picture.
- **Origin Tower: “Ascend to” instead of “Enter”** (still ticks from the game log), and **Summon Doryani** is a clickable marker with a picture.
- **New step after the Fourth Edict: speak to Doryani to uncover the map beyond the Burning Monolith** (ticks from his first line, with a picture).
- **Maps, By tier: the tier (T10, T9…) is a bold, solid chip** that reads over a see-through window.
- **The Western Enigma Chamber and the Burning Monolith steps follow the game.** The chamber now goes Activate the Ancient Enigma, Defeat Count Geonor, Return to the Ancient Enigma, Go back to the Burning Monolith (with your pictures); the Eastern chamber no longer has a “pick up the fragment” step, because Doryani hands it over. The Burning Monolith is visited twice, once for each chamber, and each visit is “Speak to Doryani and take the fragment”, then “Place it in the Sealed Passageway”, in either order. When both are in, “Press Activate on the Sealed Passageway” comes before “Enter the arena”. Doryani’s “The ground moves!” ticks the Activate step and the Arbiter of Ash’s first line ticks “Enter the arena”, and either one also ticks everything before it: both Doryani visits, both placements, both Enigma Chambers, both Gateways and the first Monolith steps.
- **The Western and Eastern Enigma Chambers can be done in either order.** The route used to assume the Western one first, so after only the Eastern chamber it offered “Enter the arena” and “Defeat Arbiter of Ash”. The Burning Monolith (second visit) is now one place for both: speak to Doryani, then place the Ancient Crisis Fragment (Western) and the Weathered Crisis Fragment (Eastern), whichever you hold, and the arena steps only come once both are in. Until then the next step is the first thing still missing on the other side (for example “Still to do first: Enter Eastern Gateway”). Both gateways are listed in the first Burning Monolith, and either can be entered first. Steps may now carry a `waits` list in route.json for this. The Western Gateway now starts with “Ascend to the next level” (with your screenshot), as the Eastern one does, and the lever step counts the four levers (with your screenshot), like the Eastern Gateway. The Precursor Separator (it deals physical, lightning and fire damage) and the Precursor Beacon have your screenshots. The last Western Gateway step now reads “Path towards the Western Enigma Chamber” instead of “Enter”, and still ticks itself when the log shows you in the chamber. It has your Atlas screenshot (it needs a Waystone of Tier 10 or higher).
- **Enigma Chambers: the unclear "Create a new map area" step is now "Go back to the Burning Monolith".** After Count Geonor (Western) and Doryani (Eastern) the route said to create a new Enigma Chamber map area, which no guide backs up. It now tells you to open the Map Device in your hideout, pick The Burning Monolith on the Atlas and press Traverse (with your screenshot). The Western step goes on to the Eastern Gateway from there. Each visit back ends the same way: speak to Doryani first, then place that chamber’s Crisis Fragment into the Sealed Passageway (with a screenshot of its three slots). The made-up "Enter Eastern Enigma Chamber" step after the Eastern Gateway beacon is gone.

### Money
- **The Essences guide shows the ten dearest essences**, not five, priced in Exalted Orbs.
- **The gems and Army battle guides show the five dearest right now**, with today’s price in Exalted Orbs under each: the dearest uncut gems (any level or kind) and the dearest Forgemarks (Undying Hide, Eternal Gold, Auric Gold and so on). The headline under them still quotes the video’s prices.

### Atlas
- **Scroll, zoom and move the Core tree.** The map starts on the part you are working on (a smaller window, so the steps stay in view); a button shows the whole tree and another brings you back to your step. The mouse wheel over it scrolls up and down (Shift + wheel goes sideways), Ctrl + wheel and the + and − buttons zoom, and dragging moves it. Pressing a node still marks it (a drag does not). The view stays when you mark something.
- **The Atlas map buttons wear each map’s colour.** Core is blue, Abyss green, Ritual red, Breach purple, Delirium grey-blue, Expedition orange, Temple teal and Hilda olive; the map you are on is filled with its colour.
- **The Atlas pages lost the mountain banner**, and the other maps’ intro lost its price-hint sentence, so the content starts right under the map buttons.
- **The Core page is tighter and shows only the path.** The long intro paragraph, the mountain banner, the “Next: …” progress card and the “All passives” page are gone (the game already shows every passive), so the route buttons and the map sit at the top.
- **The Atlas and Money pages follow the Background opacity setting.** Their dark background, banner and cards were solid, so turning the opacity down in Settings changed everything except them. They now fade like the other tabs (text and icons stay solid).
- **Core Next steps shows the tree.** The Core page now draws the Core tree as the game has it (node places and links come from the game’s own tree data, 81 nodes), with your route on it: the step you are on is numbered, later steps are outlined, nodes you have taken are filled, and a node can be pressed to mark it taken. I also checked the Starter tree against ConquestCapped’s own embedded map (it lists the same nodes by id, in the same order) and against the links in the tree: every node touches one taken before it. The Starter tree now includes the two picks that were missing from its list: **Grass Mastery** as the biome mastery at point 21 (the guide’s pick; any biome you farm works) and **Overlord’s Influence: Strongbox**.
- **Core has a Next steps page: what to take, in order.** Instead of scrolling every option, the Core page opens on a short list of steps from two 1.0 guides, and says which is which. **Starter tree** is ConquestCapped (updated 13 Dec 2026): it checked every passive against its unlock requirement, so each step says what needs a Gateway, an Enigma Chamber, the Burning Monolith or a Hall first (Precursor Influence is after the Monolith, which matches the game). **Early mapping**, **Item rarity** and **Bossing** are OnlyFarms (updated 16 Dec 2026), three routes by what you farm. Pick one; the first step you have not finished is open, with a progress bar. Press Mark as taken on each passive and the next step opens. The first step lists all six starting passives, not only the ones the route uses. The guides give the first 12 to 30 points, so the page stops there. The marks are the same as on **All passives**, which still shows everything. (An earlier version used a different guide’s order by kind of passive, which did not match the in-game tree; it is gone.)
- **The Breach guide moved to the Atlas tab.** The Breach page now has three buttons: **How to** (the step-by-step from Ailith’s Breachstone to Xesht with your screenshots, how the Genesis Tree works and where the points come from, Hiveblood), **Atlas passives** and **Genesis Tree order**. It is the same text as the Guides tip, now next to the passives it goes with and in the Breach colours. The Guides tip is a short card with a button that opens it.
- **Genesis Tree order has more in it.** The advice for each womb from the old guide joined it: ring and belt priorities, Rebirth on the Currency branch, and a Breachstones card.

## 0.16.36

### Market
- **Sort the price list by its column titles.** Press **Item** (A to Z, then Z to A), **Price** (high to low, then low to high) or **Change** (biggest gain first, then biggest fall); an arrow shows which is on. The list box above it has the same choices, plus the new name and low-to-high orders.
- **The Market opens on every currency-exchange list together.** The category box now starts with **All of these** (it was hidden above the list and not the default); pick one list from it to narrow down. If you already picked one, that choice stays. The gainers and losers carousels at the top (early, mid and late season) follow the same choice: they show the movers of the list you are looking at, not only Currency, and the search box narrows them too (type “essence” and the carousels show the essence movers). A filter bar under the search: **All types ▾** opens a short list of tick boxes (Currency, Fragments, Omens, …; shown when the category is All of these), **Price min – max** keeps items in a range in the currency shown at the top, and **✕ Clear** resets both. Also fixed: a search of several words was split at every letter s instead of at spaces.
- **Runes, soul cores, idols and abyssal eyes say what they do.** The hover card used to say only that the item goes into a socket. It now lists the effect for each kind of item it fits (for example Soul Core of Opiloti: Helmet, 25% increased Pin Duration; Martial Weapon, 40% increased Magnitude of Bleeding you inflict), with the bonded effect of runes. From the game data (RePoE augments); 318 items, and the app refreshes it the same way as the other descriptions.
- **The three main rates at the top of the Market:** 1 Divine in Exalted, 1 Chaos in Exalted, and 1 Divine in Chaos, from the same poe.ninja data.
- **A tighter Market top.** Search, sort, types and price sit on one line (they wrap only on a narrow window); the update time and the season day share one line (press the season to read what usually happens); and the price check folds to a single line (press it to open the two ways to check an item).

### Price check
- **Numbers and percentages are coloured** in the two item cards you get when you hover a listing (white on the mods, gold in the stats and on the marked lines), so values are easy to compare. A range such as 15 to 23 and a sign such as +16% count as one number.
- **The cards compare the rolls.** A mod that both items have shows its number in green on the item with the higher roll and in red on the one with the lower roll (equal rolls stay white). The listing also says how many mods are better and how many worse than yours, and a short key sits under the cards.
- **A 7-day price chart** under the poe.ninja value for currency, fragments and uniques that poe.ninja prices: the line, the starting level dashed, the change over the week, the low and the high. Hover a point for that day’s price.

### Atlas
- **Mark the passives you have taken.** Each Atlas passive (the ones that are not a pick-one choice) has a **Mark as taken** button; press it and the passive lights up with a ✓ Taken tag. Passives that sit in a list (such as Breaches and Hives) are now drawn like the pick-one ones, each a node on the branch with its own box; press anywhere on it (or its button) to light it as taken. It is only a mark you set, the game is not read. Pick-one passives already show “Your pick”.
- **A second page on Breach: Genesis Tree order.** Two buttons at the top of the Breach page switch between the Atlas passives and the order to take the nodes of each womb (Rings, Belts, Currency, Amulets), as far as the guides say. Only what a guide actually says is there: the Rings and Belts are minion examples from aoeah, Currency and Amulets are priorities, each step tagged with where it came from. ConquestCapped, MetaRoad, Game8 and Mobalytics could not be read, so no full node-by-node order exists yet.
- **Which passive needs which.** On the Breach page, Breeding Program shows “Needs Moment of Risk first”, Tear Open the Rift “Needs Reality Wound first” and Study the Chains “Needs Frantic Invasion first” (from the game’s Atlas tree). Press the name to jump to that passive; once you have marked it as taken the line turns green with a ✓.
- **Cards that are not passives look different.** What always drops (Always in Breach, What Remnants give, Omens in the Favours, Vessel of Kulemak) and the boss loot cards (Xesht, the Delirium boss, Olroth, the Simulacrum) used to look like tree nodes. They now sit under a **Loot** heading (“What this content drops, whatever you pick above”) at the bottom of the page, with a dashed edge and a small diamond instead of the round node.

### Guides
- **A new Tips page: Breach and the Genesis Tree**, in four parts you flip between: **Get started** (six numbered steps from Ailith’s Breachstone to Xesht, with your screenshots of her reward window and the Atlas prompt, and a fold-out for making more Breachstones), **The tree** (the four branches as tiles, what the faded nodes mean, and where the points come from as badges), **Hiveblood**, and **Each womb**. The first Breachstone is Ailith’s quest reward (the Atlas hand stays grey until you take it), and the reveal uses a Breachstone up. Compiled from search summaries of ConquestCapped, MetaRoad, Maxroll, Mobalytics and Game8, so some numbers are not confirmed.

### Regex builder
- **Flask stats no longer wipe out the rest of the search.** The two flask stats (charges per second, amount recovered) were joined to your other picks as “and”, so picked together with skill levels, movement speed or quality the text asked for one item with all of them and highlighted nothing. Now, with other options picked, the flask stats are highlighted like the rest (any of them), with a note under the text. Pick only the flask stats and they still need all of them on one flask.

### Tools
- **Each tool card has a drawn icon** (a magnifier for the regex builder, a stopwatch for the timer, an anvil for Craft of Exile, a coin for poe.ninja prices, a bar chart for builds, a book, a database, a globe, a shield, a filter, a skill tree and an exchange arrow for the trade site) instead of two letters.

### Compact mode
- **The map statistics fold away after 10 seconds.** In a map the Stats line (total maps, average time, average deaths) shows when you enter, then gets out of the way; it comes back in the hideout as the Today line. The small window now shrinks to the map card when the line folds away (it used to stay at least 80 pixels tall, which left an empty band under the card).
- **Less space between the top bar and the card.** The gap above the next-step card is 2 pixels now (it was about 5).

## 0.16.35

### Money
- **A new Money tab: a coach for the ways to earn currency in the 1.0 money video.** The first page suggests the one to try next, big, with a picture and today’s price for each (for Essences, the five dearest right now, in Exalted); below it are all nine ways as tiles. A way is walked through one step at a time: the idea (how it works, how to recognise it), then each step with a **Done** button and a hint, then the end, where you can take a short quiz, see today’s prices next to what the video said (and count what you have in stash), and log what you earned in any currency. The ways: Gold into Exalted Orbs, forcing the valuable Essences, Doryani’s waystones, flasks with two good stats, weapon bases, spirit and support gems, exceptional white items, the army battle currencies, and Grand Expeditions in tier 15 maps. The Essences way now says when to do nothing, spend a Vaal Orb or spend an Exalted Orb on an Essence Monster. Buttons copy the vendor search or jump to the Atlas page that helps. **My progress** is one big number (what you earned today, in 7 days or all time), two bars (ways done, ways learned), a button for the next way, your best earners and latest sales; **Words** is a set of buttons: press one to read it big, with the ways that use it (the terms also open when pressed in a step). Everything is kept on this PC. The numbers are as the captions gave them; a few were unclear and are marked.

### Atlas
- **A new Atlas tab, drawn like the Abyss.** It has a page for each kind of atlas map; the first is Abyss. Each page is the passive tree: every passive is a node, its options branch from it as numbered nodes, and the option you pick is lit and shows its drops right there. For Abyss: Vile Treasures (Abyssal Eyes, Omens or Lineage Supports), Balance of Power (which faction you fight) and Strange Aversions (the kind of chest each faction gives).
- **Every option says what it is worth.** The number is one of each of its drops added up at today’s price (in the currency picked at the top, the same one as the Market tab) with the week’s change, plus the best single drop and how much less it is than the best option. Drop chances are not known, so this is the potential, not an expected income. Every drop is a market item: its price, the hover card (what it does), and pressing it opens its price history.
- **Two separate choices.** Vile Treasures makes one kind of drop (Abyssal Eyes, Omens or Lineage Supports) 50% more likely; the other kinds still drop. Balance of Power picks the faction you fight, which changes the rares, the chests and some of the omens. You pick one option in each. The drops tied to a faction (omens only; no source says which faction drops which Gaze or Lineage Support) come from guides and are marked where they are unconfirmed.
- **What the guides recommend.** Each option has a “Guides” tag with the order the newest guides give (December 2026): Omens, then Eyes and Lineage Supports for Vile Treasures, and Ulaman, Amanamu, Kurgal, Any Faction for Balance of Power. Hover it for why. The orders for Eyes and Lineage Supports are my guess, because no guide covers them, and the tag says so. The old “Most valuable” is now “Highest prices”, since it only adds up today’s prices and ignores how often each drop appears. Until you pick, the guides’ first choice is the lit one.
- **A Ritual page.** The second page of the Atlas tab: Traveller’s Woe (which kind of Ritual, with the Tainted pick the one guide names), Invigorated Sacrifices (three bonuses, no prices), Hour of the Nameless and the omens the reward page offers, all priced like the rest. Its colours are my guess until I see the real map. Unique items are priced from the Market lists (a Unique has no full chart, only its 7-day line). Which Ritual kind gives which Unique items needs two passives and the Ritual boss, so the page lists only the examples a guide names.
- **A Breach page.** Breeding Program (which Wombgift: Lavish shows its 12 Catalysts priced; Ornate, Banded and Signet make amulets, belts and rings, which are not priced), Shape the Chains and Tear Open the Rift (no prices, with the guides’ picks), Study the Chains, the Breach Splinter and Breachstone, and Xesht’s rewards. The guides disagree on Lavish or Signet, and the page shows both. No source gives drop rates or which Breach lord drops what. Its purple colours are my guess.
- **Choose-one passives without prices now pick and fold like the others.** Shape the Chains, Tear Open the Rift, Recurring Nightmares, the four Expedition choices and the rest were plain lists; now you press an option, it is marked “Your pick” and the others fold away (“Change pick” opens them again).
- **The whole option is the button.** Pressing anywhere on an option (its description line, its tags, the empty space) picks it, not only its title. Pressing your pick again unpicks it and brings the other options back. Pressing one of its drops still opens that drop’s price history instead.
- **Items checked against guides updated in December 2026.** I read the guides that were updated since November 2026 and are for patch 1.0 (Maxroll on Dec 11, wikily Dec 11, allthings.how Dec 12, pathofexile2guide Dec 13, onlyfarms Dec 16, guides-factory Dec 8) and left out older ones. Added: the ten uniques the Hour of the Nameless can offer, the three Queen’s Ritual Idols, Overseer and Irradiated Tablets, the Temple currency, Atziri’s Communion and Medallion, Kulemak’s four uniques, Tangmazu’s extra drops, the Fallen Knight’s four Crests and the Remnant Alloys, Starlit Ore and Verisium. Removed: the six Atziri uniques I had listed for the Vault, because no recent guide names the Vault’s pool. Not found in any recent guide I could open (Game8 and Conquest Capped refuse automated reads): Breach item lists, Legendary Duels and Spirit-Touched Spoils items, and what the Armaments of Evil items are.
- **Prices under the passives that name an item.** A plain passive can now show priced items under it: Ancient bones (Rotting Bones), Heart of the Well, the Perfect Essences you can choose in Essence Dowsing and Crystalline Patterns, Fracturing Orbs (Healing the Land, Gift of the Cleansed), and the currencies the Swamp and Desert masteries turn into each other. Most passives change a chance or a quantity and name no item, so they still show no price.
- **Every passive of every tree is now on its page.** The Abyss, Ritual, Breach, Delirium and Expedition pages only had the passives with a priced drop (Abyss 3 of 19, Ritual 3 of 19, Breach 4 of 18, Delirium 5 of 16, Expedition 7 of 13). I added the other 64 as plain lists, grouped by theme, with what each does and what it needs (an Abyssal Wound closed, the Rite started, a Stronghold revealed, and so on). Core and Temple were already complete. The effect text comes from poe2db through a summarising fetch, so check anything you rely on in the game.
- **A Core page, the main Atlas tree.** I had not checked that every tree was covered, and the biggest one was missing: poe2db lists 80 core passives (40 points). They are grouped by theme (content chances, Precursors and Waystones, monsters, map bosses, Summoning Circles, Essences, Rogue Exiles, Azmeri Spirits, Shrines and Strongboxes, the biome masteries and adepts, corruption, cities, unique maps). The choose-one ones say so. None gives a priced drop, so it is a plain reference with the guides’ early picks marked. I shortened the long effect texts and left out the level requirements. poe2db shows no passives for the Map Boss tree (10 points), so there is no page for it.
- **A Hilda page (Hilda’s Hunting).** The 12 passives of her grid with what each does, the first four points in the order the guides recommend (Mighty Prey, Breeding Season, Ancient Inscriptions, Patient Battue), and the other setups (pinnacle bosses, tablets, Azmeri Spirits). Where the two guides differ it says so. Her passives name no items, so nothing is priced; where a row is only my guess it says so.
- **A Temple page.** The Vaal Temple passives (poe2db files them under “Incursion”): Bloodrite Vestments and Atziri’s Assets with the Atziri uniques priced, and the rest grouped as Temple rewards, Vaal Beacons and Rooms and the Architect. Almost none of them add drops with a price, so most are plain lists with what each does. None of them is a pick-one passive, and the page says so. Only Stolen Authority and Expanded Designs are ranked (by Overgear); no source says which Atziri uniques the Vault gives, so that list is “what could be there”. The colours are my guess.
- **“Your pick” only after a real pick.** Before you press an option, the lit one (the guides’ first choice) no longer says “Your pick”.
- **Delirium and Expedition pages.** Delirium: the Potent and Ancient Liquid Emotions, Simulacrum Splinters, the two choice passives (Recurring Nightmares, “You can’t just wake up from this one”), and the uniques from the Delirium boss and the Simulacrum. Expedition: the four choice passives (Steady Development, Expanding Territory, Calculated Investment, Double or Nothing), Logbooks, Liquid Verisium, what Remnants give and Olroth’s uniques. Both are marked where sources disagree, and no source gives drop rates. Their colours are my guess. With five pages, the page buttons wrap and the currency picker sits on its own line.
- **Options in the guides’ order, and picks fold.** Each passive lists its options in the order the guides rank them (the ones no guide ranks follow). Once you pick one, the others fold away and a “Change pick” button opens them again; picking in the open list folds it.
- Data for the pages is in `data/atlas.json`, so more map types can be added without changing the app.

### Smaller
- **In a map, one line instead of two.** The map card now starts with the map’s name and level (it said “Current”), and the separate “name / IN A MAP” line above it is gone.
- **Endgame story zones show as a map, not as the last campaign stop.** A zone the route does not list, such as the Conquerors’ Besieged Village, left the guide on the last route stop (you could be in a level 72 village and see “Eastern Gateway” and its next step). Zones whose game id contains “Endgame” are now shown like a map: the name, level and map line, without campaign steps.
- **Leave a run out of the mapping numbers.** Hover a run in the Mapping tab’s Maps list and press ⊘: it stays in the list (dimmed, marked “out”), but no longer counts in the totals, averages, success rate, tier advice, pace clock or Stats. Press “⊘ out” to count it again. Useful for a map you left early or one that was a fluke.
- **Regex (Vendor): a Flasks group for the stats that sell.** From the “Flasks Worth 20 Divines” part of the 1.0 money video: on a flask, “Gains N Charges per Second” and “% increased Amount Recovered” are what is worth money. Buttons: Charges per second, Top charges (0.25), Amount recovered, Amount 70%+, Amount 80%+. You can pick several, and the flask must then have all of them (the game treats separate quoted terms as “and”), so Top charges plus Amount 80%+ is the video’s jackpot. A group in `vendor.json` can now say `"join": "and"` for that, and an option can have an `and` list.
- **Regex (Vendor): a Quality group.** Highlights items that have quality: Any quality, 10%+, 15%+ or 20%+ (pick one). It works like the mod buttons: it adds one more thing to highlight, alongside whatever else you picked. If you keep your own `vendor.json` in the data folder, it overrides the built-in one and will not have this group until you add it.
- **Ctrl+D on a skill or support gem shows the price popup again**, instead of opening poe.ninja’s builds page in its own window. The poe.ninja page is one press away on the popup’s 🔗 button. (A setting `gemDirect: true` in the settings file brings the old behaviour back.)
- **Like and dislike a map.** The ★ on the map card is now a 👍 and a 👎 (a map is liked or disliked, not both; the maps you had as favorites are now liked). The card says Liked or Disliked, a disliked map gets a red edge, and the small thumbs are in the Maps and By map lists too. The Mapping tab has a new 👍 👎 view with the list of liked maps and the list of disliked ones, each with the runs, average time, deaths and success from your whole history (a map you have not played yet says so). The Character tab’s list is now “Liked maps”.
- The map line under the next step (Current, Last or Favorite) now joins the next step card with no gap, like the numbers line does with the card above it.

## 0.16.34

### Market
- **Point at an item to see what it does.** Hover over a currency, essence, omen, soul core or similar in the Market list and a card shows its picture, what it does, how to use it, its price, the change this week and how many fit in a stack. The text comes with the app (nothing is fetched when you hover). If a new league brings items the app does not know yet, it downloads the game data once, keeps it on your computer, and asks again at most once a month. Unique items have no description yet.
- **The weekly change now agrees with the price and the chart.** poe.ninja gives the week’s change in the currency an item trades most against, which is often Exalted Orbs. When Exalted fell 80% in a week, an item that held its price in Exalted showed a big gain (Arcanist’s Etcher showed +453%) while its price in Divine fell. The change is now worked out in Divine, through that currency’s own week, and the full chart is drawn from the same market as the price in the list instead of a thin direct Divine market that could disagree with it.
- **Pick the currency you are checking in.** The old ⇄ button is a small box at the top of the Market tab: Divine, Exalted or Chaos. Prices, the weekly change, the carousels, the little charts and the full chart all use that one currency, so they always agree. (An item that went up against Exalted but down against Divine now shows each as it really was.) The season groups stay by price in Divine, and say so.
- **The hover card now shows in searches and other categories too.** While a search or a category was still loading, the list was drawn again many times a second and each redraw reset the card before it could appear (omens, gazes and the like). The card now stays with the item under the pointer, opens again after a scroll when you move the mouse, and shows for every item: one with no description in the game data (the gazes, for example) says so instead of showing nothing.
- **One card, not two.** Pointing at an item used to show the browser’s own tooltip on top of the card. The card now replaces it; the day-by-day prices of the little chart show in the card while you point at the chart.
- **Three carousels of this week’s biggest movers.** At the top of the Market tab, Early season, Mid season and Late season currency each turn between the eight that rose most and the eight that fell most in 7 days. They are grouped by price: under 0.03 Divine, 0.03 to 1 Divine, and 1 Divine or more. Quiet items with hardly any trades are left out. The card of a currency says which group it is in and why, for that item: its price in Divine and the range of the group, how it ranks by price among all currencies, whether it sits close to a group line, its Lesser / Greater / Perfect versions and the group each is in, and the area level it starts dropping at. Point at an item for its card, and press it to open its whole price history (the Season chart, from the first day of the league); press it again to close. Click anywhere else on a carousel to switch it by hand; it stays put while the mouse is on it.

### Character
- **Three pages under Character.** The Character tab now has a bar with Characters (your character card and the roster of characters to switch to), Build (the build, gear and skills) and Hall of Fame (your mapping, with a link to the Mapping tab). The page you were on is remembered.
- **A character select screen.** The Characters page now has a roster, inspired by the game’s own: every character is a framed card with a portrait panel in the colour of their class, their name in gold capitals, level and class, where they are in the campaign and a bar for how far they are. The one you play is lit up and marked Selected; press any other to switch to it. A “＋ New character” button starts a new one. The selected character keeps a bigger emblem and the Next step at the top.
- **Preferences left the Character page.** The vendor reminder, beginner tips and league steps switches are in Settings > Notifications, and the timer in compact mode switch is in the Timer tab.
- **The next-step card is one line.** The “NEXT STEP” label, the step itself and “Ticks itself” now sit on one line. Rewards and the “worth it” note go on a second line, and a long step still wraps to its own line when it does not fit.
- **Labels in one column.** “YOU ARE HERE”, “NEXT STEP”, “CURRENT” / “LAST” and “TODAY” are all the same small gold capitals now, at the far left of their line, so what they say starts at the same place. On the map line the ★ favorite button moved to the right, next to the Mark button, and “✓ Mark done” is now “Mark ✓”.
- **A Mark ✓ button on the next-step card.** The words “Ticks itself”, “Click when done” and “Tick it yourself” are gone. The card ends with the same Mark ✓ button as the map line: the game log presses it by itself when it can see the step, and otherwise it waits for your click. A step that is done shows a green “✓ Done” (click to untick), and a green button means the log thinks you did it. Point at the button to see which kind the step is.
- **A finished map stays folded away.** A map you marked done folds out of the way a few seconds later, but after you restarted the app it came back as the Last line until your next map. It now stays folded.
- **The map numbers line is easier to read.** The words are light instead of dim, each part has its name and icon before the number: “total 📍 3” (a small folded map for the maps), “avg ⏱ 13:00”, “avg 💀 0.3”. On the next-step card the “hover to see it” hint is just its small icon (the words show when you point at it), so the Mark button keeps its place in a small window.
- **Notices no longer cover the map line.** In the small window a notice (for example the “XP 98% here” warning) now sits in a line under the content. The window grows by that line while it shows and shrinks back after.
- **Place names have one colour.** The name of the zone you are in, and the last map, now use the same gold as the places in the steps (in the Fantasy look the zone name was a paler gold). The map card no longer repeats the average time: it is on the numbers line under it, and the clock still turns amber or red when you are slower than that average (point at it to see the average).
- **A shorter statistics line inside a map.** Its label is just “STATS” now: the map name and the tier were already on the lines above it. Point at it to see whether the numbers are for this map or for its tier.
- **No gap above TODAY.** When there is no map line between them, the next step and the numbers line under it now touch, like the map line and its numbers do.
- **The level badge opens the Character page.** Press your level in the top bar (also in compact mode, which switches to the full window first) and you land on the Character page, where your character and build are.
- **Hall of Fame.** A new section on the Character page that celebrates your mapping, made from your map history. A banner shows your rank (from Newcomer up to Atlas Master, with a ring to the next one) and nudges you on: a win streak, how far you are from your best day, and what is closest to unlocking. Under it: maps played, finished, success rate, time in maps, deaths and flawless wins, with a picture each; the three closest goals with shimmering progress bars; your personal bests (fastest, longest and toughest map, most played, highest tier cleared, best win streak, best day, and your speedrun best); your favorite maps with their runs, best time and success; and a shelf of 25 trophies in six rows (Maps, Flawless, Streak, Tier, Favorites, Time). Earned ones shine, the next one fills like a ring, and the rest wait for you. The tiles and personal bests have a stronger etched look: carved-in slabs, brighter engraved numbers and bolder icons, so they read well when the window is see-through.
- **One etched look for the whole Character page.** Your character card, the build, the gear slots, the skills and support gems and the preferences are carved slabs now, like the Hall of Fame tiles: a light edge on top, a deeper shadow inside, engraved text and bolder gold icons. The gear slots look like hollows cut into the slab. Same in both looks.
- **One set of text sizes on the Character page.** Names, numbers, labels and small print now follow one scale (title 18, big number 20, value 15, name 13, text 12, detail 11, capital labels 10.5), so the page reads as one piece instead of many sizes. The big numbers in the Hall of Fame are plain gold with an engraved edge instead of a gradient.
- **Trophy badges.** The round medals are gone. Each trophy is now a badge that gets grander as you go: a round medallion, a hexagon, a shield, a crowned shield, a gem, and for the top one a sunburst that glows. Each kind of trophy has its own colour (Maps gold, Flawless steel, Streak ember, Tier sapphire, Favorites ruby, Time amethyst) with a picture of what it is for, so a row reads as one set. The next badge to earn is an outline with a small progress bar, and the ones further on are dim. Each kind sits on its own shelf with a count ("3 / 6"), and a shelf with every badge earned glows. Badge names show in a wide window and in the tooltip.
- **No History button on the map card.** The Current / Last line only has Mark done now. Your map history is still on the Mapping tab, and the Hall of Fame shows the numbers.
- **Drag the small window by the zone line.** In compact mode the line with the zone name ("Eastern Gateway · You are here") now moves the window too, like the top bar does.
- The map history now keeps your last 1000 maps (it was 150), so the statistics cover more of your play.

## 0.16.33

### Favorites
- **Favoriting an item feels like something.** A new favorite drops into the list with a gold glow and a shine that sweeps across it. Pinning an item with the star makes the star spin and throw gold sparks, with the same glow and shine, and pinned items keep a gold edge. Favorite maps already had their flourish (the card and the stars in the Mapping tab). The animations are off when Windows is set to reduce motion.

## 0.16.32

### Mapping
- **Favorite maps.** The map card (the small one in compact mode, and the same one in the full window) and the "Current / Last" line now start with a ★ button. Press it to mark the kind of map you are in as one you like. A favorite shows up as a gold card that says **Favorite** instead of "Current", and when you walk into a favorite map later, the card shines once as you arrive. Pressing the star plays a short flourish: the star spins in and throws gold sparks, and a shine sweeps across the card. The Mapping tab has the stars too, in both the Maps list and By map, and favorites come first in By map. They are saved per kind of map (the same one By map groups by). The flourish is off when Windows is set to reduce motion.

- **Finishing a map feels like something.** When you press **Success**, a banner sweeps across the map card ("✓ Map complete · 1:41") with a burst of confetti and a green glow. A run with no deaths says **Flawless**, and beating your best time in that map says **★ New best time** in gold, with more confetti. **Failed** gets a short red shake and a quiet "✗ Map failed" banner, with no confetti. It plays on the card in the compact window and in the full one, and it is off when Windows is set to reduce motion.

### Compact mode
- **A tighter small window.** The side margin and padding are mostly gone: the step and map cards, the Today / statistics lines and the timer use nearly the whole width, with just a thin 4 px edge on the left, right and bottom. The top bar is about 9 px slimmer (slimmer buttons and less space above and below them), so the window needs less height. The buttons in the top bar sit in the middle of it (the same space above and below), the zone name lines up with the text inside the cards, and the map statistics box no longer has a second outline inside it (in the Fantasy look).

## 0.16.31

### Market
- **A place to keep items you want to remember: Market → ★ Favorites.** In the game, point at an item and press Ctrl+C, then paste it into the box (or press "Paste from clipboard"). It is kept and drawn the way the game shows it: the name in its rarity colour, the properties, requirements and mods. It works for rare items too, which poe.ninja does not price. Each one has a **Sold for** price (Divine, Exalted, Chaos or Mirror), a note, a star that pins it to the top, and an ✕ to remove it; the page adds up what you have sold so far. **✍ Build one by hand** is for things you can no longer copy, like an item that already sold: choose the rarity, name, what it is, item level, mods and price. The name and "what it is" boxes suggest as you type, from every base item (Rattling Sceptre…) and unique the app knows, plus what poe.ninja prices; picking a unique sets the rarity. The mods box suggests too: type a few words ("max mana"), pick a line (arrow keys and Enter, or a click), and it fills in the mod with the number selected so you can type it; Tab jumps to the next number. If you type the number first ("122 max mana"), it is filled in for you. It covers "Grants Skill: Level # …" lines too, and forgives a typo in a long word. Every item shows its picture (a unique by its name, anything else by what it is) when the app knows it, and has a **✎** to change it: the form opens with the item filled in, for pasted items too. The game does not write shop sales to its log, so nothing is added by itself. The Market buttons now sit on two rows to make room for the new one.

## 0.16.30

### Feel
- **Ticking a step off now feels good.** Whether you click it or the game log ticks it by itself, a step that turns done gets a short flourish: its circle flips over from the number to a tick with a ring and a few sparks, and the row flashes green and settles. A finished map node pops, flashes and sends out a ring. The count ("3 of 8 done") bumps. When the last step of a zone is ticked, the whole list glows once. The permanent-buff lists get a popping tick too. **Compact mode gets it as well** (it hides the list, so the step card is where you see it): when a step is ticked, by click or by the log, the card slides up with a green glow, and a tick badge pops on it with a few sparks. If the game log ticks many steps at once (catching up), the first few play one after another and the rest just appear. Nothing plays when you open a zone that is already ticked, or when the overlay is collapsed. It is switched off if Windows is set to reduce motion.

## 0.16.29

### Character
- **Import a build file.** On the Character tab, the Build card now says what to do. With no build yet, it shows a plain box: "No build picked for <name> yet", a short explanation, a **Choose a build file…** button and a note that you can also drop the file anywhere on the page; builds the game already has are listed below it. With a build picked, a labelled **Import** button sits beside the build’s name. It takes a `.build` file as Maxroll and Mobalytics export it, checks that it is a build, copies it into the game’s build planner folder (so the game lists it too) and picks it for your character. No more finding the folder in Explorer. A file with the same name but different content gets a number after the name instead of overwriting yours; the same file again is not copied twice. Anything that is not a build is refused with a plain message.
- **Adding a build no longer starts with a file picker.** The Build card (and the **Import** button next to a picked build) now opens a small guide: 1) open a build guide and press **Download Build File**, with a button that opens the Mobalytics builds for your character’s class (or the Mobalytics builds page while the game log has not named your class yet); 2) the file turns up in the card by itself, and you press **Add**. While it waits it says "Waiting for a download…". The file picker is still there as **Choose a file…** for a file saved somewhere else, and dropping a file on the page still works.
- **Build files you download are picked up by themselves.** When a `.build` file lands in your Downloads folder (for example from Mobalytics’ **Download Build File** button), the app shows a message with **Add to my builds**, and the Build card lists recent downloads under **Found in your Downloads** with an **Add** button each, so you never need the file picker. Files that are not builds are ignored, and so are the temporary names a browser uses while a download is still running.
- A file dropped anywhere else on the window no longer makes the window try to open it.

## 0.16.28

### Market
- **The Prices tab is now called Market.** Only the name changed; everything in it works as before.
- **Search now looks in every category.** Before, the search box only filtered the list on screen, so an item from another category (for example the Idol of Ralakesh while viewing Currency) never showed up. Now it searches all categories at once and shows the category under each result. The search waits until you stop typing (300 ms) before it does anything, and only reaches for the other lists from three letters on, so typing never sends a request per key. Lists already on screen are reused, and the others come from the app’s own saved copy; poe.ninja is asked only when that copy is over a day old, and then at most once per list. Several words work too: every word has to match. Changing league starts the search again for the new league, and nothing from the old league is mixed in. If nothing matches, the list says so and points you to the in-game price check, because poe.ninja does not track rare items.

## 0.16.27

### Tools
- **A new Tools tab.** Regex and Timer now live under it, so the tab bar is shorter. Tools opens on a start page with two switches on every page (Overview, Regex, Timer). The start page has cards for the in-app tools and for the sites everyone uses: Craft of Exile, poe.ninja (prices and builds), Mobalytics, PoE2DB, the PoE2 wiki, Maxroll, FilterBlade, Path of Building and the official trade site. They open in your normal browser. Everything that used to open the Timer or Regex tab still does.

## 0.16.26

### Look
- **A new Fantasy look, in the style of the Path of Exile menu.** Buttons, tabs, boxes and list rows are engraved dark-brown slabs with a thin gold line inside, whatever is selected glows ember orange, the window has a layered metal frame with filigree corners, and the text is the same easy-to-read font as before. The nodes on the campaign path are drawn after the waypoint in the game, with fine lines like the corners of the window: a small stone slab with a thin outline, two small diamonds and fine lines carved into the stone (a groove round the slab and a small ring in each lobe), around a dark disc with a soft blue-grey ring for a zone still to do, a blue ring, a deeper blue disc and a check when it is finished, and a bright blue-white ring with a halo and a pulse where you are. The path lines are blue too, a lighter blue-grey for what is still ahead. Towns and hideouts are a stone house around the same kind of ring. Text can no longer be selected by accident (both looks). It is on by default; Settings > Overlay > Look switches back to Minimalist, the look you had before.

### Character
- **Switching character is easy to see.** Under the character card there is now a "Switch character" heading, with a medallion for each of your other characters in a column on the right of the card: the class symbol in fine gold line art inside a double ring, the name and the level under it (hover for the class). Click one to switch to it, or use the ‹ › arrows to cycle through all your characters. With many characters the column scrolls.

### Mapping
- **The map card folds away after you mark it done.** About 7 seconds after you pick Success or Failed, the Current / Last card slowly shrinks away (it waits while the mouse is on it). The numbers stay in the line below and in History.

## 0.16.25

### Character
- **Levels on the gear.** Each gear tile has a small badge with the level the build wears it from, and the hover card says it again, plus the level the item needs. The build files have no item levels (ilvl), so these are the build's own level ranges and the base item's level requirement (from the community data; run `node scripts/item-art.js` to refresh it).
- **Skills and support gems.** Under the recommended gear, a "Skills and support gems" section lists the build's skills (with their gem pictures) and the support gems each one is set up with, for your level like the gear. Names and pictures come from the same community data as the item pictures (run `node scripts/item-art.js` to refresh it). The build files do not say which item a skill is socketed in, or list runes on gear, so none of that is shown.
- **New Character tab**, the first one. A card about the character you play: a class symbol, name, level and class, how much of the route is done (a ring), where you are (act and zone, or the EndGame), the next step in a highlighted box with a button to the Campaign, and chips to switch to your other characters. Under it, **your build** from the game's build planner: its name, class, author and passive points, a link to the guide, the gear it says to wear at your level (shown as "Recommended gear": the newest entry of each slot, laid out like the game's equipment screen (weapons at the sides, helm, body armour and belt in the middle, rings and amulet beside the body, gloves and boots below) with **the picture of each item** (loaded once from poe2db and kept on your computer; a slot symbol shows when the item is not known; point at an item and a small card shows its name and the stats the build lists for it). When a build has more than one weapon set, **buttons I, II (and III) switch between them**: the left frame is the set's weapon and the right one its off hand. Unique items that a build lists by name now show up as well, where before the tile was empty), and **the build's name is a drop-down** with every build in the planner. The game only writes your pick to its settings file (poe2_production_Config.ini) now and then, so it can be out of date: choose the build you use from the list (it also has an entry to go back to the game's pick). Last, **preferences** as switches (vendor reminders, beginner tips, league steps, timer in compact mode), the same ones as in Settings, which stays where it is.
- **The app opens on the tab you used last** (Character the first time).

- **Eastern Gateway starts with Ascend to the next level**, with a screenshot of the platform. The Lever step comes after it.

- **Eastern Gateway: the Precursor Beacon step has a screenshot.**

- **Eastern Gateway: the boss step.** After the levers, walk onto the newly risen platform in the center of the map and defeat the Precursor Refiner (screenshot added).

- **Eastern Gateway: pull four Levers.** The Lever step now says to find and pull the four Levers (a counter, like the Ancient Gateway), with a screenshot.

- **Far fewer requests to poe.ninja.** Prices are fetched at most once a day and kept on disk, so reopening the app does not ask again until a day has passed. When it does ask, it first checks whether anything changed, and it sends one request at a time per list. The Prices tab and the full economy window have a refresh button for when you want newer numbers, and it goes to the server at most every 15 minutes. The Prices tab also refreshes itself when you open it after the saved copy is a day old.

- **Prices: the period is written out and you can order the list.** Each row chart shows its first day and "Today" under it, the change says "in 7 days", and the list has column headings. A new order box next to Search sorts by price, by the biggest gain first, by the biggest fall first, or by the biggest move either way.

- **Prices: a real chart in every row.** The thin line in each row is now a small chart: area under the line, a dot for each day, a dashed line for where the week started, and the day-by-day prices when you point at it.

- **Prices: a real chart, tips and the season day.** Click an item for a full price chart: pick 7 days, 14 days, 30 days or the whole season, see the dates and the high and low, and point at it for the price on any day (the little bars are how much traded). Under it are tips: worth converting, worth keeping, near its high or low. They use this league\’s chart and what past leagues usually did (Exalted slides against Divine, Divine slides against Mirror). The status line says which day of the season it is, and a box explains what usually happens at that stage. The tips are rules of thumb, not promises.

- **Map names are gold** in the Mapping lists, and **By map has three tidy columns:** ⏱ average / best time, 💀 average / total deaths, and the success rate.

- **Alternating rows in Regex and Prices.** Each group in Regex and each row in Prices alternates between a darker and a lighter background, with a clearer outline, like the Mapping lists.

- **Easier to read tables.** The rows in the Mapping lists alternate between a darker and a lighter background, and their outline is clearer.

- **Mapping is its own tab.** The Timer tab is only the campaign timer again, and the maps you played (times, deaths, success, best tier) moved to a new Mapping tab next to it.

- **Success rate:** the Mapping (Tablets) tab shows how many of the maps you marked Success or Failed were a success. There is a Success tile (once you have marked a map), a Success column in By map and By tier, and the line inside a map shows the rate for that kind of map. A tier with a low success rate (under 75% risky, under 50% too hard, from 2 marked runs) is no longer called the best tier.

- **Collapsing gives the round icon again.** Collapsing the window with the Timer tab open (where your maps are) turned it into the small speedrun timer. It now does that only while a campaign run is actually going; otherwise you get the icon.
- **No finished timer in the small window.** The campaign timer in the small window now shows only while a run is going or paused. A finished run is no longer kept there (the time is in the message when it finishes and on the Timer tab).
- **Tighter rows under the next step.** The labels take only the room they need (and no statistics line shows when there is nothing to show yet, such as the first time in a kind of map).
- **One box under the next step.** The Current / Last line and the Today (or statistics) line are now drawn as one component, with a thin divider between them.
- **Even spacing under the next step.** The map card, the Ongoing / Last map line and the Today / statistics line now use the same side padding, the same label width and the same space between the numbers, so the numbers line up from row to row.
- **The map's tier is worked out with the usual extra level.** A waystone of Tier N opens a map of area level N + 64, but your maps have logged one level higher (a Tier 6 waystone opened level 71), and the game log does not show why (tablets, cleansed areas and the like add levels). So the map card now shows the log's level minus 65 as the tier, with no clicking: a level 72 map is Tier 7. Maps you already played at level 71 or more were moved down one tier in your history, once. If a map is not that tier, click the **Tier** on the card to change by one level (0 to 3, kept for the next maps). The XP % still uses the level the game generated.
- **The small window shows only the top numbers under the next step.** "Today" reads `6 maps · avg 15:33 · avg 💀 0.8` (no totals, arrows or maps an hour), and inside a map the statistics line is `Sump T7: 3 runs · avg 25:47 · avg 💀 1.3`. The full window keeps all of it.
- **One look for buttons and rows.** Every button now has the gold border (the chosen one stays filled), Mark done no longer has its own green style, and the Current / Ongoing / Today / statistics rows under the next step share one font size and one label style.
- **Mark a map as done, and the ongoing map stays in view.** The map card (and, once you leave, the "Current" line under the next step, also in the small window) has a **✓ Mark done** button: it asks **Success** or **Failed** (or × to cancel), stops the clock and saves the map in your history with a ✓ or ✗. Changed your mind? Click the ✓ Success / ✗ Failed mark on the card (or the ✓ / ✗ next to the map in the History list) to change it (it counts in your averages right away), and going back in through the portal no longer runs the clock. A map you left without marking stays "Current" until you start the next one (after 3 hours away it is labelled "Last"). The buttons are now **History** and **Mark done**, and the boxes under the next step take less height.
- **Endgame numbers under the next step.** Once the campaign is done, a small box under the next step shows **Today**: your maps today (count, average time and deaths a map, totals in brackets, change arrows). Inside a map the map card on top is labelled **Current** (clock, tier, deaths), and the line under it gives the statistics for that kind of map, such as "Sump T7 statistics: 2 runs · avg 15:00 · avg 💀 0" (your earlier runs of the same map, or of the same tier if you have none). Click the box to open the map history.
- **Best tier counts the XP too.** Among the tiers you handle comfortably, the one with full XP at your level wins (the highest of them). The line shows its XP %, warns when the next tier up would cut your XP, and says which tiers give full XP at your level. Before you have any history, it shows just that range.
- **Mapping (Tablets) is laid out in one place.** A switch at the top picks one view at a time: **Maps** (the list, with a day heading under All), **By map**, or **By tier**, next to Today / All. Three numbers sit above the list (maps, average time and deaths a map, each with its total under it), each with its change arrow, then the best-tier line. Lists have a header row, and the XP % only shows on a map that gives less than full XP. Hover an arrow to see your best time for that map, and a ★ marks a new best.
- **Changes like a stock ticker, and a tier guide.** In Mapping (Tablets), each finished map shows how its time and deaths changed against your earlier runs of the same map (or of the same tier): ▼ green is better, ▲ red is worse. The summary line does the same for today against the maps before today (or the last 10 against the 10 before, under All). A box under it names the best tier for your gear, which is the highest tier where you die at most once every two maps (and still get full XP), with a hint on what to try next, and a **By tier** table with the numbers. The app cannot see your gear's stats, so this follows how your last maps went.
### Timer
- **Mapping screen, more to see.** The map card shows your average for that map ("avg 5:12", once you have two earlier runs of it), and the clock turns amber when the map takes longer than that and red at one and a half times. Between maps (in the hideout, after the campaign) a "Last map" line under the next step shows the map you just left, with a Map history button. The Mapping (Tablets) tab has a Today / All switch, a second summary line (maps an hour for the day, time spent in maps, fastest and slowest map), and a "By map" table (how many times, average, best, deaths). The history now keeps the last 150 maps.
- **Map history is easier to find.** The map card has a "History" button that opens the Timer tab on Mapping (Tablets), and until you pick one yourself the Timer tab opens on Mapping (Tablets) once the campaign is done.
- **The map clock keeps counting through a trip to the hideout and back.** Leave a map by portal and come back to it, and the time you were out is added to that map (before, the clock paused while you were out). Time in the hideout after you leave a map for good, and the next map, are not counted in it.
- **The map clock no longer loses the time so far when the app reloads or restarts in the middle of a map.** It now counts up to the last moment the app saw it running (before, a reload dropped everything since you entered). Going out to the hideout and back in keeps the clock, as before.
- **Map history.** The Timer tab has a switch at the top: **Campaign run** (the speedrun timer, as before) and **Mapping (Tablets)**. It shows today in one line (maps played, average time, deaths) and a list of your last maps with the tier, the XP for that map (its area level against your level, coloured green, amber or red; the game log has no XP amounts), the time spent in each and your deaths, and a ▲ mark when you levelled up in it (the day's line counts level-ups too); the map you are in is at the top with a live clock. It is read from the game log while the app runs, keeps the last 40 maps, and has a Clear history link.

### Settings
- **Updates are now the first thing in Settings**, in a card of their own with a big button. It says "You are up to date" (with the time it checked) in green, or "Version X is available" with an **Update** button, instead of a small button hidden in About.
- **"Show the timer in compact mode" moved out of Settings.** It is a timer setting, so it lives in the Timer tab (and in the Character tab's preferences). Settings > Overlay is now only the background opacity.

### Campaign
- **In a map, the route steps step aside, and you get a small run card instead.** Once you have finished Act VI and walk into a map, the Campaign tab shows only the map: its name and area level in the title, and under it **how long you have been in it** (the clock stops while you are in the hideout and carries on when you come back through your portal), **the tier** (worked out from the area level; the game log does not say which modifiers a map has), **how many times you died** there (only shown once it is more than none; deaths from before the app started are counted from the game log), and, if the map costs you experience, how much. A new map starts a new clock. The route comes back in your hideout and in the quest's own zones.
- **Endgame, Ancient Gateway:** the steps now go: find and pull the four Levers (with pictures), summon Doryani and speak to him (with a picture of the golden beam to click), ascend to the next level, then activate the Precursor Beacon (with a picture; the helper suggests ticking it when it hears Tecrod say "Freedom... at last!" or Doryani say "An Abyssal!" in the Ancient Gateway, which is not proven to be the beacon yet, so that one is only a suggestion). The step is ticked for sure when the log switches to the Atlas after the Ancient Gateway. "Enter Burning Monolith" has a picture of it on the Atlas (the burning tower with the golden beam); the Burning Monolith is area level 74, from the game log (it appears there as "The Burning Monolith"). In the Burning Monolith, "Speak to Doryani" has a picture. "Enter Western Gateway" says it needs a Waystone (Tier 5) or higher and has two pictures of it on the Atlas.
- **In the endgame, the hideout (and maps, and the old towns) count as the EndGame.** Once you have finished Act VI, going to your hideout, a map, Kingsmarch or The Hideaway no longer leaves the Campaign tab on an old act (it used to say Act IV after a visit to Kingsmarch before the hideout): you are shown in the EndGame, on the furthest stop you have reached there. A character still in the campaign is not affected.

## 0.16.24

### Campaign
- **Act VI, Doryani's Dream:** defeat Doryani, the Prodigium and his chosen (with a picture and a tip: Doryani and his chosen use both lightning and fire, starting with lightning, and do not walk into the lasers from the red pillars, they do major damage; it ends with the usual Recommended Resistances line, with lightning and fire badges), then talk to Doryani in his cocoon (ticks when he says "Death... where are you?", and that also ticks the fight), then go back to the Corrupted Expanse (ticks when you enter it).
- **Act VI, Asala's Dream:** an optional step to go down the stairs and choose a unique reward from Kaladi, the Water Priestess (with pictures), then defeat Asala, the Divine Sekhema (with a picture), then talk to her in the cocoon (with a picture; ticks when she says "Where... am I?", and that also ticks the fight), then travel back to the Corrupted Expanse (ticks when you enter it).
- **Act VI, the Corrupted Expanse:** one stop for the whole area. After talking to the Hooded One, one step counts the three dream encounters in any order: "Defeat and save Doryani, Asala and Tavakai" goes 0/3, 1/3, 2/3, 3/3 as each is freed (with the picture of each dream's entrance). When all three are done, use the Waypoint to travel to the center and talk to the Hooded One, then enter Oriana's Dream (ticks when you enter it, and counts as having talked to him). In Oriana's Dream: talk to Oriana, then defeat Oriana, the Fractured (with a picture and a tip: physical and cold damage, she teleports through portals; it ends with the Recommended Resistances line, with a cold badge). She drops a Book of Specialisation (+2 Weapon Set Passive Points, with a picture): using it ticks that step and counts as having defeated her. Then continue through the broken glass window towards the Domain of the Beast (with pictures; ticks when you enter it, and it is a stop of its own). In the Domain of the Beast: find and enter the Loose Membrane (with a picture; ticks when you enter the Nexus of Nightmare, which is a stop of its own, where one counted step, "Find and enter the stairs leading downward, three levels in all", goes 0/3 to 3/3 as you go down (a click adds one), with a picture of each level), then enter the Loose Membrane there (with a picture), then "Fight the beast in its den" (with a picture of each phase and a tip split into three phases: in the first, a beam of blood sweeping from your left to your right, which you can survive by standing on the leftmost part of the platform and rolling left; in the second, mainly physical damage with lightning, fire and cold as secondary: a cone attack (stand at its very edge), then it turns into a ball (walk clockwise inside the safe circle and avoid the projectiles), then another cone attack; the third does physical and lightning damage). Fight tips now show damage types with the same kind of icon as the resistances (a sword for physical), have the phases as small headings, and highlight keywords. The Den of the Beast is part of the same area in the game log, so the stairs and the Loose Membrane are ticked by hand; defeating the beast ticks by itself when the Hooded One says "And so at last... it is done!" (and counts the stairs and the membrane as done)), then "Speak to Doryani" and "Travel to Utzaal" (an option in his menu, with a picture), which ticks when you arrive in The Ziggurat Refuge, the town of the endgame (a stop of its own), where you talk to Doryani, follow the party down the stairs, then talk to Doryani again for a Book of Specialisation (each with a picture; the book step ticks when the points arrive), then use the Map Device, and a last step that says you have reached the endgame, as a card of its own with a gold laurel wreath, both in the "Next step" card and in the list of steps (tick it to see one more card, with a clock, about what the helper can still do for you in the endgame, with a badge for each function (a bell, a clock, a magnifier, a coin, a sparkle) and each one highlighted: reminders to check vendors every 5 levels, the Timer, the Regex tab, the market checker (Prices) and news on endgame functionality; any text can highlight a keyword with {hl:...}). A step can now be given this look with "finale": true in route.json. Going back to the Corrupted Expanse brings you back to this stop. Doryani's Dream, Asala's Dream and Tavakai's Dream are stops of their own.
- **Act VI, Tavakai's Dream:** defeat Tavakai (with a picture and a tip: physical damage, and do not stand in one place because he slams the ground for big area damage). Then free Tavakai from his dream (with a picture; ticks when he says "Tukohama... save me from this place...", and that also ticks the fight), then travel back to the Corrupted Expanse (ticks when you enter it).
- **New tab: EndGame**, after Act VI. First stop, the Precursor Tower: travel to it on the Atlas (the tower with the quest marker; ticks by itself when you enter the map), defeat the map boss, walk up the path past the boss arena to Doryani and activate the tower (a tablet drops and the endgame quest progresses; with a picture). Then enter the Ancient Gateway from the Atlas (Legacy of the Precursors), with a picture of each. The Ancient Gateway's in-game name is not confirmed yet, so that step may need ticking by hand. The EndGame has no "Campaign complete" line at its end, since more steps will be added.
- **Finished the campaign, then visited Kingsmarch (to sell, say): the Campaign tab no longer sends you back to Act IV.** Once you have reached the end of Act VI, the old towns (Kingsmarch, the Refuge) are only visits and your position stays in the EndGame. A position already pulled back to Kingsmarch is put back on the Refuge at start-up.
- **"Everything here is done" at the end of Act VI** now says what to do next: "Head to EndGame: Travel to the Precursor Tower".
- **EndGame: the whole quest line "Legacy of the Precursors"** is laid out, from the community databases (poe2db, th.gl): the Ancient Gateway (four levers, central platform, Precursor Beacon), the Burning Monolith, the Western and Eastern Gateways with their Enigma Chambers (Precursor Separator, Count Geonor, Precursor Refiner, the Doryani fight, a Crisis Fragment from each), the Sealed Passageway and the Arbiter of Ash, the Origin Tower with the Patriarch and Matriarch Halls (Phyx and Phya, the Origin Spark and Cradle), the Precursor Reactor and the Origin Core, the Arbiter of Divinity, and the way back to the Refuge. Only the Precursor Tower part is checked in the game; the rest says so on each step ("not checked in the game"), and the zone names are the quest's own wording, so a step that does not tick by itself can be ticked by hand.

## 0.16.23

### Campaign
- **Ngakanu:** a picture of the entrance to the Heart of the Tribe on the "Navigate maze" step, and a new optional step to save Kaimana (with a picture). The boss is now spelled "Tavakai", as the game does. "Defeat Tavakai (3 phases)" (it said "Kill") has pictures of all three phases, a hint on finding him and a short fight tip with the three resistances. After it, the way on from Ngakanu: talk to Tavakai (with a picture), go back to Kingsmarch to talk to the Hooded One and Sekhema Asala (with pictures), talk to Kaimana and Tavakai on the ship, then talk to Makoru on the ship to sail to Oriath, the next act (with a picture; the quest list also offers a Tribal Medicine side quest, "Travel to Whakapanu Island", which we think is optional). These are Kingsmarch errands like the other sailing steps
- **Act V starts:** Oriath Harbour now has steps: talk to Makoru, talk to the Hooded One and the Stranded Man, Cedrus (all with pictures), then find The Hideaway with Cedrus. The rest of the act still fills itself in from your game log
- **Heart of the Tribe is part of Ngakanu.** The game logs the arena where you fight Tavakai as its own zone, "Heart of the Tribe", which the guide did not know, so after going there from Kingsmarch the card still thought you were in Kingsmarch and offered the wrong next step. It now counts as Ngakanu, and the next step is Defeat Tavakai
- **Act V, Plaza of Patrons and The Hideaway:** in the Plaza of Patrons, take the Waypoint as you come out of the ladder; then teleport back to The Hideaway and talk to Elwynian, who gives you the Mysterious Vial (+5% Maximum Life, with pictures); then teleport back to the Plaza of Patrons. Drinking the vial ticks the Elwynian step (his thanks only suggests it), and going back to the Plaza ticks the last one.
- **Act V, Cradle of the Nine:** an optional fight: Rector Austerus (with a picture), then find your way through the temple to the Arena and talk to Essie, the Missing Child (the guide suggests that step when she speaks), then defeat her and her helper, then speak with Innocence and the Hooded One, then proceed to The Procession Hall (ticks when you enter it); in The Procession Hall: fight your way through the castle and defeat Nero, Pontifex of Utopia, then enter Noble Terraces (ticks when you enter it), then, with an optional step to activate the bells for various currency drops, fight through the terraces and defeat the Zealot, then pull the Lever, then go down the stairs and enter Square of the Saviour (ticks when you enter it), where you talk to Elwynian, the Hooded One and Doryani, then fight your way through the square, then find and kill Tiberius, the Fervent Martyr, then defeat Lumerius, the Saviour (with a tip: big physical area damage; in the second phase he refills his health, transforming, and uses many pattern-based area attacks: watch the floor and where he points his arms). Entering All That Remains (the Act VI town) ticks the Lumerius step, since you only get there by defeating him. In All That Remains, the steps are to talk to the Hooded One, then take Lumerius's Loot, then enter Corrupted Expanse (ticks when you enter it), where you talk to the Hooded One (ticks when he says "Oriana... you fool") and then enter Doryani's Dream (ticks when you enter it), where you talk to the Hooded One again.
- **Act V, Cradle of the Nine:** the first step: summon Cedrus (with a picture). Cedrus speaking there suggests the step as done.
- **Act V, The Undercroft:** the first main step is now to look for the exit to the Cradle of the Nine (with a picture). It ticks itself when you go in, and the Cradle of the Nine is now a stop of its own.
- **Act V, The Undercroft:** a rare monster fight, a big spider (with a picture). We think her pit blocks the way forward. Its name is not known yet.
- **Act V, The Undercroft:** a Conquerors of Wraeclast league step: summon Varric next to the Waypoint (optional, with a picture), then the main step: look for the exit.
- **Fixed:** the "Before you move on: anything missed?" box no longer lists a step the log ticks a moment later (for example, a boss the next area proves you defeated). It now drops it, and closes itself if nothing is left.
- **Act V, Estate of the High Templar:** once Siro is defeated, go through the opening to The Undercroft (with a picture). Going in ticks the step and counts the Siro fight as done; The Undercroft is now a stop of its own.
- **Act V, Estate of the High Templar:** once all the busts are placed, defeat Siro, The Tortured Beast (with a picture and a tip: once his life is low enough, he shoots out dangerous, growing bloody circular saws; he also powers up and stomps for a big blast under him, so stay far away).
- **Act V, Estate of the High Templar:** an optional mantle that drops a Gemcutter's Prism (with a picture).
- **Act V, Estate of the High Templar:** place each bust on its matching plinth (with a picture of Speratus' and Gallio's plinths).
- **Act V, Estate of the High Templar:** search the estate for 4 busts; the four are the Bust of Speratus, the Bust of Gallio, the Bust of Maxarius and the Bust of Voll (with pictures).
- **Act V, Estate of the High Templar:** a first step there: talk to Elwynian (with a picture). Elwynian speaking there suggests the step as done.
- **Act V, Fallen Estates:** the main step: find and enter the Estate of the High Templar (with a picture). It ticks itself when you go in, and the Estate of the High Templar is now a stop of its own.
- **Act V, Fallen Estates:** an optional quest: click Valora's Diary (with a picture), which starts "Locate the Den of Pleasure".
- **Act V, Fallen Estates:** an optional set of stairs next to a Checkpoint, with a lore book, a rare monster and a rare chest (with a picture).
- **Act V, Fallen Estates:** a first step there: fight your way to the gate, then summon and talk to Cedrus and Elwynian (with a picture). Elwynian speaking there suggests the step as done.
- **Act V, Gardens of Cecilia:** fight your way to the entrance of the Fallen Estates (with a picture). It ticks itself when you go in, and the Fallen Estates is now a stop of its own.
- **Act V, The Hallowed Tombs:** the main step: find and enter the Gardens of Cecilia (with a picture). It ticks itself when you go in, and the Gardens of Cecilia is now a stop of its own.
- **Act V, The Hallowed Tombs:** an optional side trip: find the Sanguar Tomb, then activate the Blood Basin and defeat the Sanguar Acolyte (with pictures). The Acolyte speaking suggests the second step as done.
- **Act V, The Hallowed Tombs:** a Conquerors of Wraeclast league step: summon Varric (with a picture). It is optional and hidden when the league steps switch is off.
- **Act V, Eternal Pantheon:** fight your way to the entrance of the Hallowed Tombs (with a picture). It ticks itself when you go in, and The Hallowed Tombs is now a stop of its own.
- **Act V, Eternal Pantheon:** speak with Innocence (with a picture). It ticks itself when she answers you.
- **Act V, Eternal Pantheon:** the Eternal Pantheon is now a stop of its own (going in ticks the Plaza step). First step: find the Temple of Innocence by summoning and following Cedrus and the Hooded One near the entrance (with a picture). Their talk suggests the step as done.
- **Act V, Plaza of Patrons (second visit):** teleport back to the Plaza of Patrons after the Book of Specialisation (ticks itself), then find the entrance to the Eternal Pantheon (with a picture). The guide now tells the two visits to the Plaza apart.
- **Act V, The Hideaway:** talk again to Cedrus to receive the Book of Specialisation (two Weapon Set Passive Skill Points, with a picture). Using the book ticks the step.
- **Act V, The Hideaway:** talk to Cedrus after returning with Veronica (with a picture). Cedrus speaking there suggests the step as done.
- **Act V, The Grand Arena:** loot Veronica, Cedrus's blade, and return to The Hideaway (with a picture). Going back to The Hideaway ticks the step.
- **Act V, The Grand Arena:** defeat Thrax, Cyclops of Trarthus (with a picture).
- **Act V, The Grand Arena:** find and enter the Arena (with a picture).
- **Act V, The Grand Arena:** an optional event: Cassius, the Wounded, from whom you can take items (with a picture).
- **Act V, Plaza of Patrons:** summon and talk to Cedrus near the entrance to The Grand Arena (with a picture; Cedrus speaking there suggests the step as done), then enter The Grand Arena. Entering ticks the step, and The Grand Arena is now a stop of its own.
- **Fixed:** a "talk to" step you do back in a town (like this one) is no longer suggested on your first visit there, before you have been to the zone it follows from.
- **Act V, The Cisterns:** a last step: exit through the ladder to the Plaza of Patrons (with a picture). It ticks itself when you get there, and the Plaza of Patrons is now a stop of its own.
- **Act V, The Cisterns:** one step to search the Cisterns for the cause of the blockage and defeat the Vermin Lord, a fight you cannot skip (with a picture). Tips: keep going until you see rats, then you are on the right path; stay close to the Vermin Lord, or the rat swarm hurts you a lot over time.
- **Act V, The Cisterns:** an optional rare fight, the Ravenous Mimic, at a spot called Obscure Filth (with a picture).
- **Act V, Slums of Theopolis:** a fight in the orphanage on the way, Ursea, Matron of the Slumborn (with a picture): where she is, what she dropped for us (unverified) and what she does. The entrance to the Cisterns is soon after her (with a picture); going in ticks the step, and The Cisterns is now a stop of its own.
- **Act V, Slums of Theopolis:** an optional rare fight, Constance, Disgraced Nun (two pictures), with the modifiers shown on her health bar.
- **Act V, Slums of Theopolis:** a first step there: find the entrance to the Cisterns.
- **Act V, The Hideaway:** after the three talks, a step to go out the back and enter the Slums of Theopolis (with a picture). It ticks itself when you get there.
- **Act V, The Hideaway:** The Hideaway is now its own stop (the Act V town). Going in ticks the step for it, then talk to Cedrus, the Hooded One and Elwynian (with pictures).
- **Act V, Oriath Harbour:** a step to find The Hideaway with Cedrus after the fight with Odyg (with a picture).
- **Act V, Oriath Harbour:** a step to defeat Odyg, the Watch Sergeant (with a picture). He blocks the way to The Hideaway; we think you have to kill him to continue, but we are not sure.
- **Act V, Oriath Harbour:** a new optional step for the Locked Trunk on the ship (with a picture). It is locked, and we do not know yet how to open it.
- **Fixed: the overlay stopped working after an update.** If your saved progress pointed past the end of the zone list, the window showed up empty and the compact, full and circle buttons did nothing. It now fixes itself on start.

### Prices
- **Choose the rarity to search for.** The price check filters for gear now have a **Rarity** picker (Same as item, Any, Normal, Magic, Rare, Unique, Not unique), so you can, for example, look up what a unique item's base sells for as a rare, or search every rarity at once. It starts on the item's own rarity, as before, and it carries into 🔔 alerts
- **Fewer trade site bans.** The trade site bans you for a while (up to half an hour) if you search too fast. The price check now: waits a moment before the automatic search, so checking several items quickly sends one search, for the last item; shows the earlier answer when you check the same thing again within 3 minutes (the Search button always asks again); counts requests the moment they are sent, keeps one below each limit and reads the site's own count, so use from a browser tab or another tool on the same connection is noticed; and remembers a ban and the recent requests when you restart the app
- **Magic rings, amulets and other gear can be price checked again.** A magic item is copied with its full name ("Lazuli Ring of the Goliath"), which the trade site does not know as a base, so searching it ended in "Unknown item base type". The price check now finds the real base ("Lazuli Ring") from the trade site's own list and searches by that

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.22

### Campaign
- **Kingsmarch full view is one history in the order you did things.** Back in Kingsmarch, the list now shows its first-visit steps (Ange, hideout, Dannig, sail to Shrike Island) and then each later trip back (Tujen's rewards, sailing on, the Hooded One), ticked as you go, with the current step marked. Before, the newest trip was listed above the first visit, which made the order look wrong. Also, the card no longer offers the first-visit "talk to Makoru and sail" step again once you are past it
- **No more being sent back to a zone you already finished.** After you finished a zone and went back to town, the card could keep saying "head to" that zone, because the last "Teleport back to town" step was never ticked (the game log cannot prove it). It happened in Act 2 (for example Mawdun Mine) and in Acts 1 and 3; the app now points you on to the next zone instead
- **Clearer labels on tips, in every act.** Tips for finding your way start with a bold "Pathing:" (or "Pathing to Rudja:" for a boss or place), and fight tips with a bold "Fighting <name>:" with one bullet per tip, instead of little icons. This now covers the older boss tips in Acts 1 to 3 too. The fight tips for Diamora and the Scourge of the Skies now show on their boss step
- **Resistances at a glance.** The newer fight tips (Krutog, Captain Harlin, Torvian, Benedictus) end with a bold "Recommended Resistances:" line, and a "Boss Resistances:" line where a source gives them, each with a small badge drawn in the style of the game's resistance icons (flame, snowflake, bolt, swirl) and just the percentage next to it, no element name (a "~" means about; 40–50% each is the guide's advice for this act)
- **Kingsmarch errands show up again.** After a trip out (for instance Dannig and the Verisium Spikes from Journey's End), teleporting back to Kingsmarch said "Everything here is done" and sent you straight back. The route lists Kingsmarch twice, and the errand was only shown in the first one; now it shows in both
- **No more being sent to Plunderer's Point.** After Journey's End the card said "head to Plunderer's Point", which is an optional side area you reach by sailing and which isn't on the map until you have the Torn Map Pieces. The card now skips it and points on to Arastas, with a new step to talk to Makoru on the ship and sail there (with a picture of Arastas on the sailing map)
- **Arastas:** two pictures for the first step (Missionary Lorandis, and the chapel steps after talking to him), and his name is spelled the way the game does (it said "Missionari"); the step now reads "Talk to Missionary Lorandis → Follow him → On the way out destroy the shield by hitting it"; short tips for finding and fighting Torvian, and the step now reads "Fight your way through the city → Kill Torvian → Enter Excavation". The "from the wiki, not tested by us" note is gone from the tips; a picture of the Evening Bell, and the bells' rewards are corrected: the Evening Bell gives 3 Exalted Orbs and the Morning Bell 3 Regal Orbs (it said 3 Regals each); a picture of the gate into The Excavation, on the Torvian step and on "Enter The Excavation"
- **The Excavation:** the boss step now reads "Find and kill Benedictus", with a picture and a short fight tip (earth pillars, boulders, the rock maze, and Lightning Resistance); a new step after Benedictus: continue past the arena through the stone gateway, with a picture; and a picture for talking to the Hooded One. The Hooded One then has to be visited again in Kingsmarch (a new step, with a picture), and the sail to Ngakanu is now a Kingsmarch errand: talk to Rhodri on the ship, with pictures of him and of Ngakanu on the sailing map
- **The step card names the right town.** If you had another act open (say Act 1) while playing Act 2, "Teleport back to town" read "Teleport back to Clearfell Encampment", which is the Act 1 town. Now the card always uses the town of the act you are in
- **The "head to" line now says how to get there, not only where.** It can say "talk to Makoru on the ship and sail to Kedge Bay", "use the Desert Map → travel to Mawdun Quarry", "go back to The Ardura Caravan, then use the Desert Map → travel to Traitor's Passage", "teleport to Jungle Ruins", or "take the Waypoint to The Grelwood" (for a zone you have already been to). Where the route has no special way, it still says "head to"
- **Eye of Hinekora:** the first step, talking to Matiki, now says he is by the well inside the Eye of Hinekora (not in Kingsmarch), with a picture, the Navali step at the altar has a picture of where she stands, and the way into the Halls of the Dead has a picture
- **Halls of the Dead:** pictures of the three Blank Tattoos (Tawhoa, Tasalio and Ngamahu) on the Trial of Ngakanu step, and a picture of Yama the White, and a hint and a picture for the way on to Trial of Ancestors (keep going forward, behind Yama's arena)
- **Kedge Bay:** pictures of the Dead Man's Chest (next to a checkpoint) and of the entrance to Journey's End, and a new optional step for the rare Bloated Anchorman at Tidal Cay (no guaranteed drops), with a picture
- **Journey's End:** a picture of Tujen for the first step, "Talk to Tujen"
- **Journey's End:** pictures of Captain Harlin, the Portal back to the start, Freya Hartlin (twice), Dannig and the Verisium Spikes, plus short tips for finding and fighting Captain Harlin; the Krutog tips are shortened the same way; the step after Dannig now says to talk to Freya and use the Verisium Spikes on the statues; the Omniphobia step now reads "Defeat Omniphobia", with a picture and the few things the guides say about the fight; the last step now says to teleport back to Kingsmarch and talk to Tujen to receive rewards, including the Mist-shrouded Tome (+2 Weapon Set skill points), with pictures. The 2 skill points are listed there, where the game gives them, and the step ticks itself from the game log when you receive them
- **Trial of the Ancestors:** the first step is now "Talk to Hinekora and Navali, then click Navali a second time to claim the permanent buff", with a picture. The separate "Choose tattoo" step is gone, since the choice is made there; its rewards moved onto this step, and it now ticks itself when the log shows the 2 skill points. The last step there, sailing to Kedge Bay, is now a town errand, so once you have finished the Trial the app points you on to Kedge Bay instead of back into the Trial (which you cannot re-enter)
- **Isle of Kin:** pictures for the Flayed Sailor step (the Torn Map Piece that drops by the boat) and for the way into Volcanic Warrens
- **Volcanic Warrens:** pictures of Krutog, Lord of Kin, and of the cage to click afterwards, steps to go back to the ship, talk to Matiki and then to Makoru to sail to Eye of Hinekora (instead of teleporting to Kingsmarch), plus fight tips on his step: what damage he deals and how to dodge his attacks, including the change at 80% life (from two boss guides)

### Prices
- **Hover a listing in the price check to compare it with yours.** Pointing at one of the cheapest listings shows two cards side by side: your item on the left (green "YOUR ITEM" bar) and the listing on the right (gold "THIS LISTING" bar), each with its picture, name and base, stats, requirements and mods in the game's colours, whether it is corrupted, and (for the listing) the seller and the price. The old plain-text tooltip is gone. The mods and DPS you searched for are marked in gold on both cards (a search for total elemental resistance marks every single resistance)
- **Pin the price check open.** A new 📌 button in the price-check window keeps it open when you click elsewhere (into the game, say), so you can compare listings at your own pace. It stays pinned until you click it again, press Esc or close the window; unpinned, it closes on losing focus as before
- **Item pictures show up again** in the Prices tab and the price check. poe.ninja moved its pictures to a new address (assets.poe.ninja), which the app did not allow, so every item showed two letters instead of its picture.
- **Weapon price checks no longer find nothing by default.** A weapon with "increased Critical Hit Chance" searched the wrong version of that stat, so the trade site found no listings at all, and the added damage lines were searched on top of the weapon's DPS (which already counts them). Now when the trade list has two stats with the same name, both are searched ("any of these"), and the DPS covers the added damage. A test sword that used to find 0 listings now finds 266.
- **Item alerts: get a notification when something you want is listed.** In the price check window press **🔔 Alert me**, optionally set a top price (in Exalted, Divine or Chaos), and the app re-runs that search in the background. When a new listing appears you get a Windows notification, a message over the game and a beep. Manage them in **Prices → 🔔 Alerts**: see what each one last found, pause, remove, open the search on the trade site, and pick how often it checks (1 to 15 minutes). It watches the cheapest listings, so a newly listed item only pings you if it lands among them

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.21

### Campaign
- **Abandoned Prison**: the "Kill mobs until Chapel Key drops" step now has a picture of the key.
- **Abandoned Prison**: the Chapel (Chapel Key, Forael and the Goddess of Justice) is now optional, as nothing we found says you need it to go on to Solitary Confinement. The Goddess gives a choice of +30% Life or Mana Recovery from Flasks, which replaces "Flask choice". The Chapel door is somewhere in the prison and its place changes each time, so there is a hint saying so.
- **Solitary Confinement**: after The Prisoner the last step now says to go back to the ship, talk to Makoru and sail to Isle of Kin (the Hooded One does not appear here), with a picture. It ticks itself when you arrive on Isle of Kin.
- **Abandoned Prison**: new optional step for the rare monster Veron, Eternal Vivisector, a picture for entering Solitary Confinement, and a picture of the Goddess of Justice and her two choices.
- **Shrike Island**: after the island, a new step in Kingsmarch says to talk to Makoru on the ship and sail to the Abandoned Prison. It ticks itself when you arrive there.

### Compact mode
- **The whole step card ticks the step.** In compact mode, the tips and text in the hover details did nothing when clicked. Now anywhere on the card ticks the step (text, tips, background and picture), and the picture no longer lights up its outline when you point at it.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.20

### Campaign
- **Kingsmarch**: new optional step to talk to Dannig if you found a Torn Map Piece, with a picture.
- **Shrike Island**: the last step now says to talk to both the Hooded One and Doryani, who appear once the Scourge is dead, with a picture.
- **Shrike Island**: tips for the fight with Scourge of the Skies: its hits are physical, listen for the slam warning sound, the rain of blood follows you, and small plaguelings chase you.

### Buffs
- **One icon for permanent buffs everywhere.** The two up chevrons from the compact-mode buff badge now replace the star on the Buffs button, the map markers, the map legend and the "Warn me about missed buffs" setting, and in the hover texts that mention the Buffs tab.

### Regex
- **Weapon types now keep only the weapons you pick.** Picking, for example, Wand and Staff together with the Spell skill levels used to highlight every wand and staff, with or without the mod. Now the mods are searched on every item (so armour and jewellery with them still show), and the weapons you did not pick are hidden. Picking weapon types without any mods still just highlights them. The same goes when you also pick things like resistances: those show on armour and jewellery as before. The Act presets are unchanged. Also fixed two overlaps: "Staff" no longer matches quarterstaves, and "Shield / Buckler" no longer matches every item with an Energy Shield mod.

### Vendor reminder
- **"Check vendors" no longer comes back.** After you pressed "Got it" (or "Don't remind me again"), the card for a level like 45 showed up again every time the app was started, because the game log repeats your last level-up. Each level is now announced once per character.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.19

### Campaign
- **Kingsmarch**: after the hideout, there is now a step to talk to Makoru on the ship and sail to Shrike Island. It ticks itself when you arrive there. Before, the guide just said "head to Shrike Island" with nothing to do for it.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.18

### Characters
- **Hiding a character can be undone.** The ✕ next to a character in the list used to delete its saved progress after a pop-up. It now just hides it, with no pop-up, keeps all its progress, and shows an **Undo** button. A new **Settings › Characters** screen lists your tracked and hidden characters, with **Restore** (progress included) and **Delete** (for good, with a confirmation). The list at the top also has a **Manage characters…** shortcut.

### Compact mode
- **The badges in the top bar are now buttons that take you somewhere.** The level, XP, buffs and copy-regex badges share one framed look, follow the Background opacity setting, and open their place in the app (switching from compact to the full window if needed): level opens your characters, XP opens the XP guide, buffs opens the ★ Buffs view, and copy-regex has a "Custom regex" button that opens the Regex tab. Their hover cards say what a click does. Only the text colour shows the state (green, gold or red for XP; green or gold for buffs), and the buffs badge now shows two up chevrons instead of a star. The level badge shows a medal and the XP badge the letters "XP" drawn as an emblem, and the window buttons (click-through, compact, collapse, minimise, quit) use the same framed look.
- **Clicking a picture ticks the step.** In compact mode, the pictures in the hover details of the next step did nothing when clicked. They now tick the step, like the rest of the card.
- **One-click copy for your regex.** Once you've picked something in the Regex tab, a framed "copy" button (two sheets with an R on them) appears in the compact window's top bar, next to the level, XP and buff pills. Click it to copy the search text, then paste it into the in-game search. The icon shows a ✔ for a moment to confirm. Hovering it shows the regex in a code box, with a "Custom regex" button that opens the Regex tab (switching to the full window first).

### Campaign
- **The Molten Vault**: new optional step for the Frost Cores. Pick one up, use it on a Stone Altar to clear a Molten Flow that blocks the path, then open the Gold Chest behind it. Includes pictures and a "finding your way" hint.
- **Utzaal**: removed the "Find & energise 6 Ancient Beacons" and "Open portal to Vaal Ruins" steps. The beacons are not in Utzaal or Aggorat, and nothing we found backs up the portal step.
- **Utzaal and Aggorat**: new optional steps for the idols (Golden Idol in a house in Utzaal, Exceptional and Elegant Idols in Aggorat), and for exchanging them with Oswald in town afterwards, with pictures.
- **Utzaal**: new optional step for the statue pedestal that drops an Inscribed Ultimatum when pressed, with a picture.
- **The Black Chambers**: the last step in town now says that after waking up in the Ziggurat Encampment you talk to Doryani, then Alva, then The Hooded One, with a picture.
- **The Black Chambers**: new last step, "Talk to Alva and choose Travel to Kingsmarch", with a picture. It ticks itself when you arrive in Kingsmarch.
- **Kingsmarch**: the "Talk to Doryani" step now says it is at the start of Act IV, with a picture.
- **Kingsmarch**: now two steps: "Talk to Alva" (with a picture), then "Follow Rog into the house to receive the boat charter" (with a picture).
- **Kingsmarch**: new optional step to talk to Tujen and accept his quest. Its rewards include a Book of Specialisation (2 Weapon Set Passive Skill Points), with a picture.
- **Kingsmarch**: the ship step now says to talk to both Makoru and Kanu and choose Whakapanu Island, with pictures. It ticks itself when you arrive on Whakapanu Island.
- **Whakapanu Island**: the "Enter Singing Caverns" step now has a picture.
- **Singing Caverns**: the Beckoning Clam step now explains how it works (it spawns monsters, then opens and drops the Humming Pearl) and shows what Rog pays for it: a Pearlescent Amulet with +7% to all Elemental Resistances. The step is now marked as worth doing, with pictures.
- **Singing Caverns**: the boss hint now says to follow the singing to find Diamora. The fight has two tips: her attacks are mostly cold (cold resistance helps, a Thawing Charm is suggested for freezing, stand near the arena entrance for her leaps), and below 60% life her song is a beam that slowly turns you to stone, so step out of it.
- **Singing Caverns**: the Hooded One step now says he appears once Diamora is dead.
- **The Black Chambers**: the "Talk to Doryani" step in town now says he is next to the portal gate, with a picture.
- **Aggorat**: the "Enter The Black Chambers" step now has a picture of the entrance.
- **The Molten Vault**: the Mektul step now says to pull the lever to open the Arena first, with pictures of the lever and the Arena.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.17

### Campaign
- **Red Vale**: after The Rust King, the last step now says to take the Waypoint to The Grelwood and free The Hooded One by interacting with the runes on the tree. It used to say "Teleport back to town".

### Playing with friends
- **Your friend's character no longer takes over yours.** In a party, their level-ups, deaths and rewards also show up in your game log, so the app switched to their character, showed their level and mixed up the progress. Anyone who joins or leaves your area is now recognised as another player and ignored; only your own character counts.
- If you ever see this still happening, tell us the first time it did: a friend is only recognised once they have been in your area.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.16

### Compact mode
- **Fixed the compact window growing wider and wider** on some computers (seen with Windows display scaling such as 125% or 150%). It now keeps the width you chose and only changes its height to fit.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.15

### Campaign
- **Picture on the Kill Viper Napuatzi step** in Utzaal.

### Game setup list
- **Fixed the menu paths**: life bar is Esc > Options > UI > Gameplay, screen shake is Esc > Options > Game > Feedback, cursor is Esc > Options > UI > Mouse, and the loot filter is Esc > Options > Game > Guidance.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.14

### Campaign
- **Picture of the golden beam to click** on the Summon Alva step in the Jungle Ruins.
- **No more trip back to town after summoning Alva** in the Jungle Ruins. That step came from the original guide data and no guide we checked lists it; she stays where you summoned her.
- **Removed the Jungle Grave step** in the Jungle Ruins. The Servi belt choice happens at the Ravaged Corpse in the Matlan Waterways, which the guide already had, so it was listed twice.
- **Infested Barrens**: the hint for finding the way to Chimeral Wetlands now matches the area (sand turning green; Sebastian points the way), plus a picture of the entrance.
- **Chimeral Wetlands**: pictures of the Temple of Chaos and Jiquani's Machinarium entrances.
- **Apex of Filth**: new step in town telling you what to do with the Temple Door Idol from the Queen of Filth: take it to Alva to open the way into the Temple of Kopec.
- **Jiquani's Sanctum**: picture of Zicoatl and three fight tips on the Kill Zicoatl step (dodge when he flashes red, get out of the red triangle, stay between the lightning beam lines).
- **Chimeral Wetlands**: new optional step for the Ritual Altar event, with a picture.
- **Chimeral Wetlands**: the Temple of Chaos hint now says that reading the Lost Temple Logbook in the Ravaged Camp marks it on your map.
- **Finding your way** hints for the Summon Alva beam and Gwendolyn's camp in the Jungle Ruins.

### Map and ticking
- **Map circles**: a zone gets its ✓ once every step that is not optional is ticked, not only when its pickups are. Before, Infested Barrens showed a ✓ after the rare boots even though steps were still open.
- **Side trips done early**: if you cleared the Venom Crypts before the Chimeral Wetlands, entering the Chimeral Wetlands now ticks its Venom Crypts steps for you.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.13

### Campaign
- **Picture of the entrance to Path of Mourning** on the Enter Path of Mourning step in Deshar.

### Compact mode
- **Scroll the optional steps too**: the optional card now has its own mouse wheel. Scroll over it to go through the area's optional steps (it says "2 of 3" when there is more than one); it stops at the ends. Scroll anywhere else to go through the main steps, which moves on to the next area when they run out, as before. Both cards stay on screen while you scroll.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.12

### Campaign
- **Titan's Sword** in The Titan Grotto: a new optional step with a picture for the huge sword in the fallen Titan, next to a Checkpoint. Guides say clicking it gives a random Rune.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.11

### Campaign
- **Talk to Zarka after the Heart of Keth**: once you have the Essence of Water, the guide now sends you back to The Ardura Caravan to talk to Zarka, who asks for it and pays you. Includes a picture of Zarka with his quest marker.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.10

### Finding your way
- **Buried Shrines**: the Choose Offering step now says where to find it (a statue room next to the Checkpoint by the entrance, with three golden urns), and that you can only take one, so pick the resistance you are short of.
- **Picture of the entrance to The Heart of Keth**, on the Enter The Heart of Keth step in Buried Shrines.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.9

### Finding your way
- **Keth**: the Kabala Clan Relic step now says to kill snakes as you move through, that the relic is a rare drop (and may also drop from snakes in The Lost City), and the Kabala step says where her Venom Pit usually is.
- **Torbik the merchant** in Keth, with a picture: an optional step for the travelling merchant in a wagon, in case you want to look at his stock.
- **Ninth Treasure of Keth** in The Lost City, with a picture: the step now says what it looks like, where guides place it (the Galleria), and that it drops a jewel.
- **Pictures of the entrances to The Lost City and Buried Shrines**, and a tip on the relic step for when you die before picking it up: leave and come back to a fresh Keth, or look in The Lost City.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.8

### Campaign
- **Pictures for "Stairs up, search checkpoint area"** in The Halani Gates: the Stairs you take up after Jamanra, and the Checkpoint at the top.
- **Picture of the entrance to The Bone Pits** in Mastodon Badlands.
- **Back to the caravan after Jamanra**: after the Checkpoint in The Halani Gates, the guide now sends you back to The Ardura Caravan to talk to Zarka (Asala says the sandstorm is sorcery) and then to use the Desert Map to travel to Mastodon Badlands.

### Compact mode
- **Buffs of this act at the top**: a small "★ 3/7" next to your level shows how many of the act's permanent buffs you have. Hover it for what it means and for a list of any you passed without ticking, with the zone each one was in. It turns green when you have them all and gold when you may have missed one.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.7

### Campaign
- **Getting to Jamanra** in The Halani Gates: the Jamanra step now shows where to find him (the far end, past the gate Asala opens) and has fight tips: keep out of the tornadoes and the sandstorm, expect him to flee at around a third of his health, and bring Lightning resistance.
- **Picture for "Summon Asala"** in The Halani Gates, showing the spot where you call her to open the gate.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.6

### Campaign
- Pictures on the **Enter Cemetery of the Eternals** step, the **Talk to Lachlann the Lost** step, the **Tomb of the Consort** step, the **Open the Memorial Gate** step, the **Exit to Hunting Grounds** step, the **Enter Freythorn** step, the **Enter Ogham Farmlands** step, the **Enter Ogham Village** step, the **Enter The Manor Ramparts** step, the **Enter Ogham Manor** step, the **Geonor** boss fight (the lift down, the arena and the fight) and the **Talk to The Hooded One** step that takes you to Act II, the **Talk to Zarka** step, the **Rathbreaker** boss step in the Vastiri Outskirts and the **Use the Desert Map** step in The Ardura Caravan.
- Pictures of the **Enter Mawdun Mine** entrance in Mawdun Quarry and of **Risu's cage** in Mawdun Mine.
- A picture of the **Enter The Halani Gates** step in Traitor's Passage.
- A fight tip on the **Kill Rudja** step: how to dodge her charge, and that her attacks are fire.
- New optional step in Mawdun Mine: **summon Varric** at the mine entrance (a Conquerors of Wraeclast league step), with a picture.
- New optional step in Mawdun Quarry: the rare monster **Rashida, the Beast Driver**, on the way to the mines, with a picture.
- New optional step in The Ardura Caravan: **talk to Varric** to move the Conquerors of Wraeclast questline along. It only shows with the league steps switched on, and has a picture.
- New optional step in the Vastiri Outskirts: a **camp with a Checkpoint and a gold chest**, with a picture.
- Two new optional steps in the Cemetery of the Eternals: **summon Varric** in the Mausoleum of the Praetor (ticks itself when the Eternal Blood Basin shows on your map), then **go to the Eternal Blood Basin**, with a picture.

### Fixes
- **Traitor's Passage:** landmarks for finding the way now also show on the first step (the Ancient Seal door), and the Balbala step has a tip for her poison gas.
- **Back in the caravan after Mawdun Mine:** the guide sent you straight on to Traitor's Passage. It now first asks you to talk to **Sekhema Asala and Risu** in The Ardura Caravan, then to **use the Desert Map to travel to Traitor's Passage** (with a picture).
- **The Ardura Caravan:** the steps said to enter the Halani Gates first. They are shut at that point, so the route now goes straight from the Desert Map to **Mawdun Quarry**, and the Halani Gates step is gone from the caravan (the route reaches them later, as before).
- Going back into the **Mausoleum of the Praetor** or the **Tomb of the Consort** (for example by Portal after a trip to Clearfell Encampment) no longer leaves the guide showing Clearfell Encampment. They now count as part of the Cemetery of the Eternals.

### Finding your way
- **Landmarks on the steps.** The tips from **Guides → Finding your way around** now also show on the step they belong to: hover a step in compact mode (or look at it in the list of steps) and you see, for example, where to look for the boss, the entrance or the item, marked with a 🧭. Zone-wide advice ("The way through") sits on the zone's first step, and "The boss" on the boss step. All 99 landmark lines are on a step.

### Compact mode
- **Smaller step cards.** The next-step card and the optional card now use the same short layout as the full window: the label, the rewards and how it gets ticked share the first line, and an optional step's rewards sit beside its "Worth it" note. The zone's level advice joins the zone's line. A typical screen is about 40% shorter. Hovering a step still opens its picture and tips.

### Conquerors of Wraeclast league
- The league’s steps (Varric’s quests, the army and its battles) are now kept apart from the main questline. A new switch under **Settings → Notifications**, **Conquerors of Wraeclast league steps**, leaves them out of the route completely, so a player in another league never sees them or has them count towards progress. It is on by default.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.5

### Campaign
- New optional step in Clearfell Encampment: after winning the Forest Outpost, **hire soldiers from Renly** for your army.
- **Snooze optional steps.** Every optional step has a **Snooze** button, in the full window and in compact mode. A snoozed step is not ticked and stays in the list (dimmed, with a **Wake** button), but it stops being offered as your next step. It is remembered for that character.
- The **Find Una** step in The Grelwood has a picture.
- Another optional step there: **plan and attack the Corrupted Hamlet**, the next battle Varric finds for you.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.4

### Campaign
- Two more optional steps for the battle at the **Forest Outpost**: win it (kill enough soldiers, then the rare officer Tormund), then loot the chests and talk to Varric, who asks you to meet him back in Clearfell.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.3

### Campaign
- The **Enter Grim Tangle** step in The Grelwood has pictures of the way in and of the Waypoint inside.
- The **Enter The Red Vale** step has a picture of the Waypoint inside.
- New optional step in The Grelwood: **open the Supplies chest** for Varric’s quest A Call to Arms. It is only suggested from the game log, never ticked on its own.
- Two optional steps in Clearfell Encampment follow the Supplies chest: **hand the Supplies in to Varric** (next to Una), then **set up a battle plan and attack the Forest Outpost** with the new army feature. Both belong to the Conquerors of Wraeclast league.
- Fixed: ticking a “Enter X → take the Waypoint → go back” step while you are in X now moves you to X at once. Before, the card kept showing the zone you had left (for example Gerung in the Grelwood while you were in the Red Vale) until the next zone change.
- Fixed: the **optional step card** no longer shows the Grelwood’s optional steps while you are away in the Grim Tangle for its Waypoint. They come back once you are back in the Grelwood.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.2

### Campaign
- The **next step card also shows the next optional step** in the area (dashed, marked “Optional here”) under the next required one, so a worthwhile gem is no longer hidden until the required steps are done.
- New optional step in Clearfell: **free Varric** from the prison wagon by the first Checkpoint. He gives you the quest A Call to Arms (Gather Supplies), part of the Conquerors of Wraeclast league. It ticks itself from the game log.

### Regex
- The vendor regex now has **Sword**, **Axe**, **Dagger**, **Claw** and **Flail** under Weapon / base types, so Duelist and Shadow weapons can be searched for.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.1

### Characters
- A **new character is picked up straight away**. The game log names a character when it levels up, dies or gets a reward, and the app now uses all three. Before, a first death in The Riverbank went unnoticed.
- If you start the app after beginning a new character, it asks whether to start tracking them, as it already did when it was running.
- A new character no longer shows the previous one’s level.

### Smaller downloads
- The screenshots on route steps are smaller (about 40% less), and look the same in the app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.0

### Guides
- The Tips tab has moved into **Guides**, with a tab each for Fundamentals, Finding your way around, and Game Settings Recommendations.
- Build creators and classes are each a row you flip through with arrows.
- Your class comes first, then Shadow, Duelist and the rest by popularity.
- Creators’ specialties are easier to read.

### See-through overlay
- The opacity setting, now **Background opacity**, only fades backgrounds. Text and icons stay solid, so you can read them over the game.

### Prices
- The two ways to price check are clearer, with the keys drawn out.
- **Ctrl+C** is now listed under Hotkeys in Settings.
- **⤢ Full** no longer looks selected.

### Campaign
- In a wide window, the map uses the full height beside the steps.
- The act you’re in is marked by its pulse alone, so it isn’t mistaken for the act you’re looking at.
- The “Watching Client.txt” line is gone. You only see a message there if the app can’t read the game log.
- Tab names are easier to read.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.15.1

### Steps in each zone
- “Power-ups here” and “Route steps” are now one numbered list, **Steps here**, in the order to do things and ending with where to go next.
- Steps you can skip are labelled **Optional**.
- Finished steps shrink to one line. Point at one to see its details.
- The list stays open when you finish a zone.
- Fixed steps listed in the wrong order in Cemetery of the Eternals, Deshar, Singing Caverns and Ngakanu.

### Layout
- The **Next step** card takes up less room in the full view.
- The map is never taller than 45% of the window.
- **Buffs in act** is back above the map.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.15.0

### Build guides
- A new **Guides** tab with links to build guides from well-known creators.
- Builds for each class, with your character’s class highlighted.
- Shortcuts to starter builds and the tier list.

### Tips and settings
- **⚙ Settings** is grouped into sections you can open and close.
- The switches for pop-ups and hints have moved from the Tips tab to Settings, under **Notifications**.
- **About** is now the last section in Settings, instead of its own tab.
- “poe.ninja” is now **Price Data Source**.
- “New to PoE2?” is now **Fundamentals**.
- “Recommended Game Settings” is now **Game Settings Recommendations**.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.14.1

### Speedrun timer
- Compact mode now shows your timer once you start a run, and keeps your time up after you stop.
- Hide it with **✕**, and bring it back from the Timer tab or Settings.
- The timer buttons have a gold outline and gold icons.

### Permanent buffs
- The **★ Buffs** view has a card for each act, and an act with everything collected folds away.
- What you have collected is clearly separate from what is still to get, and you’re told when you’ve passed a zone without ticking its buff.
- The act’s buffs now sit under the map, as **Buffs in act**, in text that’s easier to read.

### Map
- Zones no longer shrink in a small window: the map scrolls instead.

### Smaller changes
- The top bar shows your character’s name and level. The ascendancy is in the drop-down.
- The About tab says who develops the app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.14.0

### A new icon
- The app has its own compass icon: in the taskbar, the system tray, the top corner and the collapsed view.

### XP and level
- Hover the XP badge to see how it’s worked out.
- Compact mode shows your level next to it.

### Easier to find things
- A new **About** tab: what the app does, credits, checking for updates, and **How EXP is calculated** (which replaces the XP tab).
- Settings is now the last tab, with a link to **Configure Automated Tips & Reminders**.
- “Set up your game” is now **Recommended Game Settings**.

### Fixes
- The glow around the collapsed icon is no longer cut off.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.13.1

### New license
- From this version on, PoE2 Trailguide is free to use and to change for your own personal use, but not to redistribute. See LICENSE in the app folder.
- The code that comes from P4wny PoE2 Companion stays under the MIT License.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.13.0

### A new name
- The app is now **PoE2 Trailguide**. Your settings and progress come with you.

### Updates
- The app now updates itself: press **Update now** and it restarts on the new version, with your progress and settings as they were.
- Updates are a few MB instead of the whole app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.12.0

### Help for new players
- **A new Tips tab** with the basics: what to craft first, how damage bonuses work, searching the skill tree and more.
- **Finding your way around:** the landmarks that lead to exits and bosses, area by area. The area you're in comes first.
- **Set up your game:** a short checklist of game settings worth changing, showing where to find each one.
- **Tips right where you need them,** under some steps, such as where to find a better weapon.
- **A reminder every 5 levels** to check vendors for better items.
- Every tip and reminder can be switched off.

### Following the campaign
- Your next step is shown in large type. Click it to tick it off.
- Optional steps say whether they're **Worth it** or **Safe to skip**, and why.
- Screenshots show what to look for and what to click, especially in Act III.
- A clearer map that shows how much you've done in each area and stays readable in any window size.
- New tabs for Act V and Act VI, which fill in as you play.

### Automatic progress tracking
- The app reads the game log and ticks steps for you, such as areas you enter, bosses you kill and rewards you receive.
- When it isn't sure, the step pulses green so you can confirm it (English game only). Steps it can't detect say **tick it yourself**.
- Each character keeps its own progress.

### Permanent buffs
- **★ Buffs** lists every permanent buff in the campaign: what you have and what's still out there.
- A warning if you leave an area without collecting one.
- Optionally, a list of everything you skipped each time you leave an area.

### Compact mode
- Shrink the overlay to just your next step with **⊟** or **Ctrl+Shift+↓**.
- Scroll the mouse wheel to look ahead or back, and hover a step for its pictures and tips.

### Bosses and trials
- **Trial of the Sekhemas helper:** explains Honour, traps and room types, and keeps count of your keys.
- **Jamanra fight:** shows which stage you're in and what to do.
- Resistance targets for the act bosses.

### Fixes
- Many route corrections, including where the Large Soul Core goes in Act III.
- If the overlay crashes, it reloads instead of leaving an invisible window.
- The **—** button now minimizes to the taskbar.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof). Thank you for making it.

## 0.11.3
- The timer tab is labelled "Timer" instead of the ⏱ symbol.

## 0.11.2
- **Weapon DPS search**: martial weapons (bows, crossbows, quarterstaves, maces, spears, swords, axes, daggers, claws, flails, talismans) are priced by total DPS like the trade site, with pDPS/eDPS as options. Local damage and attack-speed mods start unticked since DPS covers them. Wands, staves and sceptres are searched by their mods. Listings show each weapon's DPS.
- **"Open on trade site" opens in your normal browser** — the trade site's Cloudflare human check loops inside embedded browsers. You're usually already logged in there, so whispering works right away.
- The poe.ninja window falls back to your browser automatically if Cloudflare asks for a human check.
- **Ctrl+D on a skill or support gem opens poe.ninja's linked gems straight away**, without the popup.
- Root cause of the Ctrl+D / Ctrl+C problem: Electron 45 returns clipboard text asynchronously; the companion now waits for it (with a Windows PowerShell fallback). "Check copied item" tells you what it found if it isn't an item.
- **Speedrun timer only starts when you press Start** (button, mini-timer ▶ or hotkey), no longer by itself on login. It starts in the act you're in, then splits each act automatically. Collapsing gives the Divine Orb unless a run is going.
- **Fix: Ctrl+D crashed with "A JavaScript error occurred in the main process"** when the clipboard couldn't be read. The clipboard is now read two ways (Electron and Windows PowerShell), so both Ctrl+D and "check copied item" work even when one way fails.
- A stray error can no longer pop up a crash window over the game; it's written to `errors.log` instead. Price-check steps are logged to `pricecheck.log` (both in `%APPDATA%\P4wny PoE2 Companion`).
- **Update notice**: the companion checks GitHub for a new release at start and every 6 hours. A gold ⬆ button appears at the top with what's new and a Download button. "Check for updates" is also under ⚙.
- Tested: 180 price checks plus 36 open/close cycles of every window with no errors and flat memory.

## 0.11.1
- Skill gems: the price check no longer searches the trade site automatically (skill gems are rarely traded); the popular-supports button comes first. Search is still one click away.
- Gem listings show gem level and quality.

## 0.11.0
- **Popular supports for skill gems**: Ctrl+D on a skill gem shows "Show popular supports on poe.ninja". It opens poe.ninja's builds for that skill in an in-app window and jumps straight to the support gems players link with it most. On a support gem it shows the builds that use it.

## 0.10.1
- Fix: item names and icons in the Prices tab, economy tracker and price check were missing (poe.ninja moved them in its data).
- Bigger ▶/⏸/⏹ symbols on the mini timer.

## 0.10.0
- **Price check**: hover an item in the game and press Ctrl+D. The companion copies the item, searches the official PoE2 trade site and shows a popup with what it's worth, the cheapest listings, and the item's mods as filters you can untick or change.
- Smart defaults: resistances are combined into total elemental resistance, filler mods start unticked, minimums start at 85% of your rolls.
- Currency, runes, essences, gems and uniques also show the poe.ninja price (with the total for your stack).
- "Open on trade site" opens the same search in an in-app window. Log in there once to get account-based limits and whisper sellers.
- Respects the trade site's rate limits and shows a countdown when you hit them.
- "Check copied item" button in the Prices tab for items you copied with Ctrl+C yourself.

## 0.9.2
- Collapsing the overlay always shrinks to the speedrun timer while a run is going or paused, from any tab.

## 0.9.1
- Mini timer has ▶/⏸ (start, pause, resume) and ⏹ (stop) buttons.
- Timer shows hundredths of a second (main clock, mini timer, splits).
- Act splits use the moment the act change is detected instead of whole-second log timestamps.
- Start/pause hotkey also starts a new run. New optional "Timer: stop" hotkey.
- Hotkeys save as soon as you press them and show ✓ active / ✗ taken by another program. F-keys work alone.

## 0.9.0
- Speedrun timer tab with automatic Act 1–6 splits from Client.txt, personal best and best segments.
- Collapsing from the timer tab shrinks to a mini timer instead of the Divine Orb.
- Hotkeys for timer pause/resume, split and reset, plus a hotkey editor in ⚙.

## Before 0.9.0
These features were built before versions were tracked in Git:
- Regex builder for vendors and relics, with act presets that replace each other and highlight their buttons.
- poe.ninja price lookup (list, heatmap, flips, compare) and a poe.ninja-style economy tracker window with item icons.
- Campaign route overlay per act, focused on permanent buffs and fixed rewards, with event pictures from poe2wiki and recommended levels from GuyThatDies' guide.
- XP tab using the PoE2 XP-penalty formula (3 + 1 per 16 levels safe range), reading level and area level from Client.txt.
- Automatic Client.txt detection, picking the newest log.
- P4wny hub with YouTube videos, builds in an in-app Mobalytics window and a support link.
- Collapse to a draggable, pinnable Divine Orb. Click-through mode with clickable header buttons.
