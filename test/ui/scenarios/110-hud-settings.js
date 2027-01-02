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

    // the header's ▣ button: lit while the layer is on, and a press switches it
    t.check(await t.eval(`document.getElementById('btnHud').classList.contains('on')`), 'the header button is lit while the layer is on');
    await t.answer('hudSet', { on: false, edit: false });
    await t.click('#btnHud');
    await t.wait(100);
    t.check((await calls('hudSet')).filter((c) => c[1] === false).length === 1 && await t.eval(`Hud.on === false && !document.getElementById('btnHud').classList.contains('on')`), 'pressing it asks main to turn the layer off, and it goes dark');
    await t.answer('hudSet', { on: true, edit: false });
    await t.click('#btnHud');
    await t.wait(100);
    t.check(await t.eval(`Hud.on === true`), 'and pressing it again turns the layer on');
    t.check(/right-click/.test(await t.eval(`document.getElementById('toast')?.textContent || document.body.textContent`)), 'and the message says how to move the widgets');
    await t.answer('hudEdit', { on: true, edit: true });
    await t.eval(`document.getElementById('btnHud').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`);
    await t.wait(100);
    t.check((await calls('hudEdit')).some((c) => c[1] === true) && await t.eval(`Hud.edit === true`), 'a right-click on it starts arranging');
    await t.emit('hud-status', { on: true, edit: false });

    await t.click('#hudEditBtn');
    await t.wait(100);
    t.check((await calls('hudEdit')).some((c) => c[1] === true), 'Arrange asks main for edit mode');
    t.check(await t.eval(`Hud.edit === true`), 'and the page knows it is arranging');
    t.check(/Done|Stop/i.test(await btn()), 'the button then offers to finish: ' + (await btn()));

    // main says it is over (Done or Esc on the layer, or the hotkey)
    await t.emit('hud-status', { on: true, edit: false });
    await t.wait(100);
    t.check(await t.eval(`Hud.edit === false`) && /Arrange/i.test(await btn()), 'when main says arranging is over, the card goes back');

    // the plate slider in Settings: shows what main says, and asks main when moved
    await t.emit('hud-status', { on: true, edit: false, opacity: 0.3 });
    t.check(await t.eval(`document.getElementById('hudPlate').value === '0.3'`), 'the slider shows the plate main says');
    await t.eval(`const p = document.getElementById('hudPlate'); p.value = '0.6'; p.dispatchEvent(new Event('input', { bubbles: true }))`);
    await t.wait(400);
    t.check((await calls('hudOpacity')).some((c) => c[1] === 0.6), 'moving the slider asks main for the new plate');

    // the switch for folding the panel to its icon when a map starts: on to begin with, and kept
    t.check(await t.eval(`document.getElementById('hudCollapse').checked === true`), 'folding the panel when a map starts is on to begin with');
    await t.eval(`const c = document.getElementById('hudCollapse'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true }))`);
    t.check(await t.eval(`JSON.parse(localStorage.getItem('hudCollapse')) === false`), 'and turning it off is remembered');

    await t.click('#hudResetBtn');
    t.check((await calls('hudReset')).length === 1, 'Reset places asks main');
    await t.snapshot('card', '#setHud');
  },
};
