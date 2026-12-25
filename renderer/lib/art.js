// Pictures drawn in code (no image files): the resistance badges, the end-of-campaign laurel and the helper icons, the tick-me hint.
// "you tick this one": a box with a check mark going into it
// The resistance badges (also used for damage types), drawn from scratch in the style of the game's character screen: a bronze-grey rim round a dark
// coloured disc, with a pale glyph (flame, snowflake, bolt, swirl, sword). Not the game's own artwork.
export const RES_ICONS = (() => {
  const P = (n) => n.toFixed(2);
  const flake = [0, 1, 2, 3, 4, 5].map((i) => { // six arms, each with a small V branch
    const a = (-90 + i * 60) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), tip = [12 + 8.4 * c, 12 + 8.4 * s], bx = 12 + 5.2 * c, by = 12 + 5.2 * s;
    const br = [-1, 1].map((k) => { const t = a + k * 0.9; return `M${P(bx)} ${P(by)}L${P(bx + 2.6 * Math.cos(t))} ${P(by + 2.6 * Math.sin(t))}`; }).join('');
    return `M12 12L${P(tip[0])} ${P(tip[1])}${br}`;
  }).join('');
  let swirl = '';
  for (let i = 0; i <= 64; i++) { const t = i / 64, a = t * 5.4 * Math.PI, r = 0.8 + 6.6 * t; swirl += (i ? 'L' : 'M') + P(12 + r * Math.cos(a)) + ' ' + P(12 + r * Math.sin(a)); }
  const badge = (bg, rim, glyph, body) => `<svg class="resi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${bg}" stroke="#6b5e4c" stroke-width="1.8"/><circle cx="12" cy="12" r="9.4" fill="none" stroke="${rim}" stroke-width=".7" opacity=".7"/><g fill="none" stroke="${glyph}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  return {
    fire: badge('#3d1d14', '#b0583c', '#f6c9a8', '<path d="M12 3.6c.7 2.8 4.8 4.8 4.8 9.2a4.8 4.8 0 0 1-9.6 0c0-2 .9-3.4 1.8-4.4.2 1.3.8 2.1 1.6 2.4C10.4 8.6 10.6 5.8 12 3.6z"/><path d="M12 19.2c-1.5 0-2.5-1-2.5-2.5 0-1.7 1.5-2.3 2.5-3.8 1 1.5 2.5 2.1 2.5 3.8 0 1.5-1 2.5-2.5 2.5z"/>'),
    cold: badge('#222b36', '#7a90ac', '#e4edf8', `<path d="${flake}"/>`),
    lightning: badge('#3a3014', '#b09a3e', '#fbf0b8', '<path d="M13.8 3.4L6.8 13.2h4.6l-1.2 7.4 7-10h-4.6z" fill="#fbf0b8"/>'),
    chaos: badge('#33202f', '#9a6e98', '#ecd6ea', `<path d="${swirl}"/>`),
    physical: badge('#2c2c2f', '#9a9aa0', '#ecece8', '<path d="M12 3.2l2.2 2.9v8.4H9.8V6.1z"/><path d="M7.4 14.5h9.2M12 14.5v5"/>'),
  };
})();
// The picture on the step that ends the campaign ("finale" in route.json): a gold laurel wreath round a compass star. Drawn from scratch.
export const FINALE_ARTS = (() => {
  const leaves = [];
  for (let i = 0; i < 9; i++) for (const side of [0, 1]) {
    let ang = (100 + i * 17.5) * Math.PI / 180; if (side) ang = Math.PI - ang; // the right branch mirrors the left
    const x = 32 + 23 * Math.cos(ang), y = 32 + 23 * Math.sin(ang), rot = ang * 180 / Math.PI + 90 + (side ? -38 : 38); // leaves lean towards the top, like a laurel
    leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.2" ry="5.4" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? '#f3cf7a' : '#d9a441'}"/>`);
  }
  return { laurel: `<svg class="finale-art" viewBox="0 0 64 64" aria-hidden="true">${leaves.join('')}<circle cx="32" cy="32" r="14.5" fill="#1e1912" stroke="#6b5530" stroke-width="1.6"/><path d="M32 18.5l3.3 10.2 10.2 3.3-10.2 3.3L32 45.5l-3.3-10.2L18.5 32l10.2-3.3z" fill="#f3cf7a" stroke="#a9812f" stroke-width=".8" stroke-linejoin="round"/><circle cx="32" cy="32" r="2.4" fill="#1e1912"/></svg>`,
    helper: (() => {
      // the helper's functions, each as a small gold badge like the clock: vendor reminders (a bell), Timer, Regex (a magnifier),
      // Market (a coin) and news about the endgame (a sparkle)
      const badge = (label, glyph) => `<span class="fi"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#1e1912" stroke="#d9a441" stroke-width="3"/><circle cx="32" cy="32" r="23" fill="none" stroke="#6b5530" stroke-width="1"/>${glyph}</svg><small>${label}</small></span>`;
      const G = '#f3cf7a';
      return `<span class="finale-art finale-icons">${[
        badge('Vendors', `<path d="M32 15c-7.500 0-11.500 5.500-11.500 12.500V35l-3.500 4.500h30L43.500 35v-7.500C43.500 20.500 39.500 15 32 15z" fill="${G}" stroke="#a9812f" stroke-width="1" stroke-linejoin="round"/><circle cx="32" cy="46" r="3.200" fill="${G}"/><path d="M32 11.500V15" stroke="${G}" stroke-width="2.400" stroke-linecap="round"/>`),
        badge('Timer', `<circle cx="32" cy="34" r="15" fill="none" stroke="${G}" stroke-width="2.600"/><path d="M32 34V25M32 34l6 3.500" stroke="${G}" stroke-width="2.600" stroke-linecap="round" fill="none"/><path d="M27 15.500h10" stroke="${G}" stroke-width="2.600" stroke-linecap="round"/>`),
        badge('Regex', `<circle cx="28" cy="28" r="12" fill="none" stroke="${G}" stroke-width="3"/><path d="M37 37l11 11" stroke="${G}" stroke-width="4" stroke-linecap="round"/><path d="M28 22v12M22.800 25l10.400 6M33.200 25l-10.400 6" stroke="${G}" stroke-width="2" stroke-linecap="round"/>`),
        badge('Market', `<circle cx="32" cy="32" r="14" fill="${G}" stroke="#a9812f" stroke-width="1.200"/><circle cx="32" cy="32" r="10" fill="none" stroke="#a9812f" stroke-width="1.400"/><path d="M32 25.500l4.500 6.500-4.500 6.500-4.500-6.500z" fill="#1e1912"/>`),
        badge('News', `<path d="M32 12l4.500 14.500L51 32l-14.500 5.500L32 52l-4.500-14.500L13 32l14.500-5.500z" fill="${G}" stroke="#a9812f" stroke-width="1" stroke-linejoin="round"/>`),
      ].join('')}</span>`;
    })() };
})();
export const finaleArt = (t) => FINALE_ARTS[t.finale] || FINALE_ARTS.laurel; // "finale": true = the laurel wreath
export const TICK_ICON ='<svg class="tickme" viewBox="0 0 14 14" aria-hidden="true"><path d="M11 8v3.5a1 1 0 0 1-1 1H2.500a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1H9"/><path d="M4 7l2.500 2.500L12.500 2.500"/></svg>';
// the buff badge: two chevrons pointing up, the "rank up" / stat-up sign from games
export const BUFF_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z" fill="currentColor"/></svg>';
