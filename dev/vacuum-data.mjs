/* Checks the Vacuum page's pure logic (src/pages/vacuum-data.js): time-left units, the robot's phase (on the dock or out,
   a run or not), care order and levels, station parts and states, the next scheduled run, the mode buttons, the room list
   and the state wording. Usage: node dev/vacuum-data.mjs. Exits 1 on a failure. */
import { SECTIONS } from '../src/editor/schema.js';
import { ED } from '../src/strings.js';
import { stationArt, robotArt } from '../src/pages/vacuum-art.js';
import { fmtLeft, careItems, phaseOf, heroText, stationState, stationPart, nextRun, modeChoices, roomsOf, roomOrder } from '../src/pages/vacuum-data.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const S = (v, a) => ({ state: String(v), attributes: a || {} });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- time left, in the sensor's own unit
{
  const cases = [[[1.25, 'd'], '30 h'], [[30, 'h'], '30 h'], [[90, 'h'], '4 days'], [[726, 'd'], 'about 24 months'], [[1, 'd'], '24 h'], [[3, 'd'], '3 days'], [[45, 'min'], '45 min'], [[135, 'min'], '2 h'], [[2, 'wk'], '2 wk']];
  cases.forEach(([[v, u], want]) => check(`fmtLeft(${v}, ${u}) is "${want}"`, fmtLeft(v, u) === want, fmtLeft(v, u)));
}

// ---- care: soonest first, percent-only last, levels
{
  const states = {
    'sensor.w_pct': S(100, { unit_of_measurement: '%' }), 'sensor.w_t': S(1.25, { unit_of_measurement: 'd' }),
    'sensor.s_pct': S(100, { unit_of_measurement: '%' }), 'sensor.s_t': S(30, { unit_of_measurement: 'h' }),
    'sensor.f_pct': S(60, { unit_of_measurement: '%' }), 'sensor.f_t': S(90, { unit_of_measurement: 'h' }),
    'sensor.c_pct': S(66, { unit_of_measurement: '%' }), 'sensor.c_t': S(726, { unit_of_measurement: 'd' }),
    'sensor.b_pct': S(40, { unit_of_measurement: '%' }), 'sensor.gone': S('unavailable'),
  };
  const cons = [
    { name: 'Filter', percent: 'sensor.f_pct', hours_left: 'sensor.f_t' }, { name: 'Brush', percent: 'sensor.b_pct' },
    { name: 'Scale', percent: 'sensor.c_pct', hours_left: 'sensor.c_t' }, { name: 'Wheels', percent: 'sensor.w_pct', hours_left: 'sensor.w_t' },
    { name: 'Sensors', percent: 'sensor.s_pct', hours_left: 'sensor.s_t' }, { name: 'Gone', percent: 'sensor.gone' },
  ];
  const c = careItems(cons, states, { warn_pct: 50, low_pct: 20 });
  check('care: wheels, sensors, filter, scale, then brush (percent only); unavailable left out', eq(c.map((x) => x.name), ['Wheels', 'Sensors', 'Filter', 'Scale', 'Brush']), c.map((x) => x.name));
  check('care: wheels "30 h" and warn (under 48 h left although 100 %)', c[0].left === '30 h' && c[0].level === 'warn', c[0]);
  check('care: scale "about 24 months", ok', c[3].left === 'about 24 months' && c[3].level === 'ok', c[3]);
  check('care: brush 40 % with no time is warn, text "40%"', c[4].left === '40%' && c[4].level === 'warn', c[4]);
  check('care: 15 % is bad', careItems([{ name: 'x', percent: 'p' }], { p: S(15) }, { warn_pct: 50, low_pct: 20 })[0].level === 'bad');
}

// ---- phase: on the dock or out, a run or not
{
  const d = phaseOf('docked', 'drying', null);
  check('drying after a run: on the dock, station work, not a run, not cleaning', d.key === 'drying' && d.onDock && d.station && !d.run && !d.cleaningNow, d);
  const w = phaseOf('cleaning', 'washing', 45);
  check('washing mid-run (progress set): a run, on the dock', w.run && w.onDock && w.station, w);
  const c = phaseOf('cleaning', 'sweeping_and_mopping', 45);
  check('cleaning: out, a run, cleaning now', c.cleaningNow && !c.onDock && c.run, c);
  const r = phaseOf('returning', 'returning', 80);
  check('returning: out, a run, not cleaning now', r.run && !r.onDock && !r.cleaningNow, r);
  const ch = phaseOf('docked', 'charging_completed', null);
  check('charged: on the dock, not a run', ch.onDock && !ch.run && ch.key === 'docked', ch);
  const g = phaseOf('cleaning', undefined, null);
  check('no state sensor: vacuum "cleaning" alone is cleaning now', g.cleaningNow && g.run && !g.onDock, g);
  const dk = phaseOf('docked', undefined, null);
  check('no state sensor: vacuum "docked" is on the dock', dk.onDock && !dk.run, dk);
}

// ---- wording: the line never repeats the title
{
  const h = heroText(phaseOf('docked', 'drying', null), 'drying', {});
  check('drying: title "Docked", line "Drying the mop"', h.title === 'Docked' && h.line === 'Drying the mop', h);
  const c = heroText(phaseOf('cleaning', 'sweeping_and_mopping', 45), 'sweeping_and_mopping', { mode: 'Sweep and mop', rooms: 2 });
  check('cleaning: title "Cleaning", line "Sweep and mop · 2 rooms"', c.title === 'Cleaning' && c.line === 'Sweep and mop · 2 rooms', c);
  ['charging_completed', 'charging', 'idle', 'returning', 'washing', 'paused', 'error', 'auto_emptying', 'clean_add_water', 'returning_to_wash'].forEach((raw) => {
    const t = heroText(phaseOf('docked', raw, null), raw, {});
    check(`${raw}: line does not repeat the title`, !t.line || !t.line.toLowerCase().includes(t.title.toLowerCase().split(' ')[0]), t);
  });
}

// ---- station parts and states
{
  check('station: unavailable is "–", not bad', eq(stationState({}, 'unavailable'), { text: '–', bad: false }), stationState({}, 'unavailable'));
  check('station: unknown is "–", not bad', eq(stationState({}, 'unknown'), { text: '–', bad: false }));
  check('station: ok_state/ok_label', eq(stationState({ ok_state: 'no_warning', ok_label: 'None' }, 'no_warning'), { text: 'None', bad: false }));
  check('station: installed by default', eq(stationState({}, 'installed'), { text: 'Installed', bad: false }), stationState({}, 'installed'));
  check('station: not_installed is "Missing", bad', eq(stationState({}, 'not_installed'), { text: 'Missing', bad: true }));
  check('station: other state is tidy and bad', eq(stationState({}, 'low_water'), { text: 'Low water', bad: true }), stationState({}, 'low_water'));
  check('part guessed from entity id', stationPart({ entity: 'sensor.x_clean_water_tank_status' }) === 'clean_water' && stationPart({ entity: 'sensor.x_dirty_water_tank_status' }) === 'dirty_water' && stationPart({ entity: 'sensor.x_dust_bag_status' }) === 'dust_bag' && stationPart({ entity: 'sensor.x_detergent_status' }) === 'detergent' && stationPart({ entity: 'sensor.x_mop_pad' }) === 'mop_pad');
  check('part: unknown sensor is other', stationPart({ entity: 'sensor.x_low_water_warning' }) === 'other');
  check('part: config wins', stationPart({ entity: 'sensor.x', part: 'dust_bag' }) === 'dust_bag');
  check('part: a bad config value falls back to the guess', stationPart({ entity: 'sensor.x_dust_bag_status', part: 'banana' }) === 'dust_bag');
}

// ---- next run
{
  const tue = new Date(2026, 11, 8, 12, 0); // Tue 8 Dec 2026 12:00
  const st = { 'automation.a': S('on'), 'automation.b': S('off') };
  const ents = [{ automation: 'automation.a', at: '09:00', weekdays: [1] }, { automation: 'automation.b', at: '09:00', weekdays: [4] }];
  const n = nextRun(ents, st, tue);
  check('next: Mon 09:00 (Thu entry is off)', n.when && n.when.getDay() === 1 && n.when.getHours() === 9 && n.when.getDate() === 14 && !n.off, n);
  const all = nextRun(ents, { 'automation.a': S('off'), 'automation.b': S('off') }, tue);
  check('next: every entry off → off, no time', all.when === null && all.off === true, all);
  const tr = nextRun([{ automation: 'automation.a', at: '09:00' }], st, tue, { 'automation.a': { at: '05:00' } });
  check('next: the real trigger wins over the card time', tr.when && tr.when.getHours() === 5 && tr.when.getDate() === 9, tr);
  const soon = nextRun([{ automation: 'automation.a', at: '18:00' }, { automation: 'automation.c', at: '13:00' }], Object.assign({ 'automation.c': S('on') }, st), tue);
  check('next: soonest of several', soon.when && soon.when.getHours() === 13, soon);
  const none = nextRun([{ automation: 'automation.a' }], st, tue);
  check('next: no time known → null, not off', none.when === null && none.off === false, none);
  const miss = nextRun([{ automation: 'automation.zz', at: '09:00' }], st, tue);
  check('next: missing automation is not "off"', miss.when === null && miss.off === false, miss);
}

// ---- mode buttons
{
  const m = modeChoices(S('sweeping_and_mopping', { options: ['sweeping', 'mopping', 'sweeping_and_mopping', 'mopping_after_sweeping'] }));
  check('mode: both, current mop', eq(m, { sweep: true, mop: true, current: 'mop' }), m);
  const s = modeChoices(S('mopping', { options: ['sweeping', 'mopping'] }));
  check('mode: no sweep+mop option, current mopping → none lit', eq(s, { sweep: true, mop: false, current: null }), s);
  check('mode: no entity → nothing', eq(modeChoices(undefined), { sweep: false, mop: false, current: null }));
}

// ---- rooms
{
  const rooms = {}; for (let i = 1; i <= 9; i++) rooms[i] = { name: 'R' + i, order: 10 - i };
  rooms[3].custom_name = 'Snug';
  const r = roomsOf(S('idle', { rooms }));
  check('rooms: all nine, by their order, custom name first', r.length === 9 && r[0].id === 9 && r.find((x) => x.id === 3).name === 'Snug', r.slice(0, 2));
  check('rooms: none on a camera with no rooms', roomsOf(S('idle', {})).length === 0 && roomsOf(undefined).length === 0);
  check('room order: picked rooms follow the robot\'s order', eq(roomOrder([1, 9, 5], r), [9, 5, 1]), roomOrder([1, 9, 5], r));
}

// ---- the drawing
{
  const d = stationArt({ parts: ['clean_water', 'dust_bag'], robot: 'dock', tower: true });
  check('art: anchors for configured parts and the mop, none for others', d.anchors.clean_water && d.anchors.dust_bag && d.anchors.mop && !d.anchors.detergent, Object.keys(d.anchors));
  check('art: docked robot drawn, tanks tinted', d.svg.includes('id="vaRobot"') && d.svg.includes('class="vaTank"') && d.svg.includes('id="vaSteam"'));
  check('art: box and robot point given', d.box.w > 0 && d.box.h > 0 && d.robotAt.length === 2);
  const a = stationArt({ parts: ['clean_water'], robot: 'away', tower: true });
  check('art: away has no robot and a dotted outline', !a.svg.includes('id="vaRobot"') && a.svg.includes('stroke-dasharray'));
  const n = stationArt({ parts: [], robot: 'dock', tower: false });
  check('art: no tower means no tank windows', !n.svg.includes('class="vaTank"') && n.svg.includes('id="vaRobot"'));
  check('art: anchors sit inside the box', Object.values(d.anchors).every(([x, y]) => x >= 0 && y >= 0 && x <= d.box.w && y <= d.box.h), d.anchors);
  check('art: small robot', /^<svg[^>]*viewBox/.test(robotArt(40)));
}

// ---- the editor: a Part dropdown on station entries, the two drying sensors
{
  const vl = SECTIONS.find((x) => x.key === 'vacuum').groups[0].lists.find((l) => l.key === 'vacuums').item;
  const st = vl.lists.find((l) => l.key === 'station').item.fields, part = st.find((f) => f.name === 'part');
  const o = part && part.selector.select && part.selector.select.options;
  check('editor: station Part dropdown with six parts in words', o && o.length === 6 && o.map((x) => x.value).join() === 'clean_water,dirty_water,dust_bag,detergent,mop_pad,other' && o.every((x) => x.label && x.label !== x.value), o);
  ['drying_left', 'drying_progress'].forEach((k) => {
    const f = vl.fields.find((x) => x.name === k);
    check(`editor: ${k} takes a sensor, is found by its name, has a label`, f && f.domains.join() === 'sensor' && f.d && f.d.w && f.d.w.includes(k) && ED['vacuum.vacuums.' + k], f);
  });
  check('editor: Part has a label and help', ED['vacuum.vacuums.station.part'] && ED['help.vacuum.vacuums.station.part'] !== undefined, ED['vacuum.vacuums.station.part']);
}

let bad = 0; results.forEach(([s, n, x]) => { if (s === 'FAIL') bad++; console.log(s.padEnd(5), n, s === 'FAIL' ? x : ''); });
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
