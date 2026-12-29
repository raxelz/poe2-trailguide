// Settings → Backup: saving sends everything remembered but what is about this PC, restoring replaces it and reloads the page.
module.exports = {
  name: 'backup',
  async run(t) {
    await t.fresh();
    await t.eval(`localStorage.setItem('progress', '{"cur":2}'); localStorage.setItem('version', '"1"'); localStorage.setItem('mapDis', '[]')`);
    await t.click('#tabs [data-tab="settings"]');
    await t.snapshot('section', '#setBackup');
    await t.answer('backupSave', { ok: true, path: 'C:/b.json' });
    await t.click('#backupSave');
    await t.wait(300);
    t.check(await t.eval(`(() => { const sent = window.__calls.find((c) => c[0] === 'backupSave')[1]; return sent.progress === '{"cur":2}' && !('version' in sent); })()`), 'what is saved leaves out what is about this PC');

    await t.answer('backupOpen', { ok: true, made: '2026-01-02T00:00:00Z', settings: {}, storage: { progress: '{"cur":1,"deaths":{"G1_4":{"n":7,"name":"The Grelwood"}}}', version: '"0"', tour: '"done"' } });
    await t.eval(`window.confirm = () => false; 0`);
    await t.click('#backupLoad');
    await t.wait(300);
    t.check(await t.eval(`localStorage.getItem('progress') === '{"cur":2}'`), 'saying no changes nothing');
    await t.eval(`window.confirm = () => true; 0`);
    await t.click('#backupLoad');
    await t.wait(1500);
    t.check(await t.eval(`Campaign.deaths.G1_4.n === 7`), 'the page shows the restored progress after reloading');
    t.check(await t.eval(`localStorage.getItem('mapDis') === null && localStorage.getItem('version') !== '"0"'`), 'what was not in the backup is gone, and what is about this PC is not taken from it');
  },
};
