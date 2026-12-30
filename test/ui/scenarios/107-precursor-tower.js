// The Precursor Tower is two things with one name on the screen: the quest's own zone (area MapUniqueInitialTower, level 65), which keeps the quest's steps, and the maps made from it
// (MapPrecursorTowerGrass, MapPrecursorTowerSwamp…), which are maps to run: the map card, with its clock and deaths.
module.exports = {
  name: 'precursor-tower',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Warrior', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    t.check(await t.eval('Campaign.campaignDone()'), 'the campaign should count as finished for this test');
    const card = () => t.eval(`!!document.querySelector('#nextStep .nx.mapnow')`);
    const run = () => t.eval(`MapRun.run ? MapRun.run.id + ':' + !!MapRun.run.since : ''`);

    // the map version: a map card, and a run
    await t.emit('area', { level: 80, id: 'MapPrecursorTowerSwamp', seed: '2766313941', time: '2026/12/31 06:11:21' });
    await t.emit('zone', { zone: 'Precursor Tower', time: '2026/12/31 06:11:22' });
    await t.wait(400);
    t.check(await t.eval('!!Campaign.mapNow()'), 'a map version of the tower is a map');
    t.check(await card(), 'it has the map card');
    t.check((await run()) === 'MapPrecursorTowerSwamp:true', 'and a run with a clock: ' + await run());

    // the quest's own tower keeps the quest's steps
    await t.emit('area', { level: 65, id: 'HideoutFarmlands', seed: '1', time: '2026/12/31 06:20:00' });
    await t.emit('area', { level: 65, id: 'MapUniqueInitialTower', seed: '4124995581', time: '2026/12/31 06:30:00' });
    await t.emit('zone', { zone: 'Precursor Tower', time: '2026/12/31 06:30:01' });
    await t.wait(400);
    t.check(await t.eval('Campaign.mapNow() === null'), 'the quest\'s own tower is not a map card: it keeps its steps');
    t.check(!(await card()), 'no map card there');
  },
};
