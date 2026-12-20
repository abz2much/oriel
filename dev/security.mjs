/* Security page checks (the camera-first redesign), with the mock hass at tablet size (1280 × 800) and on phones:
   layout, the featured camera and thumbnails, Change mode (more-info only, never a service call), the room tiles,
   the 24-hour strip (dots, merging, alarm shading, caption), batteries, empty and unavailable states, contrast in every
   theme, and HA's line spacing with larger text. Usage: node dev/security.mjs   Exits 1 on any failure. Nothing is sent anywhere. */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';
import { THEMES } from '../src/theme/themes.js';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const full = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const T0 = Date.now(), H = 3600e3, iso = (ms) => new Date(ms).toISOString();
const S = (id, state, attributes, ago) => ({ [id]: { entity_id: id, state: String(state), attributes: attributes || {}, last_changed: iso(T0 - (ago || 0)), last_updated: iso(T0 - (ago || 0)) } });
/* the camera sensors at known times: Front saw a person 2 h ago; Garden's motion is newer but it is not a person */
const CAMS = Object.assign({}, S('binary_sensor.front_person', 'off', { device_class: 'occupancy' }, 2 * H), S('binary_sensor.front_motion', 'off', { device_class: 'motion' }, 2 * H),
  S('binary_sensor.garden_motion', 'on', { device_class: 'motion' }, 60e3), S('camera.garden', 'idle', { friendly_name: 'Garden' }));
/* logbook rows for the strip (when in seconds) */
const lb = (ago, id, state) => ({ when: (T0 - ago) / 1000, entity_id: id, state });
const LOG = [lb(20 * H, 'binary_sensor.front_door', 'on'), lb(20 * H - 60e3, 'binary_sensor.front_door', 'off'), lb(18 * H, 'alarm_control_panel.house', 'disarmed'),
  lb(11 * H, 'binary_sensor.patio_door', 'on'), lb(10.95 * H, 'binary_sensor.living_room_window', 'on'), lb(10.9 * H, 'binary_sensor.living_room_window', 'off'),
  lb(2 * H, 'alarm_control_panel.house', 'armed_home'), lb(1.9 * H, 'binary_sensor.front_person', 'on'), lb(1.85 * H, 'binary_sensor.front_person', 'off')];

async function open(cfg, extra, { w = 1280, h = 800, lh, log = LOG, alarm = 'armed_home', touch } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: !!touch });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#2a2420${lh ? ';line-height:' + lh : ''}"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>`);
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const st = Object.assign(mkStates(), CAMS, alarm ? S('alarm_control_panel.house', alarm, { friendly_name: 'House alarm', changed_by: 'Automation: night' }, 2 * H) : {}, extra || {});
  await page.evaluate(({ cfg, st, ws, api, log }) => {
    window.__calls = []; window.__more = []; window.__lb = log; window.__msgs = []; window.__ws = []; window.__api = [];
    const inner = eval('(' + ws + ')');
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.addEventListener('hass-more-info', (ev) => window.__more.push(ev.detail.entityId));
    e.hass = { states: st, services: {}, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return Promise.resolve(); },
      callWS: (m) => (m && m.type === 'logbook/get_events' ? Promise.resolve(window.__lb) : inner(m)), callApi: eval('(' + api + ')') };
  }, { cfg, st, ws: CALLWS_SRC, api: CALLAPI_SRC, log });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('security'));
  await page.waitForTimeout(900);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
const setState = (page, id, state, attrs, ago) => page.evaluate(({ id, state, attrs, lc }) => {
  const e = document.querySelector('oriel-shell'), st = Object.assign({}, e.hass.states), old = st[id] || { entity_id: id, attributes: {} };
  st[id] = Object.assign({}, old, { state, attributes: Object.assign({}, old.attributes, attrs || {}), last_changed: lc, last_updated: lc });
  e.hass = Object.assign({}, e.hass, { states: st });
}, { id, state, attrs, lc: iso(Date.now() - (ago || 0)) });
const cfgWith = (fn) => { const c = structuredClone(full); fn(c); return c; };
const click = async (page, sel, i = 0) => { const b = await sr(page, (r, a) => { const e = r.querySelectorAll(a.sel)[a.i]; if (!e) return null; const x = e.getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 }; }, { sel, i }); if (b) await page.mouse.click(b.x, b.y); return !!b; };
const ID = ['scFeat', 'scThumbs', 'scStrip', 'scHero', 'scDoors', 'scBat'];

// ---- 1. layout: six cards, inside the canvas, none overlapping; the old cards are gone
{
  const { page, errors } = await open(full);
  const o = await sr(page, (r, ID) => ({ boxes: ID.map((id) => { const e = r.getElementById(id); if (!e || e.classList.contains('hide')) return null; const b = e.getBoundingClientRect(); return [id, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; }),
    old: ['scMotion', 'scCams', 'scEv', 'scHealth'].filter((id) => r.getElementById(id)) }), ID);
  const bx = o.boxes.filter(Boolean), over = [];
  bx.forEach((a, i) => bx.slice(i + 1).forEach((b) => { if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) over.push(a[0] + '×' + b[0]); }));
  check('layout: all six cards show', bx.length === 6, o.boxes);
  check('layout: cards stay inside 1280 × 800 and do not overlap', over.length === 0 && bx.every((b) => b[1] >= 0 && b[2] >= 0 && b[3] <= 1280 && b[4] <= 800), { over, bx });
  check('layout: the old presence, camera row, event list and device health cards are gone', o.old.length === 0, o.old);
  check('layout: no page errors', errors.length === 0, errors);
  await page.close();
}

// ---- 2. featured camera: a person beats newer motion; a thumbnail tap swaps it; Play only on the featured one
{
  const { page } = await open(full);
  const f = await sr(page, (r) => ({ name: r.querySelector('#scFeat .scL').textContent, thumbs: [...r.querySelectorAll('#scThumbs .scTh .scL')].map((e) => e.textContent), play: r.querySelectorAll('.scBt').length }));
  check('featured: Front (a person 2 h ago) is large, Garden (newer motion) is a thumbnail', f.name === 'Front' && f.thumbs.join() === 'Garden', f);
  check('featured: one Play button, on the featured camera', f.play === 1, f.play);
  await click(page, '#scThumbs .scTh');
  const g = await sr(page, (r) => ({ name: r.querySelector('#scFeat .scL').textContent, thumbs: [...r.querySelectorAll('#scThumbs .scTh .scL')].map((e) => e.textContent) }));
  check('featured: tapping the Garden thumbnail makes it large and Front small', g.name === 'Garden' && g.thumbs.join() === 'Front', g);
  await setState(page, 'binary_sensor.front_person', 'on');
  await page.waitForTimeout(200);
  const h = await sr(page, (r) => r.querySelector('#scFeat .scL').textContent);
  check('featured: a new person event brings its camera back', h === 'Front', h);
  const tag = await sr(page, (r) => r.querySelector('#scFeat .scTag') && r.querySelector('#scFeat .scTag').textContent);
  check('featured: a tag says what it saw and when', /person/i.test(tag || ''), tag);
  await page.close();
}

// ---- 3. status card: shield, state, Change mode opens more-info and never calls a service; three numbers
{
  const { page } = await open(full);
  const o = await sr(page, (r) => ({ st: r.getElementById('scState').textContent, mode: r.getElementById('scMode') && r.getElementById('scMode').textContent, shield: !!r.querySelector('#scHero .scShield svg'),
    stats: [...r.querySelectorAll('#scHero .scSt')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()), who: r.getElementById('scWho').textContent }));
  check('status: shield, "Armed home" and a Change mode button', o.shield && o.st === 'Armed home' && /change mode/i.test(o.mode || ''), o);
  check('status: three numbers: closed of total, rooms in use, low batteries', o.stats.length === 3 && /^2 \/ 3 closed$/.test(o.stats[0]) && /^1 room in use$/.test(o.stats[1]) && /^1 low battery$/.test(o.stats[2]), o.stats);
  check('status: who and when', /automatically/i.test(o.who), o.who);
  await click(page, '#scMode');
  await page.waitForTimeout(150);
  const m = await page.evaluate(() => ({ more: window.__more, calls: window.__calls }));
  check('Change mode: opens the alarm\'s more-info and calls no service', m.more.join() === 'alarm_control_panel.house' && m.calls.length === 0, m);
  await page.close();
}

// ---- 4. room tiles: openings merged with presence; open drawn open with words; presence dot with words
{
  const { page } = await open(full);
  const t = await sr(page, (r) => [...r.querySelectorAll('#scTiles .scTile')].map((e) => ({ n: e.querySelector('.scTn').textContent, icons: e.querySelectorAll('.scIc').length, open: e.querySelectorAll('.scIc.open').length,
    ow: (e.querySelector('.scOw') || {}).textContent || '', dot: !!e.querySelector('.scPp.on'), lab: e.querySelector('.scPp') ? e.querySelector('.scPp').getAttribute('aria-label') || e.querySelector('.scPp').textContent : '' })));
  check('tiles: Doors, Living room, then presence-only Kitchen, Bedroom, Landing', t.map((x) => x.n).join() === 'Doors,Living room,Kitchen,Bedroom,Landing', t.map((x) => x.n));
  const d = t[0], k = t[2];
  check('tiles: the open patio door is drawn open and says "1 open"', d.icons === 2 && d.open === 1 && d.ow === '1 open', d);
  check('tiles: Kitchen has someone in it, said in words too', k.dot && /someone/i.test(k.lab), k);
  const chip = await sr(page, (r) => r.getElementById('scOpenChip').textContent), chipAmber = await sr(page, (r) => r.getElementById('scOpenChip').classList.contains('warn'));
  check('tiles: the header says how many are open, in amber (the open colour), not red', chip === '1 open' && chipAmber, { chip, chipAmber });
  await click(page, '#scTiles .scIc', 1);
  await page.waitForTimeout(100);
  check('tiles: tapping an icon opens that sensor', (await page.evaluate(() => window.__more)).join() === 'binary_sensor.patio_door', await page.evaluate(() => window.__more));
  await page.close();
}

// ---- 5. the 24-hour strip: dots with icons and 44 px taps, merged counts, alarm shading, the caption
{
  const { page } = await open(cfgWith((c) => { c.security.events_hours = undefined; }));
  const o = await sr(page, (r) => ({ title: r.getElementById('scEvT').textContent,
    dots: [...r.querySelectorAll('#scBar .scDot')].map((e) => { const b = e.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), icon: !!e.querySelector('svg'), n: (e.querySelector('b') || {}).textContent || '', k: e.dataset.k }; }),
    bands: [...r.querySelectorAll('#scBar .scBand')].map((e) => [parseFloat(e.style.left), parseFloat(e.style.width)]), cap: r.getElementById('scCapt').textContent }));
  check('strip: "Last 24 hours" by default', o.title === 'Last 24 hours', o.title);
  check('strip: four dots, each with an icon and a 44 px tap area', o.dots.length === 4 && o.dots.every((d) => d.icon && d.w >= 44 && d.h >= 44), o.dots);
  check('strip: the two close door events merge into one dot marked 2', o.dots.filter((d) => d.n === '2').length === 2, o.dots.map((d) => d.n));
  check('strip: the person beats the alarm in the newest merged dot', o.dots[3].k === 'cam', o.dots.map((d) => d.k));
  const badge = await sr(page, (r) => { const b = r.querySelector('#scBar .scDot b'), cs = getComputedStyle(b); return [cs.color, cs.backgroundColor]; });
  check('strip: the count on a merged dot is a different colour from its badge', badge[0] !== badge[1], badge);
  check('strip: shaded before the disarm 18 h ago and since arming 2 h ago', o.bands.length === 2 && o.bands[0][0] === 0 && Math.abs(o.bands[0][1] - 25) < 0.6 && Math.abs(o.bands[1][0] - 91.67) < 0.6, o.bands);
  check('strip: the caption shows the latest event', /person/i.test(o.cap) && /front/i.test(o.cap), o.cap);
  await click(page, '#scBar .scDot', 0);
  const c2 = await sr(page, (r) => r.getElementById('scCapt').textContent);
  check('strip: tapping a dot shows it in the caption', /front door opened/i.test(c2), c2);
  await click(page, '#scCapt');
  await page.waitForTimeout(100);
  check('strip: tapping the caption opens that sensor', (await page.evaluate(() => window.__more)).join() === 'binary_sensor.front_door', await page.evaluate(() => window.__more));
  await page.close();
}

// ---- 6. batteries: lowest first as bars, the hub and "not reporting" as chips, tamper in the header
{
  const { page } = await open(full, S('sensor.front_door_battery', 8, { unit_of_measurement: '%', device_class: 'battery' }));
  const o = await sr(page, (r) => ({ rows: [...r.querySelectorAll('#scBl .scBr')].map((e) => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), lv: e.dataset.lv, w: parseFloat(e.querySelector('i').style.width) })),
    chips: [...r.querySelectorAll('#scHubs .chip')].map((e) => e.textContent), tamper: r.getElementById('scTamper').textContent, pill: r.getElementById('scBatPill').textContent }));
  check('batteries: lowest first, with the level as a bar and as words', o.rows.length === 2 && /^Front door sensor 8% battery$/.test(o.rows[0].t) && o.rows[0].lv === 'crit' && o.rows[1].lv === 'low' && o.rows[0].w === 8, o.rows);
  check('batteries: the hub and "sensors not reporting" as chips', o.chips.some((c) => /alarm hub/i.test(c) && /online/i.test(c)) && o.chips.some((c) => /not reporting/i.test(c)), o.chips);
  check('batteries: tamper in the header, low count in the pill', /tamper/i.test(o.tamper) && o.pill === '2 low', o);
  await page.close();
}

// ---- 7. empty and broken: no cameras, no logbook, alarm unavailable, nothing configured
{
  const { page, errors } = await open(cfgWith((c) => { c.security.cameras = []; }), null, { log: [], alarm: 'unavailable' });
  const o = await sr(page, (r) => ({ feat: r.getElementById('scFeat').classList.contains('hide'), thumbs: r.getElementById('scThumbs').classList.contains('hide'), st: r.getElementById('scState').textContent,
    cap: r.getElementById('scCapt').textContent, dots: r.querySelectorAll('#scBar .scDot').length, mode: r.getElementById('scMode').disabled }));
  check('empty: no cameras hides the camera cards; the strip moves up', o.feat && o.thumbs, o);
  check('empty: an unavailable alarm says Unknown; Change mode is off', o.st === 'Unknown' && o.mode === true, o);
  check('empty: no events: no dots and a plain sentence', o.dots === 0 && /nothing/i.test(o.cap), o.cap);
  const top = await sr(page, (r) => Math.round(r.getElementById('scStrip').getBoundingClientRect().top));
  check('empty: with no cameras the strip sits at the top of the left column', top < 120, top);
  check('empty: no page errors', errors.length === 0, errors);
  await page.close();
  const { page: p2, errors: e2 } = await open(cfgWith((c) => { c.security = { cameras: [{ camera: 'camera.front' }] }; c.general.alarm = ''; }), null, { log: [] });
  const o2 = await sr(p2, (r, ID) => ID.map((id) => [id, r.getElementById(id).classList.contains('hide')]), ID);
  check('only one camera configured: just the camera shows, no errors', o2.filter((x) => !x[1]).map((x) => x[0]).join() === 'scFeat' && e2.length === 0, { o2, e2 });
  await p2.close();
}

// ---- 8. every theme: text 4.5:1 (the big state word 3:1) against what is under it
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const pixels = (page, pts) => page.screenshot().then((png) => page.evaluate(async ({ png, pts }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  return pts.map((p) => { const d = g.getImageData(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3).data; const s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return s.map((v) => v / 9); });
}, { png: png.toString('base64'), pts }));
const TEXT = ['#scState', '#scSub', '#scWho', '#scMode', '.scSt b', '.scSt span', '#scOpenChip', '.scTn', '.scOw', '.scPp', '#scEvT', '#scCapt', '.scTk', '.scBr span', '.scBr em', '#scBatPill', '#scHubs .chip'];
{
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const { page } = await open(cfgWith((c) => { c.general.theme = id; }), S('sensor.front_door_battery', 8, { unit_of_measurement: '%', device_class: 'battery' }));
    const boxes = await sr(page, (r, TEXT) => TEXT.flatMap((sel) => [...r.querySelectorAll('#scWrap ' + sel)].filter((e) => e.offsetWidth && e.textContent.trim()).slice(0, 2).map((e) => {
      const b = e.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e); const tb = rg.getClientRects()[0] || b;
      return { sel, x: tb.left + Math.min(6, tb.width / 2), y: tb.top + tb.height / 2, c: getComputedStyle(e).color.match(/[\d.]+/g).map(Number), big: parseFloat(getComputedStyle(e).fontSize) >= 24 };
    })), TEXT);
    await sr(page, (r) => { const s = document.createElement('style'); s.id = '__h'; s.textContent = '#scWrap *{color:transparent!important;text-shadow:none!important}'; r.appendChild(s); });
    const bg = await pixels(page, boxes);
    await sr(page, (r) => r.getElementById('__h').remove());
    boxes.forEach((b, i) => { const a = b.c[3] ?? 1, fg = [0, 1, 2].map((j) => b.c[j] * a + bg[i][j] * (1 - a)), cr = ratio(fg, bg[i]); if (cr < (b.big ? 3 : 4.5)) low.push(`${id} ${b.sel} ${cr.toFixed(2)}`); });
    await page.close();
  }
  check(`contrast in all ${Object.keys(THEMES).length} themes: text 4.5:1, the state word 3:1`, low.length === 0, low);
}

// ---- 9. HA's line spacing (1.6) with text ×1.3: nothing spills out of its card
{
  const { page } = await open(full, null, { lh: '1.6' });
  await page.evaluate(() => { document.querySelector('oriel-shell').style.fontSize = '130%'; });
  const spill = await sr(page, (r, ID) => ID.flatMap((id) => { const c = r.getElementById(id); if (!c || c.classList.contains('hide')) return []; const b = c.getBoundingClientRect();
    return [...c.querySelectorAll('*')].filter((e) => e.offsetWidth && e.children.length === 0 && e.textContent.trim()).filter((e) => { const x = e.getBoundingClientRect(); return x.bottom > b.bottom + 1 || x.right > b.right + 1; }).map((e) => id + ':' + e.textContent.trim().slice(0, 20)); }), ID);
  check('line height 1.6: no text spills out of a card', spill.length === 0, spill);
  await page.close();
}

// ---- 10. phone: one column in the order status, camera, thumbnails, strip, tiles, batteries; 44 px taps; no sideways scroll
for (const [W, Hh] of [[390, 844], [360, 800]]) {
  const { page, errors } = await open(full, null, { w: W, h: Hh, touch: true });
  const o = await sr(page, (r, ID) => {
    const order = ['scHero', 'scFeat', 'scThumbs', 'scStrip', 'scDoors', 'scBat'].map((id) => [id, Math.round(r.getElementById(id).getBoundingClientRect().top)]);
    const small = [...r.querySelectorAll('#scWrap button, #scWrap .scIc, #scWrap .scTile, #scWrap .scDot')].filter((e) => e.offsetWidth).map((e) => { const b = e.getBoundingClientRect(); return [e.id || e.className, Math.round(b.width), Math.round(b.height)]; }).filter((x) => x[1] < 44 || x[2] < 44);
    const wide = [...r.querySelectorAll('#scWrap *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className).slice(0, 5);
    return { order, small, wide };
  }, ID);
  const mb = await sr(page, (r) => r.getElementById('scMode').getBoundingClientRect().top > r.getElementById('scState').getBoundingClientRect().bottom);
  check(`phone ${W}×${Hh}: Change mode sits under the state`, mb, mb);
  check(`phone ${W}×${Hh}: one column in order`, o.order.every((x, i) => i === 0 || x[1] > o.order[i - 1][1]), o.order);
  check(`phone ${W}×${Hh}: every tap target 44 px`, o.small.length === 0, o.small);
  check(`phone ${W}×${Hh}: nothing wider than the screen`, o.wide.length === 0, o.wide);
  check(`phone ${W}×${Hh}: no page errors`, errors.length === 0, errors);
  await page.close();
}


// ---- 11. review fixes: no stacking handlers, Stop while loading, the caption follows new events, a thumbnail tap during live
{
  const { page } = await open(full);
  for (let k = 0; k < 30; k++) await setState(page, 'sensor.outside_temperature', String(9 + (k % 3)));
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__more = []; });
  await click(page, '#scS1'); await page.waitForTimeout(150);
  const n = await page.evaluate(() => window.__more.length);
  check('review: one tap on "closed" after 30 updates opens one dialog', n === 1, n);
  await page.close();
}
{
  const { page } = await open(full);
  await page.evaluate(() => { window.loadCardHelpers = () => new Promise(() => {}); });   // a load that never finishes
  await click(page, '#scFeat .scBt'); await page.waitForTimeout(150);
  await click(page, '#scFeat .scBt'); await page.waitForTimeout(150);
  const live = await sr(page, (r) => r.getElementById('scFeat').classList.contains('live'));
  check('review: Stop while the video is still loading stops it', live === false, live);
  await page.evaluate(() => { window.loadCardHelpers = () => Promise.reject(new Error('no')); });
  await click(page, '#scFeat .scBt'); await page.waitForTimeout(200);
  await click(page, '#scFeat .scBt'); await page.waitForTimeout(150);
  const live2 = await sr(page, (r) => r.getElementById('scFeat').classList.contains('live'));
  check('review: Stop after a failed load closes the black panel', live2 === false, live2);
  await page.close();
}
{
  const { page } = await open(full);
  const c1 = await sr(page, (r) => [r.getElementById('scCapt').textContent, !!r.querySelector('#scBar .scDot.sel')]);
  check('review: the latest dot is highlighted on the first draw', c1[1] === true, c1);
  await page.evaluate(() => { window.__lb = window.__lb.concat([{ when: Date.now() / 1000 - 60, entity_id: 'binary_sensor.patio_door', state: 'on' }]); });
  await page.evaluate(() => document.querySelector('oriel-shell')._scEvents()); await page.waitForTimeout(300);
  const c2 = await sr(page, (r) => r.getElementById('scCapt').textContent);
  check('review: a newer event moves the caption when nothing was tapped', /Patio/.test(c2) && c2 !== c1[0], [c1[0], c2]);
  await page.close();
}
{
  const { page } = await open(full);
  await page.evaluate(() => { window.loadCardHelpers = () => Promise.resolve({ createCardElement: () => Promise.resolve(document.createElement('div')) }); });
  await click(page, '#scFeat .scBt'); await page.waitForTimeout(250);
  await click(page, '#scThumbs .scTh'); await page.waitForTimeout(250);
  const o = await sr(page, (r) => [r.querySelector('#scFeat .scL').textContent, r.getElementById('scFeat').classList.contains('live')]);
  check('review: tapping a thumbnail during live video stops it and shows that camera', o[0] === 'Garden' && o[1] === false, o);
  await page.close();
}

// ---- 12. tablet fixes: "and N more" counts hidden rows, dots never overlap, "Last alarm" is never cut off
{
  const bats = {}; for (let k = 1; k <= 6; k++) Object.assign(bats, S('sensor.bat_' + k, 30 + k * 10, { unit_of_measurement: '%', device_class: 'battery' }));
  const { page } = await open(cfgWith((c) => { c.security.batteries = Object.keys(bats).map((e, i) => ({ name: 'Sensor ' + (i + 1), entity: e })); }), bats, { lh: '1.6' });
  await page.evaluate(() => { document.querySelector('oriel-shell').style.fontSize = '130%'; });
  await setState(page, 'sensor.bat_6', '91'); await page.waitForTimeout(300);
  const o = await sr(page, (r) => ({ shown: [...r.querySelectorAll('#scBl .scBr')].filter((e) => e.style.display !== 'none').length, more: r.getElementById('scMore').textContent }));
  check('fixes: "and N more" counts the rows hidden to fit', o.shown < 4 && o.more === 'and ' + (6 - o.shown) + ' more', o);
  await page.close();
}
{
  const log = [lb(3 * H, 'alarm_control_panel.house', 'armed_home'), lb(3 * H - 23 * 60e3, 'binary_sensor.front_person', 'on')];
  const { page } = await open(cfgWith((c) => { c.security.events_hours = 12; }), null, { log });
  const xs = await sr(page, (r) => [...r.querySelectorAll('#scBar .scDot')].map((e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }));
  const close = xs.slice(1).map((x, i) => x - xs[i]).filter((d) => d < 30);
  check('fixes: no two dots on the strip are closer than a dot is wide', close.length === 0, xs.map(Math.round));
  await page.close();
}
{
  const ex = Object.assign({}, S('sensor.garage_alarm_panel', 'disarmed'), S('sensor.outbuilding_alarm_keypad', 'disarmed'));
  const cfg = cfgWith((c) => { c.security.linked_panels = [{ name: 'Garage panel', entities: ['sensor.garage_alarm_panel'] }, { name: 'Outbuilding keypad', entities: ['sensor.outbuilding_alarm_keypad'] }]; });
  const { page } = await open(cfg, ex);
  await setState(page, 'alarm_control_panel.house', 'armed_home', { last_triggered: iso(Date.now() - 3 * 24 * H) }, 2 * H); await page.waitForTimeout(300);
  const o = await sr(page, (r) => { const p = r.getElementById('scPanels').getBoundingClientRect(), ch = [...r.querySelectorAll('#scPanels .chip')], l = ch[ch.length - 1], b = l.getBoundingClientRect();
    const tap = (e) => parseFloat(getComputedStyle(e, '::after').height) || e.offsetHeight;
    return { t: l.textContent, whole: l.textContent.length > 0 && b.right <= p.right + 1 && b.width >= l.scrollWidth - 4, others: ch.slice(0, -1).map((e) => e.getBoundingClientRect().right <= p.right + 1 && getComputedStyle(e).overflow === 'visible' && tap(e) >= 44) }; });
  check('fixes: "Last alarm" shows in full beside long panel chips', /^Last alarm \d+ \w+$/.test(o.t) && o.whole && o.others.every(Boolean), o);
  await page.close();
}

// ---- 13. a chosen live card (general.live_card): fitted inside the box without cropping, Stop at the top right, time and
// tag hidden, its own timer (live_seconds is only for the default card); the default card keeps today's overlays
const FAKE = (type) => ({ createCardElement: (cfg) => { window.__cfgs = (window.__cfgs || []).concat([cfg]); const d = document.createElement('div'); d.className = 'fakecard';
  d.style.cssText = cfg.type === 'custom:fake-portrait' ? 'width:100%;aspect-ratio:1024/1408;background:#345' : cfg.type === 'custom:fake-fill' ? 'width:100%;height:100%;background:#543' : cfg.type === 'custom:fake-tall' ? 'width:100%;height:600px;background:#453' : ''; return Promise.resolve(d); } });
const useFake = (page) => page.evaluate((src) => { ['fake-portrait', 'fake-fill', 'fake-tall'].forEach((t) => customElements.get(t) || customElements.define(t, class extends HTMLElement {})); const f = eval('(' + src + ')'); window.loadCardHelpers = () => Promise.resolve(f()); }, FAKE.toString());
const liveGeo = (page) => sr(page, (r) => { const b = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
  const vis = (s) => { const e = r.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; };
  return { box: b(r.getElementById('scFeat')), card: b(r.querySelector('#scFeat .fakecard')), bt: b(r.querySelector('#scFeat .scBt')), live: r.getElementById('scFeat').classList.contains('live'),
    tm: vis('#scFeat .scTm'), tag: vis('#scFeat .scTag'), name: vis('#scFeat .scL') }; });
const inside = (c, b) => !!c && !!b && c.l >= b.l - 1 && c.r <= b.r + 1 && c.t >= b.t - 1 && c.b <= b.b + 1;
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }));
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(400);
  const g = await liveGeo(page);
  check('live card: the portrait card lies inside the box', inside(g.card, g.box), g);
  check('live card: it is centred', g.card && Math.abs((g.card.l + g.card.r) / 2 - (g.box.l + g.box.r) / 2) <= 2, g);
  check('live card: the box keeps 760 x 410', g.box && Math.abs(g.box.w - 760) <= 1 && Math.abs(g.box.h - 410) <= 1, g.box);
  check('live card: time and tag hidden, name shown', !g.tm && !g.tag && g.name, g);
  check('live card: Stop sits at the top right', g.bt && g.bt.t - g.box.t <= 20 && g.box.r - g.bt.r <= 20, [g.bt, g.box]);
  check('live card: no page errors', errors.length === 0, errors);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-fill' }; }));
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(400);
  const g = await liveGeo(page);
  check('live card: a card that fills its box fills it', g.card && Math.abs(g.card.w - g.box.w) <= 1 && Math.abs(g.card.h - g.box.h) <= 1, g);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; c.security.live_seconds = 1; }));
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(1600);
  check('live card: a chosen card runs its own timer (still live after live_seconds)', (await liveGeo(page)).live === true);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { c.security.live_seconds = 1; }));
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(300);
  const g = await liveGeo(page);
  check('live card: the default card keeps time, tag and Stop at the bottom right', g.tm && g.box.b - g.bt.b <= 20, g);
  await page.waitForTimeout(1300);
  check('live card: the default card still stops after live_seconds', (await liveGeo(page)).live === false);
  await page.close();
}
{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }), null, { w: 360, h: 740 });
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(400);
  const g = await liveGeo(page);
  check('live card: phone, the card lies inside the box', inside(g.card, g.box), g);
  await page.close();
}

{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-tall' }; }));
  await useFake(page); await click(page, '#scFeat .scBt'); await page.waitForTimeout(500);
  const g = await liveGeo(page);
  check('live card: a fixed-height card keeps a usable width', g.card && g.card.w >= 300, g.card);
  await page.close();
}

await browser.close();
const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => (r[0] === 'FAIL' ? console.log(r.join('  ')) : null));
console.log(`${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
