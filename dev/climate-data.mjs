/* Checks the Climate page's pure logic (src/pages/climate-data.js): the dial range and angles, heating status from
   hvac_action, the next scheduled change, the room trend, coldest and warmest, the window alert, the hourly scale and
   the heating hours. Usage: node dev/climate-data.mjs. Exits 1 on a failure. */
import {
  dialRange, valueToAngle, angleToValue, statusOf, nextChange, soonest, trendOf, extremes, average,
  windowAlert, hourScale, heatingHours, attrHourly,
} from '../src/pages/climate-data.js';
import { dialSvg, wxIcon, sparkSvg, WX_CONDITIONS } from '../src/pages/climate-art.js';
import { CLIMATE } from '../src/theme/fixed.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const near = (a, b, d = 0.01) => Math.abs(a - b) <= d;

// ---- dial range: 12 to 28 unless both settings are sensible numbers
check('dialRange() is 12–28', eq(dialRange(), { min: 12, max: 28 }), dialRange());
check('dialRange(10, 30) is 10–30', eq(dialRange(10, 30), { min: 10, max: 30 }), dialRange(10, 30));
check('dialRange("x", 20) falls back to 12–28', eq(dialRange('x', 20), { min: 12, max: 28 }), dialRange('x', 20));
check('dialRange(30, 10) falls back to 12–28', eq(dialRange(30, 10), { min: 12, max: 28 }), dialRange(30, 10));
check('dialRange(20, 20) falls back to 12–28', eq(dialRange(20, 20), { min: 12, max: 28 }), dialRange(20, 20));
check('dialRange("", "") falls back to 12–28', eq(dialRange('', ''), { min: 12, max: 28 }), dialRange('', ''));
check('dialRange(15, "") is 15–28 (one side set)', eq(dialRange(15, ''), { min: 15, max: 28 }), dialRange(15, ''));
check('dialRange(undefined, 24) is 12–24', eq(dialRange(undefined, 24), { min: 12, max: 24 }), dialRange(undefined, 24));
check('dialRange(30, "") falls back (min above the default max)', eq(dialRange(30, ''), { min: 12, max: 28 }), dialRange(30, ''));
check('dialRange(0, 1e7) falls back (a range too wide to draw)', eq(dialRange(0, 1e7), { min: 12, max: 28 }), dialRange(0, 1e7));

// ---- angles: 135° at the bottom left (min) round to 405° at the bottom right (max)
check('valueToAngle(12) is 135', valueToAngle(12, 12, 28) === 135, valueToAngle(12, 12, 28));
check('valueToAngle(28) is 405', valueToAngle(28, 12, 28) === 405, valueToAngle(28, 12, 28));
check('valueToAngle(20) is 270', valueToAngle(20, 12, 28) === 270, valueToAngle(20, 12, 28));
check('valueToAngle(40) is clamped to 405', valueToAngle(40, 12, 28) === 405, valueToAngle(40, 12, 28));
check('valueToAngle(5) is clamped to 135', valueToAngle(5, 12, 28) === 135, valueToAngle(5, 12, 28));
check('angleToValue(270) is 20', angleToValue(270, 12, 28, 0.5) === 20, angleToValue(270, 12, 28, 0.5));
check('angleToValue(140) rounds to 12.5', angleToValue(140, 12, 28, 0.5) === 12.5, angleToValue(140, 12, 28, 0.5));
check('angleToValue(100), in the gap nearer the start (135°), is 12', angleToValue(100, 12, 28, 0.5) === 12, angleToValue(100, 12, 28, 0.5));
check('angleToValue(60), in the gap nearer the end (45°), is 28', angleToValue(60, 12, 28, 0.5) === 28, angleToValue(60, 12, 28, 0.5));
check('angleToValue(-90) is the same point as 270, so 20', angleToValue(-90, 12, 28, 0.5) === 20, angleToValue(-90, 12, 28, 0.5));
check('angleToValue(300) with step 1 is 22', angleToValue(300, 12, 28, 1) === 22, angleToValue(300, 12, 28, 1));

// ---- status from hvac_action only
const C = (state, a) => ({ state, attributes: a || {} });
check('idle below the target is idle (the switching margin)', statusOf(C('heat', { hvac_action: 'idle', temperature: 20, current_temperature: 19.5 })).key === 'idle', statusOf(C('heat', { hvac_action: 'idle', temperature: 20, current_temperature: 19.5 })));
check('heating is heating', statusOf(C('heat', { hvac_action: 'heating' })).key === 'heating');
check('preheating counts as heating', statusOf(C('heat', { hvac_action: 'preheating' })).key === 'heating');
check('off is off', statusOf(C('off', { hvac_action: 'off' })).key === 'off');
check('unavailable is unavailable', statusOf(C('unavailable')).key === 'unavailable');
check('a missing entity is unavailable', statusOf(undefined).key === 'unavailable');
{ const s = statusOf(C('heat', {})); check('no hvac_action: other, with the state word', s.key === 'other' && s.word === 'Heat', s); }
{ const s = statusOf(C('heat_cool', {})); check('no hvac_action, heat_cool: "Heat cool"', s.word === 'Heat cool', s); }

// ---- next change. now: Tuesday 8 Dec 2026, 21:30 local
const NOW = new Date(2026, 11, 8, 21, 30).getTime();
const at = (d, h, m) => new Date(2026, 11, d, h, m).toISOString();
const T = (iso, a) => ({ state: iso, attributes: Object.assign({ device_class: 'timestamp' }, a || {}) });
const V = (v) => ({ state: String(v), attributes: { unit_of_measurement: '°C' } });
{
  const r = nextChange({ time: T(at(8, 23, 0)), temp: V(20), target: 20, now: NOW, lang: 'en-GB' });
  check('next slot keeps the same temperature as the target: hidden', r === null, r);
}
{
  const r = nextChange({ time: T(at(8, 23, 0)), temp: V(20.04), target: 20, now: NOW, lang: 'en-GB' });
  check('equal to within 0.05: hidden', r === null, r);
}
{
  const r = nextChange({ time: T(at(9, 3, 0)), temp: V(21), target: 20, now: NOW, lang: 'en-GB' });
  check('tomorrow 03:00 → "Next: 21° Wed 03:00"', r && r.text === 'Next: 21° Wed 03:00' && r.temp === 21, r);
}
{
  const r = nextChange({ time: T(at(8, 23, 0)), temp: V(18.5), target: 20, now: NOW, lang: 'en-GB' });
  check('today 23:00 → "Next: 18.5° at 23:00"', r && r.text === 'Next: 18.5° at 23:00', r);
}
{
  const r = nextChange({ time: T(at(9, 3, 0)), target: 20, now: NOW, lang: 'en-GB' });
  check('time only → "Next change Wed 03:00"', r && r.text === 'Next change Wed 03:00' && r.temp === null, r);
}
{
  const r = nextChange({ time: T(at(8, 23, 0)), temp: V('unavailable'), target: 20, now: NOW, lang: 'en-GB' });
  check('temperature unavailable → time only', r && r.text === 'Next change 23:00', r);
}
check('a time in the past → hidden', nextChange({ time: T(at(8, 20, 0)), temp: V(21), target: 20, now: NOW, lang: 'en-GB' }) === null);
check('time unavailable → hidden', nextChange({ time: { state: 'unavailable', attributes: {} }, temp: V(21), target: 20, now: NOW }) === null);
check('time not a date → hidden', nextChange({ time: { state: 'soon', attributes: {} }, temp: V(21), target: 20, now: NOW }) === null);
check('no time → hidden', nextChange({ temp: V(21), target: 20, now: NOW }) === null);
{
  const sch = { state: 'off', attributes: { next_event: at(12, 4, 0) } };
  const r = nextChange({ time: sch, temp: V(22), target: 20, now: NOW, lang: 'en-GB' });
  check('schedule helper next_event → "Next: 22° Sat 04:00"', r && r.text === 'Next: 22° Sat 04:00', r);
}
{
  const r = nextChange({ time: T(at(9, 3, 0)), temp: V(21), target: null, now: NOW, lang: 'en-GB' });
  check('no target known → still shown', r && r.text === 'Next: 21° Wed 03:00', r);
}
{
  const a = { name: 'A', change: { at: new Date(at(9, 3, 0)) } }, b = { name: 'B', change: { at: new Date(at(8, 23, 0)) } };
  check('soonest picks the earlier', soonest([a, b, { name: 'C', change: null }]) === b);
  check('soonest of nothing is null', soonest([{ name: 'C', change: null }]) === null && soonest([]) === null);
}

// ---- trend: the change over the last hour, ±0.3 dead band (t in seconds)
const s0 = NOW / 1000;
check('up 0.5 in an hour → up', trendOf([{ t: s0 - 4000, v: 20 }, { t: s0 - 600, v: 20.5 }], s0) === 'up');
check('down 0.4 → down', trendOf([{ t: s0 - 4000, v: 21 }, { t: s0 - 60, v: 20.6 }], s0) === 'down');
check('up 0.2 → flat', trendOf([{ t: s0 - 4000, v: 21 }, { t: s0 - 60, v: 21.2 }], s0) === 'flat');
check('no reading an hour ago → null', trendOf([{ t: s0 - 600, v: 21 }], s0) === null);
check('no points → null', trendOf([], s0) === null && trendOf(undefined, s0) === null);
check('latest reading unusable → null', trendOf([{ t: s0 - 4000, v: 21 }, { t: s0 - 60, v: null }], s0) === null);

// ---- coldest, warmest, average
{
  const rows = [{ name: 'A', v: 21 }, { name: 'B', v: 19.5 }, { name: 'C', v: null }, { name: 'D', v: 22.3 }];
  const x = extremes(rows);
  check('extremes: coldest B, warmest D', x && x.cold.name === 'B' && x.warm.name === 'D', x);
  check('extremes with one reading → null', extremes([{ name: 'A', v: 20 }, { name: 'B', v: null }]) === null);
  check('average ignores missing', near(average(rows), (21 + 19.5 + 22.3) / 3), average(rows));
  check('average of nothing is null', average([{ name: 'A', v: null }]) === null);
}

// ---- window alert: open windows while heating
{
  const w = [{ id: 'binary_sensor.a', name: 'Kitchen window', state: 'on', last_changed: new Date(NOW - 12 * 60000).toISOString() }, { id: 'binary_sensor.b', name: 'Hall window', state: 'off' }];
  check('not heating → no alert', windowAlert(w, false, NOW) === null);
  const a = windowAlert(w, true, NOW);
  check('one open while heating → count 1, its name, open 12 min', a && a.count === 1 && a.first.name === 'Kitchen window' && a.first.id === 'binary_sensor.a' && a.first.mins === 12, a);
  check('unavailable is not open', windowAlert([{ id: 'x.y', name: 'X', state: 'unavailable' }], true, NOW) === null);
  const two = windowAlert([w[0], Object.assign({}, w[1], { state: 'on' })], true, NOW);
  check('two open → count 2', two && two.count === 2, two);
  check('no windows → no alert', windowAlert([], true, NOW) === null && windowAlert(undefined, true, NOW) === null);
}

// ---- hourly scale: true scale, at least 8 degrees
{
  const s = hourScale([10, 11, 11, 9]);
  check('hourScale spans at least 8 and holds 9..11', s.hi - s.lo >= 8 && s.lo <= 9 && s.hi >= 11 && Number.isInteger(s.lo) && Number.isInteger(s.hi), s);
  const w = hourScale([2, 15]);
  check('hourScale wider than 8 keeps the data', w.lo <= 2 && w.hi >= 15, w);
  const n = hourScale([null, 12, null]);
  check('hourScale ignores missing', n.lo <= 12 && n.hi >= 12 && n.hi - n.lo >= 8, n);
  check('hourScale of nothing is a sensible default', eq(hourScale([]), { lo: 6, hi: 14 }), hourScale([]));
}

// ---- heating hours and hourly attributes, from history rows (compact and long forms)
{
  const start = 1000 * 3600;
  const rows = [
    { s: 'heat', a: { hvac_action: 'idle', current_temperature: 20 }, lu: start },
    { s: 'heat', a: { hvac_action: 'heating', current_temperature: 19.5 }, lu: start + 2 * 3600 + 600 },
    { state: 'heat', attributes: { hvac_action: 'idle', current_temperature: 20.5 }, last_updated: new Date((start + 3 * 3600 + 100) * 1000).toISOString() },
  ];
  const h = heatingHours(rows, start, 5, start + 5 * 3600);
  check('heatingHours: hour 2 and 3 (still heating at the start of 3)', eq(h, [false, false, true, true, false]), h);
  check('heatingHours of nothing: all false', eq(heatingHours([], start, 3, start + 3 * 3600), [false, false, false]));
  const v = attrHourly(rows, start, 5, 'current_temperature', start + 5 * 3600);
  check('attrHourly: 20, 20, then between, then 20.5', v[0] === 20 && v[1] === 20 && v[2] > 19.5 && v[2] < 20 && near(v[4], 20.5), v);
  const out = attrHourly([{ s: 'cloudy', a: { temperature: 11 }, lu: start }], start, 3, 'temperature', start + 3 * 3600);
  check('attrHourly reads a weather temperature', eq(out, [11, 11, 11]), out);
  const gap = attrHourly([{ s: 'unavailable', a: {}, lu: start }], start, 2, 'current_temperature', start + 2 * 3600);
  check('attrHourly: unavailable leaves gaps', eq(gap, [null, null]), gap);
}

// ---- drawings: the dial, weather icons, the small chart
{
  const pal = CLIMATE.dark;
  const knobAt = (svg) => { const m = svg.match(/class="knob" cx="([\d.-]+)" cy="([\d.-]+)"/); return m ? [+m[1], +m[2]] : null; };
  const hot = dialSvg({ min: 12, max: 28, now: 19.6, target: 20.5, key: 'heating', id: 'a', pal });
  check('dial heating: one knob, one now-dot, a dotted gap arc', (hot.match(/class="knob"/g) || []).length === 1 && (hot.match(/class="now"/g) || []).length === 1 && /class="gap"/.test(hot) && /stroke-dasharray/.test(hot), hot.length);
  const idle = dialSvg({ min: 12, max: 28, now: 20.2, target: 20, key: 'idle', id: 'b', pal });
  check('dial idle: no gap arc', !/class="gap"/.test(idle));
  const oth = dialSvg({ min: 12, max: 28, now: 20, target: 21, key: 'other', id: 'o', pal });
  check('dial with no hvac_action: neutral, not the idle accent', !oth.includes(pal.idle) && !oth.includes(pal.ringIdle), oth.length);
  const end = knobAt(dialSvg({ min: 12, max: 28, now: 20, target: 40, key: 'idle', id: 'c', pal }));
  const a = 405 * Math.PI / 180, want = [150 + 118 * Math.cos(a), 150 + 118 * Math.sin(a)];
  check('dial: a target above the range pins the knob to the end', end && Math.abs(end[0] - want[0]) < 0.5 && Math.abs(end[1] - want[1]) < 0.5, [end, want]);
  check('dial: no current temperature, no now-dot', !/class="now"/.test(dialSvg({ min: 12, max: 28, now: null, target: 20, key: 'idle', id: 'd', pal })));
  check('dial: no target, no knob', !/class="knob"/.test(dialSvg({ min: 12, max: 28, now: 20, target: null, key: 'unavailable', id: 'e', pal })));
  check('dial: end labels 12° and 28°', />12°</.test(idle) && />28°</.test(idle));
  check('dial: 17 ticks for 12–28', (idle.match(/class="tk"/g) || []).length === 17, (idle.match(/class="tk"/g) || []).length);
  check('dial: gradient ids are unique per dial', /id="clg-a"/.test(hot) && /id="clg-b"/.test(idle));
  const bad = WX_CONDITIONS.filter((c) => !wxIcon(c, CLIMATE.wx).startsWith('<svg'));
  check('every weather condition has an icon', WX_CONDITIONS.length >= 15 && !bad.length, bad);
  check('light-theme icons use their own greys (clouds stay visible on light glass)', wxIcon('cloudy', CLIMATE.wxLight).includes(CLIMATE.wxLight.cloud) && CLIMATE.wxLight.cloud !== CLIMATE.wx.cloud);
  check('an unknown condition gets the cloudy icon', wxIcon('martian-dust', CLIMATE.wx) === wxIcon('cloudy', CLIMATE.wx));
  const sp = sparkSvg({ vals: [20, 20.2, null, 20.4, 20.5], outside: [10, 10, 11, 11, 11], heat: [false, true, false, false, true], lo: 9, hi: 22, w: 300, h: 64, pal });
  check('small chart: a gap splits the line into two paths', (sp.match(/class="ln"/g) || []).length === 2, (sp.match(/class="ln"/g) || []).length);
  check('small chart: two heating bands and an outside line', (sp.match(/class="hb"/g) || []).length === 2 && (sp.match(/class="out"/g) || []).length === 1);
  { const sp2 = sparkSvg({ vals: [20, 20.5, 21], outside: [4, 4.5, 5], heat: [], lo: 3, hi: 22, w: 300, h: 40, pal });
    const ys = [...sp2.match(/class="ln" d="([^"]+)"/)[1].matchAll(/[\d.]+ ([\d.]+)/g)].map((m) => +m[1]);
    check('small chart: each line has its own scale, so a 1° change indoors is not flattened by a cold outside', Math.max(...ys) - Math.min(...ys) >= 10, ys); }
  check('small chart: no outside data, no outside line', !/class="out"/.test(sparkSvg({ vals: [20, 21], outside: null, heat: [], lo: 9, hi: 22, w: 300, h: 64, pal })));
}

const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => console.log(r.join('  ')));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
