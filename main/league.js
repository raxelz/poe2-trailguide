'use strict';
// Which league the app is on. It follows the current one (the first in poe.ninja's list) unless you picked a league yourself,
// and a picked league is dropped once poe.ninja no longer lists it.
// ninja: main/ninja.js. settings(): the saved settings. save().
const STANDARD = /^(standard|hardcore)$/i;

function createLeague({ ninja, settings, save }) {
  // → { league: the one the app is on, current: the current one }; the saved one when the list cannot be had
  async function follow() {
    const r = await ninja.get('/leagues'), d = r.ok ? r.data : [];
    const list = (Array.isArray(d) ? d : d.leagues || d.economyLeagues || []).map((l) => l.id || l.name || l);
    const s = settings();
    if (!list.length) return { league: s.league || '', current: '' };
    const league = s.leaguePinned && list.includes(s.league) ? s.league : list[0];
    if (s.league !== league) { s.league = league; save(); }
    return { league, current: list[0] };
  }

  // the league's name in the address of poe.ninja's builds pages. Standard has almost no builds, so it is never used there.
  async function buildsSlug() {
    const { league, current } = await follow();
    const name = (STANDARD.test(league) && current) || league;
    const hc = /^hc /i.test(name); // poe.ninja writes HC at the end
    return (name.replace(/^hc /i, '').toLowerCase().replace(/[^a-z0-9]/g, '') + (hc ? 'hc' : '')) || 'standard';
  }

  return { follow, buildsSlug };
}

module.exports = { createLeague };
