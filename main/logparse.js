// What a line of Client.txt means. The game writes everything it does to that file; these are the lines the app listens for
// (the zone you entered, a level-up, a reward, something an NPC said, a key you picked up...), and parseLines turns each into an event:
//   parseLines(text, send)   send(type, data) for every line that means something, in the order they are in the text
//   noteOthers(text)         remember who else is in your instance (see OTHER_RE); their level-ups and rewards are skipped
//   othersIn(text)           who that would be, without remembering them
//   isOther(name), forgetOthers(), replaceOthers(names)
// The rules are the same ones main.js always had; only the place changed.

const ZONE_RE = /You have entered ([^\r\n]+?)\.\s*$/;
// newer PoE2 builds log the zone as "[SCENE] Set Source [Heart of the Tribe]" instead
const SCENE_RE = /\[SCENE\] Set Source \[([^\]\r\n]+)\]/;
const LEVEL_RE = /: (.+?) \(([^)]+)\) is now level (\d+)/;
const GEN_RE = /Generating level (\d+) area "([^"]+)"(?: with seed (\d+))?/;
// spoken lines: "Count Geonor: Easy prey!" (NPCs, bosses, monsters). Chat channels start with # $ % & @ and are skipped.
const SAY_RE = /\[INFO Client \d+\] ([^\s#$%&@:[][^:\r\n]{0,60}): (.+?)\s*$/;
// rewards: ": Faladune has received +10% to [Resistances|Cold Resistance]." / ": You have received 2 Passive Skill Points."
const REWARD_RE = /\[INFO Client \d+\] : (?:(.+?) has|You have) received (.+?)\.\s*$/;
// lines that name a character: level-ups, deaths, personal rewards
const NAME_RE = /\[INFO Client \d+\] : (.+?) (?:\([^)\r\n]+\) is now level \d+|has been slain|has received )[^\r\n]*/;
// ": Collected a Gold Key" (Trial of the Sekhemas)
const SLAIN_RE = /\[INFO Client \d+\] : (.+?) has been slain/;
// ": JimFrost has joined the area." / "...has left the area.": somebody else is in your instance. You never see this for your
// own character, so every name seen here is a friend you are playing with, not you. Their level-ups, deaths and rewards
// show up in your log too, and must not be taken for yours.
const OTHER_RE = /\[INFO Client \d+\] : (.+?) has (?:joined|left) the area\./g;
const KEY_RE = /\[INFO Client \d+\] : Collected an? (\w+) Key\b/;
// ": Requires a Silver Key to open": using a key logs nothing, but trying a chest without one does
const NO_KEY_RE = /\[INFO Client \d+\] : Requires an? (\w+) Key to open/;
// "Successfully allocated passive skill id: AscendancyHuntress2Small1, …": you have ascended and are spending the points
// ("unallocated": a respec takes one back)
const ASCEND_RE = /\[INFO Client \d+\] Successfully (allocated|unallocated) passive skill id: (Ascendancy\w+)/;
// ": 3 Death Crystals remaining" (the trial's Escape rooms)
const CRYSTAL_RE = /\[INFO Client \d+\] : (\d+) Death Crystals? remaining/;
// ": The entrance to the Temple of Chaos has been revealed." (a logbook or a character marked it on your map) or
// ": The Eternal Blood Basin has been revealed." (Varric). Passed on as a line spoken by "Map", so route.json can
// listen for it like any other.
const REVEAL_RE = /\[INFO Client \d+\] : (The .+ has been revealed)\./;
// engine / system lines that look the same ("Enumerated adapter: …", "Tile hash: …")
const SAY_NOISE_RE = /^(Enumerated|Tile hash|Doodad hash|Successfully|Connecting|Tried|Unable|Got|Wiping|Found|Attempting|Online)\b/;

function createLogParser() {
  const others = new Set();
  const othersIn = (text) => [...text.matchAll(OTHER_RE)].map((m) => m[1]);
  function noteOthers(text) { for (const name of othersIn(text)) others.add(name); }

  // noted: the friends of this text were noted already (the caller parses a long text a piece at a time)
  function parseLines(text, send, noted = false) {
    if (!noted) noteOthers(text);
    for (const line of text.split(/\r?\n/)) {
      let m = line.match(GEN_RE);
      if (m) { send('area', { level: +m[1], id: m[2], seed: m[3] || null, time: line.slice(0, 19) }); continue; }
      m = line.match(ZONE_RE) || line.match(SCENE_RE);
      if (m && m[1].trim() !== '(null)') { send('zone', { zone: m[1].trim(), time: line.slice(0, 19) }); continue; }
      m = line.match(KEY_RE);
      if (m) { send('key', { kind: m[1], time: line.slice(0, 19) }); continue; }
      m = line.match(NO_KEY_RE);
      if (m) { send('nokey', { kind: m[1], time: line.slice(0, 19) }); continue; }
      m = line.match(ASCEND_RE);
      if (m) { send('passive', { id: m[2], off: m[1] === 'unallocated', time: line.slice(0, 19) }); continue; }
      m = line.match(CRYSTAL_RE);
      if (m) { send('crystals', { left: +m[1] }); continue; }
      m = line.match(LEVEL_RE);
      if (m && others.has(m[1])) continue;
      if (m) { send('level', { name: m[1], cls: m[2], level: +m[3] }); continue; }
      m = line.match(SLAIN_RE);
      if (m && others.has(m[1])) continue;
      if (m) { send('named', { name: m[1], time: line.slice(0, 19) }); continue; }
      m = line.match(REWARD_RE);
      if (m && m[1] && others.has(m[1])) continue;
      if (m) { send('reward', { who: m[1] || null, text: m[2], time: line.slice(0, 19) }); continue; }
      m = line.match(REVEAL_RE);
      if (m) { send('say', { who: 'Map', text: m[1], time: line.slice(0, 19) }); continue; }
      m = line.match(SAY_RE);
      if (m && !SAY_NOISE_RE.test(m[1])) send('say', { who: m[1], text: m[2], time: line.slice(0, 19) });
    }
  }

  return {
    parseLines, noteOthers, othersIn, isOther: (name) => others.has(name), forgetOthers: () => others.clear(),
    replaceOthers: (names) => { others.clear(); for (const n of names) others.add(n); }, // the friends are exactly these now
  };
}

module.exports = { createLogParser, ZONE_RE, SCENE_RE, LEVEL_RE, GEN_RE, SAY_RE, REWARD_RE, NAME_RE, SLAIN_RE, OTHER_RE, KEY_RE, NO_KEY_RE, ASCEND_RE, CRYSTAL_RE, REVEAL_RE, SAY_NOISE_RE };
