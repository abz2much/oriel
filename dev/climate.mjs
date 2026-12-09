/* Climate page checks (the dials redesign), with the mock hass at tablet size (1280 × 800):
   dial layout by count, status from hvac_action, drag (one call on release, clamped, held while HA catches up),
   − and + debounce, an unavailable thermostat, keyboard, the next-change line, the window alert, rooms (humidity,
   trend, coldest/warmest, average), history failing, no weather, daily-only weather, contrast in every theme,
   and HA's line spacing with larger text. Usage: node dev/climate.mjs   Exits 1 on any failure. Nothing is sent anywhere. */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';
import { THEMES } from '../src/theme/themes.js';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const full = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const T0 = new Date(2026, 11, 8, 14, 0).getTime(); /* the page's clock: 14:00 */
const iso = (ms) => new Date(ms).toISOString();
const S = (id, state, attributes, extra) => ({ [id]: Object.assign({ entity_id: id, state: String(state), attributes: attributes || {}, last_changed: iso(T0), last_updated: iso(T0) }, extra || {}) });
/* the next-change sensors at fixed times: ground floor 19:00 → 21.5 (shown), first floor 15:00 → 19 (its target: hidden) */
const NEXT = Object.assign({},
  S('sensor.ground_floor_next_time', iso(T0 + 5 * 3600e3), { device_class: 'timestamp' }), S('sensor.ground_floor_next_temperature', '21.5', { unit_of_measurement: '°C' }),
  S('sensor.first_floor_next_time', iso(T0 + 3600e3), { device_class: 'timestamp' }), S('sensor.first_floor_next_temperature', '19', { unit_of_measurement: '°C' }));

async function open(cfg, extra, { w = 1280, h = 800, lh, before, touch } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.clock.install({ time: T0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#2a2420${lh ? ';line-height:' + lh : ''}"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>`);
  if (before) await page.evaluate(before);
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => {
    window.__calls = []; window.__msgs = []; window.__ws = []; window.__api = [];
    const inner = eval('(' + ws + ')');
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { climate: {}, script: {} }, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data, Date.now()]); return Promise.resolve(); },
      callWS: (m) => { window.__msgs.push(m); return inner(m); }, callApi: eval('(' + api + ')') };
  }, { cfg, st: Object.assign(mkStates(), NEXT, extra || {}), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('climate'));
  await page.waitForTimeout(700);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
/* change one entity, the way HA sends a new hass */
const setState = (page, id, state, attrs) => page.evaluate(({ id, state, attrs }) => {
  const e = document.querySelector('oriel-shell'), st = Object.assign({}, e.hass.states), old = st[id] || { entity_id: id, attributes: {} };
  st[id] = Object.assign({}, old, { state: state === undefined ? old.state : state, attributes: Object.assign({}, old.attributes, attrs || {}) });
  e.hass = Object.assign({}, e.hass, { states: st });
}, { id, state, attrs });
const temps = (page) => page.evaluate(() => window.__calls.filter((c) => c[1] === 'set_temperature'));
const cfgWith = (fn) => { const c = structuredClone(full); fn(c); return c; };
/* a point on a dial at a value's angle (page coordinates) */
const dialPoint = (page, id, deg) => sr(page, (r, a) => {
  const svg = r.querySelector(`.dc[data-id="${a.id}"] svg.dsv`), b = svg.getBoundingClientRect(), k = b.width / 300, rad = (a.deg * Math.PI) / 180;
  return { x: b.left + (150 + 118 * Math.cos(rad)) * k, y: b.top + (150 + 118 * Math.sin(rad)) * k };
}, { id, deg });
const knobPoint = (page, id) => sr(page, (r, id) => { const b = r.querySelector(`.dc[data-id="${id}"] .knob`).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, id);
const angleOf = (v) => 135 + (270 * (v - 12)) / 16;
const shown = (page, id) => sr(page, (r, id) => r.querySelector(`.dc[data-id="${id}"] .mid .ctgt`).textContent, id);
const GF = 'climate.ground_floor';

// ---- 1, 2. layout by count; status from hvac_action
{
  const { page, errors } = await open(full);
  const o = await sr(page, (r) => {
    const d = [...r.querySelectorAll('#clDials .dc')];
    return { n: d.length, cols: getComputedStyle(r.getElementById('clDials')).gridTemplateColumns.split(' ').length, tops: d.map((x) => Math.round(x.getBoundingClientRect().top)), grid: r.getElementById('clDials').className };
  });
  check('3 thermostats: 3 dial cards in a 2 × 2 grid', o.n === 3 && o.cols === 2 && o.tops[2] > o.tops[0], o);
  const ff = await sr(page, (r) => r.querySelector('.dc[data-id="climate.first_floor"] .cst').textContent);
  check('first floor (idle, 18.5 now, target 19) says Idle, not Heating', /Idle/.test(ff) && !/Heating/.test(ff), ff);
  const gf = await sr(page, (r) => r.querySelector('.dc[data-id="climate.ground_floor"] .cst').textContent);
  check('ground floor (hvac_action heating) says Heating', /Heating/.test(gf), gf);
  const pill = await sr(page, (r) => r.getElementById('clHp').textContent);
  check('card pill: "1 heating"', pill === '1 heating', pill);
  check('3 thermostats: no page errors', errors.length === 0, errors);
  await page.close();
}
for (const [n, label] of [[2, 'side by side'], [1, 'centred'], [5, 'Showing 4 of 5']]) {
  const ids = ['climate.ground_floor', 'climate.first_floor', 'climate.spare_room', 'climate.home', 'climate.upstairs'].slice(0, n);
  const { page } = await open(cfgWith((c) => { c.climate.thermostats = ids.map((entity) => ({ entity })); }));
  const o = await sr(page, (r) => {
    const d = [...r.querySelectorAll('#clDials .dc')], card = r.getElementById('clTh').getBoundingClientRect(), dial = d[0] && d[0].querySelector('.dial').getBoundingClientRect();
    return { n: d.length, tops: d.map((x) => Math.round(x.getBoundingClientRect().top)), dx: dial ? Math.round(dial.left + dial.width / 2 - (card.left + card.width / 2)) : null, more: (r.getElementById('clMore') || {}).textContent || '' };
  });
  if (n === 2) check('2 thermostats: two dials side by side', o.n === 2 && o.tops[0] === o.tops[1], o);
  if (n === 1) check('1 thermostat: one dial, centred in its card', o.n === 1 && Math.abs(o.dx) <= 10, o);
  if (n === 5) check('5 thermostats: 4 dials and "Showing 4 of 5"', o.n === 4 && /Showing 4 of 5/.test(o.more), o);
  await page.close();
}

// ---- 3, 4, 5. drag: one call on release, clamped, held while HA catches up
{
  const { page } = await open(full);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(23));
  await page.mouse.move(k.x, k.y); await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(k.x + ((to.x - k.x) * i) / 6, k.y + ((to.y - k.y) * i) / 6);
  await page.waitForTimeout(700);
  const during = (await temps(page)).length, mid = await shown(page, GF);
  await page.mouse.up(); await page.waitForTimeout(100);
  const sent = await temps(page);
  check('drag: no call while moving, the target follows the knob', during === 0 && /^2[2-4](\.[05])?°$/.test(mid), { during, mid });
  check('drag: exactly one set_temperature on release, about 23, on a 0.5 step', sent.length === 1 && sent[0][2].entity_id === GF && Math.abs(sent[0][2].temperature - 23) <= 0.5 && (sent[0][2].temperature * 2) % 1 === 0, sent);
  const v = sent[0] && sent[0][2].temperature;
  await setState(page, GF, 'heat', { temperature: 21 }); await page.waitForTimeout(300);
  check('after release HA still says 21: the dial keeps the new value', (await shown(page, GF)) === v.toFixed(1) + '°', await shown(page, GF));
  await page.waitForTimeout(3200); await setState(page, GF, 'heat', { temperature: v }); await page.waitForTimeout(200);
  check('3.5 s later HA has the new value: the dial shows it', (await shown(page, GF)) === v.toFixed(1) + '°', await shown(page, GF));
  // past 28: into the gap at the bottom right, nearer the end
  const k2 = await knobPoint(page, GF), end = await dialPoint(page, GF, 60);
  await page.mouse.move(k2.x, k2.y); await page.mouse.down(); await page.mouse.move((k2.x + end.x) / 2, (k2.y + end.y) / 2); await page.mouse.move(end.x, end.y); await page.mouse.up(); await page.waitForTimeout(100);
  const s2 = await temps(page);
  check('drag past the end: clamped to 28 (the dial top; the thermostat allows 30)', s2.length === 2 && s2[1][2].temperature === 28, s2.map((c) => c[2].temperature));
  await page.close();
}

// ---- 6. − + + within half a second: one call (the existing debounce)
{
  const { page } = await open(full);
  await sr(page, (r) => { const b = r.querySelectorAll('.dc[data-id="climate.ground_floor"] .ctl2 button'); b[0].click(); b[1].click(); b[1].click(); });
  await page.waitForTimeout(800);
  const s = await temps(page);
  check('− + + quickly: one call, 21 → 21.5', s.length === 1 && s[0][2].temperature === 21.5, s.map((c) => c[2].temperature));
  await page.close();
}

// ---- 7. unavailable during a drag: release sends nothing; the dial is disabled and shows "–"
{
  const { page } = await open(full);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(24));
  await page.mouse.move(k.x, k.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 });
  await setState(page, GF, 'unavailable'); await page.waitForTimeout(100);
  await page.mouse.up(); await page.waitForTimeout(700);
  const o = await sr(page, (r) => { const d = r.querySelector('.dc[data-id="climate.ground_floor"]'); return { dis: d.querySelector('.dial').getAttribute('aria-disabled'), tg: d.querySelector('.mid .ctgt').textContent, btn: [...d.querySelectorAll('.ctl2 button')].every((b) => b.disabled), stt: d.querySelector('.cst').textContent }; });
  check('unavailable mid-drag: release sends nothing', (await temps(page)).length === 0, await temps(page));
  check('unavailable: dial aria-disabled, target "–", − + disabled, "Not reporting"', o.dis === 'true' && o.tg === '–' && o.btn && /Not reporting/.test(o.stt), o);
  await page.close();
}

// ---- review fixes: knob only, no stale − + call over a drag, no call when the target goes away mid-drag
{
  const { page } = await open(full);
  // a press on the ring away from the knob, and a tap on the knob that does not move: nothing sent, target unchanged
  const ring = await dialPoint(page, GF, angleOf(15)), gap = await dialPoint(page, GF, 60), k0 = await knobPoint(page, GF);
  for (const p of [ring, gap]) { await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.up(); }
  await page.mouse.move(k0.x + 3, k0.y + 2); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(700);
  check('knob only: a press on the ring, in the bottom gap, or a still tap on the knob sends nothing', (await temps(page)).length === 0 && (await shown(page, GF)) === '21.0°', [await temps(page), await shown(page, GF)]);
  // + then a drag within half a second: the drag's value is the only call
  await sr(page, (r) => r.querySelectorAll('.dc[data-id="climate.ground_floor"] .ctl2 button')[1].click());
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(24));
  await page.mouse.move(k.x, k.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(900);
  const s = await temps(page);
  check('+ then a drag within 0.5 s: one call, the dragged value', s.length === 1 && Math.abs(s[0][2].temperature - 24) <= 0.5, s.map((c) => c[2].temperature));
  await page.close();
}
{
  const { page } = await open(full);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(24));
  await page.mouse.move(k.x, k.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'), st = Object.assign({}, e.hass.states), o = st['climate.ground_floor'], a = Object.assign({}, o.attributes); delete a.temperature; st['climate.ground_floor'] = Object.assign({}, o, { state: 'off', attributes: Object.assign(a, { hvac_action: 'off' }) }); e.hass = Object.assign({}, e.hass, { states: st }); });
  await page.waitForTimeout(100); await page.mouse.up(); await page.waitForTimeout(700);
  const o = await sr(page, (r) => ({ tg: r.querySelector('.dc[data-id="climate.ground_floor"] .mid .ctgt').textContent, dis: r.querySelector('.dc[data-id="climate.ground_floor"] .dial').getAttribute('aria-disabled') }));
  check('target goes away mid-drag (thermostat off): release sends nothing, "–", disabled', (await temps(page)).length === 0 && o.tg === '–' && o.dis === 'true', [await temps(page), o]);
  await page.close();
}

// ---- small fixes: lost pointer capture ends a drag; the dial holds a new value until HA agrees (up to 10 s); 44 px knob on 4 dials
{
  const { page } = await open(full);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(24));
  await page.mouse.move(k.x, k.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 });
  await sr(page, (r) => { const h = r.querySelector('.dc[data-id="climate.ground_floor"] .khit'); h.releasePointerCapture(1); });
  await page.waitForTimeout(100); await page.mouse.move(10, 10); await page.mouse.up(); await page.waitForTimeout(200);
  await setState(page, GF, 'heat', { temperature: 22 }); await page.waitForTimeout(200);
  check('lost pointer capture: the drag ends with no call and the dial follows HA again', (await temps(page)).length === 0 && (await shown(page, GF)) === '22.0°', [await temps(page), await shown(page, GF)]);
  await page.close();
}
{
  const { page } = await open(full);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(24));
  await page.mouse.move(k.x, k.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 4 }); await page.mouse.up();
  const v = (await temps(page))[0][2].temperature;
  await page.waitForTimeout(2500); await setState(page, GF, 'heat', { temperature: 21 }); await page.waitForTimeout(200);
  const held = await shown(page, GF);
  await setState(page, GF, 'heat', { temperature: v }); await page.waitForTimeout(200);
  await setState(page, GF, 'heat', { temperature: 19.5 }); await page.waitForTimeout(200);
  const after = await shown(page, GF);
  check('slow HA: the new value holds past 2 s; once HA agrees, later changes show at once', held === v.toFixed(1) + '°' && after === '19.5°', { held, after, v });
  await page.close();
}
{
  const ids = ['climate.ground_floor', 'climate.first_floor', 'climate.home', 'climate.upstairs'];
  const { page } = await open(cfgWith((c) => { c.climate.thermostats = ids.map((entity) => ({ entity })); }));
  const sz = await sr(page, (r) => [...r.querySelectorAll('#clDials .khit')].filter((e) => e.offsetWidth).map((e) => Math.round(e.getBoundingClientRect().width)));
  check('4 dials: each knob takes touches across 44 px', sz.length === 4 && sz.every((x) => x >= 44), sz);
  await page.close();
}

// ---- 8. keyboard: role slider with the right values; ArrowUp sends one call of +step
{
  const { page } = await open(full);
  const a = await sr(page, (r) => { const d = r.querySelector('.dc[data-id="climate.ground_floor"] .dial'); return { role: d.getAttribute('role'), tab: d.getAttribute('tabindex'), now: d.getAttribute('aria-valuenow'), min: d.getAttribute('aria-valuemin'), max: d.getAttribute('aria-valuemax'), txt: d.getAttribute('aria-valuetext') }; });
  check('dial: role slider, tabindex 0, valuenow 21, min 5, max 30, a spoken value', a.role === 'slider' && a.tab === '0' && a.now === '21' && a.min === '5' && a.max === '30' && /Set to 21/.test(a.txt) && /now 20\.5/.test(a.txt), a);
  await sr(page, (r) => r.querySelector('.dc[data-id="climate.ground_floor"] .dial').focus());
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(800);
  const s = await temps(page);
  check('ArrowUp: one call, 21 → 21.5 after the debounce', s.length === 1 && s[0][2].temperature === 21.5, s.map((c) => c[2].temperature));
  await page.close();
}

// ---- 9. next scheduled change
{
  const { page } = await open(full);
  const t1 = await sr(page, (r) => r.getElementById('clNext').textContent);
  check('next change: "Next: 21.5° at 19:00" (first floor hidden: its next temperature is its target)', /^Ground floor · Next: 21\.5° at 19:00$|^Next: 21\.5° at 19:00$/.test(t1.trim()) && !/First floor/.test(t1), t1);
  await setState(page, 'sensor.first_floor_next_temperature', '17'); await page.waitForTimeout(200);
  const t2 = await sr(page, (r) => r.getElementById('clNext').textContent);
  check('two visible: the soonest wins, with its name', t2.trim() === 'First floor · Next: 17° at 15:00', t2);
  await page.close();
  const sch = await open(cfgWith((c) => { c.climate.thermostats = [{ entity: GF, next_time: 'schedule.heating', next_temperature: 'sensor.ground_floor_next_temperature' }]; }),
    S('schedule.heating', 'off', { next_event: iso(T0 + 26 * 3600e3) }));
  const t3 = await sr(sch.page, (r) => r.getElementById('clNext').textContent);
  check('a schedule helper: its next_event, tomorrow, with the weekday', /^Next: 21\.5° \w{3} 16:00$/.test(t3.trim()), t3);
  await sch.page.close();
}

// ---- 10. window alert only while heating
{
  const win = S('binary_sensor.living_room_window', 'on', { device_class: 'window', friendly_name: 'Living room window' }, { last_changed: iso(T0 - 12 * 60000) });
  const { page } = await open(full, win);
  const a = await sr(page, (r) => { const e = r.getElementById('clAlert'); return { hide: e.classList.contains('hide'), t: e.textContent }; });
  check('window open while heating: "Living room window open", "12 min · heating is on"', !a.hide && /Living room window open/.test(a.t) && /12 min/.test(a.t), a);
  await setState(page, GF, 'heat', { hvac_action: 'idle' }); await page.waitForTimeout(200);
  const b = await sr(page, (r) => r.getElementById('clAlert').classList.contains('hide'));
  check('heating stops: the window alert goes', b === true, b);
  await page.close();
}

// ---- 11. rooms: humidity, trend, coldest and warmest, average
{
  const { page } = await open(cfgWith((c) => { c.home.house.floors[0].rooms[0].humidity = 'sensor.living_room_humidity'; }), S('sensor.living_room_humidity', '52', { unit_of_measurement: '%' }));
  await page.waitForTimeout(300);
  const o = await sr(page, (r) => ({ rows: [...r.querySelectorAll('#clRl .rr')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), pill: r.getElementById('clAvg').textContent }));
  const row = (n) => o.rows.find((x) => x.startsWith(n)) || '';
  check('rooms: humidity 52% on the living room row only', /52%/.test(row('Living room')) && !/%/.test(row('Kitchen')), o.rows);
  check('rooms: trend arrows from history (living ↑, kitchen →, bedroom ↓)', /↑/.test(row('Living room')) && /→/.test(row('Kitchen')) && /↓/.test(row('Bedroom')), o.rows);
  check('rooms: Coldest on Bedroom, Warmest on Living room', /Coldest/.test(row('Bedroom')) && /Warmest/.test(row('Living room')), o.rows);
  check('rooms: "avg 20.2°" pill', o.pill === 'avg 20.2°', o.pill);
  const reqs = await page.evaluate(() => window.__msgs.filter((m) => m.type === 'history/history_during_period' && m.entity_ids.some((i) => /^climate\.|^weather\.|_temperature$/.test(i))).map((m) => ({ ids: m.entity_ids, min: m.minimal_response, na: m.no_attributes })));
  check('history: thermostats and the weather together with attributes; rooms in a second, minimal request', reqs.length === 2 && reqs.some((q) => q.ids.includes('weather.home') && q.ids.includes(GF) && !q.min) && reqs.some((q) => q.ids.includes('sensor.kitchen_temperature') && q.min && q.na), reqs);
  const sp = await sr(page, (r) => { const d = r.querySelector('.dc[data-id="climate.ground_floor"] .sp2'); return { ln: d.querySelectorAll('.ln').length, out: d.querySelectorAll('.out').length, hb: d.querySelectorAll('.hb').length }; });
  check('small chart: the thermostat line, the outside line and heating bands', sp.ln >= 1 && sp.out === 1 && sp.hb >= 1, sp);
  await page.close();
}

// ---- 12. history fails: dials and − + still work; the chart says so
{
  const { page, errors } = await open(full, {}, { before: () => { window.__histFail = true; } });
  await sr(page, (r) => r.querySelectorAll('.dc[data-id="climate.ground_floor"] .ctl2 button')[1].click()); await page.waitForTimeout(700);
  const o = await sr(page, (r) => ({ n: r.querySelectorAll('#clDials .dc').length, sp: r.querySelector('.dc[data-id="climate.ground_floor"] .sp2').textContent }));
  check('history fails: dials shown, + still sends, the chart says history is not available', o.n === 3 && (await temps(page)).length === 1 && /History not available/.test(o.sp), o);
  check('history fails: no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- 13. no weather entity: no band, the cards move up, no outside line
{
  const { page } = await open(cfgWith((c) => { c.climate.weather = ''; }));
  const o = await sr(page, (r) => ({ band: r.getElementById('clWx').classList.contains('hide') || !r.getElementById('clWx').offsetHeight, th: Math.round(r.getElementById('clTh').getBoundingClientRect().top), rooms: Math.round(r.getElementById('clRooms').getBoundingClientRect().top), out: r.querySelectorAll('#clDials .out').length }));
  check('no weather: band hidden, heating and rooms start at the top (y 96), no outside line', o.band && o.th === 96 && o.rooms === 96 && o.out === 0, o);
  await page.close();
}

// ---- 14. daily-only weather: no hourly chart; the 5-day list stays
{
  const { page } = await open(full, S('weather.home', 'cloudy', { temperature: 9, supported_features: 1, friendly_name: 'Home' }));
  const o = await sr(page, (r) => ({ hrs: r.getElementById('clHrs').classList.contains('hide'), days: r.getElementById('clDays').classList.contains('hide'), rows: r.querySelectorAll('#clDays .dr').length }));
  check('daily-only weather: hourly hidden, 5 days shown', o.hrs && !o.days && o.rows === 5, o);
  await page.close();
}

// ---- 15. every theme: the dial's centre text reads (4.5:1), the knob ring stands out from the track (3:1)
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const pixels = (page, pts) => page.screenshot().then((png) => page.evaluate(async ({ png, pts }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  return pts.map((p) => { const d = g.getImageData(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3).data; const s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return s.map((v) => v / 9); });
}, { png: png.toString('base64'), pts }));
{
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const { page } = await open(cfgWith((c) => { c.general.theme = id; c.climate.thermostats = [{ entity: GF }, { entity: 'climate.first_floor' }]; }));
    for (const th of [GF, 'climate.first_floor']) {
      // centre text: the colour of the "Set to" number against the pixels under it with the text hidden
      const box = await sr(page, (r, th) => { const e = r.querySelector(`.dc[data-id="${th}"] .mid .ctgt`), b = e.getBoundingClientRect(), c = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); return { x: b.left + b.width / 2, y: b.top + b.height / 2, c }; }, th);
      await sr(page, (r) => { const s = document.createElement('style'); s.id = '__h'; s.textContent = '.mid *{color:transparent!important}'; r.appendChild(s); });
      const [bg] = await pixels(page, [box]);
      await sr(page, (r) => r.getElementById('__h').remove());
      const a = box.c[3] ?? 1, fg = [0, 1, 2].map((j) => box.c[j] * a + bg[j] * (1 - a)), cr = ratio(fg, bg);
      if (cr < 4.5) low.push(`${id} ${th} centre ${cr.toFixed(2)}`);
      // knob ring vs the empty track near the dial's end
      const ring = await sr(page, (r, th) => { const k = r.querySelector(`.dc[data-id="${th}"] .knob`), b = k.getBoundingClientRect(), svg = k.ownerSVGElement.getBoundingClientRect(), s = svg.width / 300, cx = b.left + b.width / 2, cy = b.top + b.height / 2, ux = (cx - (svg.left + 150 * s)), uy = (cy - (svg.top + 150 * s)), n = Math.hypot(ux, uy) || 1; return { x: cx + (ux / n) * 17 * s, y: cy + (uy / n) * 17 * s }; }, th);
      const trk = await dialPoint(page, th, 398), fill = await knobPoint(page, th);
      /* the knob is its fill and its ring: it stands out when either one reaches 3:1 against the track */
      const [rc, tc, fc] = await pixels(page, [ring, trk, fill]), kr = Math.max(ratio(rc, tc), ratio(fc, tc));
      if (kr < 3) low.push(`${id} ${th} knob ${kr.toFixed(2)} (ring ${rc.map(Math.round)}, fill ${fc.map(Math.round)} on ${tc.map(Math.round)})`);
    }
    await page.close();
  }
  check(`contrast in all ${Object.keys(THEMES).length} themes: centre text 4.5:1, knob ring 3:1 against the track`, low.length === 0, low);
}

// ---- 16. inside Home Assistant (line-height 1.6), text × 1 and × 1.3: nothing leaves its card, no cards overlap
for (const Z of [1, 1.3]) {
  const { page, errors } = await open(full, S('binary_sensor.living_room_window', 'on', { device_class: 'window', friendly_name: 'Living room window' }), { lh: 1.6 });
  if (Z !== 1) await sr(page, (r, z) => { [...r.querySelectorAll('#pgClimate *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, px]) => { if (px) e.style.setProperty('font-size', px * z + 'px', 'important'); }); }, Z);
  await page.evaluate(() => document.querySelector('oriel-shell')._update()); await page.waitForTimeout(300);
  const o = await sr(page, (r) => {
    const cards = [...r.querySelectorAll('#pgClimate .card')].filter((c) => !c.classList.contains('hide') && c.offsetHeight), R = (e) => e.getBoundingClientRect(), out = [], over = [];
    cards.forEach((c) => {
      const cb = R(c);
      c.querySelectorAll('*').forEach((e) => {
        if (!e.getClientRects().length || e.closest('.hide') || getComputedStyle(e).visibility === 'hidden' || e.closest('svg') && e.tagName !== 'svg') return;
        const b = R(e); if (!b.width || !b.height) return;
        if (b.bottom > cb.bottom + 1 || b.right > cb.right + 1 || b.left < cb.left - 1 || b.top < cb.top - 1) out.push(`${c.id}: ${e.className || e.tagName} ${Math.round(b.bottom - cb.bottom)}`);
      });
    });
    for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) { const a = R(cards[i]), b = R(cards[j]); if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over.push(cards[i].id + '/' + cards[j].id); }
    return { out: [...new Set(out)].slice(0, 8), over, lh: getComputedStyle(r.getElementById('wrap')).lineHeight };
  });
  check(`line-height 1.6, text ×${Z}: nothing leaves its card`, o.out.length === 0, o.out);
  check(`line-height 1.6, text ×${Z}: no cards overlap`, o.over.length === 0, o.over);
  check(`line-height 1.6, text ×${Z}: no page errors`, errors.length === 0, errors);
  await page.close();
}

// ---- phone (Task 5): one column — weather, dials, window alert, rooms; dials ≥ 240 px one per row; 5 days in a row;
//      no sideways scroll; text ≥ 12 px; taps ≥ 44 px; text × 1.2 still fits; a touch drag sends one call
for (const [W, H] of [[390, 844], [360, 800]]) {
  const win = S('binary_sensor.living_room_window', 'on', { device_class: 'window', friendly_name: 'Living room window' }, { last_changed: iso(T0 - 12 * 60000) });
  const { page, errors } = await open(full, win, { w: W, h: H, touch: true });
  const o = await sr(page, (r) => {
    const R = (e) => e.getBoundingClientRect(), top = (e) => (e ? Math.round(R(e).top + r.getElementById('pages').scrollTop) : null);
    const dials = [...r.querySelectorAll('#clDials .dial')], days = [...r.querySelectorAll('#clDays .dr')];
    const small = [], taps = [];
    r.querySelectorAll('#pgClimate *').forEach((e) => {
      if (!e.getClientRects().length || e.closest('.hide')) return;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && e.tagName !== 'text' && parseFloat(getComputedStyle(e).fontSize) < 12) small.push(e.className + ' ' + getComputedStyle(e).fontSize);
      if (e.tagName === 'text') { const svg = e.ownerSVGElement, vb = svg.viewBox.baseVal, k = vb && vb.width ? R(svg).width / vb.width : 1, px = parseFloat(e.getAttribute('font-size')) * k; if (px < 11.9) small.push('svg text "' + e.textContent + '" ' + px.toFixed(1)); }
    });
    r.querySelectorAll('#pgClimate button, #pgClimate .dial, #clAlert, #clRl .rr').forEach((e) => {
      if (!e.getClientRects().length || e.closest('.hide')) return;
      e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = R(e), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const miss = [[0, 0], [-21, 0], [21, 0], [0, -21], [0, 21]].filter(([dx, dy]) => { const h = r.elementFromPoint(cx + dx, cy + dy); return !h || (h !== e && !e.contains(h)); });
      if (miss.length) taps.push((e.className || e.id) + ' ' + JSON.stringify(miss));
    });
    const pages = r.getElementById('pages');
    return { phone: r.getElementById('wrap').classList.contains('phone'), wx: top(r.getElementById('clWx')), dial: top(dials[0]), alert: top(r.getElementById('clAlert')), room: top(r.querySelector('#clRl .rr')),
      widths: dials.map((d) => Math.round(R(d).width)), dtops: dials.map(top), daytops: [...new Set(days.map((d) => Math.round(R(d).top)))].length, days: days.length,
      hrs: top(r.getElementById('clHrs')), dayTop: top(days[0]), sideways: pages.scrollWidth > pages.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth, small, taps };
  });
  check(`phone ${W}×${H}: phone layout; order weather, dials, window alert, rooms`, o.phone && o.wx < o.dial && o.dial < o.alert && o.alert < o.room, o);
  check(`phone ${W}×${H}: each dial ≥ 240 px wide, one per row`, o.widths.length === 3 && o.widths.every((x) => x >= 240) && new Set(o.dtops).size === 3, [o.widths, o.dtops]);
  check(`phone ${W}×${H}: 5 days in one row, above the next 12 hours`, o.days === 5 && o.daytops === 1 && o.dayTop < o.hrs, o);
  check(`phone ${W}×${H}: no sideways scroll`, !o.sideways, o.sideways);
  check(`phone ${W}×${H}: all text 12 px or more`, o.small.length === 0, o.small.slice(0, 6));
  check(`phone ${W}×${H}: every tap target takes taps across 44 px`, o.taps.length === 0, o.taps.slice(0, 6));
  // text × 1.2: nothing leaves its card, still no sideways scroll
  await sr(page, (r) => { [...r.querySelectorAll('#pgClimate *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, px]) => { if (px) e.style.setProperty('font-size', px * 1.2 + 'px', 'important'); }); });
  await page.evaluate(() => document.querySelector('oriel-shell')._update()); await page.waitForTimeout(300);
  const z = await sr(page, (r) => {
    const out = [], R = (e) => e.getBoundingClientRect();
    r.querySelectorAll('#pgClimate .card').forEach((c) => { if (c.classList.contains('hide')) return; const cb = R(c); c.querySelectorAll('*').forEach((e) => { if (!e.getClientRects().length || e.closest('.hide') || (e.closest('svg') && e.tagName !== 'svg')) return; const b = R(e); if (b.width && (b.right > cb.right + 1 || b.left < cb.left - 1)) out.push(c.id + ' ' + (e.className || e.tagName)); }); });
    const pages = r.getElementById('pages'); return { out: [...new Set(out)].slice(0, 6), sideways: pages.scrollWidth > pages.clientWidth + 1 };
  });
  check(`phone ${W}×${H}, text ×1.2: nothing past a card's side, no sideways scroll`, z.out.length === 0 && !z.sideways, z);
  // a touch drag on the ground floor dial: one call when let go
  await page.evaluate(() => document.querySelector('oriel-shell')._update());
  await sr(page, (r) => r.querySelector('.dc[data-id="climate.ground_floor"] .dial').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(200);
  const k = await knobPoint(page, GF), to = await dialPoint(page, GF, angleOf(23)), cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: k.x, y: k.y }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: k.x + ((to.x - k.x) * i) / 6, y: k.y + ((to.y - k.y) * i) / 6 }] });
  const mid = (await temps(page)).length;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(150);
  const sent = await temps(page);
  check(`phone ${W}×${H}: a touch drag sends one set_temperature when let go`, mid === 0 && sent.length === 1 && Math.abs(sent[0][2].temperature - 23) <= 0.5, sent.map((c) => c[2].temperature));
  // a vertical swipe over a dial (not on the knob) scrolls the page and sends nothing
  {
    await sr(page, (r) => r.querySelector('.dc[data-id="climate.first_floor"] .dial').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(200);
    const p = await dialPoint(page, 'climate.first_floor', angleOf(25)), cdp2 = await page.context().newCDPSession(page), y0 = await sr(page, (r) => r.getElementById('pages').scrollTop), n0 = (await temps(page)).length;
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    for (let i = 1; i <= 8; i++) await cdp2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y - i * 20 }] });
    await cdp2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
    const y1 = await sr(page, (r) => r.getElementById('pages').scrollTop);
    check(`phone ${W}×${H}: a swipe up over a dial scrolls the page and sends nothing`, y1 > y0 + 40 && (await temps(page)).length === n0, { y0, y1 });
  }
  check(`phone ${W}×${H}: no page errors`, errors.length === 0, errors);
  await page.close();
}

await browser.close();
results.forEach(([s, n, x]) => console.log(`${s}  ${n}  ${s === 'FAIL' ? x.slice(0, 400) : ''}`));
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - fails}/${results.length} passed`);
process.exit(fails ? 1 : 0);
