// a short play of the campaign, driven the way the game log drives it: a character appears, then the zones are entered one after another
const at = (n) => `2026/12/24 12:00:${String(n).padStart(2, '0')}`;
const ZONES = ['Riverbank', 'Clearfell Encampment', 'Clearfell', 'The Grelwood', 'The Red Vale'];

module.exports = {
  name: 'campaign',
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 1 });
    await t.wait(300);
    await t.snapshot('start', '#tab-campaign');
    let n = 0;
    for (const zone of ZONES) {
      await t.emit('zone', { zone, time: at(++n) });
      await t.emit('area', { level: 1 + n, id: 'area_' + n, seed: null, time: at(n) });
      await t.wait(250);
      await t.snapshot('zone-' + n + '-' + zone.toLowerCase().replace(/\W+/g, '-'), '#tab-campaign');
    }
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 5 });
    await t.emit('named', { name: 'Tester', time: at(30) });
    await t.wait(250);
    await t.snapshot('after-level-and-death', '#tab-campaign');
    await t.snapshot('header', 'header, #charBar, .top');
  },
};
