// The game setup checklist (settings to change before you start).
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (peers) are now handed in.
import { $, toast } from '../../lib/dom.js';
import { store } from '../../lib/store.js';

export function createSetup({ api, peers }) {
// ── game setup checklist ──────────────────────────────────────────────────
// A few game settings worth changing. It shows on the Campaign tab during Act I, until skipped, and is always on the
// Guides tab, under Tips. They are settings of the game, so the ticks are shared by all characters.
const Setup = {
  ITEMS: [
    { id: 'lifebar', what: 'Show the small life bar above you and enemies', path: ['Options', 'UI', 'Gameplay'], then: 'Turn on the mini life bar for you and for enemies.' },
    { id: 'shake', what: 'Turn off screen shake', path: ['Options', 'Game', 'Feedback'], then: 'Untick Screen Shake.' },
    { id: 'cursor', what: 'Make your cursor bigger and brighter', path: ['Options', 'UI', 'Mouse'], then: 'Pick a bright colour and a bigger size.' },
    { id: 'filter', what: 'Add a loot filter so good drops stand out', first: 'Make one on <a href="#">filterblade.xyz ↗</a> and save it to Path of Exile 2. Then in the game:', path: ['Options', 'Game', 'Guidance'], then: 'Choose the filter you saved.' },
  ],
  PLACES: { campaign: '#setupCard', tips: '#setupTips' },
  state: store.get('setup', {}), // { ticked: { id: true }, closed, folded: { campaign, tips } }
  // on the Campaign tab you can fold it by its title; under Tips it has a tab of its own and is always open
  folded(place) { return place === 'campaign' && !!this.state.folded?.campaign; },
  init() {
    for (const [place, sel] of Object.entries(this.PLACES)) {
      const el = $(sel);
      el.onchange = (e) => this.save({ ticked: { ...this.state.ticked, [e.target.dataset.id]: e.target.checked } });
      el.onclick = (e) => {
        if (e.target.closest('a')) { e.preventDefault(); api.open('https://www.filterblade.xyz'); return; }
        const act = e.target.closest('button')?.dataset.act;
        if (act === 'fold') this.save({ folded: { ...this.state.folded, [place]: !this.folded(place) } });
        else if (act === 'close') { this.save({ closed: true }); toast('You can find this checklist in the Guides tab, under Tips', 4000); }
      };
    }
    this.draw();
  },
  save(change) { this.state = { ...this.state, ...change }; store.set('setup', this.state); this.draw(); },
  draw() {
    this.fill('campaign', !this.state.closed && peers.Campaign.flat[peers.Campaign.cur]?.act === 0); // act 0 is Act I
    this.fill('tips', true);
  },
  fill(place, show) {
    const el = $(this.PLACES[place]), { ticked = {} } = this.state;
    el.classList.toggle('hidden', !show);
    if (!show) { el.innerHTML = ''; return; }
    const done = this.ITEMS.filter((i) => ticked[i.id]).length, all = done === this.ITEMS.length, open = !this.folded(place);
    const title = `<span class="hd"><b>Game Settings Recommendations</b><small>Game settings worth changing for better experience.</small><small class="n">${done} of ${this.ITEMS.length} done</small></span>`;
    const path = (steps) => `<span class="path">${['Esc', ...steps].map((s) => `<kbd>${s}</kbd>`).join('<i>›</i>')}</span>`;
    const head = place === 'campaign'
      ? `<button class="fold" data-act="fold" aria-expanded="${open}"><span class="chev">${open ? '▾' : '▸'}</span>${title}</button><button class="${all ? 'primary' : 'skip'}" data-act="close">${all ? 'Done' : 'Skip setup'}</button>`
      : `<span class="hd"><small>Game settings worth changing for better experience.</small><small class="n">${done} of ${this.ITEMS.length} done</small></span>`; // its tab already says what it is
    el.innerHTML = `<div class="sh">${head}</div>` +
      (open ? this.ITEMS.map((i) => `<label class="row"><input type="checkbox" data-id="${i.id}"${ticked[i.id] ? ' checked' : ''}><span><span class="what">${i.what}</span>` +
        `${i.first ? `<span class="how">${i.first}</span>` : ''}${path(i.path)}<span class="how">${i.then}</span></span></label>`).join('') : '');
  }
};
return Setup;
}
