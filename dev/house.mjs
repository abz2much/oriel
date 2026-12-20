/* Checks the Home house drawing as drawn on the card: walls and furniture instead of the old glass box and energy kit,
   room labels and their taps, the presence glow, the roof panels, the battery level and colour, the tap areas,
   older configs, no plan at all, a party wall, the view from the back, speed with a big plan, and the phone.
   Usage: node dev/house.mjs   Uses made-up mock data only. Exits 1 if any check fails. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';
import { ENERGY, HOUSE_ART } from '../src/theme/fixed.js';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : (typeof x === 'string' ? x : JSON.stringify(x))]);
const browser = await chromium.launch();
const clone = (o) => JSON.parse(JSON.stringify(o));
/* the house as a 0.8.0 config wrote it: no room types, no garden, kit or view */
const OLD_HOUSE = { scale: 1.2, floors: [
  { name: 'Ground floor', rooms: [{ name: 'Living room', rect: [0, 0, 5, 6], temperature: 'sensor.living_room_temperature', presence: 'binary_sensor.living_room_presence' }, { name: 'Kitchen', rect: [5, 0, 5, 3.5], temperature: 'sensor.kitchen_temperature', presence: 'binary_sensor.kitchen_presence' }, { name: 'Hall', rect: [5, 3.5, 5, 2.5] }] },
  { name: 'First floor', rooms: [{ name: 'Bedroom', rect: [0, 0, 5, 6], temperature: 'sensor.bedroom_temperature', presence: 'binary_sensor.bedroom_presence' }, { name: 'Bedroom 2', rect: [5, 0, 5, 3.2] }, { name: 'Bathroom', rect: [5, 3.2, 5, 2.8] }] }] };
const withHouse = (h) => { const c = clone(base); c.home.house = Object.assign({}, h); return c; };

async function open(cfg, opts = {}) {
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 800 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setContent('<!doctype html><html><body style="margin:0"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => {
    window.__ws = []; window.__api = []; window.__info = [];
    document.addEventListener('hass-more-info', (e) => window.__info.push(e.detail.entityId));
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { light: {}, climate: {}, script: {} }, language: 'en-GB', locale: { language: 'en-GB' },
      config: { currency: 'GBP', components: [] }, callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
    e._setPage('home');
  }, { cfg, st: mkStates(opts.states || {}), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(600);
  return { page, errors };
}
const setStates = (page, ch) => page.evaluate((ch) => { const e = document.querySelector('oriel-shell'), s = Object.assign({}, e.hass.states);
  Object.entries(ch).forEach(([id, v]) => { s[id] = Object.assign({}, s[id] || { entity_id: id, attributes: {} }, { state: v }); }); e.hass = Object.assign({}, e.hass, { states: s }); }, ch).then(() => page.waitForTimeout(150));
const inStage = (page, fn, arg) => page.evaluate(({ src, arg }) => { const r = document.querySelector('oriel-shell').shadowRoot, st = r.getElementById('stage'); return eval('(' + src + ')')(st, r, arg); }, { src: fn.toString(), arg });

// ---- the full test config
{
  const { page, errors } = await open(base);
  const o = await inStage(page, (st) => ({ walls: st.querySelectorAll('[data-part="wall"]').length, furn: st.querySelectorAll('[data-part="furn"]').length, tags: st.querySelectorAll('.ftag').length, kit: !!st.querySelector('#kit'),
    moving: st.querySelectorAll('animateMotion').length, pills: [...st.querySelectorAll('.pill')].map((g) => g.textContent.trim()) }));
  check('new drawing: walls and furniture, no power tags, no old kit, nothing moving', o.walls > 20 && o.furn > 5 && o.tags === 0 && !o.kit && o.moving === 0, o);
  const shown = () => inStage(page, (st) => [...st.querySelectorAll('.pill')].filter((g) => g.getAttribute('visibility') !== 'hidden').map((g) => g.querySelector('text').textContent));
  check('labels: built only for rooms with a presence sensor (Living room, Kitchen, Bedroom)', o.pills.length === 3 && ['Living room', 'Kitchen', 'Bedroom'].every((n) => o.pills.some((p) => p.startsWith(n))), o.pills);
  check('labels: only the room with someone in it shows (Kitchen on, the others off)', JSON.stringify(await shown()) === '["Kitchen"]', await shown());
  const lp = await inStage(page, (st, r) => { const g = [...st.querySelectorAll('.pill')].find((x) => x.textContent.startsWith('Kitchen')), x = r.host._house.art.rooms.find((q) => q.room.name === 'Kitchen'), b = g.getBoundingClientRect(), sb = st.getBoundingClientRect(), k = sb.width / st.viewBox.baseVal.width;
    return { labelY: b.y + b.height / 2, roomMidY: sb.y + (x.cy - st.viewBox.baseVal.y) * k }; });
  check('labels: raised above the room (above its middle on screen)', lp.labelY < lp.roomMidY - 10, lp);
  await inStage(page, (st) => [...st.querySelectorAll('.pill')].find((g) => g.textContent.startsWith('Kitchen')).dispatchEvent(new MouseEvent('click', { bubbles: true })));
  check('tapping the Kitchen label opens its temperature', (await page.evaluate(() => window.__info)).includes('sensor.kitchen_temperature'));
  const glow = () => inStage(page, (st, r) => { const e = r.host; return (e._house.art.rooms || []).map((x) => [x.room.name, Number(st.querySelector('#' + x.glowId).getAttribute('opacity'))]); });
  let g = Object.fromEntries(await glow());
  check('presence: the Kitchen glows (on), the Living room does not (off)', g.Kitchen > 0 && g['Living room'] === 0, g);
  await setStates(page, { 'binary_sensor.kitchen_presence': 'unavailable', 'binary_sensor.living_room_presence': 'on' });
  g = Object.fromEntries(await glow());
  check('presence: unavailable is no glow, on is a glow', g.Kitchen === 0 && g['Living room'] > 0, g);
  check('labels: follow presence (Living room now on, Kitchen unavailable)', JSON.stringify(await shown()) === '["Living room"]', await shown());
  const pv = () => inStage(page, (st) => st.querySelector('#hsPv-0') && st.querySelector('#hsPv-0').getAttribute('fill'));
  check('panels: lit while solar is 3.4 kW', (await pv()) === ENERGY.pvOn, await pv());
  await setStates(page, { 'sensor.solar_power': '0' });
  check('panels: dark with no solar', (await pv()) === ENERGY.pvOff, await pv());
  const bar = () => inStage(page, (st, r) => { const b = st.querySelector('#hsBar-0'), c = r.host._house.art.kit.cabinets[0], p = b.getAttribute('points').split(' ').map((q) => q.split(',').map(Number));
    return { frac: Math.abs(p[0][1] - p[3][1]) / c.hpx, fill: b.getAttribute('fill') }; });
  let b = await bar();
  check('battery: level bar at 62% while charging, charging colour', Math.abs(b.frac - 0.62) < 0.02 && b.fill === ENERGY.battCharge, b);
  await setStates(page, { 'sensor.battery_power': '-800', 'sensor.battery_level': '30' });
  b = await bar();
  check('battery: 30% while powering the house, discharging colour', Math.abs(b.frac - 0.30) < 0.02 && b.fill === ENERGY.battDischarge, b);
  await inStage(page, (st) => { st.querySelector('#hsBatHit').dispatchEvent(new MouseEvent('click', { bubbles: true })); st.querySelector('#hsPvHit').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const info = await page.evaluate(() => window.__info);
  check('taps: the batteries open battery charge, the panels open solar power', info.includes('sensor.battery_level') && info.includes('sensor.solar_power'), info);
  // the kit on the default back wall: its level bar is not hidden by the house, and taps on the batteries and panels land
  const vis = await inStage(page, (st, r) => {
    const top = (x, y) => r.elementsFromPoint(x, y).filter((e) => !/Hit$/.test(e.id || '') && !e.closest('.pill'));
    const bar = st.querySelector('#hsBar-0').getBoundingClientRect(), bx = bar.x + bar.width / 2, by = bar.y + bar.height / 2;
    const taps = (id) => { const b = st.querySelector('#' + id).getBoundingClientRect(); let ok = 0, n = 0;
      for (let i = 1; i <= 5; i++) for (let j = 1; j <= 5; j++) { const e = r.elementFromPoint(b.x + b.width * i / 6, b.y + b.height * j / 6); n++; if (e && (e.id === id || e.closest('.pill'))) ok++; } return ok + '/' + n; };
    return { barTop: (top(bx, by)[0] || {}).id || null, bat: taps('hsBatHit'), pv: taps('hsPvHit') };
  });
  check('kit on the back wall: the battery bar shows (nothing of the house over it)', vis.barTop === 'hsBar-0', vis);
  check('taps: every point of the battery and panel tap areas reaches them (or a room label)', vis.bat === '25/25' && vis.pv === '25/25', vis);
  check('full config: no errors', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- a 0.8.0 config (no types, garden, kit or view) and no plan at all
{
  const { page, errors } = await open(withHouse(OLD_HOUSE));
  const o = await inStage(page, (st) => ({ walls: st.querySelectorAll('[data-part="wall"]').length, pills: st.querySelectorAll('.pill').length }));
  check('0.8.0 house config: draws, three labels built, no errors', o.walls > 10 && o.pills === 3 && errors.length === 0, [o, errors]);
  await page.close();
  const n = await open(withHouse({}));
  const e = await inStage(n.page, (st) => ({ slabs: st.querySelectorAll('[data-part="slab"]').length, furn: st.querySelectorAll('[data-part="furn"]').length, pills: st.querySelectorAll('.pill').length }));
  check('no plan: the plain outline (two floors, no furniture, no labels), no errors', e.slabs === 2 && e.furn === 0 && e.pills === 0 && n.errors.length === 0, [e, n.errors]);
  await n.page.close();
}

// ---- a room with a temperature sensor but no presence sensor gets no label
{
  const h = clone(base.home.house); delete h.floors[0].rooms.find((r) => r.name === 'Kitchen').presence;
  const { page, errors } = await open(withHouse(h));
  const names = await inStage(page, (st) => [...st.querySelectorAll('.pill')].map((g) => g.querySelector('text').textContent));
  check('labels: none for a room with only a temperature sensor', !names.includes('Kitchen') && errors.length === 0, names);
  await page.close();
}

// ---- party wall and the view from the back
{
  const glass = (cfg) => open(cfg).then(async ({ page, errors }) => { const v = await inStage(page, (st, r, col) => [...st.querySelectorAll('polygon')].filter((p) => p.getAttribute('fill') === col).length, HOUSE_ART.glass); await page.close(); return [v, errors]; });
  const [plain] = await glass(base), [party, pe] = await glass(withHouse(Object.assign(clone(base.home.house), { walls: { left: 'party', right: 'wall' } })));
  check('party left wall: fewer windows than a plain one, no errors', party < plain && pe.length === 0, [plain, party]);
  const pillX = async (cfg) => { const { page } = await open(cfg); const v = await inStage(page, (st) => Object.fromEntries([...st.querySelectorAll('.pill')].map((g) => [g.querySelector('text').textContent.split(' ')[0], g.getBoundingClientRect().x]))); await page.close(); return v; };
  const f = await pillX(base), bk = await pillX(withHouse(Object.assign(clone(base.home.house), { view: 'back' })));
  check('view from the back: Kitchen and Living room labels swap sides', (f.Kitchen - f.Living) * (bk.Kitchen - bk.Living) < 0, [f, bk]);
}

// ---- speed with a big plan (Review Focus 5)
{
  const TY = ['kitchen', 'living', 'dining', 'bedroom', 'bathroom', 'toilet', 'hall', 'landing', 'utility', 'office'];
  const floors = [0, 1].map((fi) => ({ rooms: Array.from({ length: 10 }, (_, i) => ({ name: 'R' + fi + i, type: TY[i], rect: [(i % 5) * 4, Math.floor(i / 5) * 4, 4, 4], presence: 'binary_sensor.kitchen_presence', temperature: 'sensor.kitchen_temperature' })) }));
  const { page, errors } = await open(withHouse({ floors, plot: { back_garden: 6, front_garden: 2, driveway: 'left' } }));
  const t = await page.evaluate(() => { const e = document.querySelector('oriel-shell'), med = (a) => a.sort((x, y) => x - y)[2], b = [], u = [];
    for (let i = 0; i < 5; i++) { let t0 = performance.now(); e._buildHouse(); b.push(performance.now() - t0); t0 = performance.now(); e._updateHouse(); u.push(performance.now() - t0); }
    return { build: med(b), update: med(u) }; });
  check('20 rooms: build under 150 ms, update under 5 ms', t.build < 150 && t.update < 5 && errors.length === 0, t);
  await page.close();
}

// ---- five floors with a basement (issue #49), and the basement hidden from the drawing
const FIVE = (show) => ({ show_basement: show, plot: { back_garden: 3, front_garden: 2, driveway: 'left' }, floors: [
  { name: 'Basement', below_ground: true, rooms: [{ name: 'Store', type: 'other', rect: [0, 0, 10, 6], presence: 'binary_sensor.basement_motion' }] },
  ...[0, 1, 2, 3].map((n) => ({ name: 'Floor ' + n, rooms: [{ name: 'Room ' + n, type: 'other', rect: [0, 0, 10, 6] }] }))] });
const fiveLook = (page) => inStage(page, (st) => ({ slabs: st.querySelectorAll('[data-part="slab"]').length,
  store: [...st.querySelectorAll('.pill')].filter((g) => g.getAttribute('visibility') !== 'hidden' && g.querySelector('text').textContent.startsWith('Store')).length,
  glow4: !!st.querySelector('#hsGlow-4-0'), over: document.documentElement.scrollWidth > window.innerWidth }));
{
  const on = { 'binary_sensor.basement_motion': ['on'] };
  let { page, errors } = await open(withHouse(FIVE(true)), { states: on });
  let o = await fiveLook(page);
  check('card: five floors draw', o.slabs === 5 && errors.length === 0, [o, errors]);
  check('card: basement label shows', o.store === 1, o);
  await page.close();
  ({ page, errors } = await open(withHouse(FIVE(false)), { states: on }));
  o = await fiveLook(page);
  const built = await inStage(page, (st) => [...st.querySelectorAll('.pill text')].some((t) => t.textContent.startsWith('Store')));
  check('card: hidden basement has no label', o.slabs === 4 && o.store === 0 && !built && !o.glow4 && errors.length === 0, [o, built, errors]);
  await page.close();
  ({ page, errors } = await open(withHouse(FIVE(true)), { w: 390, h: 844, states: on }));
  o = await fiveLook(page);
  check('phone: five floors, no errors', o.slabs === 5 && !o.over && errors.length === 0, [o, errors]);
  await page.close();
}

// ---- phone
{
  const { page, errors } = await open(base, { w: 390, h: 844 });
  await page.waitForTimeout(400);
  const o = await inStage(page, (st) => {
    const sr = st.getBoundingClientRect(), on = [...st.querySelectorAll('.pill')].filter((g) => g.style.display !== 'none').map((g) => ({ r: g.children[1].getBoundingClientRect(), g }));
    let overlap = 0, outside = 0, min = 99;
    on.forEach((a, i) => { if (a.r.left < sr.left || a.r.right > sr.right || a.r.top < sr.top || a.r.bottom > sr.bottom) outside++; on.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right && a.r.right > b.r.left && a.r.top < b.r.bottom && a.r.bottom > b.r.top) overlap++; });
      a.g.querySelectorAll('text').forEach((t) => { const m = t.getScreenCTM(); min = Math.min(min, parseFloat(getComputedStyle(t).fontSize) * (m ? m.a : 1)); }); });
    const bb = st.querySelector('[data-part="slab"]').getBoundingClientRect();
    return { shown: on.length, overlap, outside, min, slabIn: bb.left >= sr.left - 1 && bb.right <= sr.right + 1 };
  });
  check('phone: the drawing in its card, labels inside and not overlapping, text 12 px or more', o.shown >= 1 && o.overlap === 0 && o.outside === 0 && o.min >= 11.9 && o.slabIn && errors.length === 0, [o, errors]);
  await page.close();
}

await browser.close();
for (const [s, n, x] of results) console.log(`${s}  ${n}${s === 'FAIL' && x ? '  ' + x : ''}`);
if (results.some((r) => r[0] === 'FAIL')) process.exit(1);
