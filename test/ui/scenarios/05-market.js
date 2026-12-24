// the Market tab (poe.ninja prices): the controls and the top of the list, searching, sorting and changing the unit
const TOP = { keep: [{ sel: '#ptable tbody tr', n: 30 }] };
const fire = (sel, ev, set) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; ${set} e.dispatchEvent(new Event(${JSON.stringify(ev)}, { bubbles: true })); return 1; })()`;

module.exports = {
  name: 'market',
  async run(t) {
    await t.click('#tabs [data-tab="prices"]');
    await t.wait(1500);
    await t.snapshot('top', '#tab-prices', TOP);
    await t.eval(fire('#psearch', 'input', "e.value = 'divine';"));
    await t.wait(700);
    await t.snapshot('search-divine', '#tab-prices', TOP);
    await t.eval(fire('#psearch', 'input', "e.value = '';"));
    await t.eval(fire('#punit', 'change', 'if (e.options.length > 1) e.value = e.options[1].value;'));
    await t.wait(500);
    await t.snapshot('other-unit', '#tab-prices', TOP);
    await t.eval(fire('#psort', 'change', 'if (e.options.length > 1) e.value = e.options[e.options.length - 1].value;'));
    await t.wait(400);
    await t.snapshot('sorted', '#tab-prices', TOP);
  },
};
