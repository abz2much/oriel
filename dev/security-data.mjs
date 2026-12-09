/* Checks the Security page's pure logic (src/pages/security-data.js): which camera is featured, the room tiles
   (openings merged with presence), the 24-hour strip's dots and alarm shading, and the battery rows.
   Usage: node dev/security-data.mjs. Exits 1 on a failure. */
import { featuredCamera, roomTiles, stripMarks, armBands, batteryRows } from '../src/pages/security-data.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NOW = Date.UTC(2026, 11, 9, 0, 54), H = 3600e3, iso = (ms) => new Date(ms).toISOString();
const st = (state, ago) => ({ state, last_changed: iso(NOW - ago) });

// ---- featured camera: newest person, else newest motion, else the first
{
  const cams = [{ camera: 'camera.a', person: 'binary_sensor.a_p', motion: 'binary_sensor.a_m' }, { camera: 'camera.b', motion: 'binary_sensor.b_m' }, { camera: 'camera.c', person: 'binary_sensor.c_p' }];
  const S = { 'binary_sensor.a_p': st('off', 5 * H), 'binary_sensor.a_m': st('off', 3 * H), 'binary_sensor.b_m': st('on', 10 * 60e3), 'binary_sensor.c_p': st('off', 1 * H) };
  check('featured: the newest person event wins over newer motion', featuredCamera(cams, S, NOW) === 2, featuredCamera(cams, S, NOW));
  const S2 = Object.assign({}, S, { 'binary_sensor.a_p': st('unavailable', 60e3), 'binary_sensor.c_p': st('unavailable', 60e3) });
  check('featured: with no usable person event, the newest motion', featuredCamera(cams, S2, NOW) === 1, featuredCamera(cams, S2, NOW));
  check('featured: nothing at all gives the first camera', featuredCamera(cams, {}, NOW) === 0);
  check('featured: no cameras gives -1', featuredCamera([], S, NOW) === -1);
  const old = { 'binary_sensor.c_p': st('off', 30 * H) };
  check('featured: events older than a day are ignored', featuredCamera(cams, old, NOW) === 0, featuredCamera(cams, old, NOW));
}

// ---- room tiles: openings merged with presence by name, ignoring case; presence-only rooms get their own tile
{
  const openings = [{ area: 'Front door', sensors: [{ entity: 'binary_sensor.fd' }] }, { area: 'Living room', sensors: [{ entity: 'binary_sensor.lw' }, { entity: 'binary_sensor.ld' }] }, { area: 'Empty', sensors: [] }];
  const presence = [{ floor: 'Ground', rooms: [{ name: 'living ROOM', entities: ['binary_sensor.lp'] }, { name: 'Kitchen', entities: ['binary_sensor.kp'], wording: 'motion' }] }];
  const t = roomTiles(openings, presence);
  check('tiles: one per opening area with sensors, then presence-only rooms', eq(t.map((x) => x.name), ['Front door', 'Living room', 'Kitchen']), t.map((x) => x.name));
  check('tiles: the living room has both its sensors and its presence', eq(t[1].sensors.map((s) => s.entity), ['binary_sensor.lw', 'binary_sensor.ld']) && eq(t[1].presence, ['binary_sensor.lp']), t[1]);
  check('tiles: a presence-only room has no sensors and keeps its wording', t[2].sensors.length === 0 && t[2].wording === 'motion' && eq(t[2].presence, ['binary_sensor.kp']), t[2]);
  check('tiles: nothing configured gives an empty list', eq(roomTiles(undefined, undefined), []));
}

// ---- strip dots: placed by time, close ones merged with a count, the most important kind shown
{
  const ev = [
    { t: NOW - 20 * H, i: 'door', e: 'd1' }, { t: NOW - 11 * H, i: 'door', e: 'd2' }, { t: NOW - 10.9 * H, i: 'win', e: 'd3' },
    { t: NOW - 2 * H, i: 'shield', e: 'al' }, { t: NOW - 1.9 * H, i: 'cam', e: 'p1' }, { t: NOW - 30 * H, i: 'door', e: 'old' },
  ];
  const m = stripMarks(ev, NOW, 24);
  check('strip: events outside the window are left out; close ones merge', m.length === 3, m);
  check('strip: positions run from 0 (24 h ago) to 100 (now)', Math.abs(m[0].x - (4 / 24) * 100) < 0.5 && m.every((d) => d.x >= 0 && d.x <= 100), m.map((d) => d.x));
  check('strip: a merged dot counts its events', m[1].n === 2 && m[1].x > 50 && m[1].x < 56, m[1]);
  check('strip: a person beats the alarm when merged', m[2].i === 'cam' && m[2].n === 2, m[2]);
  check('strip: a merged dot keeps the newest event to open', m[2].e === 'p1' && m[1].e === 'd3', [m[1].e, m[2].e]);
  check('strip: no events gives no dots', eq(stripMarks([], NOW, 24), []));
  const hi = stripMarks([{ t: NOW - 3 * H, i: 'shield', e: 'al', hi: true }, { t: NOW - 3 * H + 60e3, i: 'cam', e: 'p' }], NOW, 24);
  check('strip: an alarm going off beats everything', hi.length === 1 && hi[0].hi === true && hi[0].i === 'shield', hi);
  // review: events 40 min apart (2.8 % each) must not chain into one dot across the day
  const chain = Array.from({ length: 34 }, (_, k) => ({ t: NOW - 23 * H + k * 40 * 60e3, i: 'door', e: 'c' + k }));
  const cm = stripMarks(chain, NOW, 24);
  check('strip: a dot never spans more than the merge gap (no chaining)', cm.length > 10 && cm.every((d) => d.xe - d.x0 < 3), cm.map((d) => [d.x0, d.xe, d.n]));
  // tablet fix: drawn dots are always at least the gap apart, so they never overlap
  const P = (pc, k) => ({ t: NOW - 24 * H + (pc / 100) * 24 * H, i: 'door', e: 'g' + k });
  const gm = stripMarks([P(50, 1), P(52.9, 2), P(53, 3)], NOW, 24);
  check('strip: a dot after a merged pair is drawn at least the gap away', gm.length === 2 && gm[1].x - gm[0].x >= 3 - 1e-9, gm.map((d) => +d.x.toFixed(2)));
  check('strip: drawn dots are at least the merge gap apart', cm.slice(1).every((d, i) => d.x - cm[i].x >= 3 - 1e-9), cm.map((d) => +d.x.toFixed(2)));
}

// ---- alarm shading: armed spans as percentages of the window
{
  const ev = [{ t: NOW - 18 * H, s: 'disarmed' }, { t: NOW - 2 * H, s: 'armed_home' }];
  const b = armBands(ev, NOW, 24, 'armed_home');
  check('bands: armed before the first disarm, and again from 22:54', b.length === 2 && b[0][0] === 0 && Math.abs(b[0][1] - 25) < 0.1 && Math.abs(b[1][0] - (22 / 24) * 100) < 0.1 && b[1][1] === 100, b);
  check('bands: no events and armed now: the whole strip', eq(armBands([], NOW, 24, 'armed_away'), [[0, 100]]));
  check('bands: no events and disarmed now: nothing', eq(armBands([], NOW, 24, 'disarmed'), []));
  check('bands: unknown alarm: nothing', eq(armBands([], NOW, 24, 'unavailable'), []));
  const tr = armBands([{ t: NOW - 5 * H, s: 'armed_away' }, { t: NOW - 4 * H, s: 'triggered' }, { t: NOW - 3 * H, s: 'disarmed' }], NOW, 24, 'disarmed');
  check('bands: triggered counts as armed until the disarm', tr.length === 1 && Math.abs(tr[0][1] - (21 / 24) * 100) < 0.1, tr);
}

// ---- battery rows: lowest four, a level for the colour, and how many more
{
  const rows = batteryRows([{ n: 'A', v: 60 }, { n: 'B', v: 6 }, { n: 'C', v: 25 }, { n: 'D', v: 37 }, { n: 'E', v: 90 }, { n: 'F', v: null }], 30);
  check('batteries: lowest four, lowest first', eq(rows.list.map((r) => r.n), ['B', 'C', 'D', 'A']), rows.list);
  check('batteries: one more beyond the four (missing values skipped)', rows.more === 1, rows.more);
  check('batteries: levels crit < 10, low < setting, warn < 50, ok', eq(rows.list.map((r) => r.lv), ['crit', 'low', 'warn', 'ok']), rows.list.map((r) => r.lv));
  check('batteries: the low count uses the setting', rows.low === 2, rows.low);
  check('batteries: none gives an empty list', eq(batteryRows([], 30), { list: [], more: 0, low: 0 }));
}

const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => (r[0] === 'FAIL' ? console.log(r.join('  ')) : null));
console.log(`${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
