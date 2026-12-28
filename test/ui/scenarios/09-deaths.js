// Deaths per act: a death in a campaign area is counted and listed, the message sent when the log is first opened is not a death.
module.exports = {
  name: 'deaths',
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('area', { level: 4, id: 'G1_4', seed: '1', time: '2026/01/01 10:00:00' });
    await t.emit('zone', { zone: 'The Grelwood', time: '2026/01/01 10:00:01' });
    await t.emit('named', { name: 'Hero' });
    t.check(await t.eval(`document.querySelector('#deathBox').classList.contains('hidden')`), 'no death yet: nothing shown');
    await t.emit('named', { name: 'Hero', time: '2026/01/01 10:01:00' });
    await t.emit('named', { name: 'Hero', time: '2026/01/01 10:02:00' });
    await t.click('#deathBox summary');
    await t.snapshot('two-deaths', '#deathBox');
    t.check(await t.eval(`JSON.parse(localStorage.getItem('progress')).deaths.G1_4.n === 2`), 'the count is saved with the progress');
    await t.eval('Campaign.reset()');
    t.check(await t.eval(`document.querySelector('#deathBox').classList.contains('hidden')`), 'reset clears the deaths');
  },
};
