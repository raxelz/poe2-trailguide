// Atlas: a farming route on a league page. Its passives are numbered on the tree, a choice is made in the step (and lights the node), a step is ticked off as you do it.
// Uses the data the app ships, since the route is that data.
module.exports = {
  name: 'atlas-route',
  realData: true,
  async run(t) {
    await t.fresh();
    await t.click('#tabs [data-tab="atlas"]');
    await t.wait(300);
    await t.eval(`Atlas.map = 'ritual'; Atlas.draw(); 1`);
    t.check(await t.eval(`document.querySelectorAll('#atBody .atroute .atstep').length`) === 5, 'a card for each step of the route');
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 1 of 5: Choose what Ritual offers', 'it says where you are');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmap .tn.now text')].map((x) => x.textContent).filter((x) => /^[0-9]+$/.test(x)).sort().join() === '1,2'`), 'the step’s passives are numbered on the tree');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmap .tn.plan text')].map((x) => x.textContent).filter((x) => /^[0-9]+$/.test(x)).join() === '3'`), 'and the later ones too');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmap text.atlabel')].some((x) => x.textContent.includes('Tainted'))`), 'the choice stands under the node');

    await t.click('#atBody .rchip[data-rchoice="2"]'); // Tainted
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rrow.on .rn').textContent === '✓'`), 'a choice the route names ticks the passive');
    t.check(await t.eval(`!!document.querySelector('#atBody .atopt.on[data-k="ritual|Traveller’s Woe"]')`), 'and is the pick of the passive in the list under it');
    await t.click('#atBody .rrow[data-rnode]:not(:has(.rchips))'); // Spreading Darkness: a passive to take
    t.check(await t.eval(`document.querySelector('#atBody .atstep.done')?.dataset.step === '0'`), 'the step is done and the next opens');
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 2 of 5: More Favours', 'the next step is the one in view');

    await t.click('#atBody .atstep.cur .rchip[data-rchoice="0"]'); // not what the route names
    t.check(await t.eval(`!!document.querySelector('#atBody .atstep.cur .rrow .atgate')`), 'another choice is told apart from the one it names');
    await t.click('#atBody .atstep.cur .rchip[data-rchoice="1"]'); // More Favours
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 3 of 5: Tablets', 'the right one finishes the step');

    await t.click('#atBody .atstep.cur .rtodo');
    t.check(await t.eval(`document.querySelector('#atBody .atstep.cur summary small').textContent`) === '1 of 4', 'things to do are ticked off, and counted');
    await t.snapshot('ritual-step-3', '#atBody .atroute');
  },
};
