import { $, esc } from './dom.js';

// ── item icons: build <img> with a fallback host, or a lettered badge when there is no picture ──
// pictures go through the app's disk cache (p4icon://): downloaded once, then always loaded from disk
export function iconUrl(u) {
  if (!u) return ''; if (u.startsWith('p4icon:') || u.startsWith('data:')) return u;
  const full = /^https?:/.test(u) ? u : 'https://web.poecdn.com' + (u.startsWith('/') ? '' : '/') + u;
  return 'p4icon://i/?u=' + encodeURIComponent(full);
}
export function initials(n) { return String(n || '?').replace(/^(Orb of|The) /i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
export function iconHtml(u, name, cls = '') {
  const url = iconUrl(u);
  return url ? `<img class="${cls}" src="${esc(url)}" data-name="${esc(name || '')}" alt="" loading="lazy">` : `<span class="ph ${cls}">${esc(initials(name))}</span>`;
}
// one capturing listener for every image error (no per-image handlers → nothing to leak)
export function installIconFallback() {
  document.addEventListener('error', (e) => {
    const img = e.target; if (!(img instanceof HTMLImageElement)) return;
    if (img.classList.contains('mk')) { img.remove(); return; } // a Mapping tab picture that cannot be loaded (offline, first time): no picture, not a lettered badge
    if (img.closest('.cp-eq, .cp-gem')) { img.remove(); return; } // gear picture not found: the slot's own icon stays
    const si = img.closest('.cp-si'); if (si) { si.classList.remove('art'); img.remove(); return; } // gear picture not found: the slot's own icon stays
    const pic = img.closest('.pic'); if (pic) { pic.remove(); return; } // a step picture whose file is not there: no box at all
    const ph = document.createElement('span'); ph.className = 'ph ' + (img.className || ''); ph.textContent = initials(img.dataset.name); img.replaceWith(ph);
  }, true);
}
// timer button icons, drawn so they take the app's gold (text symbols such as ⏸ look different from font to font)
export const ICONS = {
  play: 'M4 2.5v11l9-5.5z',
  pause: 'M3.5 3h3.2v10H3.5zM9.3 3h3.2v10H9.3z',
  split: 'M2 2.5h6.5a4 4 0 0 1 4 4V8H15l-3.700 5.500L7.600 8h2.700V6.500a1.800 1.800 0 0 0-1.800-1.800H2z',
  stop: 'M3.5 3.5h9v9h-9z',
  reset: 'M8.500 3.200a5.400 5.400 0 1 1-5.400 5.400h2.200a3.200 3.200 0 1 0 3.200-3.200v2.700L4.300 4.300l4.200-3.800z',
};
export const icon = (name) => `<svg class="bi" viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
// the timer redraws twice a second: leave a button alone unless what it shows has changed
export const showOn = (sel, name, label = '') => { const b = $(sel); if (b.dataset.shows !== name + label) { b.dataset.shows = name + label; b.innerHTML = icon(name) + label; } };
