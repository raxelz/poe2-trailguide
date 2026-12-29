// Tools → Regex, your own presets: save what is picked under a name, take it again, rename and delete it.
const type = (name) => `(() => { const i = document.querySelector('#rxName'); i.value = '${name}'; i.dispatchEvent(new Event('input')); })()`;
const chips = `[...document.querySelectorAll('#rxMine [data-mine]')].map((c) => c.textContent).join()`;
const text = `document.querySelector('#rxString').textContent`;

module.exports = {
  name: 'regex-presets',
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="regex"]');
    await t.click('#rxSaveAs');
    t.check(await t.eval(`!document.querySelector('#rxName')`), 'nothing picked: no name box');

    await t.click('#rxVendor .chip[data-k="0:0"]');
    await t.eval(`(() => { const i = document.querySelector('#rxExcl'); i.value = 'quiver'; i.dispatchEvent(new Event('input')); })()`);
    const picked = await t.eval(text);
    await t.click('#rxSaveAs');
    await t.eval(type('Caster boots'));
    await t.click('#rxNameOk');
    await t.snapshot('saved', '#rxMine');

    await t.click('#rxClear');
    t.check(await t.eval(`!document.querySelector('#rxDelete')`), 'after Clear no preset is the picked one');
    await t.click('#rxMine [data-mine]');
    t.check((await t.eval(text)) === picked, 'taking the preset gives the same search, the exclusion too');
    t.check(await t.eval(`document.querySelector('#rxExcl').value === 'quiver'`), 'and fills the Exclude box');

    await t.click('#rxMode [data-m="relic"]');
    t.check((await t.eval(chips)) === '', 'a vendor preset is not listed under Relics');
    await t.click('#rxMode [data-m="vendor"]');

    await t.click('#rxRename');
    await t.eval(type('Boots'));
    await t.click('#rxNameOk');
    t.check((await t.eval(chips)) === 'Boots', 'renamed');
    t.check(await t.eval(`JSON.parse(localStorage.getItem('rxPresets'))[0].name === 'Boots'`), 'and saved');

    await t.eval(`window.confirm = () => false; 0`);
    await t.click('#rxDelete');
    t.check((await t.eval(chips)) === 'Boots', 'saying no keeps it');
    await t.eval(`window.confirm = () => true; 0`);
    await t.click('#rxDelete');
    t.check((await t.eval(chips)) === '' && (await t.eval(`localStorage.getItem('rxPresets') === '[]'`)), 'deleted');

    await t.click('#rxMine #rxSaveAs');
    await t.eval(type('<b>x</b>'));
    await t.click('#rxNameOk');
    t.check(await t.eval(`!document.querySelector('#rxMine b')`) && (await t.eval(chips)) === '<b>x</b>', 'a name is shown as text');
  },
};
