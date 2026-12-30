// The top of the Market tab (the rates, the bands or the portfolio's overview, the pickers and the page buttons) stays while the page scrolls: on the List page it is #ptop, on the
// Portfolio page (where the pickers and the buttons sit under the overview) it is #pftop with the rates moved in, and everything goes back when the page changes.
module.exports = {
  name: 'market-sticky',
  async run(t) {
    const where = (sel) => t.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); const p = e && e.parentElement; return p ? p.id : ''; })()`);
    const sticky = (sel) => t.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && getComputedStyle(e).position === 'sticky'; })()`);
    await t.click('#tabs [data-tab="prices"]');
    await t.wait(1500);
    t.check(await sticky('#ptop'), 'the top of the List page is sticky');
    t.check((await where('#ptools')) === 'ptop' && (await where('#pnav')) === 'ptop' && (await where('#prates')) === 'ptop', 'the rates, pickers and page buttons are in it');
    t.check(await t.eval(`(() => { const k = [...document.querySelector('#ptop').children].map((e) => e.id); return k.join(',') === 'prates,pmovers,ptools,pnav'; })()`), 'in that order');

    await t.click('#pview [data-v="heat"]');
    await t.wait(400);
    t.check(await sticky('#ptop') && (await where('#pnav')) === 'ptop', 'the Heatmap page has it too');

    await t.emit('portfolio-add', 'Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 3/20\n--------\nRight click this item then left click a modifiable item to apply it.');
    await t.click('#pview [data-v="folio"]');
    await t.wait(800);
    t.check(await sticky('#pftop'), 'the Portfolio page has its own sticky top');
    t.check((await where('#prates')) === 'pftop' && (await where('#pftools')) === 'pftop', 'the rates and the overview are in it');
    t.check((await where('#ptools')) === 'pftools' && (await where('#pnav')) === 'pftools', 'the pickers and the page buttons are under the overview');
    t.check(await t.eval(`document.querySelector('#pftop').firstElementChild.id === 'prates'`), 'the rates come first, as before');

    await t.click('#pview [data-v="list"]');
    await t.wait(500);
    t.check((await where('#ptools')) === 'ptop' && (await where('#pnav')) === 'ptop' && (await where('#prates')) === 'ptop', 'back on the List page everything is in #ptop again');
    t.check(await t.eval(`[...document.querySelector('#ptop').children].map((e) => e.id).join(',') === 'prates,pmovers,ptools,pnav'`), 'in the same order');
  },
};
