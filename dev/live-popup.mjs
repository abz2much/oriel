/* The Home camera pop-up with a chosen live card (general.live_card or the pop-up's own): the card it asks for, its size
   (portrait narrows the pop-up, a card that fills its box gets 16:9, the default card keeps 620 x 349), Starting… while
   loading, the message when the card fails, a card that arrives after the flag went off, and the phone sheet.
   Fake hass and fake cards: nothing is sent anywhere. Usage: node dev/live-popup.mjs   Exits 1 on any failure. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const browser = await chromium.launch();
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* fake cards, by type: custom:fake-portrait has its own shape (1024 x 1408), custom:fake-fill fills whatever box it gets */
const FAKES = () => {
  window.__cfgs = []; window.__mode = 'ok';
  ['fake-portrait', 'fake-fill', 'fake-tall'].forEach((t) => customElements.define(t, class extends HTMLElement {})); /* HA waits for a custom card to be defined */
  const make = (cfg) => {
    const d = document.createElement('div');
    if (cfg.type === 'custom:fake-portrait') d.style.cssText = 'width:100%;aspect-ratio:1024/1408;background:#345';
    else if (cfg.type === 'custom:fake-fill') d.style.cssText = 'width:100%;height:100%;background:#543';
    else if (cfg.type === 'custom:fake-tall') d.style.cssText = 'width:100%;height:' + (innerWidth > 700 ? 900 : 600) + 'px;background:#453'; /* a fixed height, taller than the room: it does not shrink with its width */
    else d.textContent = 'camera';
    d.className = 'fakecard'; return d;
  };
  window.loadCardHelpers = () => {
    if (window.__mode === 'never') return new Promise(() => {});
    if (window.__mode === 'reject') return Promise.reject(new Error('no'));
    return Promise.resolve({ createCardElement: (cfg) => { window.__cfgs.push(cfg);
      if (window.__mode === 'hold') return new Promise((res) => { window.__release = () => res(make(cfg)); });
      return Promise.resolve(make(cfg)); } });
  };
};

async function open(cfg, { w = 1280, h = 800, mode = 'ok', webrtc = false } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 200)); });
  await page.route('http://oriel.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>' }));
  await page.addInitScript(FAKES);
  if (webrtc) await page.addInitScript(() => customElements.define('webrtc-camera', class extends HTMLElement {}));
  await page.goto('http://oriel.test/page');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api, mode }) => {
    window.__mode = mode; window.__calls = []; window.__ws = []; window.__api = []; window.__msgs = [];
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { light: {}, climate: {}, script: {}, nova: {} }, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] },
      callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
  }, { cfg, st: Object.assign(mkStates(), { 'input_boolean.door_cam': { entity_id: 'input_boolean.door_cam', state: 'off', attributes: {} }, 'input_boolean.gate_cam': { entity_id: 'input_boolean.gate_cam', state: 'off', attributes: {} } }), ws: CALLWS_SRC, api: CALLAPI_SRC, mode });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('oriel-shell')._setPage('home'));
  await page.waitForTimeout(300);
  return { page, errors };
}
const flag = async (page, state, id = 'input_boolean.door_cam') => { await page.evaluate(({ state, id }) => { const e = document.querySelector('oriel-shell'); e.hass = Object.assign({}, e.hass, { states: Object.assign({}, e.hass.states, { [id]: { entity_id: id, state, attributes: {} } }) }); }, { state, id }); await page.waitForTimeout(400); };
const geo = (page) => page.evaluate(() => {
  const r = document.querySelector('oriel-shell').shadowRoot, box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  return { shown: r.getElementById('bell').classList.contains('show'), cam: box(r.querySelector('#bell .cam')), feed: box(r.getElementById('feed')), card: box(r.querySelector('#feed .fakecard')),
    text: r.getElementById('feed').textContent, scrollW: document.documentElement.scrollWidth };
});
const cfgWith = (fn) => { const c = structuredClone(base); c.home.camera_popups = [{ flag: 'input_boolean.door_cam', camera: 'camera.front', title: 'Front' }]; fn(c); return c; };
const done = async (page, errors, name) => { check(name + ': no page or console errors', errors.length === 0, errors); await page.close(); };

// ---- tablet: a portrait card narrows the pop-up and keeps its shape
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }));
  await flag(page, 'on');
  const g = await geo(page), cfgs = await page.evaluate(() => window.__cfgs);
  check('portrait: Oriel fills in the camera', cfgs[0] && cfgs[0].entity === 'camera.front', cfgs);
  check('portrait: the pop-up fits the 800 px canvas', g.cam && g.cam.t >= 0 && g.cam.b <= 800, g.cam);
  check('portrait: the pop-up is narrower than 620', g.cam && g.cam.w < 619, g.cam);
  check('portrait: the frame keeps the picture\'s shape', g.feed && near(g.feed.w / g.feed.h, 1024 / 1408, 0.02 * 1024 / 1408), g.feed);
  check('portrait: the card is not clipped', g.card && g.feed && g.card.b <= g.feed.b + 1 && g.card.r <= g.feed.r + 1, [g.card, g.feed]);
  await done(page, errors, 'portrait');
}
// ---- tablet: a card that fills its box gets 16:9
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-fill' }; }));
  await flag(page, 'on');
  const g = await geo(page);
  check('fill: the frame is 16:9', g.feed && near(g.feed.w / g.feed.h, 16 / 9, 0.02 * 16 / 9), g.feed);
  check('fill: the card fills the frame', g.card && near(g.card.w, g.feed.w, 1) && near(g.card.h, g.feed.h, 1), [g.card, g.feed]);
  await done(page, errors, 'fill');
}
// ---- tablet: no live_card and WebRTC installed: muted, 620 x 349 as today
{
  const { page, errors } = await open(cfgWith(() => {}), { webrtc: true });
  await flag(page, 'on');
  const g = await geo(page), cfgs = await page.evaluate(() => window.__cfgs);
  check('default: WebRTC is asked for muted', JSON.stringify(cfgs[0]) === JSON.stringify({ type: 'custom:webrtc-camera', entity: 'camera.front', muted: true }), cfgs);
  check('default: the frame stays 620 x 349', g.feed && near(g.feed.w, 620, 1) && near(g.feed.h, 349, 1), g.feed);
  await done(page, errors, 'default');
}
// ---- the pop-up's own live_card wins over the Oriel-wide one
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; c.home.camera_popups[0].live_card = { type: 'custom:fake-fill' }; }));
  await flag(page, 'on');
  const cfgs = await page.evaluate(() => window.__cfgs);
  check('override: the pop-up\'s own card is used', cfgs[0] && cfgs[0].type === 'custom:fake-fill', cfgs);
  await done(page, errors, 'override');
}
// ---- loading, failure, a late card, flag off
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }), { mode: 'never' });
  await flag(page, 'on');
  const g = await geo(page);
  check('loading: the frame says Starting…', g.shown && g.text === 'Starting…', g.text);
  await done(page, errors, 'loading');
}
{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }), { mode: 'reject' });
  await flag(page, 'on');
  const g = await geo(page);
  check('failure: the frame says Camera unavailable', g.text === 'Camera unavailable', g.text);
  await page.evaluate(() => document.querySelector('oriel-shell').shadowRoot.getElementById('bellX').click()); await page.waitForTimeout(200);
  check('failure: Dismiss closes the pop-up', (await geo(page)).shown === false);
  await page.close();
}
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }), { mode: 'hold' });
  await flag(page, 'on'); await flag(page, 'off');
  await page.evaluate(() => window.__release && window.__release()); await page.waitForTimeout(300);
  const g = await geo(page);
  check('late card: a card that loads after the flag went off is not shown', !g.shown && !g.card, g);
  await done(page, errors, 'late card');
}
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }));
  await flag(page, 'on'); await flag(page, 'off');
  const g = await geo(page);
  check('flag off: the pop-up closes and the card is removed', !g.shown && !g.card, g);
  await done(page, errors, 'flag off');
}
// ---- phone: a portrait card stays within 56vh, inside the frame, no sideways scroll
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-portrait' }; }), { w: 360, h: 740 });
  await flag(page, 'on');
  const g = await geo(page);
  check('phone: the frame is at most 56vh', g.feed && g.feed.h <= 0.56 * 740 + 1, g.feed);
  check('phone: the card lies inside the frame', g.card && g.card.l >= g.feed.l - 1 && g.card.r <= g.feed.r + 1 && g.card.t >= g.feed.t - 1 && g.card.b <= g.feed.b + 1, [g.card, g.feed]);
  check('phone: no sideways scroll', g.scrollW <= 360, g.scrollW);
  await done(page, errors, 'phone');
}

// ---- review fixes: a fixed-height card does not shrink the frame to nothing; switching pop-ups resets the frame;
// a custom card that never gets defined shows the message instead of HA's error card
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-tall' }; }), { w: 360, h: 740 });
  await flag(page, 'on'); await page.waitForTimeout(400);
  const g = await geo(page);
  check('fixed height: the phone frame keeps a usable width', g.feed && g.feed.w >= 200, g.feed);
  await done(page, errors, 'fixed height phone');
}
{
  const { page, errors } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:fake-tall' }; }));
  await flag(page, 'on'); await page.waitForTimeout(400);
  const g = await geo(page);
  check('fixed height: the tablet pop-up keeps a usable width', g.cam && g.cam.w >= 300, g.cam);
  await done(page, errors, 'fixed height tablet');
}
{
  const { page, errors } = await open(cfgWith((c) => { c.home.camera_popups[0].live_card = { type: 'custom:fake-portrait' }; c.home.camera_popups.push({ flag: 'input_boolean.gate_cam', camera: 'camera.gate', title: 'Gate' }); }));
  await flag(page, 'on'); await flag(page, 'on', 'input_boolean.gate_cam'); await flag(page, 'off');
  const g = await geo(page);
  check('switch: the next pop-up gets the default frame back (620 x 349)', g.shown && g.cam && Math.abs(g.cam.w - 620) <= 1 && g.feed && Math.abs(g.feed.h - 349) <= 1, [g.cam, g.feed]);
  const inl = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot; return [r.querySelector('#bell .cam').style.width, r.getElementById('feed').style.width]; });
  check('switch: no width is left over from the last pop-up', inl[0] === '' && inl[1] === '', inl);
  await done(page, errors, 'switch');
}
{
  const { page } = await open(cfgWith((c) => { c.general.live_card = { type: 'custom:never-defined' }; }));
  await flag(page, 'on'); await page.waitForTimeout(5600);
  const g = await geo(page), cfgs = await page.evaluate(() => window.__cfgs);
  check('undefined card: after waiting, the message shows and HA is never asked to build it', g.text === 'Camera unavailable' && cfgs.length === 0, [g.text, cfgs]);
  await page.close();
}

const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => console.log(r.join('  ')));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
await browser.close();
process.exit(fails.length ? 1 : 0);
