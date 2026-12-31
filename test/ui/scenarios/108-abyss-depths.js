// An Abyssal Depths (Abyss_Depths3…) is a part of the map you go down from: the map's clock runs on, its card stays, and the time and the deaths in the Depths are counted on their own too.
module.exports = {
  name: 'abyss-depths',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Warrior', level: 80 });
    await t.eval(`(() => { for (const z of Campaign.flat) for (const s of z.tasks) Campaign.done[s.id] = true; Campaign.reach = Campaign.flat.length - 1; Campaign.cur = Campaign.campaignEnd() + 1; })()`);
    t.check(await t.eval('Campaign.campaignDone()'), 'the campaign should count as finished for this test');
    const run = () => t.eval(`MapRun.run ? JSON.stringify({ id: MapRun.run.id, since: !!MapRun.run.since, inDep: !!MapRun.run.inDep, dep: MapRun.run.dep || 0, depN: MapRun.run.depN || 0, deaths: MapRun.run.deaths, depDeaths: MapRun.run.depDeaths || 0 }) : '{}'`).then(JSON.parse);
    // the tests' clock stands still: this one moves when the scenario says so
    await t.eval('(() => { window.__tt = Date.now(); Date.now = () => window.__tt; })()');
    const adv = (ms) => t.eval('window.__tt += ' + ms);
    const card = () => t.eval(`!!document.querySelector('#nextStep .nx.mapnow')`);

    await t.emit('area', { level: 80, id: 'MapExcavation', seed: '1052436966', time: '2026/12/31 14:51:10' });
    await t.emit('zone', { zone: 'Digsite', time: '2026/12/31 14:51:11' });
    await adv(60000);
    await t.wait(300);
    t.check((await run()).id === 'MapExcavation' && (await run()).since, 'the map is a run with a clock');
    t.check(!(await t.eval(`!!document.querySelector('#mapDep')`)), 'no Depths time on its card before you go down');

    // down the Depths: the same run goes on, the card is still the map's, and the Depths has its own time
    await t.emit('area', { level: 81, id: 'Abyss_Depths3', seed: '781420231', time: '2026/12/31 14:54:41' });
    await t.emit('zone', { zone: 'Abyssal Depths', time: '2026/12/31 14:54:42' });
    await adv(72000);
    await t.wait(1300);
    let r = await run();
    t.check(r.id === 'MapExcavation' && r.since && r.inDep && r.depN === 1, 'in the Depths the run is still the map\'s, with its clock running: ' + JSON.stringify(r));
    t.check(!!(await t.eval('Campaign.mapNow()')) && (await card()), 'the map card is there');
    t.check(await t.eval(`document.querySelector('#nextStep .nx.mapnow .mname').textContent.includes('Digsite')`), 'and it is still the map\'s name');
    t.check(await t.eval(`/Depths 1:1[0-9]/.test((document.querySelector('#mapDep') || {}).textContent || '')`), 'with the Depths time next to the clock: ' + await t.eval(`(document.querySelector('#mapDep') || {}).textContent`));
    await t.emit('named', { name: 'Tester', time: '2026/12/31 14:55:00' });
    r = await run();
    t.check(r.deaths === 1 && r.depDeaths === 1, 'a death down there counts for the map and for the Depths: ' + JSON.stringify(r));
    await t.snapshot('in-the-depths', '#nextStep');

    // back up: the Depths time stops, the map goes on
    await adv(30000);
    await t.emit('area', { level: 80, id: 'MapExcavation', seed: '1052436966', time: '2026/12/31 14:58:00' });
    await t.emit('zone', { zone: 'Digsite', time: '2026/12/31 14:58:01' });
    await t.wait(300);
    r = await run();
    t.check(r.id === 'MapExcavation' && r.since && !r.inDep && r.dep >= 100000, 'back in the map the Depths time is kept: ' + JSON.stringify(r));
    t.check(await t.eval(`/Depths/.test((document.querySelector('#mapDep') || {}).textContent || '')`), 'and stays on the card');

    // another map: the run is in the history with its Depths time
    await t.emit('area', { level: 65, id: 'HideoutFarmlands', seed: '1', time: '2026/12/31 15:00:00' });
    await t.emit('area', { level: 80, id: 'MapTrenches', seed: '77', time: '2026/12/31 15:01:00' });
    await t.emit('zone', { zone: 'Trenches', time: '2026/12/31 15:01:01' });
    await t.wait(300);
    const h = await t.eval(`JSON.stringify(MapRun.hist.find((x) => x.id === 'MapExcavation') || {})`).then(JSON.parse);
    t.check(h.dep >= 1000 && h.depN === 1 && h.depDeaths === 1 && h.deaths === 1, 'the history keeps the Depths numbers: ' + JSON.stringify(h));
    t.check(!(await t.eval(`!!document.querySelector('#mapDep')`)), 'the next map starts without them');

    // a Depths with no map run before it is nothing to track
    await t.emit('area', { level: 65, id: 'HideoutFarmlands', seed: '1', time: '2026/12/31 15:10:00' });
    await t.emit('area', { level: 81, id: 'Abyss_Depths1', seed: '5', time: '2026/12/31 15:11:00' });
    await t.wait(300);
    t.check(!(await t.eval('Campaign.mapNow() && MapRun.run && MapRun.run.id === "Abyss_Depths1"')), 'a Depths is never a run of its own');
  },
};
