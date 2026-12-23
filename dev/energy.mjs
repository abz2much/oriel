/* Checks the Energy page as drawn: the house ring and its shares, the moving lines and their kW labels, the surplus banner,
   the battery card's today lines, the today row, and Big consumers from Home Assistant's Energy settings (with the fallback).
   Also: a config with no battery, the phone layout and reduced motion.
   Usage: node dev/energy.mjs   Uses made-up mock data only. Exits 1 if any check fails. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC, ENERGY_DEVICES } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : (typeof x === 'string' ? x : JSON.stringify(x))]);
const browser = await chromium.launch();
const st = (v, a) => [String(v), a];
const W = (u) => ({ unit_of_measurement: u || 'W', device_class: 'power' });

/* opens the Energy page; opts: { cfg, states (overrides), prefs: true to use HA's Energy settings, w, h, reduced } */
async function open(opts = {}) {
  const page = await browser.newPage({ viewport: { width: opts.w || 1280, height: opts.h || 800 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (opts.reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent(`<!doctype html><html><body style="margin:0${opts.lh ? ';line-height:' + opts.lh : ''}"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>`); /* lh: the line spacing the page around the card sets (Home Assistant sets 1.6) */
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const states = mkStates(Object.assign({}, opts.prefs ? ENERGY_DEVICES.states : {}, opts.states || {}));
  await page.evaluate(({ cfg, st, ws, api, dev }) => {
    window.__ws = []; window.__api = [];
    if (dev) { window.__more = []; document.addEventListener('hass-more-info', (ev) => window.__more.push(ev.detail.entityId)); window.__energyPrefs = dev.prefs; window.__energyKwh = dev.kwh; }
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, entities: dev ? dev.entities : undefined, devices: dev ? dev.devices : undefined, services: { light: {}, climate: {}, script: {} }, language: 'en-GB', locale: { language: 'en-GB' },
      config: { currency: 'GBP', components: [] }, callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
    e._setPage('energy');
  }, { cfg: opts.cfg || base, st: states, ws: CALLWS_SRC, api: CALLAPI_SRC, dev: opts.prefs ? Object.assign({}, ENERGY_DEVICES, opts.dev) : null });
  await page.waitForTimeout(700);
  return { page, errors };
}
const read = (page) => page.evaluate(() => {
  const r = document.querySelector('oriel-shell').shadowRoot, g = (id) => r.getElementById(id);
  const shown = (e) => !!e && !e.closest('.hide') && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
  const txt = (id) => (g(id) ? g(id).textContent.replace(/\s+/g, ' ').trim() : null);
  const arc = (id) => { const e = g(id); if (!e) return null; const d = (e.getAttribute('stroke-dasharray') || '0').split(/[ ,]+/).map(Number); return d[0]; };
  const line = (id) => ({ on: !!g(id) && g(id).classList.contains('on') && shown(g(id).closest('svg')), rev: !!g(id) && g(id).classList.contains('rev'), shown: shown(g(id)) });
  return {
    arcs: { s: arc('enRgS'), b: arc('enRgB'), g: arc('enRgG') }, split: txt('enSplit'), house: txt('enVHouse'),
    fs: line('enFS'), fb: line('enFB'), fg: line('enFG'), ts: shown(g('enTrS')), tb: shown(g('enTrB')), tg: shown(g('enTrG')),
    ps: shown(g('enPS')) ? txt('enPS') : '', pb: shown(g('enPB')) ? txt('enPB') : '', pg: shown(g('enPG')) ? txt('enPG') : '',
    sur: shown(g('enSur')) ? txt('enSur') : '', night: g('enSolC').classList.contains('night'),
    bat: shown(g('enBatC')), soc: txt('enBSoc'), ch: shown(g('enBChR')) ? txt('enBCh') : null, dis: shown(g('enBDisR')) ? txt('enBDis') : null,
    level: g('enBLv') ? g('enBLv').getAttribute('points') : null,
    tiles: [...r.querySelectorAll('#enTg .tl')].filter(shown).map((t) => t.querySelector('small').textContent.trim()),
    cons: [...r.querySelectorAll('#enMach .ap2')].filter(shown).map((d) => d.querySelector('span').textContent.trim()),
    consSub: shown(g('enConsSub')) ? txt('enConsSub') : null, allBtn: shown(g('enAllB')) ? txt('enAllB') : null,
    anim: g('enFS') ? getComputedStyle(g('enFS')).animationName : null,
  };
});

// ---- daytime: solar 3.4 kW, house 0.6, battery charging 1.5, exporting 1.3; HA's Energy settings list devices
{
  const cfg = structuredClone(base); cfg.energy.today.battery_charged = 'sensor.bat_in_today';
  const { page, errors } = await open({ cfg, prefs: true, states: { 'sensor.bat_in_today': st(4.2, { unit_of_measurement: 'kWh' }) } });
  const o = await read(page);
  check('day: the ring is all solar', o.arcs.s > 99 && o.arcs.b === 0 && o.arcs.g === 0, o.arcs);
  check('day: split line says Solar 100%', /Solar 100%/.test(o.split || ''), o.split);
  check('day: House now 0.60 kW', /0\.60\s*kW/.test(o.house || ''), o.house);
  check('day: solar line runs to the house with 3.40 kW', o.fs.on && !o.fs.rev && o.ps === '3.40 kW', [o.fs, o.ps]);
  check('day: battery line runs from the house (charging) with 1.50 kW', o.fb.on && o.fb.rev && o.pb === '1.50 kW', [o.fb, o.pb]);
  check('day: grid line runs from the house (export) with 1.30 kW', o.fg.on && o.fg.rev && o.pg === '1.30 kW', [o.fg, o.pg]);
  check('day: surplus banner names the spare solar', /1\.30 kW spare solar going to the grid/.test(o.sur), o.sur);
  check('day: the solar card is not dimmed', !o.night);
  check('day: battery card shows 62% and its level', o.bat && o.soc === '62' && !!o.level, [o.soc, o.level]);
  check('battery: Charged today shows when set', o.ch === '4.2 kWh', o.ch);
  check('battery: Discharged today is hidden when not set', o.dis === null, o.dis);
  check('today row: battery charged is not a tile, Price now is', !o.tiles.some((t) => /battery/i.test(t)) && o.tiles.includes('Price now'), o.tiles);
  check('Big consumers: top 3 by today kWh from Energy settings', JSON.stringify(o.cons) === '["Heat pump","Fridge freezer","Washer"]', o.cons);
  check('Big consumers: with more devices to see, the All button takes the place of the note', o.allBtn === 'All 4' && o.consSub === null, [o.allBtn, o.consSub]);
  check('day: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- evening: battery discharging 0.6, grid importing 0.2, solar 0.2, house 1.0; discharged line set; no Energy settings
{
  const cfg = structuredClone(base); cfg.energy.today.battery_discharged = 'sensor.bat_out_today';
  const { page, errors } = await open({ cfg, states: { 'sensor.solar_power': st(200, W()), 'sensor.house_power': st(1000, W()), 'sensor.battery_power': st(-600, W()), 'sensor.grid_power': st(200, W()), 'sensor.bat_out_today': st(3.1, { unit_of_measurement: 'kWh' }) } });
  const o = await read(page);
  check('evening: ring shares 20 / 60 / 20', Math.abs(o.arcs.s - 20) < 0.6 && Math.abs(o.arcs.b - 60) < 0.6 && Math.abs(o.arcs.g - 20) < 0.6, o.arcs);
  check('evening: battery and grid lines both run to the house', o.fb.on && !o.fb.rev && o.fg.on && !o.fg.rev, [o.fb, o.fg]);
  check('evening: no surplus banner', o.sur === '', o.sur);
  check('battery: Discharged today shows when set', o.dis === '3.1 kWh', o.dis);
  check('Big consumers: no Energy settings falls back to the configured heat pump and appliances', o.cons[0] === 'Heat pump' && o.cons.includes('Washer'), o.cons);
  check('evening: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- night: all from the grid
{
  const { page, errors } = await open({ states: { 'sensor.solar_power': st(0, W()), 'sensor.house_power': st(300, W()), 'sensor.battery_power': st(0, W()), 'sensor.grid_power': st(300, W()), 'sensor.pv_east_power': st(0, W()), 'sensor.pv_west_power': st(0, W()) } });
  const o = await read(page);
  check('night: ring all grid, no surplus, solar line off, solar card dimmed', o.arcs.g > 99 && o.sur === '' && !o.fs.on && o.night, [o.arcs, o.sur, o.fs, o.night]);
  check('night: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- no battery configured
{
  const cfg = structuredClone(base); delete cfg.energy.battery_power; cfg.energy.battery = { soc: [] }; cfg.home.energy_card = Object.assign({}, cfg.home.energy_card, { battery_soc: '' });
  const { page, errors } = await open({ cfg });
  const o = await read(page);
  check('no battery: card, line and label gone', !o.bat && !o.tb && !o.fb.on && o.pb === '', [o.bat, o.tb, o.fb, o.pb]);
  check('no battery: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- a full battery card: two packs, charged and discharged today, warranty cycles, a two-line estimate
{
  const cfg = structuredClone(base); const B = cfg.energy.battery;
  B.warranty_cycles = 6000; B.packs = [{ name: 'Pack 1', soc: 'sensor.p1_soc', health: 'sensor.p1_soh', cycles: 'sensor.p1_cyc', temperature: 'sensor.p1_t' }, { name: 'Pack 2', soc: 'sensor.p2_soc', health: 'sensor.p2_soh', cycles: 'sensor.p2_cyc', temperature: 'sensor.p2_t' }];
  cfg.energy.today.battery_charged = 'sensor.bat_in_today'; cfg.energy.today.battery_discharged = 'sensor.bat_out_today';
  const n = (v, u) => st(v, { unit_of_measurement: u || '' });
  const states = { 'sensor.battery_power': st(-510, W()), 'sensor.bat_in_today': n(10, 'kWh'), 'sensor.bat_out_today': n(3.2, 'kWh'),
    'sensor.p1_soc': n(86, '%'), 'sensor.p1_soh': n(98, '%'), 'sensor.p1_cyc': n(325), 'sensor.p1_t': n(14, '°C'), 'sensor.p2_soc': n(87, '%'), 'sensor.p2_soh': n(98, '%'), 'sensor.p2_cyc': n(325), 'sensor.p2_t': n(15, '°C') };
  const { page, errors } = await open({ cfg, states });
  const o = await page.evaluate(() => {
    const r = document.querySelector('oriel-shell').shadowRoot, c = r.getElementById('enBatC'), cb = c.getBoundingClientRect(), R = (e) => e.getBoundingClientRect();
    const art = R(c.querySelector('.art')), bar = R(c.querySelector('.sbar')), kwh = R(r.getElementById('enBKwh'));
    const rows = [...c.children].filter((e) => !e.classList.contains('art') && !e.classList.contains('hide') && e.getClientRects().length);
    return { artOverBar: art.bottom > bar.top + 0.5 && art.left < bar.right, artOverKwh: art.bottom > kwh.top + 0.5 && art.left < kwh.right,
      outside: rows.filter((e) => R(e).bottom > cb.bottom - 8).map((e) => e.id || e.className) };
  });
  check('full battery card: the drawing stays above the reserve bar and its kWh', !o.artOverBar && !o.artOverKwh, o);
  check('full battery card: every row is inside the card', o.outside.length === 0, o.outside);
  check('full battery card: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- the same full card while it runs down (a two-line estimate) — at normal text and with the tablet's larger text: rows that do not fit are left out, nothing is cut
for (const Z of [1, 1.2]) {
  const cfg = structuredClone(base); const B = cfg.energy.battery;
  B.warranty_cycles = 6000; B.packs = [{ name: 'Pack 1', soc: 'sensor.p1_soc', health: 'sensor.p1_soh', cycles: 'sensor.p1_cyc', temperature: 'sensor.p1_t' }, { name: 'Pack 2', soc: 'sensor.p2_soc', health: 'sensor.p2_soh', cycles: 'sensor.p2_cyc', temperature: 'sensor.p2_t' }];
  cfg.energy.today.battery_charged = 'sensor.bat_in_today'; cfg.energy.today.battery_discharged = 'sensor.bat_out_today';
  const n = (v, u) => st(v, { unit_of_measurement: u || '' });
  const states = { 'sensor.battery_level': n(33, '%'), 'sensor.battery_power': st(-1760, W()), 'sensor.bat_in_today': n(10, 'kWh'), 'sensor.bat_out_today': n(7.1, 'kWh'),
    'sensor.p1_soc': n(32, '%'), 'sensor.p1_soh': n(98, '%'), 'sensor.p1_cyc': n(325), 'sensor.p1_t': n(14, '°C'), 'sensor.p2_soc': n(33, '%'), 'sensor.p2_soh': n(98, '%'), 'sensor.p2_cyc': n(325), 'sensor.p2_t': n(15, '°C') };
  const { page, errors } = await open({ cfg, states });
  if (Z !== 1) await page.evaluate((z) => { const r = document.querySelector('oriel-shell').shadowRoot; [...r.querySelectorAll('#screen *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, px]) => { if (px) e.style.setProperty('font-size', px * z + 'px', 'important'); }); }, Z);
  await page.evaluate(() => document.querySelector('oriel-shell')._update()); await page.waitForTimeout(300);
  const o = await page.evaluate(() => {
    const r = document.querySelector('oriel-shell').shadowRoot, c = r.getElementById('enBatC'), cb = c.getBoundingClientRect(), R = (e) => e.getBoundingClientRect();
    const rows = [...c.children].filter((e) => !e.classList.contains('art') && !e.classList.contains('hide') && getComputedStyle(e).display !== 'none' && e.getClientRects().length);
    return { estT: r.getElementById('enEst').textContent, two: R(r.getElementById('enEst')).height > 24, packs: r.querySelectorAll('#enPacks .pk').length,
      outside: rows.filter((e) => R(e).bottom > cb.bottom - 8).map((e) => e.id || e.className) };
  });
  check(`running down, text x${Z}: two-line estimate and both packs shown`, o.two && o.packs === 2, o);
  check(`running down, text x${Z}: every row shown is inside the card`, o.outside.length === 0, o.outside);
  check(`running down, text x${Z}: no errors`, errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- inside Home Assistant: the page around the card sets line-height 1.6 (Oriel inherits it unless it sets its own).
//      With real values, normal text and the tablet's larger text, the Today tiles fit their row and the layout matches the test page.
for (const Z of [1, 1.3]) {
  const states = { 'sensor.solar_today': st(1.0, { unit_of_measurement: 'kWh' }) };
  const { page, errors } = await open({ lh: 1.6, states });
  if (Z !== 1) await page.evaluate((z) => { const r = document.querySelector('oriel-shell').shadowRoot; [...r.querySelectorAll('#screen *')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, px]) => { if (px) e.style.setProperty('font-size', px * z + 'px', 'important'); }); }, Z);
  await page.evaluate(() => document.querySelector('oriel-shell')._update()); await page.waitForTimeout(300);
  const o = await page.evaluate(() => {
    const r = document.querySelector('oriel-shell').shadowRoot, tg = r.getElementById('enTg'), today = r.getElementById('enToday');
    const tiles = [...r.querySelectorAll('#enTg .tl')].filter((t) => t.offsetHeight);
    return { lh: getComputedStyle(r.getElementById('wrap')).lineHeight, row: today.clientHeight, need: Math.max(tg.scrollHeight, ...tiles.map((t) => t.scrollHeight)), tiles: tiles.length,
      below: Math.round(r.getElementById('enFc').getBoundingClientRect().top - Math.max(...tiles.map((t) => t.getBoundingClientRect().bottom))) };
  });
  check(`inside Home Assistant (line-height 1.6), text x${Z}: Oriel keeps its own line spacing`, o.lh === 'normal', o.lh);
  check(`inside Home Assistant (line-height 1.6), text x${Z}: the Today tiles fit their row and stay clear of the cards below`, o.tiles > 0 && o.need <= o.row && o.below >= 4, o);
  check(`inside Home Assistant, text x${Z}: no errors`, errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- Energy settings call fails: falls back, no crash
{
  const { page, errors } = await open({ prefs: true });
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'), ws = e.hass.callWS; e.hass = Object.assign({}, e.hass, { callWS: (m) => (m.type === 'energy/get_prefs' ? Promise.reject(new Error('unknown command')) : ws(m)) }); e._en.consAt = 0; e._en.histAt = 0; });
  await page.waitForTimeout(500);
  const o = await read(page);
  check('settings call fails: no page errors', errors.length === 0, errors.join('; '));
  check('settings call fails: rows still shown', o.cons.length > 0, o.cons);
  await page.close();
}

// ---- All devices: the button, the list and every way out of it
{
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), MEDIA = 'Media plug energy', dev = ENERGY_DEVICES, prefsOf = (list) => ({ prefs: { energy_sources: [], device_consumption: list } });
  const cfg = structuredClone(base); cfg.energy.consumers.heat_pump = { power: 'sensor.heatpump_power', today: '', month: 'sensor.example_hp_month' };
  const list = (page) => page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot, d = r.getElementById('enAll'), L = r.getElementById('enAllL'); if (!d || !L) return { open: false, names: [], rows: [{}], plugPath: '' };
    const rows = [...L.querySelectorAll('.dv')].map((x) => ({ name: x.querySelector('span').textContent, kw: x.querySelector('em').textContent, kwh: x.querySelector('b').textContent, month: (x.querySelector('.m') || {}).textContent || '', path: x.querySelector('path').getAttribute('d'), bar: x.querySelector('.bar i').style.width }));
    const cut = [...L.querySelectorAll('.dv em, .dv b')].filter((x) => x.scrollWidth > x.clientWidth + 1).length;
    return { open: d.classList.contains('show') && d.getClientRects().length > 0, names: rows.map((x) => x.name), rows, total: (r.getElementById('enAllS') || {}).textContent, title: (r.getElementById('enAllT') || {}).textContent, plugPath: (rows[3] || {}).path || '', scrolls: L.scrollHeight > L.clientHeight + 2, cutNumbers: cut, h: r.querySelector('#enAll .pn').offsetHeight, focus: r.activeElement && r.activeElement.id, top: L.scrollTop }; });
  const tapAll = async (page) => { await page.evaluate(() => { const b = document.querySelector('oriel-shell').shadowRoot.getElementById('enAllB'); if (b) { b.focus(); b.click(); } }); await page.waitForTimeout(500); };
  const { page, errors: errs } = await open({ cfg, prefs: true, states: { 'sensor.example_hp_month': st(174, { unit_of_measurement: 'kWh', device_class: 'energy' }), 'sensor.media_plug_power': st('unavailable', W()) } });
  const mwh = await page.evaluate(() => { const e = document.querySelector('oriel-shell'), h = e._h; e._h = { ...h, states: { ...h.states, 'sensor.example_mwh': { entity_id: 'sensor.example_mwh', state: '0.174', attributes: { unit_of_measurement: 'MWh' } } } }; const v = e._enKwh('sensor.example_mwh'); e._h = h; return v; });
  check('A sensor in MWh is read as kWh', Math.abs(mwh - 174) < 0.001, mwh);
  await tapAll(page); const l = await list(page);
  check('All devices: every device, biggest first, with a total', l.open && l.title === 'All devices' && eq(l.names, ['Heat pump', 'Fridge freezer', 'Washer', MEDIA]) && /^2\.40 kW now · 6\.1 kWh today$/.test(l.total), l);
  check('All devices: heat pump shows its month, the others do not', l.rows[0].month === '174 kWh this month' && l.rows.slice(1).every((x) => !x.month), l.rows);
  check('All devices: watts now and kWh today, the bar against the biggest', l.rows[0].kw === '420 W' && l.rows[0].kwh === '3.6 kWh' && l.rows[0].bar === '100%' && (l.rows[1] || {}).bar === '33%', l.rows);
  check('All devices: no live reading is a dash', (l.rows[3] || {}).kw === '–', l.rows);
  check('All devices: a device with no picture of its own gets the plug', l.plugPath.length > 10 && l.plugPath !== l.rows[0].path, l.plugPath);
  check('All devices: opens with Close focused', l.focus === 'enAllX', l.focus);
  const ways = [];
  for (const how of ['close', 'escape', 'outside']) {
    if (!(await list(page)).open) await tapAll(page);
    if (how === 'escape') await page.keyboard.press('Escape');
    else await page.evaluate((h) => { const r = document.querySelector('oriel-shell').shadowRoot, x = r.getElementById(h === 'close' ? 'enAllX' : 'enAll'); if (x) x.click(); }, how);
    await page.waitForTimeout(80); const v = await list(page); ways.push({ how, closed: !v.open, focus: await page.evaluate(() => (document.querySelector('oriel-shell').shadowRoot.activeElement || {}).id) });
  }
  check('All devices: Close, Escape and a tap outside each close it, and focus returns to the button', ways.every((w) => w.closed && w.focus === 'enAllB'), ways);
  { /* the keyboard while the list is open: Escape works wherever focus is in the card, Tab stays in the list, and a dialog opened over the card keeps its own keys */
    const at = () => page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot, x = r.activeElement, rows = [...r.querySelectorAll('#enAllL .dv')]; return !x ? '' : x === rows[rows.length - 1] ? 'last' : x.id || x.className; });
    await tapAll(page); await page.keyboard.press('Shift+Tab'); const back = await at(); await page.keyboard.press('Tab'); const round = await at();
    check('All devices: Tab goes round inside the list', back === 'last' && round === 'enAllX', { back, round });
    await page.evaluate(() => { const i = document.createElement('input'); i.id = 'other'; document.body.appendChild(i); i.focus(); }); await page.keyboard.press('Escape'); const other = (await list(page)).open; await page.evaluate(() => document.getElementById('other').remove());
    check('All devices: Escape in another dialog leaves the list open', other, other);
    await page.locator('#enAllT').click(); await page.keyboard.press('Escape'); const v = await list(page);
    check('All devices: Escape closes it after a tap on its title', !v.open, v.open);
  }
  await page.evaluate(() => { const b = document.querySelector('oriel-shell').shadowRoot.getElementById('enAllB'); if (b) { b.click(); document.querySelector('oriel-shell').shadowRoot.getElementById('enAll').click(); } }); const dbl = await list(page);
  check('All devices: a second quick tap beside the list does not close it again', dbl.open, dbl.open); await page.waitForTimeout(100);
  await page.evaluate(() => { const x = document.querySelector('oriel-shell').shadowRoot.querySelector('#enAllL .dv'); if (x) x.click(); }); const more = await page.evaluate(() => window.__more[0]);
  check('All devices: a row opens its details', more === 'sensor.heatpump_power', more);
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'), x = e.shadowRoot.querySelector('#enAllL .dv'); if (x) { x.focus(); x.dataset.same = '1'; } e.hass = Object.assign({}, e.hass, { states: Object.assign({}, e.hass.states, { 'sensor.heatpump_power': Object.assign({}, e.hass.states['sensor.heatpump_power'], { state: '900' }) }) }); }); await page.waitForTimeout(200);
  const live = await list(page), same = await page.evaluate(() => { const a = document.querySelector('oriel-shell').shadowRoot.activeElement; return !!a && a.dataset.same === '1'; });
  check('All devices: power updates while open, on the same row, focus kept', live.rows[0].kw === '900 W' && same, [live.rows[0], same]);
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'), ws = e.hass.callWS; e.hass = Object.assign({}, e.hass, { callWS: (m) => (m.type === 'energy/get_prefs' ? Promise.reject(new Error('gone')) : ws(m)) }); e._en.consAt = 0; }); await page.waitForTimeout(400);
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'); e.hass = Object.assign({}, e.hass); }); await page.waitForTimeout(200); const kept = await list(page);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('home')); await page.waitForTimeout(200); await page.evaluate(() => document.querySelector('oriel-shell')._setPage('energy')); await page.waitForTimeout(200); const leftOpen = (await list(page)).open;
  check('All devices: settings failing while open keeps the last list; a page change closes it; no error', kept.open && kept.names.length === 4 && errs.length === 0 && !leftOpen, [kept.names, leftOpen, errs]);
  await page.close();
  const three = await open({ prefs: true, dev: prefsOf(dev.prefs.device_consumption.slice(0, 3)) }), t3 = await read(three.page); await three.page.close();
  const fb = await open({}), f0 = await read(fb.page); await fb.page.close();
  check('All devices: no button with 3 devices or on the fallback rows, the note stays', !t3.allBtn && !f0.allBtn && t3.cons.length === 3 && /Energy settings/.test(t3.consSub || '') && l.open, [t3.allBtn, f0.allBtn, t3.consSub]);
  const many = Array.from({ length: 40 }, (_, i) => ({ name: `Example device with a very long name number ${i + 1}`, stat_consumption: `sensor.example_${i}_energy`, stat_rate: `sensor.example_${i}_power` }));
  const b = await open({ prefs: true, dev: Object.assign(prefsOf(many), { kwh: Object.fromEntries(many.map((m, i) => [m.stat_consumption, 1234.5 - i])) }), states: Object.fromEntries(many.map((m) => [m.stat_rate, st(12345, W())])) });
  await tapAll(b.page); const big = await list(b.page); await b.page.close();
  check('All devices: 40 long names scroll, numbers whole, the panel at most 720 high', big.names.length === 40 && big.scrolls && big.cutNumbers === 0 && big.h <= 720, { s: big.scrolls, c: big.cutNumbers, h: big.h });
}

// ---- phone and reduced motion
{
  const { page, errors } = await open({ w: 390, h: 844, prefs: true, reduced: true });
  const o = await read(page);
  const wide = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot, pg = r.getElementById('pgEnergy'), W = document.documentElement.clientWidth;
    return { doc: document.documentElement.scrollWidth - W, out: [...pg.querySelectorAll('#enWrap > *')].filter((e) => e.getClientRects().length && !e.closest('.hide')).filter((e) => { const b = e.getBoundingClientRect(); return b.right > W + 1 || b.left < -1; }).map((e) => e.id) }; });
  check('phone: no sideways scroll, every part inside the screen', wide.doc <= 0 && wide.out.length === 0, wide);
  check('phone: house, battery and consumers shown', o.bat && /kW/.test(o.house || '') && o.cons.length === 3, [o.bat, o.house, o.cons]);
  check('reduced motion: the dots do not move', o.anim === 'none', o.anim);
  check('phone: no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

await browser.close();
for (const [s, n, x] of results) console.log(`${s}  ${n}${s === 'FAIL' && x ? '  ' + x : ''}`);
if (results.some((r) => r[0] === 'FAIL')) process.exit(1);
