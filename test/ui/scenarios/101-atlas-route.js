// Atlas: a farming route on a league page. The passives you would take, on the way to the ones it asks for too, are numbered inside their nodes on the tree; a choice is made in the
// step (and lights the node); a step is ticked off as you do it. Uses the data the app ships, since the route is that data.
const digits = (sel) => `[...document.querySelectorAll('#atBody .atmap ${sel} text.atnum')].map((x) => x.textContent).join()`;
// take every passive of the open step that is only taken, not chosen
const takeAll = `let n = 0, r; while ((r = document.querySelector('#atBody .atstep.cur .rrow[data-rnode]:not(.on)')) && n++ < 20) r.click(); 0`;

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
    t.check(await t.eval(digits('.tn.now')) === '1,2,3,4,5,6' || (await t.eval(digits('.tn.now'))).split(',').sort().join() === '1,2,3,4,5,6', 'the passives of the step, those on the way too, are numbered in their nodes');
    t.check(await t.eval(`document.querySelectorAll('#atBody .atroute .atstep.cur .rrow').length`) === 6 && await t.eval(`document.querySelectorAll('#atBody .atroute .atstep.cur .rrow.way').length`) === 4, 'the step lists them: four on the way and two the route asks for');
    t.check(await t.eval(`!document.querySelector('#atBody .atmap text.atlabel')`), 'no words on the tree');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmap .tn[data-tip]')].some((g) => g.dataset.tip.includes('<li class="pick"><i>★</i><span><b>Tainted</b>'))`), 'the choices, and the pick among them, are in the tooltip of the node');
    t.check(await t.eval(`(() => { const g = [...document.querySelectorAll('#atBody .atmap .tn[data-tip]')].find((x) => x.dataset.tip.includes('Tainted')); const r = g.getBoundingClientRect(); g.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); const tip = document.querySelector('#atBody .atmap .attt'); return !tip.hidden && tip.textContent.includes('Tainted') && getComputedStyle(tip).position === 'absolute'; })()`), 'hovering a node shows its tooltip');
    t.check(await t.eval(`[...document.querySelectorAll('#atBody .atmap .tn text.atnum')].every((x) => +x.style.fontSize.replace('px', '') <= +x.closest('.tn').querySelector('circle, rect').getBBox().width)`), 'a number is not bigger than its node');

    await t.eval(takeAll);
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 1 of 5: Choose what Ritual offers', 'the step is not done while a choice is open');
    await t.click('#atBody .atstep.cur .rchip[data-rchoice="2"]'); // Tainted
    t.check(await t.eval(`!!document.querySelector('#atBody .atopt.on[data-k="ritual|Traveller’s Woe"]')`), 'a choice is the pick of the passive in the list under it');
    await t.eval(takeAll);
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 2 of 5: More Favours', 'the step is done and the next one opens');
    t.check(await t.eval(`document.querySelector('#atBody .atstep.done')?.dataset.step === '0'`), 'finished steps fold away');

    await t.eval(takeAll);
    await t.click('#atBody .atstep.cur .rchip[data-rchoice="0"]'); // not what the route names
    t.check(await t.eval(`!!document.querySelector('#atBody .atstep.cur .rrow .atgate')`), 'another choice is told apart from the one it names');
    await t.click('#atBody .atstep.cur .rchip[data-rchoice="1"]'); // More Favours
    t.check(await t.eval(`document.querySelector('#atBody .atroute .rhere').textContent`) === 'Step 3 of 5: Tablets', 'the right one finishes the step');

    await t.click('#atBody .atstep.cur .rtodo');
    t.check(await t.eval(`document.querySelector('#atBody .atstep.cur summary small').textContent`) === '1 of 4', 'things to do are ticked off, and counted');
    await t.snapshot('ritual-step-3', '#atBody .atroute');
  },
};
