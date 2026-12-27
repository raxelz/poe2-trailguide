// How long the app takes to come up, and what is slow. The real main.js and the real page are started in a profile of their own (another
// user-data folder, so another single-instance lock: a running copy of the app is not touched), with the windows kept out of sight and the tray
// and the hotkeys faked. It writes down when each thing happens, for 10 seconds, and quits:
//
//   npx electron scripts/perf/startup.js               a fresh profile: nothing saved, no log
//   npx electron scripts/perf/startup.js --my-data     with a copy of YOUR settings, saved progress, prices and pictures (read-only: nothing of yours is changed)
//   npx electron scripts/perf/startup.js --my-data --profile    also writes CPU profiles of the main process and of the page into a temp folder; read them with
//                                                    node scripts/perf/profile-top.js <file.cpuprofile>
//
// Reading the timeline: "READY-TO-SHOW" is when the window appears; "PAGE long task" is a time the page could not react (anything over 50 ms is felt,
// over 200 ms is a stutter); "ipc ... ms in the handler" is how long the main process was busy answering the page (it answers nothing else meanwhile).
const Module = require('module');
const fs = require('fs'), os = require('os'), path = require('path');
const real = require('electron');
const { app, ipcMain } = real;
const has = (flag) => process.argv.includes(flag);

const USER = fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-startup-'));
app.setPath('userData', USER);
if (has('--my-data')) { // before the clock starts: copying is not part of starting up
  const mine = path.join(process.env.APPDATA || '', 'PoE2 Trailguide');
  for (const f of ['settings.json', 'ninja-cache.json']) { try { fs.copyFileSync(path.join(mine, f), path.join(USER, f)); } catch {} }
  for (const d of ['icon-cache', 'Local Storage']) { try { fs.cpSync(path.join(mine, d), path.join(USER, d), { recursive: true, filter: (s) => !/LOCK$/.test(s) }); } catch {} }
}
const PROFILES = path.join(USER, 'profiles');
let mainProfile = null;
if (has('--profile')) { const inspector = require('inspector'); mainProfile = new inspector.Session(); mainProfile.connect(); mainProfile.post('Profiler.enable'); mainProfile.post('Profiler.setSamplingInterval', { interval: 200 }); mainProfile.post('Profiler.start'); }

const T0 = performance.now();
const timeline = [];
const mark = (what) => timeline.push([Math.round(performance.now() - T0), what]);
mark('the main process is up');

// windows that never show; the tray and the hotkeys are fakes
for (const m of ['show', 'showInactive', 'focus']) real.BrowserWindow.prototype[m] = function () {};
const loadFile = real.BrowserWindow.prototype.loadFile;
real.BrowserWindow.prototype.loadFile = function (file, ...rest) {
  const name = path.basename(file), wc = this.webContents;
  mark(`window ${name}: loadFile`);
  this.once('ready-to-show', () => mark(`window ${name}: READY-TO-SHOW (it appears on screen)`));
  wc.once('dom-ready', () => mark(`window ${name}: dom-ready`));
  wc.once('did-finish-load', () => mark(`window ${name}: did-finish-load`));
  if (has('--profile') && name === 'index.html') wc.once('dom-ready', () => profilePage(wc));
  return loadFile.call(this, file, ...rest);
};
async function profilePage(wc) {
  try {
    const d = wc.debugger; d.attach('1.3');
    await d.sendCommand('Profiler.enable'); await d.sendCommand('Profiler.setSamplingInterval', { interval: 300 }); await d.sendCommand('Profiler.start');
    setTimeout(async () => { const r = await d.sendCommand('Profiler.stop'); fs.mkdirSync(PROFILES, { recursive: true }); fs.writeFileSync(path.join(PROFILES, 'page.cpuprofile'), JSON.stringify(r.profile)); }, 8000);
  } catch (e) { mark('page profiler failed: ' + e.message); }
}
const fakeElectron = new Proxy(real, {
  get(target, key) {
    if (key === 'globalShortcut') return { register: () => true, unregister() {}, unregisterAll() {}, isRegistered: () => false };
    if (key === 'Tray') return class { setToolTip() {} setContextMenu() {} on() {} setImage() {} destroy() {} };
    return target[key];
  },
});
const load = Module._load;
Module._load = function (request, ...rest) { return request === 'electron' ? fakeElectron : load.call(this, request, ...rest); };

// every call the page makes to the main process, and how long the handler was busy
const handle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, fn) => handle(channel, async (...a) => { const t = performance.now(); try { return await fn(...a); } finally { mark(`ipc ${channel} (${(performance.now() - t).toFixed(1)} ms in the handler)`); } });
// the main process looks at the clock every few milliseconds; a gap well over that means something kept it busy (it answers nobody meanwhile:
// not the page, not the hotkeys, not the tray). The "ms in the handler" lines above name the call; this line shows how long it was really stuck.
let lastBeat = performance.now(), worst = 0;
setInterval(() => { const t = performance.now(), gap = t - lastBeat; lastBeat = t; if (gap > 40) { worst = Math.max(worst, gap); mark(`MAIN process was stuck for ${Math.round(gap)} ms`); } }, 5);
app.whenReady().then(() => {
  mark('app ready');
  real.session.defaultSession.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'probe-preload.js') });
});
ipcMain.on('perf:longtask', (_e, start, ms) => mark(`PAGE long task: ${ms} ms (started ${start} ms into the page)`));
ipcMain.on('perf:paint', (_e, name, at) => mark(`page ${name} at ${at} ms into the page`));
app.on('browser-window-created', () => mark('a window is created'));

setTimeout(() => {
  console.log(timeline.map(([t, what]) => String(t).padStart(6) + ' ms  ' + what).join('\n'));
  console.log(`\nlongest time the main process was stuck: ${Math.round(worst)} ms (it should stay under about 50)`);
  if (!mainProfile) return app.exit(0);
  mainProfile.post('Profiler.stop', (_e, r) => {
    fs.mkdirSync(PROFILES, { recursive: true }); fs.writeFileSync(path.join(PROFILES, 'main.cpuprofile'), JSON.stringify(r.profile));
    console.log('\nCPU profiles: ' + PROFILES);
    app.exit(0);
  });
}, 10000);
process.argv.splice(1, 1);
require('../../main.js');
mark('main.js has run to its end (its synchronous part)');
