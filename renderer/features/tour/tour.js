// The first-run tour: a few cards that say where things are. It shows by itself once, on a fresh install, and again from Settings → About.
import { $, $$ } from '../../lib/dom.js';
import { store } from '../../lib/store.js';
import { S } from '../../lib/state.js';

export function createTour() {
  const key = (name) => (S.hotkeys?.[name] || 'not set').replace(/Control/g, 'Ctrl');
  // asked now, before anything has been saved by this start: someone who has used the app is not shown the tour after an update
  const newHere = ['progress', 'tab', 'chars'].every((k) => !store.get(k, null));

  const Tour = {
    i: 0,
    STEPS: [
      { at: '#tabs', title: 'Welcome to PoE2 Trailguide', text: () => 'The tabs hold everything: your character, the campaign route, guides, maps, the Atlas, money making, the market and tools.' },
      { at: '#btnCompact', title: 'Compact mode', text: () => `Shrinks the overlay to your zone and next step. Hotkey: ${key('compact')}.` },
      { at: '#btnMin', title: 'Collapse to an icon', text: () => 'Puts the overlay away as a small icon. Drag it anywhere, click it to open.' },
      { at: '#btnCT', title: 'Click-through', text: () => `Lets your clicks go to the game underneath. Hotkey: ${key('clickThrough')}.` },
      { at: '#btnHide', title: 'Show and hide', text: () => `${key('toggle')} shows or hides the overlay while you play. To price an item, point at it in the game and press ${key('priceCheck')}.` },
      { at: '#tabs [data-tab="settings"]', title: 'Settings', text: () => 'Change the hotkeys, the look and the game log here. Under About you can replay this tour or report a problem.' },
    ],
    init() {
      $('#tourNext').onclick = () => this.go(this.i + 1);
      $('#tourBack').onclick = () => this.go(this.i - 1);
      $('#tourSkip').onclick = () => this.end();
      if (newHere && !store.get('tour', null)) store.set('tour', 'pending');
      if (store.get('tour', null) === 'pending') this.start();
    },
    start() { this.go(0); },
    go(i) {
      if (i >= this.STEPS.length) return this.end();
      this.i = Math.max(0, i);
      this.draw();
    },
    end() {
      store.set('tour', 'done');
      this.mark(null);
      $('#tour').classList.add('hidden');
    },
    mark(sel) {
      $$('.tour-at').forEach((e) => e.classList.remove('tour-at'));
      if (sel) $(sel)?.classList.add('tour-at');
    },
    draw() {
      const step = this.STEPS[this.i];
      $('#tourTitle').textContent = step.title;
      $('#tourText').textContent = step.text();
      $('#tourCount').textContent = `${this.i + 1} of ${this.STEPS.length}`;
      $('#tourBack').classList.toggle('hidden', this.i === 0);
      $('#tourNext').textContent = this.i === this.STEPS.length - 1 ? 'Done' : 'Next';
      $('#tour').classList.remove('hidden');
      this.mark(step.at);
    },
  };
  return Tour;
}
