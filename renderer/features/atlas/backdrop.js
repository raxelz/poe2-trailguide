// The drawing behind each Atlas tree: a pattern of our own after the look of its content (the game's art is not used). Each is drawn around
// the point 0,0 in a space of radius 500, as a few paths: "line", "bold" and "faint" are strokes, "fill" is solid. Nothing here is random.

const DEG = Math.PI / 180;
const at = (r, deg) => [Math.round(r * Math.sin(deg * DEG)), Math.round(-r * Math.cos(deg * DEG))]; // 0° is up, clockwise
const turns = (n, offset = 0) => Array.from({ length: n }, (_, i) => offset + (i * 360) / n);
const jit = (i) => ((i * 7919) % 101) / 101 - 0.5; // a fixed "random" number from -0.5 to 0.5
const line = (points) => 'M' + points.map((p) => p.join(' ')).join('L');
const shape = (points) => line(points) + 'Z';
const circle = (r, [x, y] = [0, 0]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const move = ([x, y], [dx, dy]) => [x + dx, y + dy];
const spoke = (from, to, deg) => line([at(from, deg), at(to, deg)]);

// Core: an astrolabe around the start of the tree, its rings running on up the tree
function astrolabe() {
  const star = turns(16).map((a, i) => at(i % 2 ? 28 : i % 4 ? 60 : 92, a));
  return {
    line: [90, 180, 420, 900, 1500, 2200].map((r) => circle(r)).join('') + turns(8).map((a) => spoke(180, 2400, a)).join(''),
    faint: [170, 300, 432, 650, 912, 1200, 1800, 1812, 2400].map((r) => circle(r)).join('') + turns(72).map((a) => spoke(420, 448, a)).join('') + turns(12, 15).map((a) => circle(16, at(300, a))).join(''),
    fill: shape(star),
  };
}

// Abyss: a pit, and the ground cracked open all around it
function fissures() {
  const pit = turns(14).map((a, i) => at(72 + jit(i) * 34, a));
  const main = [], side = [], embers = [];
  turns(9, 14).forEach((a, i) => {
    const path = [0, 1, 2, 3, 4, 5, 6].map((k) => at(80 + k * 78, a + jit(i * 7 + k) * (30 - k * 2)));
    main.push(line(path));
    for (const k of [2, 4]) {
      const dir = a + (jit(i + k) > 0 ? 26 : -26), bend = move(path[k], at(52, dir));
      side.push(line([path[k], bend, move(bend, at(44, dir + jit(i * k) * 70))]));
    }
    const [x, y] = move(path[3], at(24, a + 90));
    embers.push(shape([[x, y - 7], [x + 5, y], [x, y + 7], [x - 5, y]]));
  });
  return { bold: shape(pit) + main.join(''), line: side.join(''), faint: shape(turns(14).map((a, i) => at(112 + jit(i + 3) * 44, a))), fill: embers.join('') };
}

// Ritual: a summoning circle with its seven altars
function summoning() {
  const altars = turns(7).map((a) => at(430, a));
  const runes = turns(36, 5).map((a, i) => {
    const bent = [at(466, a - 2), at(496, a + jit(i) * 5), at(466 + (i % 3) * 8, a + 2)];
    return line(bent) + (i % 4 ? '' : spoke(466, 496, a));
  });
  return {
    bold: circle(430) + shape([0, 3, 6, 2, 5, 1, 4].map((i) => altars[i])),
    line: circle(456) + altars.map((p) => circle(34, p)).join('') + circle(150),
    faint: circle(506) + circle(170) + circle(290) + turns(7, 180 / 7).map((a) => spoke(170, 430, a)).join('') + runes.join(''),
    fill: altars.map((p) => circle(10, p)).join(''),
  };
}

// Breach: a torn rift with hands of tendrils reaching out of it
function rift() {
  const rim = turns(22).map((a, i) => at(i % 2 ? 118 : 150 + jit(i) * 40, a));
  const reach = [], thin = [], claws = [], pores = [];
  turns(9, 8).forEach((a, i) => {
    const bend = i % 2 ? 1 : -1, tip = at(470 + jit(i) * 80, a + bend * 34);
    const curve = (lift) => `M${at(140, a + lift).join(' ')}C${at(250, a - bend * 26 + lift).join(' ')} ${at(350, a + bend * 4 + lift).join(' ')} ${tip.join(' ')}`;
    reach.push(curve(0));
    thin.push(curve(9));
    for (const spread of [-38, 6, 50]) claws.push(`M${tip.join(' ')}q${at(34, a + bend * spread).join(' ')} ${at(58, a + bend * (spread + 40)).join(' ')}`);
    pores.push(circle(8 + (i % 3) * 4, at(235, a + 22)));
  });
  return { bold: shape(rim) + reach.join(''), line: claws.join(''), faint: thin.join('') + pores.join(''), fill: '' };
}

// Delirium: a shattered mirror in the fog
function mirror() {
  const rays = turns(15, 6).map((a, i) => a + jit(i) * 16);
  const corner = (r, i) => at(r * (1 + jit(i * 3 + r) * 0.28), rays[i % rays.length]);
  const rings = [110, 240, 400].flatMap((r, n) => rays.map((_, i) => ((i + n) % 4 ? line([corner(r, i), corner(r, i + 1)]) : '')));
  const shards = [[240, 2], [110, 6], [400, 9], [240, 12]].map(([r, i]) => shape([corner(r, i), corner(r, i + 1), corner(r * 1.45, i)]));
  return {
    bold: rays.map((a, i) => line([[0, 0], at(200, a + jit(i + 5) * 9), at(520 + jit(i) * 120, a)])).join(''),
    line: rings.join(''),
    faint: shards.join('') + [[180, -250, -90], [230, 260, 110], [150, 60, 260]].map(([r, x, y]) => circle(r, [x, y])).join(''),
    fill: shards.join(''),
  };
}

// Expedition: a dig map, with contour lines, a marked-out grid and the spots to blow open
function digMap() {
  const contour = ([x, y], r, seed) => shape(turns(18).map((a, i) => move(at(r * (1 + jit(seed + i) * 0.22), a), [x, y])));
  const hills = [[[-300, -170], 3], [[320, 190], 11]].flatMap(([c, seed]) => [50, 105, 165, 230].map((r) => contour(c, r, seed)));
  const grid = [-240, -160, -80, 0, 80, 160, 240].map((v) => line([[v, -260], [v, 260]]) + line([[-260, v], [260, v]])).join('');
  const spots = [[-420, 150], [-150, -330], [90, 340], [260, -250], [430, -40], [-60, 110]];
  return {
    bold: spots.map(([x, y]) => line([[x - 18, y - 18], [x + 18, y + 18]]) + line([[x + 18, y - 18], [x - 18, y + 18]])).join(''),
    line: hills.join('') + circle(470) + turns(6).map((a) => spoke(440, 500, a)).join(''),
    faint: grid + circle(488) + spots.map((p) => circle(36, p)).join(''),
    fill: turns(6, 30).map((a) => circle(9, at(470, a))).join(''),
  };
}

// Temple: a Vaal floor plan of stepped squares around a sun disc
function sunTemple() {
  // a square with its corners stepped in twice
  const stepped = (r) => {
    const s = r / 6, corner = [[r - 2 * s, -r], [r - 2 * s, -r + s], [r - s, -r + s], [r - s, -r + 2 * s], [r, -r + 2 * s]];
    const quarter = (p, q) => { const [x, y] = p; return [[x, y], [-y, x], [-x, -y], [y, -x]][q]; };
    return shape([0, 1, 2, 3].flatMap((q) => corner.map((p) => quarter(p, q).map(Math.round))));
  };
  const rays = turns(16).map((a) => shape([at(92, a - 7), at(146, a), at(92, a + 7)]));
  const fret = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => line([[0, 0], [90, 0], [90, 70], [25, 70], [25, 25], [62, 25], [62, 46]].map(([x, y]) => [sx * (500 - x), sy * (400 - y)])));
  return {
    bold: stepped(430) + stepped(190),
    line: stepped(330) + circle(92) + fret.join(''),
    faint: stepped(462) + stepped(250) + circle(60) + turns(4).map((a) => spoke(190, 330, a - 4) + spoke(190, 330, a + 4)).join(''),
    fill: rays.join(''),
  };
}

const MOTIFS = { core: astrolabe, abyss: fissures, ritual: summoning, breach: rift, delirium: mirror, expedition: digMap, temple: sunTemple };

// the drawing of a page's tree, as SVG to put behind it: around the start on Core (a tall tree), else over the middle of the tree
export function backdrop(id, frame, start) {
  if (!MOTIFS[id]) return '';
  const [x, y, scale] = id === 'core' ? [start[2], start[3], 2.2] : [frame.x + frame.w / 2, frame.y + frame.h / 2, Math.max(frame.w, frame.h) / 1000];
  const paths = Object.entries(MOTIFS[id]()).filter(([, d]) => d).map(([kind, d]) => `<path class="${kind}" d="${d}"/>`);
  return `<g class="atbg" aria-hidden="true" transform="translate(${Math.round(x)} ${Math.round(y)}) scale(${scale.toFixed(3)})">${paths.join('')}</g>`;
}
