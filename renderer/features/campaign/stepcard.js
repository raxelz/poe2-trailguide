// The picture viewer (lightbox) and the little card that follows the pointer over a route step.
// The code below is moved from app.js as it was (same indentation, so the move can be checked line by line); only the connection to the game (api), the clock and the other
// objects of the page (parts) are now handed in.
import { $, esc } from '../../lib/dom.js';

export function createStepCard({ api }) {
// lightbox for reward pictures
function openLightbox(p) {
  const lb = $('#lightbox'); $('img', lb).src = $('img', p).src;
  const own = p.dataset.credit; // not from the wiki
  const url = own ? p.dataset.url : 'https://www.poe2wiki.net/wiki/' + encodeURIComponent((p.dataset.src || '').replace(/ /g, '_'));
  $('.cap', lb).innerHTML = `${esc(p.dataset.cap)}<span>Image: <a href="#" data-u="${esc(url)}">${esc(own || 'poe2wiki.net')}</a>${own ? '' : ' · CC BY-NC 3.0'} · click to close</span>`;
  $('.cap a', lb).onclick = (e) => { e.preventDefault(); e.stopPropagation(); api.open(e.target.dataset.u); };
  lb.classList.remove('hidden');
}
$('#lightbox').onclick = () => $('#lightbox').classList.add('hidden');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#lightbox').classList.add('hidden'); });

// A finished step is folded to one line. Resting the pointer on it brings up a card with all its details, over the list
// so that nothing moves.
const StepCard = {
  timer: 0,
  wait(li) {
    this.hide();
    if (li.classList.contains('done') && li.querySelector('.rw, .pic, .tn, .worth')) this.timer = setTimeout(() => this.show(li), 350);
  },
  show(li) {
    if (!li.isConnected || !li.classList.contains('done')) return;
    const card = $('#stepCard'), auto = li.classList.contains('auto');
    li.removeAttribute('title'); // the card says this, and the two would overlap
    card.innerHTML = li.innerHTML + `<span class="how">✓ ${auto ? 'Ticked from the game log' : 'Done'} · click the step to untick it</span>`;
    card.classList.remove('hidden');
    // under the step, or above it when there is no room below
    const r = li.getBoundingClientRect(), under = r.bottom + 2, fits = under + card.offsetHeight <= innerHeight - 8;
    card.style.left = `${r.left + 31}px`;
    card.style.width = `${r.width - 31}px`;
    card.style.top = `${fits ? under : Math.max(8, r.top - card.offsetHeight - 2)}px`;
  },
  hide() { clearTimeout(this.timer); $('#stepCard').classList.add('hidden'); },
};
document.addEventListener('scroll', () => StepCard.hide(), true);
return { openLightbox, StepCard };
}
