/* Checks the Vacuum page as drawn: the base station drawing and its labels, the state wording (drying is not a run, no line
   repeats the title), care times in each sensor's unit, picking rooms (numbers follow the robot's own room order), Sweep or
   Sweep + mop (the mode is set before the rooms are sent), the run view (NOW IN, room i of n, next), runs started elsewhere,
   station work mid-run, a map with no rooms, an unavailable station sensor, a robot that is not a Dreame, the Next line,
   text that fits, and reduced motion. Usage: node dev/vacuum.mjs   Uses made-up mock data only. Exits 1 if any check fails. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : (typeof x === 'string' ? x : JSON.stringify(x))]);
const browser = await chromium.launch();
const TIME = new Date(2026, 9, 27, 8, 12, 0); /* Tuesday */
const RUN = { 'sensor.robot_state': ['sweeping_and_mopping', {}], 'vacuum.robot': ['cleaning', { friendly_name: 'Robot vacuum' }], 'sensor.robot_cleaning_progress': ['45', { unit_of_measurement: '%' }], 'sensor.robot_current_room': ['Kitchen', {}], 'sensor.robot_cleaning_time': ['12', { unit_of_measurement: 'min' }] };

/* opens the Vacuum page; opts: { cfg, states (overrides), reduced } */
async function open(opts = {}) {
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 800 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (opts.reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: TIME });
  await page.setContent('<!doctype html><html><body style="margin:0"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => {
    window.__ws = []; window.__calls = [];
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { light: {}, climate: {}, script: {}, vacuum: {}, dreame_vacuum: {} }, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] },
      callService: (d, s, data) => { const c = { d, s, data, t0: performance.now() }; window.__calls.push(c); return new Promise((res) => setTimeout(() => { c.t1 = performance.now(); res(); }, 50)); },
      callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
    e._setPage('vacuum');
  }, { cfg: opts.cfg || base, st: mkStates(opts.states || {}), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.clock.runFor(1500); await page.waitForTimeout(300);
  return { page, errors };
}
const setStates = async (page, over) => {
  await page.evaluate((st) => { const e = document.querySelector('oriel-shell'); e.hass = Object.assign({}, e.hass, { states: st }); }, mkStates(over));
  await page.clock.runFor(500); await page.waitForTimeout(150);
};
const tap = async (page, sel) => { await page.evaluate((s) => document.querySelector('oriel-shell').shadowRoot.querySelector(s).click(), sel); await page.clock.runFor(100); await page.waitForTimeout(50); };
const confirm = async (page) => { await page.clock.runFor(600); await tap(page, '#vcCG'); await page.clock.runFor(400); await page.waitForTimeout(100); };
const read = (page) => page.evaluate(() => {
  const r = document.querySelector('oriel-shell').shadowRoot, g = (id) => r.getElementById(id);
  const shown = (e) => !!e && !e.closest('.hide') && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0;
  const txt = (id) => (shown(g(id)) ? g(id).textContent.replace(/\s+/g, ' ').trim() : '');
  const rows = new Set([...r.querySelectorAll('#vcRooms button.vcR')].filter(shown).map((b) => Math.round(b.getBoundingClientRect().top))).size;
  const rooms = [...r.querySelectorAll('#vcRooms button.vcR')].map((b) => ({ id: +b.dataset.id, cls: b.className, n: b.querySelector('.n') && shown(b.querySelector('.n')) ? b.querySelector('.n').textContent.trim() : '', txt: b.textContent.replace(/\s+/g, ' ').trim() }));
  const lbl = (p) => { const e = r.querySelector('.vcLbl[data-part="' + p + '"]'); return shown(e) ? { txt: e.textContent.replace(/\s+/g, ' ').trim(), bad: e.classList.contains('bad') } : null; };
  const out = [...r.querySelectorAll('#vcArt .vcOut')].find(shown);
  const care = [...r.querySelectorAll('#vcCare .vcRing')].filter(shown).map((e) => ({ txt: e.textContent.replace(/\s+/g, ' ').trim(), cls: e.className, col: getComputedStyle(e.querySelector('small')).color }));
  const stm = r.querySelector('#vaSteam .stm');
  const all = g('vcWrap').innerText;
  return {
    state: txt('vcState'), line: txt('vcLine'), last: txt('vcLast'), next: txt('vcNext'), base: txt('vcBaseLine'), baseBad: !!g('vcBaseLine') && g('vcBaseLine').classList.contains('bad'),
    now: txt('vcNow'), picked: txt('vcPicked'), go: shown(g('vcGoB')) ? txt('vcGoB') : null, rooms, care, all,
    robot: !!r.querySelector('#vcArt #vaRobot'), steam: !!r.querySelector('#vcArt #vaSteam') && shown(r.querySelector('#vaSteam')), tanks: r.querySelectorAll('#vcArt .vaTank').length,
    mop: lbl('mop'), clean: lbl('clean_water'), dust: lbl('dust_bag'),
    rows, toast: g('vcToast').getBoundingClientRect(), bar: g('vcBar').getBoundingClientRect(),
    out: out ? { col: getComputedStyle(out).color, txt: out.textContent.trim(), w: +getComputedStyle(out).fontWeight, s: parseFloat(getComputedStyle(out).fontSize) } : null,
    keys: [...r.querySelectorAll('#vcBar button[data-k]')].filter(shown).map((b) => b.dataset.k),
    modes: [...r.querySelectorAll('#vcMode button[data-mode]')].filter(shown).map((b) => b.dataset.mode + (b.classList.contains('on') ? '*' : '')),
    stmAnim: stm ? getComputedStyle(stm).animationName : null,
  };
});
const shot = (page, n) => process.env.SHOTS ? page.screenshot({ path: process.env.SHOTS + '/vacuum-' + n + '.png' }) : null;
const calls = (page) => page.evaluate(() => window.__calls.map((c) => ({ d: c.d, s: c.s, data: c.data, t0: c.t0, t1: c.t1 })));

// 1. docked and drying after a run: not a run, the room is not "cleaning", the mop label says Drying
{
  const { page, errors } = await open({ states: { 'sensor.robot_state': ['drying', {}] } });
  const v = await read(page);
  check('drying: title Docked, line "Drying the mop"', v.state === 'Docked' && v.line === 'Drying the mop', [v.state, v.line]);
  check('drying: no "Run in progress", no room cleaning', !/run in progress/i.test(v.all) && !v.rooms.some((x) => /\bact\b/.test(x.cls)), v.rooms);
  check('drying: robot on the ramp with steam, mop label "Drying"', v.robot && v.steam && v.mop && /Drying/.test(v.mop.txt), v.mop);
  check('drying: rooms can be picked and Clean shows', v.rooms.length === 5 && !v.rooms.some((x) => /\boff\b/.test(x.cls)) && v.go !== null, v.go);
  check('no missing wording ("undefined" or "{")', !/undefined|\{/.test(v.all), v.all.slice(0, 200));
  // 2. care: soonest first, in each sensor's own unit
  check('care: Wheels "30 h left" amber, Filter "4 days left", Scale inhibitor "about 24 months left"',
    v.care.length === 3 && /Wheels.*30 h left/.test(v.care[0].txt) && /warn/.test(v.care[0].cls) && /Filter.*4 days left/.test(v.care[1].txt) && /Scale inhibitor.*about 24 months left/.test(v.care[2].txt), v.care);
  check('care: the amber one is coloured, not grey like the others', v.care.length === 3 && v.care[0].col !== v.care[1].col, v.care.map((x) => x.col));
  check('station labels: Clean water and Dust bag "Installed"', v.clean && /Clean water.*Installed/.test(v.clean.txt) && v.dust && !v.dust.bad, [v.clean, v.dust]);
  await shot(page, 'drying');
  check('drying: no page errors', !errors.length, errors);
  await page.close();
}

// 3–5, 7. picking rooms, the mode, starting, the run, the end of the run
{
  const { page, errors } = await open();
  await tap(page, '#vcRooms button.vcR[data-id="2"]'); await tap(page, '#vcRooms button.vcR[data-id="1"]');
  let v = await read(page);
  const n = (id) => (v.rooms.find((x) => x.id === id) || {}).n;
  await shot(page, 'picked');
  check('pick Hallway then Kitchen: numbers follow the robot\'s order (Kitchen 1, Hallway 2)', n(1) === '1' && n(2) === '2', v.rooms);
  check('picked line "Kitchen → Hallway", button "Clean 2 rooms"', v.picked === 'Kitchen → Hallway' && v.go === 'Clean 2 rooms', [v.picked, v.go]);
  check('mode: Sweep and Sweep + mop, Sweep + mop lit', v.modes.join() === 'sweep,mop*', v.modes);
  await tap(page, '#vcRooms button.vcR[data-id="1"]'); v = await read(page);
  check('unpick Kitchen: Hallway shows 1', n(2) === '1' && !n(1), v.rooms);
  await tap(page, '#vcRooms button.vcR[data-id="1"]');
  await tap(page, '#vcMode button[data-mode="sweep"]'); await tap(page, '#vcGoB');
  const conf = await page.evaluate(() => document.querySelector('oriel-shell').shadowRoot.getElementById('vcCP').textContent);
  check('confirm names the rooms in order and the mode', /Kitchen, then Hallway/.test(await page.evaluate(() => document.querySelector('oriel-shell').shadowRoot.getElementById('vcCT').textContent)) && /Sweep/.test(conf), conf);
  await confirm(page);
  const c = await calls(page);
  check('mode set first, then the rooms: select sweeping, then segments [1, 2]', c.length === 2 && c[0].s === 'select_option' && c[0].data.option === 'sweeping' && c[1].s === 'vacuum_clean_segment' && JSON.stringify(c[1].data.segments) === '[1,2]', c);
  check('the rooms are sent only after the mode call has finished', c.length === 2 && c[0].t1 !== undefined && c[1].t0 >= c[0].t1, c.map((x) => [x.t0, x.t1]));
  // 5. running
  await setStates(page, Object.assign({}, RUN, { 'select.robot_mode': ['sweeping', { options: ['sweeping', 'mopping', 'sweeping_and_mopping', 'mopping_after_sweeping'] }] }));
  v = await read(page);
  check('running: ramp empty, bold "Out cleaning"', !v.robot && v.out && v.out.txt === 'Out cleaning' && v.out.w >= 600 && v.out.s >= 20, v.out);
  check('running: NOW IN Kitchen, Room 1 of 2, Hallway next, 45 % of the whole clean', /Kitchen/.test(v.now) && /Room 1 of 2/.test(v.now) && /Hallway next/.test(v.now) && /45%/.test(v.now) && /of the whole clean/.test(v.now), v.now);
  check('running: Kitchen cleaning, Hallway next, rooms cannot be picked', /\bact\b/.test(v.rooms.find((x) => x.id === 1).cls) && /\bnext\b/.test(v.rooms.find((x) => x.id === 2).cls) && v.rooms.every((x) => /\boff\b/.test(x.cls) || /\bact\b|\bnext\b/.test(x.cls)), v.rooms);
  await shot(page, 'running');
  check('running: the rooms stay on one row (no row over the drawing)', v.rows === 1, v.rows);
  check('running: "Out cleaning" is shown on the ramp (its contrast in every theme is checked in case 16)', !!(v.out && v.out.col), v.out && v.out.col);
  check('running: the toast does not cover the bar', v.toast.top >= v.bar.bottom - 1 || v.toast.height === 0, [v.toast.top, v.bar.bottom]);
  check('running: bar Pause, Stop, Send home', v.keys.join() === 'pause,stop,dock' && v.go === null && /Send home/.test(v.all), v.keys);
  check('running: line "Sweep · 2 rooms", "Cleaning for 12 min"', v.state === 'Cleaning' && v.line === 'Sweep · 2 rooms' && /Cleaning for 12 min/.test(v.last), [v.line, v.last]);
  await tap(page, '#vcRooms button.vcR[data-id="3"]'); v = await read(page);
  check('running: tapping a room picks nothing', !v.rooms.some((x) => /\bsel\b/.test(x.cls)), v.rooms);
  // the robot passes through a room nobody picked: Kitchen is done, so it must not show "next" again
  await setStates(page, Object.assign({}, RUN, { 'sensor.robot_current_room': ['Bathroom', {}], 'sensor.robot_cleaning_progress': ['55', { unit_of_measurement: '%' }] })); v = await read(page);
  check('passing through an unpicked room: Kitchen (done) is not "next", Hallway still is', !/\bnext\b/.test(v.rooms.find((x) => x.id === 1).cls) && /\bnext\b/.test(v.rooms.find((x) => x.id === 2).cls), v.rooms.map((x) => x.cls));
  // a different clean started from the app while the old one is paused: progress starts again, the old queue goes
  await setStates(page, Object.assign({}, RUN, { 'sensor.robot_current_room': ['Living room', {}], 'sensor.robot_cleaning_progress': ['3', { unit_of_measurement: '%' }] })); v = await read(page);
  check('a new run (progress starts again): no "next", no "Room i of n"', !v.rooms.some((x) => /\bnext\b/.test(x.cls)) && !/Room \d of/.test(v.now), [v.now, v.rooms.map((x) => x.cls)]);
  // 7. the run ends
  await setStates(page, {}); v = await read(page);
  check('run over: no next, no cleaning room, the queue is gone', !v.rooms.some((x) => /\bnext\b|\bact\b/.test(x.cls)) && !v.now && v.robot, v.rooms);
  check('start, run and end: no page errors', !errors.length, errors);
  await page.close();
}

// 6. a run started elsewhere: only the current room
{
  const { page } = await open({ states: Object.assign({}, RUN, { 'sensor.robot_current_room': ['Hallway', {}] }) });
  const v = await read(page);
  check('started elsewhere: NOW IN Hallway, no "of 2", no next', /Hallway/.test(v.now) && !/of 2/.test(v.now) && !v.rooms.some((x) => /\bnext\b/.test(x.cls)), v.now);
  await page.close();
}

// 8. washing the mop in the middle of a run
{
  const { page } = await open({ states: { 'sensor.robot_state': ['washing', {}], 'vacuum.robot': ['cleaning', {}], 'sensor.robot_cleaning_progress': ['60', { unit_of_measurement: '%' }] } });
  const v = await read(page);
  check('washing mid-run: robot on the ramp, mop label "Washing", no Clean, rooms locked', v.robot && v.mop && /Washing/.test(v.mop.txt) && v.go === null && v.rooms.every((x) => /\boff\b/.test(x.cls)), [v.mop, v.go]);
  await shot(page, 'washing');
  check('washing mid-run: no room "cleaning"', !v.rooms.some((x) => /\bact\b/.test(x.cls)), v.rooms);
  await page.close();
}

// 9. a map camera with no rooms
{
  const { page, errors } = await open({ states: { 'camera.robot_map': ['idle', { friendly_name: 'Robot map' }] } });
  const v = await read(page);
  check('no rooms: no room buttons, the whole-floor button "Clean downstairs"', !v.rooms.length && v.go === 'Clean downstairs', [v.rooms.length, v.go]);
  check('no rooms: no page errors', !errors.length, errors);
  await page.close();
}

// 10. an unavailable station sensor
{
  const { page } = await open({ states: { 'sensor.robot_clean_water_tank_status': ['unavailable', {}] } });
  const v = await read(page);
  check('station sensor unavailable: label "–", not red; base line not red', v.clean && /–/.test(v.clean.txt) && !v.clean.bad && !v.baseBad, [v.clean, v.base]);
  await page.close();
}

// 11. a robot that is not a Dreame, with no base station
{
  const cfg = structuredClone(base); cfg.vacuum.vacuums = [{ name: 'Upstairs vacuum', entity: 'vacuum.upstairs' }];
  const { page, errors } = await open({ cfg, states: { 'vacuum.upstairs': ['docked', { friendly_name: 'Upstairs vacuum', battery_level: 90 }] } });
  const v = await read(page);
  check('not a Dreame: no rooms, Start and Dock, plain dock', !v.rooms.length && v.go === 'Start' && v.keys.includes('dock') && v.tanks === 0 && v.robot, [v.go, v.keys, v.tanks]);
  check('not a Dreame: no page errors', !errors.length, errors);
  await page.close();
}

// 12. the Next line
{
  const { page } = await open();
  let v = await read(page);
  check('next: "Next today 10:00" (weekdays at 10:00, Tuesday 08:12)', /Next today 10:00/.test(v.next), v.next);
  await setStates(page, { 'automation.vacuum_weekdays': ['off', { friendly_name: 'Vacuum on weekdays' }] }); v = await read(page);
  check('next: automation off → "Schedule off"', /Schedule off/.test(v.next), v.next);
  await page.close();
}

// 15. phone: one column — state, drawing, rooms two per row, the bar above the tab bar, care and base station, other vacuums
{
  const { page, errors } = await open({ w: 390, h: 844 });
  const o = await page.evaluate(() => {
    const r = document.querySelector('oriel-shell').shadowRoot, g = (id) => r.getElementById(id), top = (e) => Math.round(e.getBoundingClientRect().top);
    const rooms = [...r.querySelectorAll('#vcRooms .vcR')].map(top);
    const vis = (e) => getComputedStyle(e).display !== 'none' && e.getClientRects().length && !e.closest('.hide');
    const small = [...g('vcWrap').querySelectorAll('button,[role=button]')].filter(vis).filter((b) => !b.closest('#vcConf,#vcMenu')).map((b) => [b.id || b.className || b.textContent.trim().slice(0, 12), Math.round(b.getBoundingClientRect().height)]).filter((x) => x[1] < 44);
    const bar = g('vcBar').getBoundingClientRect(), tabs = g('tabs').getBoundingClientRect();
    return { order: ['vcLeft', 'vcArt', 'vcRooms', 'vcLeft2', 'vcOther'].map((id) => top(g(id))), rooms, small, barBottom: Math.round(bar.bottom), barTop: Math.round(bar.top), tabsTop: Math.round(tabs.top), wide: g('pages').scrollWidth - g('pages').clientWidth, labels: [...r.querySelectorAll('.vcLbl')].filter(vis).length };
  });
  check('phone: state, drawing, rooms, care and base, other vacuums, top to bottom', o.order.every((y, i) => i === 0 || y > o.order[i - 1]), o.order);
  check('phone: rooms two per row', o.rooms.length === 5 && o.rooms[0] === o.rooms[1] && o.rooms[2] > o.rooms[1] && o.rooms[2] === o.rooms[3], o.rooms);
  check('phone: the bar shows above the tab bar', o.barBottom <= o.tabsTop && o.barTop > 0 && o.barTop < 844, [o.barTop, o.barBottom, o.tabsTop]);
  check('phone: every button at least 44 px high', !o.small.length, o.small);
  check('phone: no sideways scrolling, no tiny labels on the scaled drawing', o.wide <= 0 && o.labels === 0, [o.wide, o.labels]);
  check('phone: no page errors', !errors.length, errors);
  await page.close();
}

// 14. reduced motion: the steam does not move
{
  const { page } = await open({ reduced: true, states: { 'sensor.robot_state': ['drying', {}] } });
  const v = await read(page);
  check('reduced motion: steam has no animation', v.stmAnim === 'none', v.stmAnim);
  await page.close();
}
// 16. the drawing in every theme: the station stands out from the page (light themes: a white station, dark themes: a graphite one
//     tinted by the theme), "Out cleaning" reads on the ramp, and no part label sits on the drawing
{
  const { THEMES } = await import('../src/theme/themes.js');
  const lum = (c) => { const m = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v = +v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const hex2rgb = (h) => 'rgb(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',') + ')';
  const bad = [], tops = {};
  for (const id of Object.keys(THEMES)) {
    const cfg = structuredClone(base); cfg.general = Object.assign({}, cfg.general, { theme: id });
    const { page } = await open({ cfg, states: RUN });
    const o = await page.evaluate(() => {
      const r = document.querySelector('oriel-shell').shadowRoot, f = (e) => e && getComputedStyle(e).fill;
      const t = r.querySelectorAll('#vaTower > polygon'), ramp = r.querySelector('#vaRamp > polygon:last-of-type'), out = r.querySelector('.vcOut');
      return { top: f(t[2]), left: f(t[1]), right: f(t[0]), ramp: f(r.querySelectorAll('#vaRamp > polygon')[2]), outInk: out && !out.closest('.hide') ? getComputedStyle(out).color : null };
    });
    const pageBg = THEMES[id].base ? hex2rgb(THEMES[id].base) : 'rgb(184,168,150)';
    tops[id] = o.top;
    const best = o.top ? Math.max(...[o.top, o.left, o.right].map((c) => ratio(c, pageBg))) : 0; /* the face that stands out most: the lit top on dark themes, a shaded side on light ones */
    if (best < 1.5) bad.push(`${id}: station faces ${o.top} ${o.left} ${o.right} vs page ${pageBg}: best ${best.toFixed(2)}`);
    if (THEMES[id].style !== 'dark' && lum(o.top) < 0.6) bad.push(`${id}: light theme but the station is dark (${o.top})`);
    if (!o.outInk || ratio(o.outInk, o.ramp) < 4.5) bad.push(`${id}: "Out cleaning" ${o.outInk} on ramp ${o.ramp} = ${o.outInk ? ratio(o.outInk, o.ramp).toFixed(2) : '-'}`);
    await page.close();
  }
  check('every theme: the station stands out from the page, white on light themes, and "Out cleaning" reads on the ramp', bad.length === 0, bad);
  check('dark themes: the station is tinted by the theme (Cocoa Bark and Midnight Signal differ)', tops['cocoa-bark'] !== tops['midnight-signal'], [tops['cocoa-bark'], tops['midnight-signal']]);
  const { page } = await open({});
  const over = await page.evaluate(() => {
    const r = document.querySelector('oriel-shell').shadowRoot, svg = r.querySelector('#vcPic svg'), shapes = [...r.querySelectorAll('#vaTower polygon, #vaRamp polygon')];
    const out = [];
    r.querySelectorAll('.vcLbl').forEach((l) => {
      const q = l.querySelector('b').getBoundingClientRect(), s2 = l.querySelector('small').getBoundingClientRect(), m = svg.getScreenCTM().inverse();
      for (const b of [q, s2]) for (let i = 0; i <= 6; i++) for (let j = 0; j <= 2; j++) {
        const pt = svg.createSVGPoint(); pt.x = b.left + b.width * i / 6; pt.y = b.top + b.height * j / 2; const p = pt.matrixTransform(m);
        if (shapes.some((s) => s.isPointInFill(p))) { out.push(l.dataset.part); return; }
      }
    });
    return [...new Set(out)];
  });
  check('no part label sits on the drawing', over.length === 0, over);
  await page.close();
}

await browser.close();

// 13. text fits its boxes at 1280 x 800 and other sizes, normal text and 25 % larger
try { execFileSync(process.execPath, ['dev/overflow.mjs'], { encoding: 'utf8', env: Object.assign({}, process.env, { PAGES: 'vacuum' }) }); check('text fits (dev/overflow.mjs, vacuum page)', true); }
catch (e) { check('text fits (dev/overflow.mjs, vacuum page)', false, (e.stdout || '').split('\n').filter((l) => /FAIL/.test(l)).slice(0, 6).join(' | ')); }

let bad = 0; results.forEach(([s, n, x]) => { if (s === 'FAIL') bad++; console.log(s.padEnd(5), n, s === 'FAIL' ? x : ''); });
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
