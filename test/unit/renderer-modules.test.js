// The objects of the page that moved out of app.js into renderer/features/*: each is made by a createX({ api, clock, peers }) function, runs here in Node
// with nothing but fakes, and has to offer the same methods and fields as before. And what they take from the others (peers.Name) must be something app.js makes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RENDERER = path.join(__dirname, '..', '..', 'renderer');
const app = fs.readFileSync(path.join(RENDERER, 'app.js'), 'utf8');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const features = walk(path.join(RENDERER, 'features')).filter((f) => f.endsWith('.js'));
const code = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l)).join('\n'); // without the comment lines

// what each module hands back: its objects, with the names of their methods and fields (a function stays 'function')
const SURFACE = [
  ['features/atlas/atlas.js', { Atlas: ['bindDrag', 'bindMap', 'bindRoute', 'bindTip', 'busy', 'choice', 'choicesHtml', 'choosing', 'data', 'draw', 'exp', 'freshen', 'genesis', 'got', 'how', 'howto', 'init', 'isChosen', 'isMarked', 'isRef', 'item', 'justLit', 'lit', 'load', 'loadRows', 'map', 'mapId', 'markOf', 'md', 'mdrag', 'mf', 'mfocus', 'mroute', 'needKey', 'needTag', 'node', 'open', 'openBreach', 'order', 'page', 'path', 'pickChoice', 'place', 'pressNode', 'ready', 'recTag', 'route', 'routeCard', 'routeHtml', 'routeRow', 'routeSteps', 'row', 'rows', 'sel', 'show', 'spread', 'spreadRow', 'stamp', 'stat', 'sub', 'takeBtn', 'taken', 'todoKey', 'toggle', 'treeHtml', 'treeOf', 'trees', 'views'] }],
  ['features/prices/prices.js', { Prices: ['EVERY', 'SV_CUR', 'SV_PROPS', 'TIERS', 'adj', 'adjP', 'all', 'away', 'bindFolio', 'bindFolioMore', 'chCell', 'chW', 'chart', 'chartHover', 'cur', 'dayN', 'days', 'deferred', 'divOf', 'draw', 'drawAlerts', 'drawCompare', 'drawDetail', 'drawFlip', 'drawFolio', 'drawHeat', 'drawMovers', 'drawRates', 'drawSaved', 'drawTypes', 'ensure', 'fcache', 'fetchType', 'fillUnit', 'filtered', 'flips', 'flog', 'fmt', 'folio', 'folioAdd', 'folioByName', 'folioCount', 'folioFetch', 'folioFull', 'folioHelpers', 'folioIndex', 'folioKey', 'folioLoadOne', 'folioLog', 'folioNames', 'folioOpen', 'folioOpenAdd', 'folioPaint', 'folioPref', 'folioPts', 'folioRaw', 'folioSave', 'folioSelect', 'folioSeries', 'folioSet', 'folioSoon', 'folioStamp', 'folioToggle', 'folioTools', 'folioUnit', 'folioWarm', 'freshen', 'hc', 'heatColor', 'hist', 'histOf', 'icons', 'img', 'init', 'itemHead', 'itemHtml', 'lastN', 'load', 'loadAll', 'loadSeason', 'money', 'nm', 'noteHist', 'open', 'paintDetail', 'paintStatus', 'pct', 'pick', 'picks', 'pool', 'priceBound', 'pxh', 'rate2', 'rateOf', 'ready', 'refRows', 'rowByKey', 'rowChart', 'rows', 'saved', 'searched', 'seasonBox', 'seasons', 'series', 'seriesFor', 'shortN', 'spark', 'sparkW', 'stamp', 'svAdd', 'svFields', 'svForm', 'svMods', 'svNameList', 'svOpen', 'svPic', 'svPlay', 'svSave', 'svSuggest', 'svText', 'tierIndex', 'tierOf', 'tips', 'typeSel', 'uid', 'uname', 'unit', 'unit2', 'unitId', 'unitMark', 'units', 'val', 'view', 'warmDay', 'whenN', 'winW'], pretty: 'function' }],
  ['features/hud/hud.js', { Hud: ['edit', 'init', 'known', 'mapPart', 'on', 'plateT', 'push', 'seen', 'snapshot', 'status', 'timer', 'trial', 'watch'] }],
  ['features/builds/builds.js', { Builds: ['CLASSES', 'CREATORS', 'carousel', 'draw', 'mine'] }],
  ['features/campaign/fight.js', { Fight: ['draw', 'now', 'onSay', 'onZone'] }],
  ['features/campaign/setup.js', { Setup: ['ITEMS', 'PLACES', 'draw', 'fill', 'folded', 'init', 'save', 'state'] }],
  ['features/campaign/stepcard.js', { openLightbox: 'function', StepCard: ['hide', 'show', 'timer', 'wait'] }],
  ['features/campaign/tips.js', { Tips: ['draw', 'enable', 'enabled', 'init', 'mark', 'now', 'open', 'rename', 'section', 'seen', 'show', 'undo'] }],
  ['features/campaign/vendors.js', { Vendors: ['draw', 'enable', 'enabled', 'init', 'onLevel', 'onZone', 'set', 'tip', 'turnOff', 'undo'] }],
  ['features/campaign/wayfinding.js', { Wayfinding: ['act', 'at', 'data', 'draw', 'init', 'ways'] }],
  ['features/chars/chars.js', { Chars: ['active', 'archive', 'draw', 'erase', 'hidden', 'hide', 'ignored', 'init', 'label', 'latest', 'list', 'live', 'manage', 'newCharacter', 'newName', 'onFreshLog', 'onLevel', 'onZone', 'open', 'pending', 'persist', 'progress', 'restore', 'stay', 'switchTo'] }],
  ['features/compact/compact.js', { Compact: ['fit', 'init', 'market', 'marketPage', 'on', 'set', 'syncMap', 'toMap'] }],
  ['features/maprun/maprun.js', { MapRun: ['SORTS', 'adj', 'applyBattles', 'applyDepths', 'archive', 'ask', 'avgFor', 'base', 'bindMore', 'btns', 'byHead', 'complete', 'conqId', 'depFlush', 'depOf', 'depText', 'dis', 'doneChip', 'doneFx', 'draw', 'drawLast', 'drawStats', 'exclude', 'f', 'favBtn', 'favFx', 'favName', 'favs', 'fillBattles', 'fillDepths', 'flip', 'fmt', 'fold', 'foldT', 'folded', 'folding', 'here', 'hist', 'iconHtml', 'inDepths', 'isDis', 'isFav', 'isFolded', 'isTrial', 'key', 'limit', 'logMs', 'moreBtn', 'ms', 'n', 'nextSort', 'off', 'onArea', 'onDeath', 'onLevelUp', 'onTrialWon', 'paceClass', 'plain', 'pos', 'rate', 'redrawCard', 'rowTrend', 'run', 'save', 'scheduleFold', 'setName', 'setRate', 'setSort', 'shift', 'shown', 'shownRange', 'sort', 'sortGroups', 'stampOf', 'starHtml', 'stats', 'sumTrend', 'tick', 'tierBar', 'tierMatch', 'tierNo', 'tierOf', 'tierPick', 'tiers', 'tilesHtml', 'trend', 'trialId', 'xpAt'] }],
  ['features/charpage/charpage.js', { CharPage: ['AREA', 'BADGE', 'BADGE_METAL', 'HOF', 'ICON', 'LAYOUT_NAME', 'SLOT_ICON', 'TINT', 'achievements', 'badge', 'badgeDefs', 'busy', 'className', 'data', 'dlList', 'dlRows', 'draw', 'foundHtml', 'gearFor', 'gearHtml', 'got', 'ico', 'importBuild', 'importPanel', 'init', 'load', 'long', 'numbers', 'open', 'pollDl', 'roster', 'sig', 'skillsHtml', 'slotIcon', 'slotNames', 'statsHtml', 'svg', 'tab', 'tint', 'trophy', 'whereIs'] }],
  ['features/juice/juice.js', { Juice: ['card', 'init', 'pop', 'reduced', 'ring', 'sparks', 'watch'] }],
  ['features/campaign/campaign.js', { Campaign: ['KIND_ORDER', 'actSummary', 'acts', 'afterTips', 'alias', 'areaIdx', 'arrive', 'atStop', 'auto', 'autoTick', 'backFromSideTrip', 'buffFold', 'buffPill', 'campaignDone', 'campaignEnd', 'centerMap', 'countDeath', 'counts', 'cueZone', 'cur', 'deaths', 'detection', 'didFirst', 'dismissHint', 'dismissed', 'done', 'drawBuffs', 'drawDeaths', 'drawLeave', 'drawMap', 'drawNext', 'dropDerivedHints', 'dropOrphanTicks', 'dtime', 'earned', 'errands', 'flat', 'followSideTrip', 'foundZone', 'go', 'hint', 'home', 'howTo', 'inZone', 'incIdx', 'incSay', 'incTimes', 'infer', 'init', 'isPower', 'lastInferred', 'leaveGis', 'leaveItems', 'leaveShown', 'load', 'logCtx', 'look', 'lost', 'mainPerms', 'mapCard', 'mapColsFor', 'mapKeyNow', 'mapNow', 'markSteps', 'markup', 'matchArea', 'matchEnter', 'matchPassive', 'matchReached', 'matchReward', 'matchSay', 'maxReach', 'moreHtml', 'moveOn', 'movedOn', 'named', 'nearIcon', 'needs', 'nextTask', 'nodeText', 'norm', 'noteHtml', 'nxHtml', 'onArea', 'onDeath', 'onEnter', 'onPassive', 'onReward', 'onSay', 'onZone', 'onlyVisit', 'onwardFrom', 'onwardRaw', 'open', 'openLeave', 'optList', 'optShown', 'ownArea', 'ownZoneReached', 'permChips', 'permList', 'picHtml', 'picUrl', 'pillHtml', 'plain', 'plainStep', 'pointIdx', 'points', 'pruneLeave', 'rawNorm', 'reach', 'recvIdx', 'recvKey', 'refreshAfterLeave', 'refreshPill', 'render', 'replay', 'replayInTurns', 'replaySteps', 'reset', 'rightVisit', 'save', 'sayIdx', 'sayNorm', 'scrollOpt', 'scrollStep', 'sel', 'settle', 'showBuffs', 'showStep', 'showZone', 'sideTrip', 'snapshot', 'snooze', 'statusHtml', 'step', 'stepList', 'stepMap', 'steps', 'sumPerms', 'syncCountOf', 'tap', 'tickSeen', 'toggleDone', 'trimReach', 'tripTo', 'ts', 'untap', 'view', 'visit', 'visited', 'wake', 'worthHtml', 'wrapName', 'zoneIds', 'zonePower', 'zoneStatus'] }],
  ['features/prices/itemtip.js', { ItemTip: ['asked', 'chart', 'el', 'fx', 'hide', 'info', 'init', 'lookup', 'note', 'open', 'over', 'place', 'strip', 'timer', 'unstrip', 'watch', 'x', 'y'] }],
  ['features/regex/regex.js', { Regex: ['activePreset', 'activeSaved', 'build', 'checkWaystone', 'closeName', 'deleteSaved', 'drawSaved', 'init', 'keepSaved', 'maps', 'mine', 'mode', 'nameSaved', 'naming', 'openName', 'presetKeys', 'relics', 'renderLists', 'renderMap', 'renderOpenMap', 'saved', 'savedHtml', 'searchTrade', 'sel', 'syncButton', 'table', 'update', 'useSaved', 'vendor', 'wireName'] }],
  ['features/settings/hotkeys.js', { Hotkeys: ['KEYMAP', 'LABELS', 'draw', 'init', 'save', 'status'] }],
  ['features/settings/settings.js', { initSettings: 'function', showLog: 'function' }],
  ['features/titlebar/titlebar.js', { sendHotRect: 'function', openInFull: 'function', TitleBar: ['onClickThrough', 'onOrbPinned'] }],
  ['features/timer/timer.js', { Timer: ['ACTS', 'actOf', 'advance', 'best', 'el', 'finish', 'fmt', 'init', 'ms', 'n', 'onEvent', 'pb', 'render', 'reset', 'run', 'save', 'seeArea', 'showInCompact', 'split', 'start', 'tick', 'togglePause'] }],
  ['features/crafting/crafting.js', { Crafting: ['data', 'draw', 'ready', 'show'] }],
  ['features/backup/backup.js', { Backup: ['LOCAL', 'restore', 'save', 'stays', 'travels'] }],
  ['features/tour/tour.js', { Tour: ['STEPS', 'draw', 'end', 'go', 'i', 'init', 'mark', 'start'] }],
  ['features/trial/trial.js', { Trial: ['KEY_ICON', 'area', 'ascended', 'bossDown', 'chaos', 'crystalTimer', 'crystals', 'draw', 'fromLog', 'held', 'key', 'keys', 'noKey', 'on', 'onArea', 'onCrystals', 'onKey', 'onNoKey', 'onPassive', 'onSay', 'onZone', 'run', 'save', 'say', 'spend', 'spent', 'zone'] }],
  ['features/update/update.js', { Update: ['get', 'info', 'init', 'line', 'open', 'paint', 'set'] }],
  ['features/xp/xp.js', { Guide: ['get', 'html', 'init', 'line', 'norm', 'status', 'z'], Xp: ['area', 'char', 'color', 'forgetLevel', 'init', 'logOk', 'manual', 'mult', 'onArea', 'onLevel', 'onZoneName', 'render', 'renderRule', 'renderTables', 'renderTip', 'safe', 'source', 'warn'] }],
];

// a page that is not there: the little that the factories touch while they are made (the ones with page-level listeners attach them then)
function fakePage() {
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : () => el()), set: () => true, apply: () => el() });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage ={ getItem: () => null, setItem() {} };
}

for (const [file, want] of SURFACE) {
  test(`${file} is made from fakes and offers what it did in app.js`, async () => {
    fakePage();
    const m = await import(pathToFileURL(path.join(RENDERER, file)).href);
    const make = Object.entries(m).find(([k, v]) => /^create/.test(k) && typeof v === 'function')[1];
    const api = new Proxy({}, { get: () => () => {} });
    const realSetInterval = globalThis.setInterval;
    globalThis.setInterval = () => 0; // the Mapping tab's clock starts when it is made: not here, or the test would never end
    let got;
    try { got = make({ api, clock: { now: () => 0 }, peers: {} }); } finally { globalThis.setInterval = realSetInterval; }
    const names = Object.keys(want);
    const objects = names.length === 1 && want[names[0]] !== 'function' ? { [names[0]]: got } : got; // one object, or several by name
    const shape = Object.fromEntries(Object.entries(objects).map(([k, v]) => [k, typeof v === 'function' ? 'function' : Object.keys(v).sort()]));
    assert.deepEqual(shape, want);
  });
}

test('every other object a module reaches for (peers.Name) is one that app.js makes', () => {
  const made = new Set([...app.matchAll(/^peers\.(\w+) = /gm), ...app.matchAll(/\(peers\.(\w+) = create/g)].map((x) => x[1]));
  for (const m of app.matchAll(/^const \{ ([\w, ]+) \} = Object\.assign\(peers, /gm)) m[1].split(', ').forEach((n) => made.add(n));
  for (const [file, want] of SURFACE) { // a module whose factory app.js calls into peers (`peers.X = createX(…)` or `Object.assign(peers, createX(…))`) has all its names registered
    const factory = fs.readFileSync(path.join(RENDERER, file), 'utf8').match(/export function (create\w+)/)[1];
    assert.ok(new RegExp(`peers\\.\\w+ = ${factory}\\(|Object\\.assign\\(peers, ${factory}\\(`).test(app), `${file}: app.js does not register what ${factory} makes`);
    Object.keys(want).forEach((n) => made.add(n));
  }
  for (const f of features) for (const m of code(f).matchAll(/\bpeers\.(\w+)/g)) assert.ok(made.has(m[1]), path.relative(RENDERER, f) + ' uses peers.' + m[1] + ', which app.js never makes');
});

test('the modules get the page and the clock handed in: no window.api and no Date.now() of their own', () => {
  for (const f of features) {
    const text = code(f);
    assert.ok(!/window\.api\b/.test(text), path.relative(RENDERER, f) + ' reaches for window.api');
    assert.ok(!/Date\.now\(\)/.test(text), path.relative(RENDERER, f) + ' reads the clock itself');
  }
});

test('the saved settings are one shared, live value: whoever imports S sees the object that setSettings gives', async () => {
  const state = await import(pathToFileURL(path.join(RENDERER, 'lib', 'state.js')).href);
  assert.deepEqual(state.S, {});
  const first = state.S;
  state.setSettings({ opacity: 0.5 });
  assert.deepEqual(state.S, { opacity: 0.5 });
  assert.notEqual(state.S, first);
});
