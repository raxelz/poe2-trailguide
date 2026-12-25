// First start under a new name: bring over the settings and progress of the old one.
// The app used to be called "P4wny PoE2 Companion", and Windows keeps each name's settings and progress in a folder of
// its own. On the first start under the new name they are copied over; the old folder is left as it was.
//   createFirstRun({ fs, path, userDir, appDataDir, appName, oldName, error }) → { bringOver }

// What is not worth copying: locks, and caches that are rebuilt by themselves.
const SKIP = /^(LOCK|Cache|Code Cache|.*GPUCache|.*ShaderCache|Dawn.*Cache|Service Worker|mobalytics)$/;
// What is copied. settings.json last: "Local State" holds the key to the trade site's saved login.
const WHAT = ['Local Storage', 'Local State', 'Partitions', 'data', 'icon-cache', 'trade', 'settings.json'];

function createFirstRun({ fs, path, userDir, appDataDir, appName, oldName, error = console.error }) {
  function bringOver() {
    const to = userDir(), appData = appDataDir(), from = path.join(appData, oldName);
    const here = (f) => fs.existsSync(path.join(to, f));
    // only when this is the folder of the current name, nothing was saved in it yet, and the old folder is there
    if (to !== path.join(appData, appName()) || here('settings.json') || here('Local Storage') || !fs.existsSync(from)) return;
    for (const name of WHAT) {
      try { if (fs.existsSync(path.join(from, name))) fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true, filter: (f) => !SKIP.test(path.basename(f)) }); }
      catch (e) { error('Could not bring over ' + name + ':', e.message); }
    }
  }
  return { bringOver };
}

module.exports = { createFirstRun };
