// The on-screen layer's own page (hud.html): the widgets where the layout puts them, saying what the snapshot says, and arranging them (drag, wheel, switches, Done).
module.exports = {
  name: 'hud-layer',
  page: 'hud.html',
  async run(t) {
    const layout = { clock: { on: true, x: 0.1, y: 0.1, s: 1 }, map: { on: true, x: 0.1, y: 0.2, s: 1 }, stats: { on: true, x: 0.1, y: 0.3, s: 1 }, trial: { on: false, x: 0.1, y: 0.4, s: 1 } };
    const snap = { at: await t.page('Date.now()'), map: { name: 'Cenotes', tier: 'Tier 15', xp: { pct: 90, cls: 'warn' }, ms: 754000, running: true, pace: 'late', deaths: 1, dep: { ms: 72000, n: 2, in: true }, done: false, result: '' },
      stats: { n: 5, avg: 552000, dead: 0.4 }, trial: { title: 'Trial of the Sekhemas', state: 'Trial ongoing', keys: [{ kind: 'Gold', n: 2 }], crystals: 0 } };
    await t.emit('hud-layout', layout);
    await t.emit('hud-state', snap);
    await t.wait(700);
    const widget = (id) => t.page(`(() => { const e = document.querySelector('.hw[data-id="${id}"]'); return JSON.stringify({ text: e.textContent, shown: getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).display !== 'none', left: e.style.left, top: e.style.top, scale: e.style.transform }); })()`).then(JSON.parse);
    let c = await widget('clock');
    t.check(c.shown && /⏱ 12:34/.test(c.text) && /💀 1/.test(c.text) && /Depths 1:12 ×2/.test(c.text), 'the clock says the map\'s time, the deaths and the Depths time: ' + c.text);
    t.check(c.left === '10vw' && c.top === '10vh', 'and sits where the layout puts it: ' + c.left + ' ' + c.top);
    t.check(/Cenotes.*T15.*XP 90%/.test((await widget('map')).text), 'the map widget says the name, tier and XP');
    t.check(/5 maps/.test((await widget('stats')).text), 'the stats widget says today\'s maps');
    t.check(!(await widget('trial')).shown, 'a widget that is switched off is not drawn while you play');
    await t.snapshot('playing', '#field');

    // nothing to say: the map widgets go away (and the layer is see-through again)
    await t.emit('hud-state', { ...snap, map: null });
    await t.wait(700);
    t.check(!(await widget('clock')).shown && !(await widget('map')).shown && (await widget('stats')).shown, 'out of a map only today\'s maps stay');

    // arranging: every widget shows (a sample where there is nothing), with the bar
    await t.emit('hud-edit', true);
    await t.wait(300);
    t.check(await t.page(`!document.getElementById('bar').classList.contains('hidden') && document.body.classList.contains('edit')`), 'the bar is there and the layer is in edit mode');
    t.check((await widget('clock')).shown && (await widget('trial')).shown, 'every widget shows while arranging');
    t.check(/⏱/.test((await widget('clock')).text), 'one with nothing to say shows a sample');
    await t.snapshot('arranging', '#field');

    // a drag moves it by that share of the screen and saves; the wheel resizes; a switch turns it off
    const call = (name) => t.page(`JSON.stringify(window.__calls.filter((c) => c[0] === '${name}').pop() || null)`).then(JSON.parse);
    await t.page(`(() => { const e = document.querySelector('.hw[data-id="stats"]'), f = document.getElementById('field'), w = innerWidth, h = innerHeight;
      const ev = (type, x, y) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true });
      e.dispatchEvent(ev('pointerdown', 50, 50)); f.dispatchEvent(ev('pointermove', 50 + w * 0.2, 50 + h * 0.1)); f.dispatchEvent(ev('pointerup', 50 + w * 0.2, 50 + h * 0.1)); })()`);
    await t.wait(200);
    let saved = await call('hudSave');
    t.check(saved && Math.abs(saved[1].stats.x - 0.3) < 0.01 && Math.abs(saved[1].stats.y - 0.4) < 0.01, 'dragging saves the new place: ' + JSON.stringify(saved && saved[1].stats));
    t.check(saved[1].clock.x === 0.1, 'and leaves the others where they were');
    await t.page(`document.querySelector('.hw[data-id="map"]').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }))`);
    await t.wait(500);
    saved = await call('hudSave');
    t.check(saved && saved[1].map.s === 1.1, 'the wheel makes it bigger by a step and saves: ' + JSON.stringify(saved && saved[1].map));
    await t.page(`(() => { const c = document.querySelector('#bar input[data-w="trial"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await t.wait(200);
    saved = await call('hudSave');
    t.check(saved && saved[1].trial.on === true, 'a switch in the bar turns a widget on');

    // the plate behind the widgets: none to begin with; main can set it, and the bar's slider asks main
    t.check(await t.page(`getComputedStyle(document.querySelector('.hw[data-id="stats"]')).backgroundColor === 'rgba(14, 11, 8, 0)' || getComputedStyle(document.querySelector('.hw[data-id="stats"]')).backgroundColor === 'rgba(0, 0, 0, 0)'`), 'there is no plate behind a widget to begin with');
    await t.emit('hud-opacity', 0.5);
    t.check(await t.page(`getComputedStyle(document.querySelector('.hw[data-id="stats"]')).backgroundColor`) === 'rgba(14, 11, 8, 0.5)', 'a plate of one half draws one');
    await t.page(`(() => { const p = document.getElementById('plate'); p.value = '0.2'; p.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await t.wait(400);
    t.check((await call('hudOpacity'))?.[1] === 0.2, 'the bar slider asks main for the new plate');

    // Done and Escape leave it, through main
    await t.click('#done');
    t.check((await call('hudEdit'))?.[1] === false, 'Done asks main to stop arranging');
    await t.page(`window.__calls.length = 0; 0`);
    await t.page(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 0`);
    t.check((await call('hudEdit'))?.[1] === false, 'so does Escape');
    await t.emit('hud-edit', false);
    await t.wait(200);
    t.check(await t.page(`document.getElementById('bar').classList.contains('hidden') && !document.body.classList.contains('edit')`), 'and the layer plays on, bar gone');
  },
};
