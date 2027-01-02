// Tools → Regex, Waystones and Tablets: rule mods out or ask for them, ask for minimums, pick tablet kinds, and keep the picks as a preset.
const text = `document.querySelector('#rxString').textContent`;
const button = (page, label) => `[...document.querySelectorAll('${page} .chip')].find((c) => c.textContent === '${label}')`;
const press = (page, label) => `${button(page, label)}.click()`;
const state = (page, label) => `${button(page, label)}.className`;
const rightClick = (page, label) => `${button(page, label)}.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true, bubbles: true }))`;
const sign = (page, label, to) => `${button(page, label)}.querySelector('[data-to="${to}"]').click()`;
const heads = (page) => `[...document.querySelectorAll('${page} .grp h4')].map((h) => h.textContent)`;

module.exports = {
  name: 'waystone-regex',
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="regex"]');
    await t.click('#rxMode [data-m="waystone"]');
    t.check(await t.eval(`!document.querySelector('#rxWaystone').classList.contains('hidden') && document.querySelector('#rxVendor').classList.contains('hidden')`), 'the waystone page takes the vendor page’s place');

    await t.eval(press('#rxWaystone', 'Extra fire'));
    await t.eval(press('#rxWaystone', 'Enfeeble curse'));
    await t.eval(press('#rxWaystone', '20%+'));
    t.check((await t.eval(text)).startsWith('"!extra fire|enfeeble" "'), 'picked mods are left out, the minimum is asked for');
    await t.eval(press('#rxWaystone', 'Extra cold'));
    await t.eval(press('#rxWaystone', 'Extra cold'));
    t.check((await t.eval(state('#rxWaystone', 'Extra cold'))) === 'chip on', 'a second click asks for the mod instead');
    t.check((await t.eval(text)).endsWith('"extra cold"'), 'and the search does');
    await t.eval(rightClick('#rxWaystone', 'Faster'));
    t.check((await t.eval(state('#rxWaystone', 'Faster'))) === 'chip on', 'a right click asks for it straight away');
    await t.eval(rightClick('#rxWaystone', 'Faster'));
    t.check((await t.eval(state('#rxWaystone', 'Faster'))) === 'chip ', 'and again clears it');
    await t.eval(sign('#rxWaystone', 'Poison', 'in'));
    t.check((await t.eval(state('#rxWaystone', 'Poison'))) === 'chip on', '+ asks for a mod');
    await t.eval(sign('#rxWaystone', 'Poison', 'out'));
    t.check((await t.eval(state('#rxWaystone', 'Poison'))) === 'chip not', '− rules it out instead');
    await t.eval(sign('#rxWaystone', 'Poison', 'out'));
    t.check((await t.eval(state('#rxWaystone', 'Poison'))) === 'chip ', 'and the same sign again clears it');
    t.check(await t.eval(`${button('#rxWaystone', '20%+')}.querySelector('.pm') === null`), 'a minimum has no signs');
    await t.eval(rightClick('#rxWaystone', '20%+'));
    await t.eval(press('#rxWaystone', '30%+'));
    t.check(await t.eval(`document.querySelectorAll('#rxWaystone .chip.on').length === 2 && document.querySelectorAll('#rxWaystone .chip.not').length === 2`), 'one minimum of a number at a time');
    await t.snapshot('waystones', '#rxWaystone');
    t.state('waystone-search', text);

    await t.click('#rxSaveAs');
    await t.eval(`(() => { const i = document.querySelector('#rxName'); i.value = 'Safe maps'; i.dispatchEvent(new Event('input')); })()`);
    await t.click('#rxNameOk');
    const saved = await t.eval(text);
    await t.click('#rxClear');
    t.check((await t.eval(text)) === 'Pick options below…', 'Clear empties the page');
    await t.click('#rxMine [data-mine]');
    t.check((await t.eval(text)) === saved, 'the preset brings the picks back');

    await t.click('#rxMode [data-m="tablet"]');
    t.check((await t.eval(heads('#rxTablet'))).includes('Mods: Breach tablets'), 'every kind’s mods while no kind is picked');
    await t.eval(press('#rxTablet', 'Abyss'));
    t.check(!(await t.eval(heads('#rxTablet'))).includes('Mods: Breach tablets'), 'then only the picked kind’s');
    await t.eval(press('#rxTablet', 'an additional Abyss'));
    t.check((await t.eval(text)) === '"abyss tab" "an additional abyss"', 'a kind and a mod');
    t.check(await t.eval(`!document.querySelector('#rxMine [data-mine]')`), 'a waystone preset is not listed under Tablets');
    t.state('tablet-search', text);
  },
};
