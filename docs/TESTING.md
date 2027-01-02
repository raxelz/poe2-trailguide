# Tests

`npm test` runs everything (about two minutes). It does not need the game or the internet.

| Command | What it does |
| --- | --- |
| `npm test` | the unit tests, then the UI tests |
| `npm run test:unit` | the fast ones (under a second): `node --test test/unit/*.test.js` |
| `npm run test:ui` | opens the real page in a hidden Electron window and compares what it draws |
| `npm run test:ui -- --only=money` | one UI scenario, by part of its file name |
| `npm run test:update` | after a change you **meant** to make: saves the new results as the snapshots, then read `git diff test/snapshots` |
| `npm run lint` | the code checker (ESLint): mistakes fail it, and so does MORE size/complexity warnings than the number after `--max-warnings` in `package.json` |
| `npm run metrics` | size and coupling of the code (`-- --save` keeps it as `test/metrics-baseline.json`) |

## What they are

The tests are *characterization tests*: they record what the app does now and fail when it does anything else. They do not say the
behaviour is right, only that it did not change. That is what makes them safe to run before and after a refactor.

- **Unit tests** (`test/unit`). Plain Node, with Node's own test runner.
  - `ratelimit`, `iteminfo`, `itemparse`: their results for fixed inputs.
  - `main-assets`: `main/assets.js` on a fake disk and network: the reward pictures (your copy first, which names are allowed), the icon pictures (disk first, the allowed hosts, downloading once for many asks at once, trying the other hosts, too small or too big an answer) and pruning the icon cache.
  - `main-health`: `main/health.js` on a fake disk, process table, dialog and clock: the `running.pid` file (what counts as another copy, waiting for one that is restarting, leaving another copy’s file alone), a start-up that throws or rejects, the no-window check and the question about a second copy.
  - `main-devwatch`: `main/devwatch.js` on a fake disk, fake file watching and a fake clock: which files count (and which do not), reload against restart, the half-second pause that joins several saves into one, a file that was only read or is gone, files saved half-way (code and JSON), and the limits of the import / export cutting, kept as they were.
  - `main-firstrun`: `main/firstrun.js` on a real temporary disk: what is copied from the old name’s folder and in which order (settings.json last), which caches and locks are left out at any depth (and the names that only look like them are not), when nothing happens (settings or progress already saved, no old folder, another data folder chosen, the app still under the old name), files already in the new folder, and a failing copy that is reported while the others go on.
  - `renderer-modules`: the page’s objects that moved out of `app.js` into `renderer/features/*`, each made in Node from fakes and offering the same methods and fields as before (a list of names that has to stay as it is), that every `peers.Name` a module reaches for is something `app.js` makes, that no module reaches for `window.api` or `Date.now()` itself, and that the shared settings in `lib/state.js` are one live value. The Campaign tab is made of one object whose methods live in several files: the test pins the full list of its methods, so a method that gets lost or doubled in a split shows.
  - `renderer-boot`: `renderer/boot.js` run with fakes that write down every call: for each event of the game log (zone, area, level, say, reward, …), with the character being followed and not, and for each way the log catch-up can answer, which objects are started and which hear what, kept as a golden file (`test/snapshots/unit/renderer-boot.json`). It was first made from the code as it stood in `app.js` (the two gave the same calls), so a change shows who now hears what.
  - `main-windows`: `main/windows.js` with a fake window and menu: how the overlay and economy windows are made, remembering their place 400 ms after the last move, the reload of a crashed overlay page (and the 30-second limit), bringing the open economy window forward, the icon menu and toggling.
  - `main-ipc`: `main/ipc.js` with a fake `ipcMain` and fake pieces: the list of channels and which are one-way, what each calls and answers, and how the page's argument is shaped (true/false, text, a number, only http(s) links opened, a cancelled dialog, a failing read).
  - `main-data`: `main/data.js` on a fake disk and network: your copy against the shipped one, a name that tries to leave the folder, the out-of-date downloaded list, and the once-a-month download of the hover-card list (the 30-day line, a failed try not repeated, a short or broken answer, no augments list).
  - `main-settings`: `main/settings.js` on a fake disk: the defaults, a missing, broken or partly filled settings.json, filling the hotkeys in one by one, writing, a write that fails, and changing settings.
  - `main-hotkeys`: `main/hotkeys.js` and `main/tray.js` with a fake global-shortcut list, tray and menu: each key does its own thing, keys that are unset, taken by another program or invalid, the order they are claimed in, and the tray menu’s labels, ticks and clicks.
  - `main-overlay`: `main/overlay.js` with a fake window, two fake screens, timers run by hand and a clock: collapsing and expanding, the compact form and its height following the content, the icon kept on a screen, dragging with its 20 second stop, pinning, click-through and the header’s hot zone, and what is saved when the window moves.
  - `main-update`: `main/update.js` with a fake GitHub, updater and page: which version counts as newer, what a release turns into (the zip, the small patch, the notes), the skipped version, failures, and the install and restart.
  - `main-builds`: `main/builds.js` on temp folders standing in for Documents, OneDrive and Downloads: which folder is the game’s, what a build file turns into (gear, pictures, levels, gems, active builds), importing (names, copies, size limits) and the Downloads watcher, with a fake clock.
  - `main-logfiles`: `main/logfiles.js` with a fake disk and clock: the places it looks, newest first, and when the saved log is swapped for another install’s.
  - `main-logtail`: `main/logtail.js` on real temp files (including logs over 4 MB, where the steps and their overlaps matter): the catch-up, following the log, the scan, the area list.
  - `renderer-atlas-backdrop`: each Atlas tree has a drawing of its own behind it.
  - `renderer-atlas-route`: the farming routes of the Atlas pages: every passive a route names is on its page's tree, and a step is done when its passives are taken with the choice it names and its things to do are ticked.
  - `renderer-atlas-tree`: the Atlas trees: what `scripts/atlas-trees.js` makes of an export, what pressing a node marks, and that the shipped trees fit `data/atlas.json`.
  - `renderer-maprun-more`: the Mapping tab's Maps list: 25 runs, the button that adds 50 older ones, and that another range starts again at 25; sorting By map by each column; the tier filter (a run's tier, what the numbers are made from, the choice it offers).
  - `renderer-trial-sekhemas`: the Trial of the Sekhemas as a run: the endgame level tells it from the Act 2 one, the Djinn Barya picture, the Advisor's win, and that a win does not carry from one trial into the other.
  - `renderer-trial-chaos`: the Trial of Chaos: what the Trialmaster's lines mean for the card (halfway, the final trial, the win), that the Act 3 trial and the Airlock are not endgame runs, and the Mapping tab's run with no tier.
  - `renderer-regex-presets`: `renderer/features/regex/presets.js`: a selection saved by name, found again after the data moves a button, with one that is gone left out.
  - `main-backup`: `main/backup.js` with a fake disk and dialogs: which settings travel and which stay, what is refused as not a backup, saving, opening, cancelling and failing.
  - `main-logparse`: `main/logparse.js`: every kind of Client.txt line and the event it becomes, who counts as a friend in your instance.
  - Scenario `compact-market`: compact mode pressed on the Market tab shows the rates, the search and the list, three results tall and scrolling (from any page), pressed on another tab it is the campaign's, in a map the button that goes to the campaign's form is there (and goes with the map), and leaving it puts the page back.
  - `renderer-abyss-depths`: the Depths of older runs read back from the log's area loads (which map each belongs to, how long, how many visits; runs that already have them and the Depths you are in are left alone).
  - `renderer-conquerors-fill`: the Conquerors' battles played before they were counted, read back from the log (a battle gone back into counts the trips out, deaths, names; ones already in the history and the one the log ends in are left out), and `main-logtail` `battles` for the events the log gives.
  - Scenario `conquerors-battle`: the siege of a castle and the endgame battles are runs with a card, a clock and deaths, no tier; a story zone with the same name is not.
  - Scenario `abyss-depths`: down an Abyssal Depths the run stays the map's (the clock runs, the card stays), the Depths time and deaths are counted on their own, the history keeps them, and a Depths with no map before it is not a run.
  - Scenario `precursor-tower`: the quest's own Precursor Tower keeps its steps, while a map version of it (same name on the screen) gets the map card and a run.
  - Scenario `market-sticky`: the top of the Market tab is sticky on the List, Heatmap and Portfolio pages, and the rates, pickers and page buttons are put back where they were when the page changes.
  - `prices` (`prices.test.js`) also covers the thin-market check: which cheap currencies it looks at, the Exalted price it puts in, and that a failed answer changes nothing.
  - `main-ninja`: `main/ninja.js` with a fake clock, network, disk and timer: what is kept and for how long, the ETag, in-flight requests, what is written to disk.
  - `main-process`: `main.js` is loaded with a fake `electron` (`test/unit/helpers/load-main.js`), and its ipc handlers are called: settings, the poe.ninja
    cache and its limits, `Client.txt` parsing (`test/fixtures/log/Client.txt`), data lookups.
  - `ipc-contract`: `preload.js`, the handlers in `main.js` and what the page calls on `window.api` agree, and the whole list is kept.
  - `main-platform`, `main-league`, `main-report`: `main/platform.js` and `main/unzip.js` (the Linux and macOS places, key presses and the update zip), `main/league.js` (follow the current league unless one is picked) and `main/report.js` (the issue address). `regex-damage`, `regex-swords`: the new Regex groups. `renderer-deaths`: the deaths per act.
  - `regex-maps`: the Waystones and Tablets pages: each mod's pattern finds that mod only, the minimums, asking for and ruling out on all four pages, and the searches tried on copied items.
  - `regex-check`, `main-waycheck`: the waystone check's verdicts, and its card by the mouse.
  - `release`: the changelog has a section for the version in `package.json`.
  - **Only Windows has been tried with the real game.** The tests run on Windows, Linux and macOS in GitHub (`test.yml`; macOS is optional there, because GitHub often has no Mac free), but nothing here can say that the game log, the copy key press or the overlay work over a real game on Linux or macOS: those are experimental.
- **UI tests** (`test/ui`). `run.js` opens `renderer/index.html` (or the page a scenario names with `page`, as `hud-layer` does for `hud.html`) with `stub-preload.js`: a fake `window.api` answering from `test/fixtures`
  (a pinned copy of the data, poe.ninja answers, settings), a clock that stands still and dice that always roll the same. Each file in
  `test/ui/scenarios` drives the page like a player (clicks, and what the game log would say) and saves the readable HTML of what it draws
  (`t.snapshot`) or a value from the code as JSON (`t.state`) in `test/snapshots`.
  - `real-data` is not a snapshot: it runs with the data the app really ships and only checks that nothing breaks (every tab, every atlas tree,
    every way to make money, the whole campaign route).
  - `origin-tower` is not a snapshot either: it plays the last part of the endgame quest with the lines the game really wrote (the reactor, the Origin
    Core, the Arbiter of Divinity) against the shipped route, and checks which steps tick and that the Burning Monolith’s lines do not.
  - `log-replay` runs the look-through of the game log at start-up (`Campaign.replay`) on made-up log lines from a fixed seed: it saves what gets ticked and
    suggested, and fails when 50,000 lines keep the page busy for more than 0.3 seconds (a real log of 13,000 lines once took about 2 seconds).
  - The tests must draw the same on every machine (your PC, GitHub). So the stub clock shows UTC and English, every picture is loaded before a snapshot
    (the ones that cannot load turn into lettered badges, or disappear, the same way each time), and three things that change by a timer are put back before the
    snapshot is taken: the Gainers/Losers flip of the movers box, the short "bump" of a number, and the loading attribute of pictures.

## Is the start-up smooth?

`npx electron scripts/perf/startup.js --my-data` starts the real `main.js` and page for 10 seconds in a profile of its own (another single-instance lock, so a
running copy is left alone; `--my-data` first copies your settings, saved progress, prices and pictures there, and changes nothing of yours) and prints a
timeline: when the window appears (`READY-TO-SHOW`), each `PAGE long task` (a time the page could not react: over 50 ms is felt, over 200 ms is a stutter),
and how long the main process was busy for each call of the page. `MAIN process was stuck for N ms` lines are times the main process answered nobody (not the page,
not a hotkey, not the tray); the last line gives the longest, which should stay under about 50 ms once the program itself is loaded. Add `--profile` for CPU profiles of both, and read them with
`node scripts/perf/profile-top.js <file>`. Run it after a change that touches start-up, with `--my-data` (a long game log and saved progress are what make it slow).

## When a test fails

1. Look at what it prints: the first line that differs, and where the new result was saved (`test/.out/…`).
2. If that is a bug you just made, fix the code.
3. If it is the change you meant, run `npm run test:update` and check `git diff test/snapshots` shows only that change.
   Commit the new snapshots with the change that caused them.

## Adding a check

- A function with fixed inputs and outputs: a unit test, with `golden('name', value)` from `test/unit/golden.js`.
- Something on the page: a scenario in `test/ui/scenarios` (`NN-name.js`, `module.exports = { name, async run(t) {…} }`). `t` has `click`, `eval`,
  `page` (code run in the page as it is, for a page without `window.__peers`), `emit` (what main.js would send), `wait`, `fresh` (the page as on a first start), `snapshot`, `state` and `check`.
- Use the pinned data in `test/fixtures/data`, not `data/`, so editing the route or the prices does not move the snapshots. (Refresh the copy on purpose when
  you want the tests to follow the data.)

## What they cannot see

Hotkeys, click-through, the overlay and orb windows, tailing a log that grows while you play, and the real poe.ninja and trade-site
answers. Before a release, run through that by hand with the game open.
