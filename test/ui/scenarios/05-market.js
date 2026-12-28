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
    // how far back the change and the chart look: the header, the cell and the chart follow the box (1 to 7 days), and 7 is the whole week
    await t.eval(fire('#pdays', 'change', "e.value = '3';"));
    await t.wait(400);
    const w = await t.eval("(() => ({ th: document.querySelector('#pthd').textContent, cell: (document.querySelector('#ptable td.ch small') || {}).textContent, pts: (document.querySelector('#ptable .rowchart polyline') || { getAttribute: () => '' }).getAttribute('points').split(' ').length }))()");
    t.check(w.th === 'Last 3 days' && w.cell === 'in 3 days' && w.pts === 4, 'the Market should look back 3 days: ' + JSON.stringify(w));
    await t.snapshot('three-days', '#tab-prices', TOP);
    await t.eval(fire('#pdays', 'change', "e.value = '7';"));
    // longer than poe.ninja's week: from the prices the app has written down. With only today's saved, 30 days is the week; with a month saved it is the month.
    const hist = (days) => t.eval(`(() => { const P = window.__peers.Prices, h = P.histOf(), r = P.filtered()[0], today = Math.floor(Date.now() / 864e5); const key = r.id + '|' + r.name; let i = h.k.indexOf(key); if (i < 0) { i = h.k.length; h.k.push(key); } h.d = {}; for (let d = 0; d <= ${days}; d++) h.d[today - d] = { [i]: r.v / (1 + (${days} - d) / 10) }; return r.name; })()`);
    await t.eval(fire("#punit", "change", "e.value = window.__peers.Prices.primaryId;"));
    await t.eval(fire('#psort', 'change', "e.value = 'price';")); // (the dearest first, so the row seeded below stays on top)
    await t.eval(fire('#pdays', 'change', "e.value = '30';"));
    await t.wait(300);
    const wk = await t.eval("document.querySelector('#ptable td.ch small').textContent");
    t.check(wk === 'in 7 days', 'with no saved history 30 days should fall back to the week: ' + wk);
    await hist(20);
    await t.eval("window.__peers.Prices.draw()");
    await t.wait(300);
    const mo = await t.eval("(() => { const td = document.querySelector('#ptable td.ch'); return { cell: td.querySelector('small').textContent, th: document.querySelector('#pthd').textContent, title: td.title }; })()");
    t.check(mo.cell === 'in 20 days' && mo.th === 'Last 30 days' && /20 days of this one/.test(mo.title), 'with 20 days saved the row should say so: ' + JSON.stringify(mo));
    await t.eval("window.__peers.Prices.histOf().d = {}; window.__peers.Prices.draw()");
    await t.eval(fire('#pdays', 'change', "e.value = '7';"));
  },
};
