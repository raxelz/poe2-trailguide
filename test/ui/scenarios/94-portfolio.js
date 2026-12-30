// The Market's portfolio: what the portfolio key sends (the item the game copied) is added, valued with the prices of the page, counted again when the
// same thing is added twice, and edited from the list.
const stack = (name, n) => `Item Class: Stackable Currency\nRarity: Currency\n${name}\n--------\nStack Size: ${n}/20\n--------\nRight click this item then left click a modifiable item to apply it.`;
const RARE = 'Item Class: Rings\nRarity: Rare\nDoom Coil\nIron Ring\n--------\nItem Level: 75\n--------\n+40 to maximum Life';
const counts = `[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.children[3].querySelector('.pfn').textContent.trim()).join(',')`; // the Count column
const fire = (sel, ev, set) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; ${set} e.dispatchEvent(new Event(${JSON.stringify(ev)}, { bubbles: true })); return 1; })()`;

module.exports = { name: 'portfolio', async run(t) { await adding(t); await inspecting(t); await graphing(t); await byNameAndLosers(t); await filtering(t); await stepping(t); await grouping(t); await inAnotherUnit(t); await foldingAndTyping(t); await placeAndHover(t); await clearing(t); } };

// the key puts items in, and the same thing again sets its count to what was copied (it does not add, and pressing the same stack again changes nothing); a count is edited
async function adding(t) {
    await t.click('#tabs [data-tab="prices"]');
    await t.wait(1500);
    await t.click('#pview [data-v="folio"]');
    await t.wait(500);
    await t.snapshot('empty', '#tab-prices');

    await t.emit('portfolio-add', stack('Divine Orb', 3));
    await t.emit('portfolio-add', stack('Chaos Orb', 14));
    await t.emit('portfolio-add', RARE);
    await t.wait(500);
    await t.snapshot('three-things', '#pfolio');

    await t.emit('portfolio-add', stack('Chaos Orb', 6)); // the same thing again: the count becomes 6, not 14 + 6
    await t.wait(300);
    t.check(await t.eval(counts) === '3,6,1', 'the same thing again should set the count to what was copied: ' + await t.eval(counts));
    await t.snapshot('counted-together', '#pfolio');

    await t.emit('portfolio-add', stack('Chaos Orb', 6)); // the very same stack pressed again: still 6
    await t.wait(300);
    t.check(await t.eval(counts) === '3,6,1', 'the same stack pressed twice should leave the count as it is');
    t.check(/already 6/.test(await t.eval(`document.querySelector('#toast').textContent`)), 'pressing the same stack twice should say it is already 6');

    await t.click('#pfolio tr[data-id]'); // the count is edited in the position's details
    await t.wait(200);
    await t.eval(fire('#pfolio .pfdet .pfq', 'change', "e.value = '5';"));
    await t.wait(300);
    t.check(await t.eval(counts) === '5,6,1', 'the new count should show in the table: ' + await t.eval(counts));
    await t.snapshot('count-changed', '#pfolio');
    await t.click('#pfolio tr[data-id]');
    await t.wait(200);

    await t.emit('portfolio-add', 'this is not an item');
    await t.wait(200);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 3, 'text that is not an item was added');

}

// a position opened, the other tabs, a removal
async function inspecting(t) {
    // press a position: its details open right under it, and pressing it again closes them
    t.check(await t.eval(`!document.querySelector('#pfolio .pfdet')`), 'no position should be open at first');
    await t.eval(`window.__other = document.querySelectorAll('#pfolio tr[data-id]')[1]; window.__img = document.querySelector('#pfolio tr[data-id] img')`);
    await t.click('#pfolio tr[data-id]');
    await t.wait(300);
    t.check(await t.eval(`document.querySelector('#pfolio tr.sel').nextElementSibling.classList.contains('pfdetrow')`), 'the details should open as the row right under the one pressed');
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]')[1] === window.__other && document.querySelector('#pfolio tr[data-id] img') === window.__img`), 'opening a position should not draw the rest again');
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfdet .pfq') && document.querySelectorAll('#pfolio tr.sel').length`) === 1, 'pressing a row should open its details and mark the row');
    await t.snapshot('position-open', '#pfolio');
    await t.click('#pfolio tr[data-id]');
    await t.wait(200);
    t.check(await t.eval(`!document.querySelector('#pfolio .pfdet')`), 'pressing the row again should close the details');

    // the other tabs: where the value is, and what was done
    await t.click('#pfolio [data-pft="alloc"]');
    await t.wait(200);
    t.check(await t.eval(`document.querySelectorAll('#pfolio .pfar').length`) > 2 && !(await t.eval(`document.querySelector('#pfolio table.pf')`)), 'the Allocation tab should list the kinds and the biggest positions');
    await t.snapshot('allocation', '#pfolio');
    await t.click('#pfolio [data-pft="act"]');
    await t.wait(200);
    const act = await t.eval(`document.querySelector('#pfolio table.act').textContent.replace(/\\s+/g, ' ')`);
    t.check(/Added/.test(act) && /Count changed/.test(act) && /Divine Orb/.test(act) && /Chaos Orb/.test(act), 'the Activity tab should list the adds and the count change: ' + act);
    await t.click('#pfolio [data-pft="pos"]');
    await t.wait(200);

    await t.click('#pfolio tr[data-id]');
    await t.wait(200);
    await t.eval(`document.querySelector('#pfolio .pfdet .pfx').click()`);
    await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === 2, 'the Remove button did not take the item out');
    await t.click('#pfolio [data-pft="act"]');
    await t.wait(200);
    t.check(/Removed/.test(await t.eval(`document.querySelector('#pfolio table.act').textContent`)), 'the removal should be in the Activity tab');
    await t.snapshot('activity', '#pfolio');
    await t.click('#pfolio [data-pft="pos"]');
    await t.wait(200);
    await t.snapshot('one-removed', '#pfolio');

    // the list is kept: after a reload it is still there
    t.check(await t.eval(`JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio.*items/.test(k))) || '[]').length`) === 2, 'the portfolio was not saved');

}

// the graph, sorting, a longer range
async function graphing(t) {
    // the graph: the value of what you hold through the last 7 days (every row carries them), or how it performed
    const col = (cell) => t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => r.children[${cell}].querySelector('b').textContent.trim())`);
    t.check(await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].filter((r) => !r.querySelector('.pfcheck')).every((r) => r.querySelector('.pfsp')) && document.querySelectorAll('#pfolio .pfsp').length > 0`), 'every priced row should have its own small graph');
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart') && document.querySelector('#pfrange').value + document.querySelector('#pfmode .on').dataset.pfm`) === '7value', 'the 7 day graph of the value should be the first thing shown');
    await t.snapshot('graph-value-7d', '#pfolio');
    // a short range comes out of the 7 days every row has: no fetching, and it names itself in the column
    await t.eval(fire('#pfrange', 'change', "e.value = '3';"));
    await t.wait(300);
    t.check(await t.eval(`document.querySelector('#pfolio th[data-sort="change"]').textContent.trim() + !!document.querySelector('#pfolio .pfchart') + !document.querySelector('#pfolio .pfwait')`) === '3 daystruetrue', 'the 3 day range should draw its graph from the 7 days and name itself in the column');
    await t.eval(fire('#pfrange', 'change', "e.value = '7';"));
    await t.wait(200);
    // the point under the pointer is told above the graph, and the line goes back to the last point when the pointer leaves
    const told = () => t.eval(`document.querySelector('#pfolio .pfrd span').textContent`);
    const last = await told();
    await t.eval(`document.querySelector('#pfolio .pfh').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))`);
    const first = await told();
    t.check(first !== last && first === await t.eval(`document.querySelector('#pfolio .pfh').dataset.tip`), 'pointing at the first point of the graph should tell its day and value: ' + first);
    t.check(await t.eval(`(() => { const x = document.querySelector('#pfolio .pftip'); return !!x && !x.hidden && x.textContent.startsWith(document.querySelector('#pfolio .pfh').dataset.tip) && x.offsetWidth > 0; })()`), 'a box with the value should show over the point under the pointer');
    await t.eval(`document.querySelector('#pfolio .pfh').dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))`);
    t.check(await t.eval(`document.querySelector('#pfolio .pftip').hidden`), 'the box should go when the pointer leaves');
    t.check(await told() === last, 'the line above the graph should go back to the last point when the pointer leaves');
    t.check(await t.eval(`document.querySelectorAll('#pfolio .pfchart text').length`) >= 6, 'the scale should be on both sides of the graph');
    await t.click('#pfmode [data-pfm="perf"]');
    await t.wait(200);
    t.check(await t.eval(`!!document.querySelector('#pfolio .pfchart .pz') && document.querySelector('#pfmode .on').dataset.pfm`) === 'perf', 'Performance should draw the graph as % from the start, with a zero line');
    await t.snapshot('graph-performance-7d', '#pfolio');

    // sorting: a column once, the same column again for the other way
    const names = () => col(0);
    await t.eval(`window.__graph = document.querySelector('#pfolio .pfgraph')`);
    await t.click('#pfolio th[data-sort="name"]');
    t.check(await t.eval(`document.querySelector('#pfolio .pfgraph') === window.__graph`), 'sorting should only draw the table again, not the graph');
    const asc = await names();
    t.check(JSON.stringify(asc) === JSON.stringify([...asc].sort((a, b) => a.localeCompare(b))), 'Item should sort A to Z at the first press: ' + asc);
    await t.click('#pfolio th[data-sort="name"]');
    const desc = await names();
    t.check(JSON.stringify(desc) === JSON.stringify([...asc].reverse()), 'a second press should sort Z to A: ' + desc);
    await t.snapshot('sorted-by-name-down', '#pfolio');
    await t.click('#pfolio th[data-sort="qty"]');
    const qty = (await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id]')].map((r) => +r.children[3].querySelector('.pfn').textContent.replace(/,/g, ''))`));
    t.check(qty.every((x, i) => i === 0 || qty[i - 1] >= x), 'Count should start with the most: ' + qty);
    t.check(await t.eval(`window.__peers.Prices.folioPref.sort.key`) === 'qty', 'the sort should be remembered');

    // a longer range needs each item's own history (only the exchange has one): asked for, shown, and kept
    await t.eval(`(async () => {
      const base = await window.api.ninja('/stash/current/item/overview'); // the stub answers every list with the same one
      const DAY = 864e5, now = Date.now();
      const pairs = [{ id: 'divine', history: Array.from({ length: 20 }, (_, i) => ({ timestamp: new Date(now - (19 - i) * DAY).toISOString(), rate: 0.03648 * (0.8 + 0.2 * i / 19), volumePrimaryValue: 1000 })) }];
      window.__answer('ninja', (rel) => (rel.includes('/details') ? { ok: true, at: now, data: { pairs } } : rel === '/leagues' ? { ok: true, data: [{ id: 'Test League', name: 'Test League' }] } : base));
    })()`);
    await t.click('#pfolio th[data-sort="value"]');
    await t.click('#pfmode [data-pfm="value"]');
    await t.eval(fire('#pfrange', 'change', "e.value = '14';"));
    await t.wait(1200);
    const long = await t.eval(`({ graph: !!document.querySelector('#pfolio .pfchart'), waiting: !!document.querySelector('#pfolio .pfwait'), range: document.querySelector('#pfrange').value, head: document.querySelector('#pfolio th[data-sort="change"]').textContent.trim(), saved: localStorage.getItem(Object.keys(localStorage).find((k) => /portfolio.range/.test(k))) })`);
    t.check(long.graph && !long.waiting && long.range === '14' && long.head === '14 days' && long.saved === '"14"', 'the 14 day range should show its graph, name itself in the column and be kept: ' + JSON.stringify(long));
    await t.snapshot('range-14-days', '#pfolio');
}

// the bar for adding by name, and the tab of what lost value
async function byNameAndLosers(t) {
    const submit = (name, n) => t.eval(`(() => { if (!document.querySelector('#pfmodal')) document.querySelector('#pfadd').click(); document.querySelector('#pfmname').value = ${JSON.stringify(name)}; document.querySelector('#pfmnum').value = ${JSON.stringify(String(n))}; document.querySelector('#pfmform').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); return 1; })()`);
    await t.click('#pfolio [data-pft="pos"]');
    const before = await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`);
    await t.eval(`window.__peers.Prices.pool()[0].name`);
    const name = await t.eval(`window.__peers.Prices.pool().find((r) => !window.__peers.Prices.folio.some((e) => e.name === r.name)).name`);
    await submit(name, 2);
    await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`) === before + 1, 'adding by name should put the item in: ' + name);
    await submit(name, 3);
    await t.wait(300);
    t.check(await t.eval(`window.__peers.Prices.folio.find((e) => e.name === ${JSON.stringify(name)}).qty`) === 5, 'adding the same name again should add to its count, not be taken for the same stack');
    t.check(await t.eval(`!document.querySelector('#pfmodal')`), 'the window for adding should close after an add');
    await submit('there is no such item', 1);
    t.check(/No item called/.test(await t.eval(`document.querySelector('#toast').textContent`)), 'a name that has no price should say so');
    t.check(await t.eval(`document.querySelector('#pfmname').value`) === 'there is no such item', 'the window should stay open with what was typed when it was not added');
    t.check(await t.eval(`document.querySelectorAll('#pfnames option').length`) > 0, 'the names that can be typed should be offered');
    await t.eval(`document.querySelector('#pfmodal [data-x]').click(); 0`);
    t.check(await t.eval(`!document.querySelector('#pfmodal')`), 'the cross should close the window');
    // pasting an item copied in the game
    await t.eval(`document.querySelector('#pfadd').click(); document.querySelector('#pfmtext').value = 'Item Class: Stackable Currency\\nRarity: Currency\\n' + window.__peers.Prices.pool()[1].name + '\\n--------\\nStack Size: 4/20\\n'; document.querySelector('#pfmpaste').click(); 0`);
    t.check(await t.eval(`!document.querySelector('#pfmodal')`) && await t.eval(`window.__peers.Prices.folio.some((e) => e.name === window.__peers.Prices.pool()[1].name)`), 'a pasted item should be added, and the window close');

    await t.eval(`window.__peers.Prices.pool().forEach((r) => { r.sparkRaw = [0, -2, -4, -6, -8, -10, -12]; r.spark = r.sparkRaw; r.chRaw = r.ch = -12; })`); // everything fell this week
    await t.eval(fire('#pfrange', 'change', "e.value = '7';"));
    await t.click('#pfolio [data-pft="loss"]');
    await t.wait(300);
    const loss = await t.eval(`({ sum: !!document.querySelector('#pfolio .pfsum'), rows: document.querySelectorAll('#pfolio table.pf tbody tr').length, pos: document.querySelectorAll('#pfolio tr[data-id]').length, lid: document.querySelectorAll('#pfolio tr[data-lid]').length, on: document.querySelector('#pfolio .pftabs .on').dataset.pft })`);
    t.check(loss.sum && loss.on === 'loss' && loss.pos > 0 && loss.lid === 0, 'the Losers tab should say what lost value and have the rows of the Positions table: ' + JSON.stringify(loss));
    t.check(await t.eval(`document.querySelectorAll('#pfolio th[data-lsort]').length`) === 6, 'the columns of the Losers tab should be sortable');
    await t.click('#pfolio th[data-lsort="name"]');
    await t.wait(200);
    t.check(await t.eval(`window.__peers.Prices.folioPref.lsort.key + document.querySelector('#pfolio th[data-lsort=name]').textContent`) === 'nameItem ▲', 'pressing a column should sort by it: ' + await t.eval(`window.__peers.Prices.folioPref.lsort.key + document.querySelector('#pfolio th[data-lsort=name]').textContent`));
    // a row opens its details, as in the Positions
    await t.click('#pfolio tr[data-id]'); await t.wait(200);
    t.check(await t.eval(`!!document.querySelector('#pfolio tr.pfdetrow td[colspan="7"] .pfdet')`), 'a position of the Losers tab should open its details when pressed');
    await t.snapshot('losers', '#pfolio');
    // the Gainers: the same table, of what rose
    await t.eval(`window.__peers.Prices.pool().forEach((r) => { r.sparkRaw = [0, 2, 4, 6, 8, 10, 12]; r.spark = r.sparkRaw; r.chRaw = r.ch = 12; })`);
    await t.click('#pfolio [data-pft="gain"]'); await t.wait(300);
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length > 0 && !!document.querySelector('#pfolio th[data-lsort="gained"]') && /gained value/.test(document.querySelector('#pfolio .pfsum').textContent)`), 'the Gainers tab should show what rose, in the same table');
    await t.click('#pfolio th[data-lsort="name"]'); await t.wait(200);
    t.check(await t.eval(`window.__peers.Prices.folioPref.gsort.key`) === 'name', 'the Gainers tab sorts on its own');
    await t.snapshot('gainers', '#pfolio');
}

// the filter: typing narrows the positions, keeps the caret in the box, and clearing it brings everything back
async function filtering(t) {
    await t.click('#pfolio [data-pft="pos"]');
    const rows = () => t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`);
    const all = await rows();
    const type = (text) => t.eval(`(() => { const q = document.querySelector('#pfname'); q.focus(); q.value = ${JSON.stringify(text)}; q.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
    const first = (await t.eval(`document.querySelector('#pfolio tr[data-id] b').textContent`)).toLowerCase();
    await type(first);
    t.check(await rows() >= 1 && await rows() < all && await t.eval(`document.activeElement.id === 'pfname' && document.querySelector('#pfname').value === ${JSON.stringify(first)}`), 'typing in the filter should narrow the positions and keep the box focused: ' + await rows() + ' ' + await t.eval(`document.activeElement.id + '/' + (document.querySelector('#pfname') && document.querySelector('#pfname').value) + '/' + [...document.querySelectorAll('#pfolio tr[data-id] b')].map((b) => b.textContent)`));
    await type('no such thing');
    t.check(await rows() === 0 && /No position matches/.test(await t.eval(`document.querySelector('#pfolio table.pf').textContent`)), 'a filter that matches nothing should say so');
    await t.click('#pfolio [data-pft="loss"]');
    t.check(await t.eval(`document.querySelector('#pfname').value`) === 'no such thing', 'the filter should stay when the tab changes');
    await type('');
    await t.click('#pfolio [data-pft="pos"]');
    t.check(await rows() === all, 'clearing the filter should bring every position back');
}

// the arrows in the Count column and the cross: one more, one fewer, ten with Shift, zero takes the row out
async function stepping(t) {
    await t.click('#pfolio [data-pft="pos"]');
    await t.eval(`window.__peers.Prices.folioPref.q = ''; window.__peers.Prices.drawFolio(); 0`);
    const press = (n, step, shift) => t.eval(`(() => { const b = document.querySelectorAll('#pfolio tr[data-id]')[${n}].querySelector('[data-step="${step}"]'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: ${!!shift} })); return 1; })()`);
    const qty = (n) => t.eval(`+document.querySelectorAll('#pfolio tr[data-id]')[${n}].querySelector('.pfn').textContent.replace(/,/g, '')`);
    const rows = () => t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`);
    const before = await qty(0), n0 = await rows();
    await press(0, 1);
    t.check(await qty(0) === before + 1, 'the arrow up should add one to the count');
    await press(0, 1, true);
    t.check(await qty(0) === before + 11, 'Shift and the arrow up should add ten');
    await press(0, -1);
    t.check(await qty(0) === before + 10, 'the arrow down should take one off');
    // down to zero takes the row out
    const target = n0 - 1, name = await t.eval(`document.querySelectorAll('#pfolio tr[data-id]')[${target}].querySelector('b').textContent`), q = await qty(target);
    for (let i = 0; i < q; i++) await press(target, -1);
    t.check(await rows() === n0 - 1 && !(await t.eval(`[...document.querySelectorAll('#pfolio tr[data-id] b')].some((b) => b.textContent === ${JSON.stringify(name)})`)), 'counting down to zero should take the row out: ' + name);
    // the cross takes a row out at once, and says so in the activity
    const second = await t.eval(`document.querySelectorAll('#pfolio tr[data-id]')[0].querySelector('b').textContent`);
    await t.eval(`document.querySelectorAll('#pfolio tr[data-id]')[0].querySelector('[data-rm]').click()`);
    t.check(await rows() === n0 - 2, 'the cross should take the row out');
    t.check(await t.eval(`window.__peers.Prices.flog.filter((e) => e.kind === 'remove').map((e) => e.name).includes(${JSON.stringify(second)})`), 'a removal should be in the activity');
}

// the kinds: a coloured tag under every name, and By kind puts the rows under a header for each kind (and back)
async function grouping(t) {
    await t.click('#pfolio [data-pft="pos"]');
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr[data-id] i.kd').length > 0 && !document.querySelector('#pfolio tr.pfgh')`), 'each position should have its kind as a tag, and there should be no headers when it is not grouped');
    await t.click('#pfolio [data-pfg="kind"]');
    t.check(await t.eval(`document.querySelectorAll('#pfolio tr.pfgh').length > 0 && document.querySelector('#pfgroup').classList.contains('on')`), 'By kind should put a header over each kind');
    await t.snapshot('grouped-by-kind', '#pfolio');
    await t.click('#pfolio [data-pfg="none"]');
    t.check(await t.eval(`!document.querySelector('#pfolio tr.pfgh')`), 'Ungrouped should take the headers away');
}

// shown in the Exalted Orb: the Exalted Orb itself is worth exactly 1 and did not change, whatever it did against the Divine
async function inAnotherUnit(t) {
    const P = 'window.__peers.Prices';
    const has = await t.eval(`!!${P}.rateOf('exalted') && !!${P}.pool().find((r) => r.id === 'exalted')`);
    t.check(has, 'the stand-in prices should have an Exalted Orb and its rate'); if (!has) return;
    await t.eval(`${P}.pool().find((r) => r.id === 'exalted').sparkRaw = [0, -3, -6, -9, -12, -15, -17]; ${P}.folio.some((e) => e.name === 'Exalted Orb') || ${P}.folioByName('Exalted Orb', 5); ${P}.unitId = 'exalted'; ${P}.drawFolio(); 0`);
    await t.click('#pfolio [data-pft="pos"]'); await t.wait(300);
    const ex = await t.eval(`(() => { const l = ${P}._fview.shown.lines.find((x) => x.entry.name === 'Exalted Orb'); return { each: ${P}.val(l.row.v), pct: l.change ? Math.abs(l.change.pct) : null }; })()`);
    t.check(Math.abs(ex.each - 1) < 1e-9 && ex.pct !== null && ex.pct < 1e-9, 'the unit itself should be worth exactly 1 and flat: ' + JSON.stringify(ex));
    await t.eval(`${P}.unitId = ''; ${P}.drawFolio(); 0`);
}

// fold the overview, the currency on hand and a kind away and open them again; press a count and type a new one in its row
async function foldingAndTyping(t) {
    const P = 'window.__peers.Prices';
    await t.click('#pfolio [data-pft="pos"]'); await t.wait(200);
    const has = (sel) => t.eval(`!!document.querySelector('#pfolio ${sel}')`);
    await t.click('#pfolio [data-fold="overview"]');
    t.check(!(await has('.pfstats')) && await has('.pfsec[data-fold="overview"]'), 'pressing Net worth should fold the overview away');
    t.check(await t.eval(`${P}.folioPref.fold.overview === 1`), 'the fold should be remembered');
    await t.click('#pfolio [data-fold="overview"]');
    t.check(await has('.pfstats'), 'pressing it again should open the overview');
    if (await has('.pfsec[data-fold="cash"]')) {
        await t.click('#pfolio .pfsec[data-fold="cash"]');
        t.check(!(await has('.pfcr')), 'the currency on hand should fold to its header');
        await t.click('#pfolio .pfsec[data-fold="cash"]');
    }
    await t.click('#pfolio [data-pfg="kind"]');
    const rows = () => t.eval(`document.querySelectorAll('#pfolio tr[data-id]').length`);
    const all = await rows();
    await t.click('#pfolio tr.pfgh');
    t.check(await rows() < all && await has('tr.pfgh'), 'pressing a kind header should fold its rows away: ' + all + ' -> ' + await rows());
    await t.click('#pfolio tr.pfgh');
    t.check(await rows() === all, 'and open them again');
    await t.click('#pfolio [data-pfg="none"]');
    // a count typed in its row
    const first = await t.eval(`document.querySelector('#pfolio tr[data-id]').dataset.id`), before = await t.eval(`${P}.folio.find((e) => e.id === ${JSON.stringify(first)}).qty`);
    await t.click('#pfolio tr[data-id] .pfn');
    t.check(await t.eval(`document.activeElement && document.activeElement.classList.contains('pfqi')`) && !(await has('.pfdetrow')), 'pressing the count should put an input there (and not open the row)');
    const type = (v) => t.eval(`(() => { const i = document.querySelector('#pfolio input.pfqi'); i.value = ${JSON.stringify(String(v))}; i.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
    await type(before + 7);
    t.check(await t.eval(`${P}.folio.find((e) => e.id === ${JSON.stringify(first)}).qty`) === before + 7 && !(await has('input.pfqi')), 'typing a count should set it and go back to the number');
    await t.click('#pfolio tr[data-id] .pfn');
    await t.eval(`document.querySelector('#pfolio input.pfqi').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    t.check(!(await has('input.pfqi')) && await t.eval(`${P}.folio.find((e) => e.id === ${JSON.stringify(first)}).qty`) === before + 7, 'Escape should leave the count as it was');
}

// the pickers and the row of pages sit over the table while the portfolio is on show and go back to the top when it is left; a priced row shows the Market's hover card
// everything out at once: the button asks first, and a "no" leaves the portfolio as it was
async function clearing(t) {
    await t.click('#pview [data-v="folio"]'); await t.wait(500);
    await t.click('#pfolio [data-pft="pos"]'); await t.wait(300);
    const count = () => t.eval(`window.__peers.Prices.folio.length`);
    const n = await count();
    t.check(n > 0 && await t.eval(`!!document.querySelector('#pfolio #pfclear')`), 'the positions page should have a button to remove everything');
    await t.eval(`window.__asked = []; window.confirm = (m) => { window.__asked.push(m); return false; }; 0`);
    await t.click('#pfclear'); await t.wait(200);
    t.check(await count() === n && (await t.eval(`window.__asked.length`)) === 1 && /Remove all/.test(await t.eval(`window.__asked[0]`)), 'saying no should leave everything in, after one warning');
    await t.eval(`window.confirm = () => true; 0`);
    await t.click('#pfclear'); await t.wait(400);
    t.check(await count() === 0 && await t.eval(`!!document.querySelector('#pfolio .pfempty')`), 'saying yes should empty the portfolio');
}

async function placeAndHover(t) {
    await t.click('#pfolio [data-pft="pos"]'); await t.wait(300);
    const inside = (sel) => t.eval(`!!document.querySelector('#pfolio #pftools ${sel}')`);
    t.check(await inside('#league') && await inside('#punit') && await inside('#pview'), 'the pickers and the pages should sit in the portfolio, over the table');
    t.check(await t.eval(`document.querySelector('#pftop').nextElementSibling.classList.contains('pftabs')`), 'the tabs come right after the sticky top (the rates, the overview, the pickers and the pages)');
    t.check(await t.eval(`document.querySelector('#pfolio').firstElementChild.id === 'pftop' && !!document.querySelector('#pftop > .pfov') && document.querySelector('#pftop > #pftools')`), 'the sticky top should be the first thing in the portfolio, with the overview and then the pickers in it');
    t.check(await t.eval(`!document.querySelector('#prates').classList.contains('hidden') && !!document.querySelector('#prates').firstChild`), 'the rates should show on the portfolio page too, as on the list');
    t.check(await t.eval(`document.querySelector('#pmovers').classList.contains('hidden') && document.querySelector('.pchint').classList.contains('hidden')`), 'the season bands (and the price check line) belong to the list, the heatmap and the flips, not the portfolio');
    await t.eval(`document.querySelector('#pfolio tr[data-tip]').dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 60, clientY: 60 }))`);
    await t.wait(700);
    t.check(await t.eval(`!document.querySelector('#itip').classList.contains('hidden') && /<b>/.test(document.querySelector('#itip').innerHTML)`), 'a priced row should show the hover card of the list');
    await t.eval(`document.querySelector('#tab-prices').dispatchEvent(new MouseEvent('mouseleave'))`);
    const spot = () => t.eval(`[...document.querySelectorAll('#prates, #ptools, #pnav')].map((e) => { const r = e.getBoundingClientRect(); return [e.id, Math.round(r.left), Math.round(r.width), Math.round(r.top)].join(':'); }).join(' ')`);
    const inPortfolio = await spot();
    await t.eval(`window.__pfrow = document.querySelector('#pfolio tr[data-id]')`);
    await t.click('#pview [data-v="list"]'); await t.wait(500);
    t.check(await spot() === inPortfolio, 'the rates, the pickers and the page buttons should not move when going between the portfolio and the list: ' + inPortfolio + ' / ' + await spot());
    t.check(await t.eval(`document.querySelector('#pmovers').nextElementSibling.id === 'ptools' && document.querySelector('#ptools').nextElementSibling.id === 'pnav' && document.querySelector('#prates').parentNode.id === 'ptop'`), 'leaving the portfolio should put the pickers and then the pages back under the bands, and the rates back in the top');
    await t.click('#pview [data-v="folio"]'); await t.wait(500);
    t.check(await t.eval(`document.querySelector('#pfolio tr[data-id]') === window.__pfrow`), 'opening the portfolio again, with nothing changed, should not draw it again');
    t.check(await t.eval(`!!document.querySelector('#pfolio #pftools #league')`), 'and the pickers should be back in it');
}
