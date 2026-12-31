// The "On-screen widgets" card in Settings: the switch and the buttons ask main (hudSet, hudEdit, hudReset), and the card follows what main says.
module.exports = {
  name: 'hud-settings',
  async run(t) {
    const calls = (name) => t.eval(`JSON.stringify(window.__calls.filter((c) => c[0] === ${JSON.stringify(name)}))`).then(JSON.parse);
    await t.answer('hudStatus', { on: false, edit: false });
    await t.answer('hudSet', { on: true, edit: false });
    await t.answer('hudEdit', { on: true, edit: true });
    await t.eval(`Hud.status({ on: false, edit: false })`);

    const sw = () => t.eval(`document.getElementById('hudOn').checked`);
    const btn = () => t.eval(`document.getElementById('hudEditBtn').textContent`);
    t.check(!(await sw()), 'the switch is off to begin with');

    await t.eval(`const s = document.getElementById('hudOn'); s.checked = true; s.dispatchEvent(new Event('change', { bubbles: true }))`);
    await t.wait(100);
    t.check((await calls('hudSet')).some((c) => c[1] === true), 'the switch asks main to show the layer');
    t.check(await t.eval(`Hud.on === true`), 'and the page knows it is on');

    await t.click('#hudEditBtn');
    await t.wait(100);
    t.check((await calls('hudEdit')).some((c) => c[1] === true), 'Arrange asks main for edit mode');
    t.check(await t.eval(`Hud.edit === true`), 'and the page knows it is arranging');
    t.check(/Done|Stop/i.test(await btn()), 'the button then offers to finish: ' + (await btn()));

    // main says it is over (Done or Esc on the layer, or the hotkey)
    await t.emit('hud-status', { on: true, edit: false });
    await t.wait(100);
    t.check(await t.eval(`Hud.edit === false`) && /Arrange/i.test(await btn()), 'when main says arranging is over, the card goes back');

    await t.click('#hudResetBtn');
    t.check((await calls('hudReset')).length === 1, 'Reset places asks main');
    await t.snapshot('card', '#setHud');
  },
};
