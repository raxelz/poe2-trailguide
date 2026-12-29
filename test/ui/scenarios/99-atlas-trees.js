// Atlas: a league page draws its tree, and pressing a node marks the same thing as the list under it.
const node = (name) => `#atBody .tn[data-node="' + Atlas.trees[Atlas.map].nodes.find((n) => n[1] === ${JSON.stringify(name)})[0] + '"]`;
const press = (name) => `document.querySelector('${node(name)}').dispatchEvent(new MouseEvent('click', { bubbles: true })); 0`;
const choose = (text) => `[...document.querySelectorAll('#atBody .atchoice')].find((b) => b.querySelector('b').textContent === ${JSON.stringify(text)}).click(); 0`;
const lit = (name) => `document.querySelector('${node(name)}').classList.contains('got')`;
const taken = `Object.keys(JSON.parse(localStorage.getItem('atlasTaken') || '{}')).sort().join()`;

module.exports = {
  name: 'atlas-trees',
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="atlas"]');
    await t.eval(`Atlas.map = 'abyss'; Atlas.draw(); 1`);
    t.check(await t.eval(`document.querySelectorAll('#atBody .atmap .tn').length`) === 36, 'the Abyss tree is drawn');

    await t.eval(press('Vile Treasures'));
    t.check(await t.eval(`document.querySelectorAll('#atBody .atchoice').length === 3`) && !(await t.eval(lit('Vile Treasures'))), 'a node with choices offers them');
    t.check(await t.eval(`document.querySelectorAll('#atBody .atmap .tn text.atstar').length`) === 2, 'a star on the two passives the guides rank');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atchoice')].find((b) => b.querySelector('b').textContent === 'Omens').querySelector('.atrec.first') !== null`), 'and the choice they like best says so');
    await t.eval(choose('Omens'));
    t.check(await t.eval(lit('Vile Treasures')), 'a choice lights the node');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atopt.on .atmine')].some((e) => e.closest('.atopt').querySelector('b').textContent === 'Omens')`), 'and is your pick in the list');
    await t.eval(choose('Abyssal Eyes'));
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atchoice.on b')].map((b) => b.textContent).join() === 'Abyssal Eyes'`), 'one pick per passive');
    await t.eval(choose('Abyssal Eyes'));
    t.check(!(await t.eval(lit('Vile Treasures'))), 'pressed again, it is dropped');

    await t.eval(press('Sprawling Rupture'));
    t.check(await t.eval(`!!document.querySelector('#atBody .atopt.on[data-take$="Sprawling Rupture"]')`), 'a passive is marked in the list too');
    t.check(await t.eval(`document.querySelectorAll('#atBody .tn.pop').length === 1 && !!document.querySelector('#atBody .atburst circle')`), 'the node just taken is animated');
    await t.eval(`Atlas.draw(); 0`);
    t.check(await t.eval(`!document.querySelector('#atBody .tn.pop, #atBody .atburst')`), 'and only once');
    await t.click('#atBody .atopt[data-take$="Sprawling Rupture"]');
    t.check(!(await t.eval(lit('Sprawling Rupture'))), 'and unmarked from the list');
    // the first node out from the start: its link runs to it
    await t.eval(`(() => { const { nodes, edges } = Atlas.trees.abyss, start = nodes.find((n) => n[4] === 3)[0], link = edges.find((e) => e.includes(start)); Atlas.pressNode(Atlas.page(), link.find((id) => id !== start)); })(); 0`);
    t.check(await t.eval(`document.querySelectorAll('#atBody .te.flow').length === 1`), 'with its link from a lit node');
    await t.eval(`Atlas.taken = {}; Atlas.draw(); 0`); // a clean tree for the checks below

    await t.eval(press('Depths Chance'));
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmine')].some((e) => e.textContent === '1 of 17 taken on the tree')`), 'a small passive is counted in the list');

    await t.eval(press('Lord of the Pit'));
    await t.eval(choose('Agitation'));
    await t.eval(choose('Extension'));
    t.check(!(await t.eval(taken)).includes('Agitation') && (await t.eval(taken)).includes('Extension'), 'the other choice is dropped');
    t.check(await t.eval(`!!document.querySelector('#atBody .atopt.on[data-take$="Lord of the Pit"]')`), 'and the passive is marked in the list');
    await t.snapshot('abyss-after-pressing', '#atBody .atmap');
  },
};
