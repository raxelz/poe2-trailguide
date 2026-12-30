// Mapping tab, By map: a click on a heading sorts the list by it, a second click turns it around, the choice is kept, and the Liked / Disliked lists have no clickable headings.
module.exports = {
  name: 'mapping-sort',
  async run(t) {
    await t.fresh();
    const at = Date.parse('2026-12-25T12:00:00Z');
    const run = (id, name, mins, deaths, i, result) => ({ id, name, level: 70, xp: 0, ups: 0, upTo: 0, spent: mins * 60000, deaths, done: !!result, result: result || '', at: at + i * 3600000, ex: false });
    const hist = [run('MapBog', 'Bog', 12, 2, 0, 'win'), run('MapBog', 'Bog', 14, 0, 1, 'fail'), run('MapCrypt', 'Crypt', 6, 0, 2), run('MapArid', 'Arid Plains', 20, 1, 3), run('MapArid', 'Arid Plains', 22, 0, 4), run('MapArid', 'Arid Plains', 18, 0, 5)];
    await t.eval(`(() => {
      MapRun.hist = ${JSON.stringify(hist)};
      localStorage.setItem('mapRange', '"all"'); localStorage.setItem('mhView', '"map"'); localStorage.removeItem('mhSort'); MapRun.sort = null;
    })()`);
    await t.click('#tabs [data-tab="mapping"]');
    await t.eval('MapRun.draw()');
    const order = () => t.eval(`[...document.querySelectorAll('#tmMaps .mhby li:not(.hd) .mn')].map((e) => e.textContent.replace(/[^A-Za-z ]/g, '').trim()).join(', ')`);
    const arrow = () => t.eval(`[...document.querySelectorAll('#tmMaps .mhby li.hd .srt')].map((e) => e.parentElement.textContent.trim()).join(' | ')`);
    t.check((await order()) === 'Arid Plains, Bog, Crypt', 'no choice: most runs first, then by name: ' + await order());
    t.check((await arrow()) === '', 'no choice: no arrow');

    await t.click('#tmMaps [data-mhsort="name"]');
    t.check((await order()) === 'Arid Plains, Bog, Crypt', 'Map: A to Z: ' + await order());
    await t.click('#tmMaps [data-mhsort="name"]');
    t.check((await order()) === 'Crypt, Bog, Arid Plains', 'Map again: Z to A: ' + await order());
    t.check(/Map.?▼/.test(await arrow()), 'the arrow says which way: ' + await arrow());

    await t.click('#tmMaps [data-mhsort="avg"]');
    t.check((await order()) === 'Crypt, Bog, Arid Plains', 'average time: fastest first: ' + await order());
    await t.click('#tmMaps [data-mhsort="avg"]');
    t.check((await order()) === 'Arid Plains, Bog, Crypt', 'average time again: slowest first: ' + await order());

    await t.click('#tmMaps [data-mhsort="deadAll"]');
    t.check((await order()).startsWith('Bog') || (await order()).startsWith('Arid'), 'deaths in total: the ones with most deaths first (Bog and Arid Plains have 2 and 1): ' + await order());
    t.check((await order()) === 'Bog, Arid Plains, Crypt', 'deaths in total: most first: ' + await order());

    await t.click('#tmMaps [data-mhsort="win"]');
    t.check((await order()).endsWith('Crypt') || (await order()).endsWith('Arid Plains'), 'success: the maps marked come first, the others last: ' + await order());
    t.check((await t.eval(`JSON.parse(localStorage.getItem('mhSort')).k`)) === 'win', 'the choice is kept');
    await t.snapshot('sorted-by-success', '#tmMaps .mhby');

    await t.eval(`localStorage.setItem('mhView', '"rated"'); MapRun.draw()`);
    t.check(!(await t.eval(`!!document.querySelector('#tmMaps [data-mhsort]')`)), 'in the Liked and Disliked lists the headings are not clickable');
  },
};
