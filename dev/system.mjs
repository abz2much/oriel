/* System page checks (design D: the headline, the tower drawing with the watched things round it, the side columns),
   with the mock hass at tablet size (1280 × 800): the headline in every state, broken and flowing lines, pills, taps
   (more-info, the Nova page, the "+N more" list), Nova off and Nova missing, nothing configured, unavailable entities as
   plain information, the Update button's place, and nothing outside the page or overlapping.
   Usage: node dev/system.mjs   Exits 1 on any failure. Nothing is sent anywhere. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)]);
const browser = await chromium.launch();
const T0 = new Date(2026, 11, 10, 15, 45).getTime();
const cfgWith = (fn) => { const c = structuredClone(base); fn(c); return c; };
const ZB = 'binary_sensor.zigbee2mqtt_bridge_connection_state', ZW = 'sensor.example_zwa_2_status', RU = 'binary_sensor.remote_ui';
const HUBS = (c) => { c.system.connections = [
  { name: 'Zigbee', entity: ZB, ok_state: 'on', ok_label: 'Online', other_label: 'Offline' },
  { name: 'Z-Wave', entity: ZW, ok_state: 'ready', ok_label: 'Ready' },
  { name: 'Remote access', entity: RU, ok_state: 'on', ok_label: 'Connected', other_label: 'Offline' }]; };
/* all well: no updates waiting, no low battery, the hubs fine */
const WELL = { 'update.some_addon': ['off', {}], 'sensor.remote_battery': ['80', { device_class: 'battery', friendly_name: 'TV remote battery' }],
  [ZB]: ['on', {}], [ZW]: ['ready', {}], [RU]: ['on', {}] };

async function open(cfg, { w = 1280, h = 800, states = {}, services = { nova: {} }, reject = null, key = 'system' } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.clock.install({ time: T0 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const st = mkStates(); Object.entries(states).forEach(([k, v]) => { if (v === null) delete st[k]; else st[k] = { entity_id: k, state: v[0], attributes: v[1] || {}, last_changed: new Date(T0).toISOString(), last_updated: new Date(T0).toISOString() }; });
  await page.evaluate(({ cfg, st, ws, services, reject }) => {
    window.__calls = []; window.__more = []; window.__msgs = []; window.__ws = []; window.__api = [];
    const inner = eval('(' + ws + ')');
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.addEventListener('hass-more-info', (ev) => window.__more.push(ev.detail.entityId));
    e.hass = { states: st, services, language: 'en-GB', locale: { language: 'en-GB' }, config: { components: [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return reject ? Promise.reject(reject) : Promise.resolve(); },
      callWS: (m) => { window.__msgs.push(m); return inner(m); }, callApi: async () => [] };
  }, { cfg, st, ws: CALLWS_SRC, services, reject });
  await page.waitForTimeout(400);
  await page.evaluate((k) => document.querySelector('oriel-shell')._setPage(k), key);
  await page.waitForTimeout(500);
  return { page, errors };
}
const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => new Function('r', 'arg', 'return (' + src + ')(r, arg)')(document.querySelector('oriel-shell').shadowRoot, arg), { src: fn.toString(), arg });
const head = (page) => sr(page, (r) => ({ t: (r.getElementById('syHeadT') || {}).textContent, s: (r.getElementById('syHeadS') || {}).textContent }));
const things = (page) => sr(page, (r) => [...r.querySelectorAll('#syArt .syThing')].map((g) => ({ i: g.dataset.i, more: g.hasAttribute('data-more'),
  name: (g.querySelector('.syName') || {}).textContent, pill: (g.querySelector('.syPill') || {}).textContent, next: (g.querySelector('.syNext') || {}).textContent,
  flow: !!r.querySelector(`#syArt .syL[data-i="${g.dataset.i}"] .flow`), cross: !!r.querySelector(`#syArt .syL[data-i="${g.dataset.i}"] .sy-x`) })));
const tapThing = (page, name) => sr(page, (r, n) => { const g = [...r.querySelectorAll('#syArt .syThing')].find((x) => (x.querySelector('.syName') || {}).textContent === n); if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); return !!g; }, name);

// ---- all well, Nova on
{
  const { page, errors } = await open(cfgWith(HUBS), { states: WELL });
  const hd = await head(page), th = await things(page);
  check('all well: the headline says All good', hd.t === 'All good' && /^Checked \d\d:\d\d · nothing needs you$/.test(hd.s), hd);
  check('all well: hubs, Backups, then Nova round the tower', JSON.stringify(th.map((x) => x.name)) === JSON.stringify(['Zigbee', 'Z-Wave', 'Remote access', 'Backups', 'Nova']), th.map((x) => x.name));
  check('all well: every line flows, none is broken', th.every((x) => x.flow && !x.cross), th);
  check('all well: no blinking anywhere', await sr(page, (r) => r.querySelectorAll('#syArt .blink').length === 0));
  check('all well: the ring is the OK colour', await sr(page, (r) => /--sy-ok/.test(((r.querySelector('#syArt .syRing') || {}).innerHTML || ''))));
  check('pills: each hub shows its ok_label', JSON.stringify(th.slice(0, 3).map((x) => x.pill)) === JSON.stringify(['Online', 'Ready', 'Connected']), th.map((x) => x.pill));
  const bk = th.find((x) => x.name === 'Backups') || {};
  check('Backups: the last backup and the next one', /\d\d:\d\d$/.test(bk.pill || '') && /^Next /.test(bk.next || ''), bk);
  const nv = th.find((x) => x.name === 'Nova') || {}, hp = await page.evaluate(() => document.querySelector('oriel-shell')._nvState().txt);
  check('Nova: the pill uses the header pill words', nv.pill === hp, [nv.pill, hp]);
  await tapThing(page, 'Zigbee'); await tapThing(page, 'Backups'); await page.waitForTimeout(100);
  const more = await page.evaluate(() => window.__more);
  check('taps: a hub and Backups open more-info for their entities', more.includes(ZB) && more.includes('sensor.backup_last'), more);
  await tapThing(page, 'Nova'); await page.waitForTimeout(200);
  check('taps: Nova opens the Nova page', await page.evaluate(() => document.querySelector('oriel-shell')._page) === 'nova');
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('system')); await page.waitForTimeout(200);
  const lay = await sr(page, (r) => {
    const q = (id) => r.getElementById(id), box = (e) => e && e.getBoundingClientRect(), vis = (e) => !!e && !e.closest('.hide') && e.getClientRects().length > 0;
    const pg = q('pgSystem'), out = [...pg.querySelectorAll('*')].filter((e) => vis(e) && !e.closest('#syMoreL') && !e.closest('#syToast') && !e.closest('.bar')).filter((e) => { const b = box(e); return b.width && (b.left < -0.5 || b.top < -0.5 || b.right > 1280.5 || b.bottom > 800.5); }).map((e) => e.id || e.className.baseVal || e.className);
    const hdB = box(q('syHead')) || { left: 0, right: 0, top: 0, bottom: 0 }, cols = ['syHA', 'syHost', 'syTab'].map((id) => box(q(id))).filter(Boolean), ov = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const labels = [...r.querySelectorAll('#syArt .syName, #syArt .syPill')].map(box);
    return { out: out.slice(0, 5), headCols: cols.some((c) => ov(hdB, c)), headThings: labels.some((l) => ov(hdB, l)), labelCols: labels.some((l) => cols.some((c) => ov(l, c))),
      upIn: !!(q('syUpBtn') && q('syHA').contains(q('syUpBtn'))) };
  });
  check('layout: nothing outside 1280 × 800', lay.out.length === 0, lay.out);
  check('layout: the headline overlaps neither the side columns nor the drawing labels', !lay.headCols && !lay.headThings, lay);
  check('layout: no name or pill under a side card', !lay.labelCols, lay);
  check('no page errors (all well)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- two problems: Zigbee off, a low battery; and a connection not reporting
{
  const { page, errors } = await open(cfgWith(HUBS), { states: Object.assign({}, WELL, { [ZB]: ['off', {}], [ZW]: ['unavailable', {}], 'sensor.remote_battery': ['12', { device_class: 'battery', friendly_name: 'TV remote battery' }] }) });
  const hd = await head(page), th = await things(page);
  check('problems: the headline counts them', hd.t === '3 things need you', hd);
  check('problems: the line under it names them', hd.s === 'Zigbee offline · Z-Wave not reporting · TV remote 12% battery', hd.s);
  const zb = th.find((x) => x.name === 'Zigbee'), zw = th.find((x) => x.name === 'Z-Wave');
  check('problems: a failed hub has a broken line with a cross and its other_label', zb && !zb.flow && zb.cross && zb.pill === 'Offline', zb);
  check('problems: a hub not reporting says so', zw && zw.pill === 'Not reporting' && zw.cross, zw);
  check('problems: the ring and the tower turn amber and blink', await sr(page, (r) => /--sy-warn/.test(((r.querySelector('#syArt .syRing') || {}).innerHTML || '')) && !!r.querySelector('#syArt .syTower .blink')));
  check('problems: the battery is listed on the right', await sr(page, (r) => /TV remote/.test((r.getElementById('syBat') || {}).textContent) && /12%/.test((r.getElementById('syBat') || {}).textContent)));
  check('no page errors (problems)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- updates waiting and stale backups
{
  const { page, errors } = await open(cfgWith((c) => { HUBS(c); c.system.backups.stale = 'binary_sensor.backups_stale'; }), { states: Object.assign({}, WELL, { 'update.some_addon': ['on', {}], 'binary_sensor.backups_stale': ['on', {}] }) });
  const hd = await head(page), bk = (await things(page)).find((x) => x.name === 'Backups') || {};
  check('updates and stale backups are in the headline', hd.t === '2 things need you' && hd.s === '1 update waiting · Backups are stale', hd);
  check('stale backups: the pill says Stale and the line breaks', bk.pill === 'Stale' && bk.cross, bk);
  check('the Update button sits in the Home Assistant card', await sr(page, (r) => !!r.getElementById('syUpBtn') && r.getElementById('syHA').contains(r.getElementById('syUpBtn'))));
  check('no page errors (updates, stale)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- Nova off; Nova on but missing
{
  const { page, errors } = await open(cfgWith((c) => { HUBS(c); c.nova = { enabled: false }; }), { states: WELL });
  const th = await things(page);
  check('Nova off: no Nova round the tower', !th.some((x) => x.name === 'Nova'), th.map((x) => x.name));
  check('Nova off: the Nova nap button is hidden', await sr(page, (r) => !r.getElementById('syBtnN') || r.getElementById('syBtnN').closest('.hide') !== null));
  check('Nova off: nothing sent to Nova', await page.evaluate(() => !window.__calls.some((c) => c[0] === 'nova') && !window.__msgs.some((m) => /^nova\//.test(m.type))));
  check('no page errors (Nova off)', errors.length === 0, errors.join(' | '));
  await page.close();
  const m = await open(cfgWith(HUBS), { states: Object.assign({}, WELL, { 'sensor.nova_status': null }) });
  const nv = (await things(m.page)).find((x) => x.name === 'Nova') || {}, hd = await head(m.page);
  check('Nova missing: drawn offline and in the headline', nv.pill === 'Offline' && nv.cross && /Nova offline/.test(hd.s), [nv, hd]);
  check('no page errors (Nova missing)', m.errors.length === 0, m.errors.join(' | '));
  await m.page.close();
  const n = await open(cfgWith(HUBS), { states: WELL, services: {} });
  const nn = (await things(n.page)).find((x) => x.name === 'Nova') || {}, hn = await head(n.page);
  check('Nova not installed: drawn "Not detected", in the headline, no errors', nn.pill === 'Not detected' && nn.cross && /Nova offline/.test(hn.s) && n.errors.length === 0, [nn, hn, n.errors]);
  await n.page.close();
}

// ---- eight connections: five drawn and "+N more"
{
  const conns = Array.from({ length: 8 }, (_, i) => ({ name: 'Hub ' + (i + 1), entity: 'binary_sensor.hub_' + (i + 1) }));
  const states = Object.assign({}, WELL); conns.forEach((c) => { states[c.entity] = ['on', {}]; });
  const { page, errors } = await open(cfgWith((c) => { c.system.connections = conns; c.nova = { enabled: false }; delete c.system.backups; }), { states });
  const th = await things(page);
  check('8 things: 5 drawn plus a "+3 more" place', th.length === 6 && th.filter((x) => x.more).length === 1 && /\+3 more/.test(th.find((x) => x.more).name + ' ' + th.find((x) => x.more).pill), th.map((x) => [x.name, x.pill]));
  await sr(page, (r) => (r.querySelector('#syArt .syThing[data-more]') || document.body).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))); await page.waitForTimeout(200);
  const list = await sr(page, (r) => { const l = r.getElementById('syMoreL'); return l && !l.classList.contains('hide') ? [...l.querySelectorAll('.row')].map((x) => x.textContent) : null; });
  check('"+3 more" opens a list of the other 3', !!list && list.length === 3 && /Hub 6/.test(list[0]), list);
  await sr(page, (r) => (r.querySelector('#syMoreL .row') || document.body).click()); await page.waitForTimeout(100);
  check('a row in that list opens more-info', (await page.evaluate(() => window.__more)).includes('binary_sensor.hub_6'));
  check('no page errors (8 things)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- nothing configured
{
  const { page, errors } = await open(cfgWith((c) => { c.system = {}; c.nova = { enabled: false }; }), { states: WELL });
  const r = await sr(page, (r) => ({ n: r.querySelectorAll('#syArt .syThing').length, tower: !!r.querySelector('#syArt .syTower'), ring: !!r.querySelector('#syArt .syRing'),
    head: (r.getElementById('syHeadT') || {}).textContent, host: !r.getElementById('syHost') || r.getElementById('syHost').classList.contains('hide') }));
  check('nothing configured: the tower alone on the ring, headline there, Host hidden', r.n === 0 && r.tower && r.ring && !!r.head && r.host, r);
  check('no page errors (nothing configured)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- unavailable entities are plain information
{
  const many = Object.assign({}, WELL); for (let i = 0; i < 200; i++) many['sensor.gone_' + i] = ['unavailable', {}];
  const a = await open(cfgWith(HUBS), { states: WELL }), b = await open(cfgWith(HUBS), { states: many });
  const ha = await head(a.page), hb = await head(b.page);
  check('200 unavailable entities do not change the headline', ha.t === hb.t && hb.t === 'All good', [ha, hb]);
  const u = await sr(b.page, (r) => { const e = r.getElementById('syUnav'); return e && { pill: !!e.querySelector('.pill'), text: e.textContent, role: e.getAttribute('role'), c: getComputedStyle(e.querySelector('.syUnRows') || e).color, soft: getComputedStyle(r.querySelector('#syHA .row>span') || e).color }; });
  check('unavailable: a plain count in the HA card, no pill, not a button', !!u && /Unavailable entities · \d+/.test(u.text) && !u.pill && u.role !== 'button', u);
  check('no page errors (unavailable)', a.errors.length === 0 && b.errors.length === 0, a.errors.concat(b.errors).join(' | '));
  await a.page.close(); await b.page.close();
}

// ---- phone (390 × 844): one column in order, the drawing fits the width, no sideways scroll
{
  const { page, errors } = await open(cfgWith(HUBS), { w: 390, h: 844, states: WELL });
  const o = await sr(page, (r) => {
    const ids = ['syHead', 'syArt', 'syHA', 'syHost', 'syTab', 'syDbg'], vis = (e) => !!e && !e.closest('.hide') && e.getClientRects().length > 0;
    const tops = ids.filter((id) => vis(r.getElementById(id))).map((id) => [id, r.getElementById(id).getBoundingClientRect().top]);
    const art = r.getElementById('syArt').getBoundingClientRect(), wrap = r.getElementById('wrap');
    return { phone: wrap.classList.contains('phone'), order: tops.slice().sort((a, b) => a[1] - b[1]).map((x) => x[0]), shown: tops.map((x) => x[0]), artW: art.width, artL: art.left, artR: art.right,
      scroll: Math.max(document.scrollingElement.scrollWidth, wrap.scrollWidth), tab: r.querySelector('#syTab [data-t="tab"]').textContent };
  });
  check('phone: the System cards are one column in order (headline, drawing, Home Assistant, Host, Tablet, Debug)', o.phone && JSON.stringify(o.order) === JSON.stringify(o.shown) && o.shown.length === 6, o);
  check('phone: the drawing fits the width', o.artW > 300 && o.artL >= 0 && o.artR <= 390.5, o);
  check('phone: no sideways scroll', o.scroll <= 390, o.scroll);
  const pills = await sr(page, (r) => [...r.querySelectorAll('#syArt .syThing')].map((g) => { const b = g.querySelector('.syPB').getBoundingClientRect(), t = g.querySelector('.syPill').getBoundingClientRect(); return t.left >= b.left - 0.5 && t.right <= b.right + 0.5; }));
  check('phone: each pill\'s text fits inside its pill', pills.length > 0 && pills.every(Boolean), pills);
  const fs = await sr(page, (r) => parseFloat(getComputedStyle(r.getElementById('syHeadT')).fontSize));
  check('phone: the headline is smaller than on the tablet', fs <= 30, fs);
  check('phone: the Tablet card is "This device"', o.tab === 'This device', o.tab);
  check('no page errors (phone)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- final review fixes
{
  /* a problem among the hidden things shows on the "+N more" place, and the open list survives state updates */
  const conns = Array.from({ length: 7 }, (_, i) => ({ name: 'Hub ' + (i + 1), entity: 'binary_sensor.hub_' + (i + 1) }));
  const states = Object.assign({}, WELL); conns.forEach((c, i) => { states[c.entity] = [i === 6 ? 'off' : 'on', {}]; });
  const { page, errors } = await open(cfgWith((c) => { c.system.connections = conns; c.nova = { enabled: false }; delete c.system.backups; }), { states });
  const mv = await sr(page, (r) => { const g = r.querySelector('#syArt .syThing[data-more]'); return { bad: !!g && g.classList.contains('bad'), cross: !!r.querySelector('#syArt .syL[data-i="m"] .sy-x'), flow: !!r.querySelector('#syArt .syL[data-i="m"] .flow') }; });
  check('a hidden hub that is down marks the "+N more" place (amber, cross, no flow)', mv.bad && mv.cross && !mv.flow, mv);
  await sr(page, (r) => (r.querySelector('#syArt .syThing[data-more]') || document.body).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))); await page.waitForTimeout(150);
  await sr(page, (r) => { const x = r.querySelector('#syMoreL .row'); if (x) x.__keep = 1; });
  await page.evaluate(() => { const e = document.querySelector('oriel-shell'), h = e.hass, st = Object.assign({}, h.states);
    st['sensor.some_other_thing'] = { entity_id: 'sensor.some_other_thing', state: String(Math.random()), attributes: {} }; e.hass = Object.assign({}, h, { states: st }); });
  await page.waitForTimeout(150);
  const kept = await sr(page, (r) => { const x = r.querySelector('#syMoreL .row'); return !!x && x.__keep === 1 && !r.getElementById('syMoreL').classList.contains('hide'); });
  check('the open "+N more" list is not rebuilt by an unrelated state update', kept, kept);
  check('no page errors (hidden hub down)', errors.length === 0, errors.join(' | '));
  await page.close();
}
{
  /* long friendly names: the headline's "+N more" stays in view at 1024 wide */
  const conns = [1, 2, 3].map((i) => ({ entity: 'binary_sensor.long_bridge_' + i, ok_state: 'on' }));
  const states = Object.assign({}, WELL, { 'sensor.remote_battery': ['8', { device_class: 'battery', friendly_name: 'TV remote battery' }] });
  conns.forEach((c, i) => { states[c.entity] = ['off', { friendly_name: 'Zigbee2MQTT Bridge Connection state number ' + (i + 1) }]; });
  const { page, errors } = await open(cfgWith((c) => { c.system.connections = conns; }), { w: 1024, h: 768, states });
  const r = await sr(page, (r) => { const s = r.getElementById('syHeadS'), b = s.getBoundingClientRect(), m = [...s.querySelectorAll('*')].find((x) => /^\+\d+ more$/.test(x.textContent.replace(/^[\s·]+/, '').trim()));
    const q = m && m.getBoundingClientRect(); return { txt: s.textContent, more: m ? m.textContent : null, inside: !!q && q.width > 0 && q.right <= b.right + 0.5 && q.left >= b.left - 0.5 }; });
  check('headline: "+N more" stays visible when the items are long (1024 wide)', r.inside, r);
  check('no page errors (long names)', errors.length === 0, errors.join(' | '));
  await page.close();
}
{
  /* backups with only the stale sensor, and not stale: says Up to date, as before */
  const { page, errors } = await open(cfgWith((c) => { c.system.backups = { stale: 'binary_sensor.bk_stale' }; c.nova = { enabled: false }; }), { states: Object.assign({}, WELL, { 'binary_sensor.bk_stale': ['off', {}] }) });
  const bk = (await things(page)).find((x) => x.name === 'Backups') || {};
  check('backups with only a stale sensor that is off: pill says Up to date', bk.pill === 'Up to date', bk);
  check('no page errors (stale only)', errors.length === 0, errors.join(' | '));
  await page.close();
}

// ---- Proxmox: the card in every state
const PXE = { u: 'sensor.example_host_updates', r: 'binary_sensor.example_host_restart_needed', i: 'script.example_install_host_updates', b: 'button.example_host_restart' };
const PX = (o = {}) => (c) => { HUBS(c); c.system.debug_panel = false; c.system.proxmox = Object.assign({ enabled: true, updates: PXE.u, install_script: PXE.i, restart_needed: PXE.r, restart: PXE.b }, o); };
const PXS = (u, r) => Object.assign({}, WELL, { [PXE.u]: [u, {}], [PXE.r]: [r, {}], [PXE.i]: ['off', {}], [PXE.b]: ['unknown', {}] });
const pxCard = (page) => sr(page, (r) => { const vis = (e) => !!e && e.getClientRects().length > 0, n = r.getElementById('syPx'), q = (id) => r.getElementById(id), box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  if (!vis(n)) return { shown: false, rows: [], box: [], host: box(q('syHost')) };
  const b = n.getBoundingClientRect(), inside = (e) => { const x = e.getBoundingClientRect(); return x.top >= b.top && x.bottom <= b.bottom && x.left >= b.left && x.right <= b.right; };
  return { shown: true, rows: [...n.querySelectorAll('.row')].map((x) => [x.firstChild.textContent, x.lastChild.textContent, x.lastChild.classList.contains('warn')]), i: vis(q('syPxI')), r: vis(q('syPxR')),
    inside: ['syPxI', 'syPxR'].filter((id) => vis(q(id))).every((id) => inside(q(id))), small: [...n.querySelectorAll('small')].filter(vis).map((x) => x.textContent), note: (n.querySelector('.note') || {}).textContent || '', box: box(n), host: box(q('syHost')), upd: q('syUpdR').lastChild.textContent }; });
{
  const at = async (cfgFn, states, opt) => { const o = await open(cfgWith(cfgFn), Object.assign({ states }, opt)); const v = { c: await pxCard(o.page), h: await head(o.page), errors: o.errors, page: o.page }; if (!(opt && opt.keep)) await o.page.close(); return v; };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const [off, ok, upd, rst, both, na, part, ue, nor] = await Promise.all([
    at(PX({ enabled: false }), PXS('9', 'on')), at(PX(), PXS('0', 'off')), at(PX(), PXS('9', 'off')), at(PX(), PXS('0', 'on')), at(PX(), PXS('9', 'on')), at(PX(), PXS('unavailable', 'off')),
    at(PX({ restart_needed: '', restart: '' }), PXS('0', 'off')), at(PX({ updates: 'update.example_host' }), Object.assign(PXS('9', 'off'), { 'update.example_host': ['on', {}] })), at(PX({ restart_needed: '' }), PXS('0', 'off'))]);
  check('Proxmox off: no card, Host fills the column, all good', !off.c.shown && off.c.host[3] === 776 && off.h.t === 'All good', off);
  check('Proxmox, nothing to do: two plain rows, no buttons', eq(ok.c.rows, [['Host updates', 'None', false], ['Restart needed', 'No', false]]) && !ok.c.i && !ok.c.r && ok.h.t === 'All good', ok);
  check('Proxmox, updates waiting: amber count, Install, headline', eq(upd.c.rows[0], ['Host updates', '9 waiting', true]) && upd.c.i && !upd.c.r && upd.h.t === '1 thing needs you' && upd.h.s === '9 Proxmox updates waiting', upd);
  check('Proxmox, restart needed: amber Yes, Restart', eq(rst.c.rows[1], ['Restart needed', 'Yes', true]) && rst.c.r && !rst.c.i && rst.h.s === 'Proxmox needs a restart', rst);
  check('Proxmox, both: two things, both buttons inside a card that ends with the column', both.h.t === '2 things need you' && both.c.i && both.c.r && both.c.inside && both.c.box[3] === 776 && both.c.box[1] >= both.c.host[3] + 10, both);
  check('Proxmox, both, with ordinary data: the small line under each button shows', eq(both.c.small, ['Asks first', 'Down for a few minutes']), both.c);
  check("Proxmox, the check fails: Can't check, why, no Install", eq(na.c.rows[0], ['Host updates', "Can't check", true]) && /permission/.test(na.c.note) && !na.c.i && /Can't check Proxmox/.test(na.h.s), na);
  check('Proxmox: a setting left empty has no row', eq(part.c.rows.map((x) => x[0]), ['Host updates']) && !part.c.r, part);
  check('Proxmox: an update entity says Waiting and is not counted as a Home Assistant update', eq(ue.c.rows[0], ['Host updates', 'Waiting', true]) && ue.c.i && ue.c.upd === 'None' && ue.h.s === 'Proxmox updates waiting', ue);
  check('Proxmox: without a restart sensor the Restart button is always there', nor.c.r && eq(nor.c.rows.map((x) => x[0]), ['Host updates']) && nor.h.t === 'All good', nor);
  check('no page errors (Proxmox)', [off, ok, upd, rst, both, na, part, ue, nor].every((x) => !x.errors.length), [off, ok, upd, rst, both, na, part, ue, nor].map((x) => x.errors));
  const ph = await at(PX(), PXS('9', 'on'), { w: 390, h: 844, keep: true });
  const ord = await sr(ph.page, (r) => ['syHead', 'syPx', 'syArt', 'syHA', 'syHost', 'syTab'].map((id) => r.getElementById(id).getBoundingClientRect().top));
  check('phone: Proxmox comes right after the headline, above the drawing', ord.every((y, i) => !i || y > ord[i - 1]) && ph.c.i && ph.c.r && ph.c.inside, ord);
  await ph.page.close();
  const dbg = async (on) => { const o = await open(cfgWith((c) => { PX({ enabled: on })(c); c.system.debug_panel = true; }), { states: WELL }); const x = await sr(o.page, (r) => r.getElementById('syDbgL').textContent); await o.page.close(); return x; };
  const [d0, d1] = await Promise.all([dbg(false), dbg(true)]);
  check('debug panel: Proxmox entities only while it is on', !d0.includes(PXE.u) && d1.includes(PXE.u), [d0, d1]);
}

// ---- Proxmox: Install and Restart always ask first. Every call here goes to a fake.
{
  const set = (page, o) => page.evaluate((o) => { const e = document.querySelector('oriel-shell'), st = { ...e._h.states }; Object.entries(o).forEach(([k, v]) => { st[k] = { entity_id: k, state: v, attributes: {} }; }); e.hass = { ...e._h, states: st }; }, o);
  const click = (page, id) => sr(page, (r, id) => { const b = r.getElementById(id); if (b) b.click(); return !!b; }, id);
  const seen = (page) => sr(page, (r) => { const q = (id) => r.getElementById(id), n = q('syConf') || { classList: { contains: () => false }, querySelector: () => ({}) }, dis = (id) => (q(id) ? q(id).disabled : null), T = q('syToast');
    return { open: n.classList.contains('show'), title: (q('syConfT') || {}).textContent, text: (q('syConfP') || {}).textContent, html: (q('syConfP') || {}).childElementCount, ok: (q('syConfOk') || {}).textContent, focus: r.activeElement && r.activeElement.id, i: dis('syPxI'), r: dis('syPxR'), toast: T.classList.contains('on') ? T.textContent : '', calls: window.__calls }; });
  const run = async (fn, o = {}) => { const x = await open(cfgWith(PX(o.cfg)), { states: Object.assign(PXS('9', 'on'), o.states), reject: o.reject, w: o.w, h: o.h }); const p = x.page, out = await fn(p, { ask: async (id) => { await click(p, id); await p.waitForTimeout(80); }, wait: () => p.waitForTimeout(450), click: (id) => click(p, id), set: (v) => set(p, v), seen: () => seen(p) }); await p.close(); return Object.assign(out, { errors: x.errors.filter((e) => !/\[oriel\]/.test(e)) }); };
  const press = (id) => async (p, x) => { await x.ask(id); await x.wait(); await x.click('syConfOk'); await p.waitForTimeout(80); return x.seen(); };
  const INSTALL = JSON.stringify([['script', 'turn_on', { entity_id: PXE.i }]]);
  const LOST = { error: { code: 3, message: 'Connection lost' } };
  const [q1, q2, q3, shut, fast, twice, rb, rs, gone, pause, run1, refuse, auth, lost, lostI, ph] = await Promise.all([
    run(async (p, x) => { await x.ask('syPxI'); return x.seen(); }),
    run(async (p, x) => { await x.ask('syPxI'); return x.seen(); }, { cfg: { install_text: 'Takes a <b>snapshot</b> first.' } }),
    run(async (p, x) => { await x.ask('syPxR'); return x.seen(); }),
    run(async (p, x) => { const o = []; await x.ask('syPxI'); await x.click('syConfX'); o.push(await x.seen()); await x.ask('syPxI'); await x.wait(); await x.click('syConf'); o.push(await x.seen()); await x.ask('syPxI'); await p.keyboard.press('Escape'); await p.waitForTimeout(50); o.push(await x.seen()); return { o }; }),
    run(async (p, x) => { await x.click('syPxI'); await x.click('syConfOk'); const a = await x.seen(); await x.wait(); await x.click('syConfOk'); await p.waitForTimeout(80); return { a, b: await x.seen() }; }),
    run(async (p, x) => { await x.ask('syPxI'); await x.wait(); await sr(p, (r) => { const b = r.getElementById('syConfOk'); if (b) { b.click(); b.click(); } }); await p.waitForTimeout(80); return x.seen(); }),
    run(press('syPxR')),
    run(press('syPxR'), { cfg: { restart: 'script.example_restart' }, states: { 'script.example_restart': ['off', {}] } }),
    run(async (p, x) => { await x.ask('syPxI'); const was = (await x.seen()).open; await x.set({ [PXE.u]: '0' }); await x.wait(); await x.click('syConfOk'); return Object.assign(await x.seen(), { was }); }),
    run(async (p, x) => { const a = await press('syPxI')(p, x); await p.clock.fastForward(50000); await p.waitForTimeout(80); const b = await x.seen(); await p.clock.fastForward(11000); await p.waitForTimeout(80); return { a, b, c: await x.seen() }; }),
    run(async (p, x) => { const a = await press('syPxI')(p, x); await x.set({ [PXE.i]: 'on' }); await p.clock.fastForward(65000); await p.waitForTimeout(80); const b = await x.seen(); await x.set({ [PXE.i]: 'off' }); await p.waitForTimeout(80); return { a, b, c: await x.seen() }; }),
    run(press('syPxI'), { reject: { code: 'home_assistant_error', message: 'Host is asleep' } }),
    run(press('syPxI'), { reject: { code: 'unauthorized', message: 'Unauthorized' } }),
    run(press('syPxR'), { reject: LOST }), run(press('syPxI'), { reject: LOST }),
    run(press('syPxI'), { w: 390, h: 844 })]);
  check('Install asks first and sends nothing; Cancel has the focus', q1.open && q1.title === 'Install Proxmox updates?' && q1.text === 'This runs your install script on the host.' && q1.ok === 'Install' && q1.focus === 'syConfX' && !q1.calls.length, q1);
  check('the Install question shows your own text, as text', q2.text === 'Takes a <b>snapshot</b> first.' && q2.html === 0, q2);
  check('Restart asks first and says what stops', q3.open && q3.title === 'Restart the Proxmox host?' && q3.text === 'Everything running on it stops for a few minutes. That includes Home Assistant if it runs there.' && q3.ok === 'Restart' && !q3.calls.length, q3);
  check('Cancel, a tap outside and Escape each close the question and send nothing', shut.o.every((v) => !v.open && !v.calls.length) && q1.open, shut);
  check('a tap in the first 400 ms does nothing, a later one sends exactly one script call', fast.a.open && !fast.a.calls.length && JSON.stringify(fast.b.calls) === INSTALL && fast.b.toast === 'Install started', fast);
  check('two quick taps on Install send one call', JSON.stringify(twice.calls) === INSTALL, twice);
  check('Restart presses the button', JSON.stringify(rb.calls) === JSON.stringify([['button', 'press', { entity_id: PXE.b }]]) && rb.toast === 'Restart started', rb);
  check('Restart runs a script when that is what is set', JSON.stringify(rs.calls) === JSON.stringify([['script', 'turn_on', { entity_id: 'script.example_restart' }]]), rs);
  check('the question closes when there is nothing left to install, and sends nothing', gone.was && !gone.open && !gone.calls.length, gone);
  check('after a press that button pauses for 60 s, the other one does not', pause.a.i === true && pause.a.r === false && pause.b.i === true && pause.c.i === false, pause);
  check('the pause lasts as long as the script runs', run1.b.i === true && run1.c.i === false, run1);
  check('a refused call says why and the button works again', refuse.toast === 'Host is asleep' && refuse.i === false, refuse);
  check('someone who may not do it is told to ask an admin', auth.toast === 'Ask an admin to do this' && auth.i === false, auth);
  check('a restart that cuts the connection counts as started', lost.toast === 'Restart started' && lost.r === true, lost);
  check('an install that loses the connection is not called started', lostI.toast === 'Connection lost' && lostI.i === false, lostI);
  check('phone: the message shows after Install', ph.toast === 'Install started' && ph.calls.length === 1, ph);
  const target = (o) => run(async (p, x) => { await x.ask(o.id); const was = (await x.seen()).open; await x.wait(); await x.click('syConfOk'); await p.waitForTimeout(80); return Object.assign(await x.seen(), { was }); }, o);
  const [btnGone, scrGone, midway, never, token, dbl] = await Promise.all([
    target({ id: 'syPxR', states: { [PXE.b]: ['unavailable', {}] } }), target({ id: 'syPxI', cfg: { install_script: 'script.example_deleted' } }),
    run(async (p, x) => { await x.ask('syPxR'); await x.wait(); await x.set({ [PXE.b]: 'unavailable' }); await x.click('syConfOk'); await p.waitForTimeout(80); return x.seen(); }),
    target({ id: 'syPxR' }), run(press('syPxI'), { reject: { code: 'home_assistant_error', message: 'Proxmox API: 401 Unauthorized' } }),
    run(async (p, x) => { await x.click('syPxI'); await x.click('syConf'); const a = (await x.seen()).open; await x.wait(); await x.click('syConf'); return Object.assign(await x.seen(), { a }); })]);
  check('a restart button that is unavailable, or a script that is gone, sends nothing and says so', [btnGone, scrGone].every((v) => !v.was && !v.calls.length) && btnGone.toast === `${PXE.b} is not available in Home Assistant` && scrGone.toast === 'script.example_deleted is not available in Home Assistant', [btnGone, scrGone]);
  check('the same when it goes while the question is open', !midway.calls.length && /is not available/.test(midway.toast) && !midway.open && midway.r === false, midway);
  check('a restart button never pressed before (unknown) still works', never.was && never.calls.length === 1, never);
  check("a script's own login error is shown as it is, not as Ask an admin", token.toast === 'Proxmox API: 401 Unauthorized', token);
  check('a second tap beside the question in the first 400 ms does not close it', dbl.a && !dbl.open && !dbl.calls.length, dbl);
  const all = [btnGone, scrGone, midway, never, token, dbl, q1, q2, q3, shut, fast, twice, rb, rs, gone, pause, run1, refuse, auth, lost, lostI, ph];
  check('no page errors (Proxmox questions)', all.every((x) => !x.errors.length), all.map((x) => x.errors));
}

// ---- Watching: the user's own sensors, with their own limits
{
  const E = ['salt', 'filter', 'score', 'pressure', 'tank', 'pool'].map((k) => 'sensor.example_' + k), pc = (v) => [v, { unit_of_measurement: '%' }];
  const LIST = [{ name: 'Water filter', entity: E[1], above: 95 }, { name: 'Softener salt', entity: E[0], below: 20 }, { name: 'Health score', entity: E[2], below: 50 }, { name: 'Boiler pressure', entity: E[3], below: 1, above: 2.5 }, { name: 'Oil tank', entity: E[4], below: 15 }, { name: 'Pool', entity: E[5], below: 5 }];
  const GOOD = { ...WELL, [E[0]]: pc('61'), [E[1]]: pc('81'), [E[2]]: pc('82'), [E[3]]: ['1.6', { unit_of_measurement: 'bar' }], [E[4]]: pc('70'), [E[5]]: ['21', { unit_of_measurement: '°C' }] };
  const seen = (page) => sr(page, (r) => { const vis = (e) => !!e && e.getClientRects().length > 0, tx = (e) => [...e.children].map((c) => c.textContent).join(' '), w = r.getElementById('syWat'), m = r.getElementById('syMoreL'); if (!w) return { shown: false, rows: [], list: [] };
    const rows = [...w.querySelectorAll('.row')].filter(vis), more = rows.find((e) => e.hasAttribute('data-more')), last = rows[rows.length - 1];
    return { shown: vis(w), head: r.getElementById('syHeadT').textContent, sub: r.getElementById('syHeadS').textContent, cap: vis(r.getElementById('syWatH')) ? r.getElementById('syWatH').textContent : '', rows: rows.filter((e) => e !== more).map(tx), more: more ? tx(more).trim() : '', warn: w.querySelectorAll('.pill.warn').length, grey: w.querySelectorAll('b.gone').length, text: last ? last.lastChild.textContent : '', list: vis(m) ? [...m.querySelectorAll('.row')].map(tx) : [], title: vis(m) ? m.querySelector('.hd').textContent : '' }; });
  const at = async (n, over = {}, opt = {}, then) => { const x = await open(cfgWith((c) => { HUBS(c); c.system.debug_panel = false; c.system.watch = LIST.slice(0, n); }), { ...opt, states: { ...GOOD, ...over } }); const more = then ? await then(x.page) : null, v = await seen(x.page); v.then = more; await x.page.close(); v.errors = x.errors; return v; };
  const tapRow = (sel) => (page) => sr(page, (r, sel) => { const e = r.querySelector(sel); if (e) e.click(); }, sel);
  const [none, fine, past, gone, six, phone, opened, again] = await Promise.all([at(0), at(4), at(4, { [E[0]]: pc('12') }), at(1, { [E[1]]: ['unavailable', {}] }),
    at(6, {}, {}, tapRow('#syWat [data-more]')), at(6, {}, { w: 390, h: 844 }),
    at(6, { [E[0]]: pc('12') }, {}, async (p) => { await tapRow('#syWat .row')(p); await tapRow('#syWat [data-more]')(p); await tapRow('#syMoreL .row')(p); return p.evaluate(() => window.__more); }),
    at(4, {}, {}, async (p) => { await sr(p, (r) => { const e = r.querySelector('#syWat .row'); if (e) { e.focus(); e.dataset.same = '1'; } }); await p.evaluate(() => { const e = document.querySelector('oriel-shell'); e.hass = { ...e._h, states: { ...e._h.states } }; }); await p.waitForTimeout(100); return sr(p, (r) => !!r.activeElement && r.activeElement.dataset.same === '1'); })]);
  check('Watching: hidden with nothing set', none.shown === false && fine.shown, [none, fine]);
  check('Watching: values show when all is fine, headline says All good', fine.rows.length === 4 && fine.rows[0] === 'Water filter 81%' && fine.rows[3] === 'Boiler pressure 1.6 bar' && fine.warn === 0 && fine.head === 'All good' && fine.cap === 'Watching', fine);
  check('Watching: past its limit is amber, first, and in the headline', past.rows[0] === 'Softener salt 12%' && past.warn === 1 && past.head === '1 thing needs you' && past.sub === 'Softener salt 12%', past);
  check('Watching: not reporting is grey and not counted', gone.text === 'Not reporting' && gone.grey === 1 && gone.warn === 0 && gone.head === 'All good', gone);
  check('Watching: six on a tablet shows four and +2 more, which opens the full list', six.rows.length === 4 && six.more === '+2 more' && six.list.length === 6 && six.title === 'Watching', six);
  check('Watching: a phone shows all six', phone.rows.length === 6 && !phone.more, phone);
  check('Watching: a row opens its details, from the list too', opened.then && opened.then.length === 2 && opened.then.every((x) => x === E[0]) && !opened.list.length, opened);
  check('Watching: an update with nothing new keeps the row and its focus', again.then === true, again);
  check('no page errors (Watching)', [none, fine, past, gone, six, phone, opened, again].every((v) => !v.errors.length), [none, fine, past, gone, six, phone, opened, again].map((v) => v.errors));
}

// ---- Low batteries: five rows, and the rest behind "+N more"
{
  const low = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['sensor.example_low_' + i, [String(i + 3), { device_class: 'battery', friendly_name: 'Sensor ' + i + ' battery' }]]));
  const at = async (n, opt = {}, then) => { const x = await open(cfgWith((c) => { HUBS(c); c.system.debug_panel = false; }), { ...opt, states: { ...WELL, ...low(n) } }); if (then) await then(x.page);
    const v = await sr(x.page, (r) => { const vis = (e) => !!e && e.getClientRects().length > 0, b = r.getElementById('syBatM'), m = r.getElementById('syMoreL'); return { rows: [...r.querySelectorAll('#syBatL .row')].filter(vis).length, more: vis(b) ? b.textContent : '', title: vis(m) ? m.querySelector('.hd').textContent : '', list: vis(m) ? [...m.querySelectorAll('.row')].map((e) => e.lastChild.textContent) : [], hints: vis(r.querySelector('#syBtnR small')) }; });
    v.opened = await x.page.evaluate(() => window.__more); await x.page.close(); v.errors = x.errors; return v; };
  const tap = (sel) => (page) => sr(page, (r, sel) => { const e = r.querySelector(sel); if (e) e.click(); }, sel);
  const [two, five, seven, phone, list, row] = await Promise.all([at(2), at(5), at(7), at(7, { w: 390, h: 844 }), at(7, {}, tap('#syBatM')), at(7, {}, async (p) => { await tap('#syBatM')(p); await tap('#syMoreL .row:last-child')(p); })]);
  check('batteries: up to five show, with no "+N more"', two.rows === 2 && five.rows === 5 && !two.more && !five.more, [two, five]);
  check('batteries: with room, the buttons keep their small lines', two.hints, two);
  check('batteries: seven show five and +2 more, on the tablet and the phone', [seven, phone].every((v) => v.rows === 5 && v.more === '+2 more'), [seven, phone]);
  check('batteries: +2 more opens the full list', list.title === 'Low batteries' && list.list.length === 7 && list.list[0] === '3%' && list.list[6] === '9%', list);
  check('batteries: a row in the list opens its details', row.opened.length === 1 && row.opened[0] === 'sensor.example_low_6' && !row.list.length, row);
  check('no page errors (batteries)', [two, five, seven, phone, list, row].every((v) => !v.errors.length), [two, five, seven, phone, list, row].map((v) => v.errors));
}

// ---- Proxmox: the notice in the header
{
  const PEOPLE = (away) => ({ 'person.a': [away, { friendly_name: 'Alexandra' }], 'person.b': [away, { friendly_name: 'Bartholomew' }], 'person.c': [away, { friendly_name: 'Christabel' }] });
  const cfgOf = (o = {}) => (c) => { PX(o.px)(c); c.general.people_display = 'name'; if (o.people) c.general.people = o.people; if (o.nova === false) c.nova.enabled = false; };
  const read = (page) => sr(page, (r) => { const K = (r) => { const k = r.getElementById('clk'), tm = k && k.querySelector('b'), dt = k && k.querySelector('span'), Q = (e) => e.getBoundingClientRect(); if (!tm || !dt) return {}; const a = Q(k), ot = [...r.querySelectorAll('#hchips > *, #hdr-r > *, #nvPill')].filter((e) => e !== k && e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map(Q);
      return { time: tm.textContent, timePx: parseFloat(getComputedStyle(tm).fontSize), stack: k.classList.contains('stack') && Q(dt).top >= Q(tm).bottom - 1, overlaps: ot.filter((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top).length }; };
    const n = r.getElementById('pxChip'), hc = r.getElementById('hchips'), p = r.getElementById('nvPill'), vis = !!n && n.getClientRects().length > 0, B = (e) => e.getBoundingClientRect(), kids = [...hc.children].filter((e) => e.getClientRects().length).sort((a, b) => B(a).left - B(b).left);
    return { shown: vis, text: vis ? n.textContent : '', label: vis ? n.getAttribute('aria-label') : '', at: kids.indexOf(n), of: kids.filter((e) => e !== p).length, whole: vis && n.style.opacity !== '0' && B(n).left >= B(hc).left - 0.5 && B(n).right <= B(hc).right + 0.5, pill: !!p && getComputedStyle(p).visibility === 'visible', gap: Math.round(B(r.getElementById('hdr-r')).left - B(hc).right), page: document.querySelector('oriel-shell')._page, wx: (() => { const x = hc.querySelector('.wx'), q = B(x), h = B(hc); return x.style.opacity !== '0' && q.left >= h.left - 0.5 && q.right <= h.right + 0.5 ? x.textContent : null; })(), ...K(r) }; });
  const at = async (o, u, rs, opt = {}, then) => { const x = await open(cfgWith(cfgOf(o)), Object.assign({ key: 'home' }, opt, { states: Object.assign(PXS(u, rs), opt.states) })); const v = await read(x.page); if (then) v.then = await then(x.page); await x.page.close(); v.errors = x.errors; return v; };
  const three = ['person.a', 'person.b', 'person.c'], long = { states: PEOPLE('Grandma'), w: 1024, h: 768 }, full = Object.assign({}, long, { states: PEOPLE('Grandparents') });
  const go = (how) => async (page) => { await sr(page, (r, how) => { const n = r.getElementById('pxChip'); if (!n) return; if (how === 'tap') n.click(); else n.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, how); return (await read(page)).page; };
  const names = (n) => ({ 'person.a': [n, { friendly_name: 'Alexandra' }], 'person.b': [n, { friendly_name: 'Bartholomew' }], 'person.c': [n, { friendly_name: 'Christabel' }] }), two = three.slice(0, 2), one = ['person.sam']; /* one person: room for the notice's full text */
  const [a, b, c] = await Promise.all([['home', two], ['Grandma', two], ['Grandma', three]].map(([n, people]) => at({ people }, '9', 'off', { states: names(n), w: 1024, h: 768 })));
  check('header: the notice shortens before the date moves', a.text === '9' && a.stack === false && a.pill, a);
  check('header: then the date moves under the time', b.stack && b.timePx === 28 && b.pill, b);
  check('header: then the Nova pill hides, the time stays', c.time === '15:45' && !c.pill && c.overlaps === 0, c);
  const [n9, nEnter, n0, nBad, nOff, nR, p390, p360, r360, tight, before, noNova, none] = await Promise.all([
    at({ people: one }, '9', 'off', {}, go('tap')), at({}, '9', 'off', {}, go('key')), at({}, '0', 'off'), at({}, 'unavailable', 'off'), at({ px: { enabled: false } }, '9', 'on'), at({ people: one }, '0', 'on'),
    at({}, '9', 'off', { w: 390, h: 844 }), at({}, '9', 'off', { w: 360, h: 740 }), at({}, '0', 'on', { w: 360, h: 740 }),
    at({ people: three.slice(0, 2) }, '9', 'off', long), at({ people: three.slice(0, 2) }, '0', 'off', long), at({ people: three, nova: false }, '9', 'off', long), at({ people: three, nova: false }, '9', 'off', full)]);
  check('notice: shows what waits, after the people; a tap opens System', n9.shown && n9.text === 'Proxmox · 9 updates' && n9.at === n9.of - 1 && n9.then === 'system' && n9.pill, n9);
  check('notice: Enter opens System too', nEnter.then === 'system', nEnter);
  check('notice: hidden when nothing waits, when the check fails and when Proxmox is off', [n0, nBad, nOff].every((v) => !v.shown) && n9.shown, [n0, nBad, nOff]);
  check('notice: a restart on its own', nR.text === 'Proxmox · restart needed', nR);
  check('notice on the phone: first in the row and whole, at 390 and 360', [p390, p360, r360].every((v) => v.shown && v.at === 0 && v.whole) && [p390, p360].every((v) => v.text === '9' && v.label === 'Proxmox · 9 updates') && r360.label === 'Proxmox · restart needed', [p390, p360, r360]);
  check('notice on the phone: at 390 the short weather still fits beside it', p390.wx === '9°', p390);
  check('notice: with a long header it shrinks to its icon and number, and Nova stays', before.pill && tight.shown && tight.text === '9' && tight.label === 'Proxmox · 9 updates' && tight.pill, [before, tight]);
  check('notice: without Nova it never reaches the header buttons', noNova.shown && noNova.gap >= 8 && !none.shown && none.gap >= 8, [noNova, none]);
  check('no page errors (Proxmox notice)', [n9, nEnter, n0, nBad, nOff, nR, p390, p360, r360, tight, before, noNova, none].every((v) => !v.errors.length), [n9, tight].map((v) => v.errors));
}

let failed = 0;
for (const [s, n, x] of results) { if (s === 'FAIL') failed++; console.log(s, n, s === 'FAIL' ? x : ''); }
console.log(`${results.length - failed}/${results.length} passed`);
await browser.close();
process.exit(failed ? 1 : 0);
