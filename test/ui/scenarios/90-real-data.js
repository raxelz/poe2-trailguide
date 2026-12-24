// Not a snapshot: the app with the data it really ships (data/*.json, which changes often), to see that nothing in it breaks the page.
// Every tab opens with something on it, every atlas tree and every way to make money draws, and the whole campaign route can be walked.
module.exports = {
  name: 'real-data',
  realData: true,
  async run(t) {
    for (const tab of ['character', 'campaign', 'guides', 'mapping', 'atlas', 'money', 'prices', 'tools', 'regex', 'timer', 'settings']) {
      await t.click(`#tabs [data-tab="${tab}"]`);
      await t.wait(300);
      const n = await t.eval(`document.querySelector('#tab-${tab}').innerText.trim().length`);
      t.check(n > 0, `the ${tab} tab is empty`);
    }

    for (const id of await t.eval('Atlas.data.maps.map((m) => m.id)')) {
      await t.eval(`Atlas.map = ${JSON.stringify(id)}; Atlas.draw(); 1`);
      const n = await t.eval(`document.querySelector('#atBody').innerText.trim().length`);
      t.check(n > 50, `the ${id} atlas tree is empty`);
    }

    await t.click('#tabs [data-tab="money"]');
    await t.wait(300);
    for (const id of await t.eval('Money.data.plays.map((p) => p.id)')) {
      await t.eval(`Money.nav(${JSON.stringify(id)}); 1`);
      const n = await t.eval(`document.querySelector('#moBody').innerText.trim().length`);
      t.check(n > 100, `the money way ${id} is empty`);
    }

    // the whole route, zone after zone, as the game log would announce it
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 1 });
    const zones = await t.eval(`(() => { const out = []; for (const a of Campaign.acts || []) for (const z of a.zones || []) out.push(z.name); return out; })()`);
    t.check(zones.length > 50, `expected the route zones, found ${zones.length}`);
    let n = 0;
    for (const zone of zones) await t.emit('zone', { zone, time: `2026/12/24 12:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n++ % 60).padStart(2, '0')}` });
    await t.wait(300);
    t.check((await t.eval(`document.querySelector('#tab-campaign').innerText.trim().length`)) > 0, 'the campaign tab is empty after the whole route');
  },
};
