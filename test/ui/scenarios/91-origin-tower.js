// Not a snapshot: the last part of the endgame quest (the Origin Tower), played with the lines the game really wrote on 2026-12-24 and 25
// (Client.txt), with the data the app ships. The reactor, the Origin Core and the Arbiter of Divinity must tick from those lines, and lines
// that sound alike but belong to the Burning Monolith must not.
module.exports = {
  name: 'origin-tower',
  realData: true,
  async run(t) {
    await t.click('#tabs [data-tab="campaign"]');
    await t.emit('level', { name: 'Tester', cls: 'Ranger', level: 1 });
    const zones = await t.eval(`(() => { const out = []; for (const a of Campaign.acts || []) for (const z of a.zones || []) out.push(z.name); return out; })()`);
    let n = 0;
    for (const zone of zones) await t.emit('zone', { zone, time: `2026/12/24 12:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n++ % 60).padStart(2, '0')}` });
    await t.wait(300);

    const ids = ['endgame-origin-tower-2-41', 'endgame-origin-tower-2-43', 'endgame-origin-tower-2-44'];
    // stand in the second stop of the Origin Tower, as the player does when the log says "The Origin Tower" a second time
    await t.eval(`(() => { const gi = Campaign.flat.findIndex((z) => z.id === 'origin-tower-2'); Campaign.go(gi, true); return gi; })()`);
    const state = () => t.eval(`(${JSON.stringify(ids)}).map((id) => !!Campaign.done[id])`);
    const say = (who, text) => t.emit('say', { who, text, time: '2026/12/25 13:17:00' });
    t.check((await state()).every((x) => !x), 'the steps were already done before the fight');

    // the Burning Monolith has lines that sound alike: they must not count here
    await say('Doryani', 'Good. Now, proceed.');
    await say('The Arbiter of Ash', 'The Mother Soul... must prevail!');
    await t.wait(200);
    t.check((await state()).every((x) => !x), 'a line of the Burning Monolith ticked a step of the Origin Tower');

    await say('The Arbiter of Divinity', 'And now... you.');
    await say('Doryani', 'Good. Now... stand back.');
    await t.wait(200);
    t.check(JSON.stringify(await state()) === '[true,false,false]', 'the reactor step did not tick from Doryani’s line: ' + JSON.stringify(await state()));

    await say('Tecrod', 'You have done well... servant.');
    await t.wait(200);
    t.check(JSON.stringify(await state()) === '[true,true,false]', 'placing the Origin Core did not tick from Tecrod’s line: ' + JSON.stringify(await state()));

    await say('The Arbiter of Divinity', 'Redemption!');
    await say('The Arbiter of Divinity', 'Observe the Divine!');
    await t.wait(200);
    t.check(JSON.stringify(await state()) === '[true,true,false]', 'the boss step ticked before the Arbiter was down: ' + JSON.stringify(await state()));

    await say('The Arbiter of Divinity', 'Ugh! Divinity’s curse must not escape again!');
    await t.wait(200);
    t.check(JSON.stringify(await state()) === '[true,true,true]', 'the Arbiter of Divinity step did not tick when he fell: ' + JSON.stringify(await state()));

    // the other way in: Doryani’s question after the kill (a game without the Arbiter’s last line in the log)
    await t.eval(`delete Campaign.done['endgame-origin-tower-2-44']; delete Campaign.auto['endgame-origin-tower-2-44']; 1`);
    await say('Doryani', 'Arbiter! What is the First Edict?');
    await t.wait(200);
    t.check(JSON.stringify(await state()) === '[true,true,true]', 'Doryani’s question after the kill did not tick the boss step: ' + JSON.stringify(await state()));
  },
};
