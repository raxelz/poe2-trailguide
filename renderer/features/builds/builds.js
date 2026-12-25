// Guides: build pages by well-known creators, and by class.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $ } from '../../lib/dom.js';
import { MOBA } from '../../lib/links.js';

export function createBuilds({ api, parts }) {
// ── guides: build pages by well-known creators, and by class ──────────────
// Everything here opens in the browser. A page without "https://" is on Mobalytics, relative to MOBA.
const Builds = {
  // [name, initials, what to find there, page]
  CREATORS: [
    ['P4wnyhof', 'P4', 'Minions & totems', 'profile/p4wnyhof/builds'], // stays first: made the app this one grew from
    ['Fubgun', 'Fu', 'Bow builds', 'profile/fubgun/builds'],
    ['GuyThatDies', 'GT', 'Leveling', 'profile/guythatdies/builds'],
    ['DEADRABB1T', 'DR', 'League starters', 'profile/deadrabb1t/builds'],
    ['SiahZ', 'SZ', 'Starters & endgame', 'profile/siahz/builds'],
    ['Allie', 'Al', 'Starter guides', 'profile/allie/builds'],
    ['Ronarray', 'Ro', 'Starter to endgame', 'profile/ronarray/builds'],
    ['Path of Evening', 'PE', 'Leveling & endgame', 'profile/pathofevening/builds'],
    ['Jungroan', 'Ju', 'Off-meta builds', 'profile/jungroan/builds'],
    ['Scorpius', 'Sc', 'Many classes', 'profile/scorpius/builds'],
    ['TheFarmerX', 'FX', 'Starters & farming', 'profile/xthefarmerx/builds'],
    ['Dreamcore', 'Dc', 'Titan & Monk', 'profile/dreamcore/builds'],
    ['LexD', 'Lx', 'Tanky Warriors', 'profile/lexd/builds'],
    ['Maxroll', 'Mx', 'Palsteron, Ziz & more', 'https://maxroll.gg/poe2/build-guides'],
    ['All creators', '＋', 'Everyone else', 'creator-builds'],
  ],
  // [class, its ascendancies (the game log may name either), page, icon]
  // In the order shown: the two new in 1.0, then most played first (top 1,000 of the last league, Nov 2026).
  CLASSES: [
    ['Shadow', ['Assassin', 'Infiltrator'], 'shadow-builds', 'M12 2l3 4v9H9V6zM6 15h12M12 15v7'],
    ['Duelist', ['Master at Arms', 'Master-at-Arms'], 'duelist-builds', 'M4 4h3l11 11M4 4v3l11 11M20 4h-3L6 15M20 4v3L9 18M5 19l-2 2M19 19l2 2'],
    ['Mercenary', ['Tactician', 'Witchhunter', 'Gemling Legionnaire'], 'mercenary-builds', 'M3 10c4-6 14-6 18 0M3 10h18M12 5.500V21M9 16h6'],
    ['Huntress', ['Amazon', 'Ritualist', 'Spirit Walker'], 'huntress-builds', 'M3 21L14 10M13 5l8-2-2 8-3 1-4-4z'],
    ['Witch', ['Infernalist', 'Blood Mage', 'Lich', 'Abyssal Lich'], 'witch-builds', 'M5 11a7 7 0 1 1 14 0c0 2-1 3.500-2.500 4.500V20h-9v-4.500C6 14.500 5 13 5 11zM9 11h1M14 11h1M10.500 20v-2.500M13.500 20v-2.500'],
    ['Monk', ['Invoker', 'Acolyte of Chayula', 'Martial Artist'], 'monk-builds', 'M7 12V7.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v5V7a1.500 1.500 0 0 1 3 0v4V9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6v-2a1.500 1.500 0 0 1 3 0'],
    ['Ranger', ['Deadeye', 'Pathfinder'], 'ranger-builds', 'M6 3c9 0 15 6 15 15M6 3l15 15M3 21l11-11M14 15v-5H9'],
    ['Warrior', ['Titan', 'Warbringer', 'Smith of Kitava'], 'builds?ws-ngf1-be4f2cc6-36db-4465-8284-409d7c7fe9cf=tag-class%2Cwarrior', 'M4 8l5-5 6 6-5 5zM12.500 11.500L21 20'],
    ['Sorceress', ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'], 'sorceress-builds', 'M12 3c1 5 6 6 6 11.500a6 6 0 0 1-12 0c0-2.500 1-4 2.500-5 0 2 1 3 2 3 0-3-.500-6 1.500-9.500z'],
    ['Druid', ['Shaman', 'Oracle'], 'druid-builds', 'M8 17c0-2.500 2-5 4-5s4 2.500 4 5c0 1.500-1 2.500-2 2.500s-1-.500-2-.500-1 .500-2 .500-2-1-2-2.500zM5.500 12.500v-1M9 7.500v-2M15 7.500v-2M18.500 12.500v-1'],
  ],
  // the class of the character you are playing, if the game log has named it
  mine() {
    const c = (parts.Chars.list[parts.Chars.active]?.cls || '').toLowerCase();
    return this.CLASSES.find(([name, asc]) => [name, ...asc].some((x) => x.toLowerCase() === c))?.[0];
  },
  draw() {
    const el = $('#builds'), mine = this.mine(), scrolled = [...el.querySelectorAll('.car')].map((c) => c.scrollLeft);
    const tile = (page, icon, name, sub, cls = '') => `<button class="gtile${cls}" data-go="${page}" title="Open in your browser"><span class="gi" aria-hidden="true">${icon}</span><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    const arrow = (way, cls, label, d) => `<button class="carbtn ${cls}" data-car="${way}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
    const row = (cls, what, tiles) => `<div class="carwrap">${arrow(-1, 'prev', 'Previous ' + what, 'M15 5l-7 7 7 7')}<div class="ggrid car ${cls}">${tiles.join('')}</div>${arrow(1, 'next', 'More ' + what, 'M9 5l7 7-7 7')}</div>`;
    const classes = [...this.CLASSES].sort((a, b) => (b[0] === mine) - (a[0] === mine)); // yours first
    el.innerHTML = `
      <h3>Top Build Creators</h3>
      ${row('creators', 'creators', this.CREATORS.map(([name, initials, sub, page]) => tile(page, initials, name, sub)))}
      <h3>Builds by Class</h3>
      ${row('classes', 'classes', classes.map(([name, , page, d]) => tile(page, `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`, name, name === mine ? 'Your class' : '', name === mine ? ' mine' : '')))}
      <div class="row"><button data-go="starter-builds">Starter builds ↗</button><button data-go="tier-list">Tier list ↗</button></div>`;
    el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => api.open(b.dataset.go.startsWith('https://') ? b.dataset.go : MOBA + b.dataset.go)));
    el.querySelectorAll('.carwrap').forEach((wrap, i) => this.carousel(wrap, scrolled[i] || 0));
  },
  // one row that scrolls sideways, with an arrow at each side. An arrow only shows when there is more that way.
  carousel(wrap, scrolled) {
    const car = $('.car', wrap), [back, on] = wrap.querySelectorAll('[data-car]');
    const ends = () => {
      const more = car.scrollWidth - car.clientWidth;
      back.disabled = car.scrollLeft <= 1;
      on.disabled = car.scrollLeft >= more - 1;
    };
    for (const b of [back, on]) b.onclick = () => car.scrollBy({ left: +b.dataset.car * car.clientWidth * 0.8, behavior: 'smooth' });
    car.scrollLeft = scrolled;
    car.onscroll = ends;
    new ResizeObserver(ends).observe(car); // also when the tab is first shown
  },
};
return Builds;
}
