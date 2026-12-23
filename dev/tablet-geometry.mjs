/* Tablet guard: the position and size of every block and control on every page (and the open pop-ups) at tablet sizes must
   match the baseline bundle, rendered in the same run on the same machine (so fonts and sub-pixel text never differ between the two).
   dev/baseline/oriel-0.6.4.js is the 0.6.4 bundle. It was replaced on purpose several times: in 0.6.0 (the rail got its dark fill and sliding chip, and pages got the fade; before that it
   was the 0.4.0 bundle, from before the phone layout) in 0.6.1 (text that had no room now has it: the Energy Solar box, the Today tiles and System's cards grow a few pixels), in 0.6.3 (the Energy Today tiles lose their empty second line: 82 px rows, 9 px side padding), and in 0.6.4 (the full screen button joins the header's round buttons, which move 54 px left with the Nova pill; System's Tablet card loses "Show header and sidebar"), and in 0.7.6 (the Kitchen card's heating rows are 4 px taller for 44 px tap areas, the Climate forecast is taller to show its figures, the Energy legend moves up 4 px, the bins are sorted by date), in 0.9.0 (the new Energy page: house ring, source cards, one row of Today tiles, shorter cards) in 0.10.0 (the new Vacuum page: base station drawing, room row, bar; and the Energy Today tiles' tighter padding, so they fit inside Home Assistant's 1.6 line spacing) and in 0.11.0 (the new Climate page: weather band, thermostat dials, rooms list; and the new Security page: featured camera, status shield, room tiles, batteries, 24-hour strip), and for the System page redesign (headline, drawn hub map in the middle, narrower side cards), and in 0.19.0 (the time and date replace the clock chip, so the header's chips move right), and in 0.19.1 (Home's date line goes while the header shows the date, so the greeting moves up). New elements (the phone's tab bar, sheets and
   headings, the sliding indicators) must take no room on the tablet.
   Usage: node dev/tablet-geometry.mjs                    compare dist/oriel.js with the baseline (npm test runs this)
          BASELINE=path/to/older.js node dev/tablet-geometry.mjs
   A deliberate tablet change: copy the new bundle to dev/baseline/ (and point BASELINE_FILE below at it) in the same pull request,
   and say why in the changelog. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const BASELINE_FILE = 'dev/baseline/oriel-0.6.4.js', TOL = 0.6;
const cfg = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
cfg.home.camera_popups = [{ flag: 'input_boolean.door_cam', camera: 'camera.front', title: 'Front' }];
const SIZES = [[1280, 800], [1024, 768], [1366, 1024]];

/* runs in the page: every element under #screen (not inside svg drawings) keyed by its nearest id and its place among siblings */
const SNAP = () => {
  const root = document.querySelector('oriel-shell').shadowRoot, out = {};
  const key = (e) => { let path = [], n = e; while (n && n.id === '' && n.parentElement) { const sib = [...n.parentElement.children].indexOf(n); path.unshift(n.tagName.toLowerCase() + ':' + sib); n = n.parentElement; } return (n && n.id ? '#' + n.id : '') + (path.length ? '/' + path.join('/') : ''); };
  root.getElementById('screen').querySelectorAll('[id], button, input, select, textarea, a, [role=button], .chip, .card, .glass, .dark, .black, .nova, .lt, .tl, .at, .ot, .bt, .sc, .cell, .row, .round, .qa, .ap, .ev, .bn, .tr, svg').forEach((e) => { /* the blocks and controls: every box on a page */
    if (e.closest('svg') && e.tagName !== 'svg') return;
    const q = e.getBoundingClientRect(); if (!q.width || !q.height) return; out[key(e)] = [Math.round(q.left * 10) / 10, Math.round(q.top * 10) / 10, Math.round(q.width * 10) / 10, Math.round(q.height * 10) / 10];
  });
  return out;
};

const browser = await chromium.launch();
async function takeAll(bundle) {
const all = {};
for (const [W, H] of SIZES) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.clock.install({ time: new Date(2026, 9, 27, 8, 12, 0) });
  await page.addInitScript(() => { let a = 12345; Math.random = () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; window.loadCardHelpers = async () => ({ createCardElement: async () => { const d = document.createElement('div'); d.textContent = 'camera'; return d; } }); });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => { window.__calls = []; window.__ws = []; window.__api = []; window.__msgs = []; const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { light: {}, climate: {}, script: {}, nova: {} }, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] }, callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') }; },
  { cfg, st: Object.assign(mkStates(), { 'input_boolean.door_cam': { entity_id: 'input_boolean.door_cam', state: 'off', attributes: {} } }), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(900);
  await page.evaluate(() => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'; document.querySelector('oriel-shell').shadowRoot.appendChild(st); });
  const keys = await page.evaluate(() => Object.keys(document.querySelector('oriel-shell')._pages));
  for (const k of keys) {
    await page.evaluate((k) => document.querySelector('oriel-shell')._setPage(k), k); await page.waitForTimeout(450);
    all[`${W}x${H}/${k}`] = await page.evaluate(SNAP);
  }
  if (W === 1280) { /* the pop-ups on the tablet */
    const pops = { shop: () => document.querySelector('oriel-shell')._openShop(), vacuum_confirm: () => { const e = document.querySelector('oriel-shell'); e._setPage('vacuum'); e._vcAsk({ title: 'Start?', text: 'Text', label: 'Start', calls: [] }); }, nova_confirm: () => { const e = document.querySelector('oriel-shell'); e._setPage('nova'); e._nvConfirm(true); },
      camera: () => { const e = document.querySelector('oriel-shell'); e._setPage('home'); e.hass = Object.assign({}, e.hass, { states: Object.assign({}, e.hass.states, { 'input_boolean.door_cam': { entity_id: 'input_boolean.door_cam', state: 'on', attributes: {} } }) }); } };
    for (const [name, fn] of Object.entries(pops)) { await page.evaluate(fn); await page.waitForTimeout(400); all[`${W}x${H}/popup_${name}`] = await page.evaluate(SNAP); await page.reload; }
  }
  await page.close();
}
return all;
}
const base = await takeAll(fs.readFileSync(process.env.BASELINE || BASELINE_FILE, 'utf8')), all = await takeAll(fs.readFileSync('dist/oriel.js', 'utf8'));
await browser.close();
const bad = [];
for (const [view, snap] of Object.entries(all)) {
  const b = base[view]; if (!b) { bad.push(view + ': not in the baseline'); continue; }
  for (const [k, v] of Object.entries(b)) {
    const n = snap[k]; if (!n) { bad.push(`${view} ${k}: missing`); continue; }
    if (v.some((x, i) => Math.abs(x - n[i]) > TOL)) bad.push(`${view} ${k}: ${v.join(',')} -> ${n.join(',')}`);
  }
  /* an element that gained an id has a new key but the same box: pair it with the baseline key it replaces */
  const gone = Object.keys(b).filter((k) => !(k in snap)).map((k) => b[k].join()), news = Object.entries(snap).filter(([k]) => !(k in b));
  news.forEach(([k, n]) => { const i = gone.indexOf(n.join()); if (i >= 0) { gone.splice(i, 1); const j = bad.findIndex((x) => x.startsWith(`${view} `) && x.endsWith(': missing') && b[x.slice(view.length + 1, -9)] && b[x.slice(view.length + 1, -9)].join() === n.join()); if (j >= 0) bad.splice(j, 1); } else bad.push(`${view} ${k}: a new element takes room on the tablet (${n.join(',')})`); });
}
if (bad.length) { console.log('FAIL tablet layout differs from the 0.6.4 bundle in ' + bad.length + ' place(s):'); bad.slice(0, 25).forEach((x) => console.log('  ' + x)); process.exit(1); }
console.log(`ok   tablet layout matches the 0.6.4 bundle (${Object.keys(base).length} views, ${Object.values(base).reduce((n, v) => n + Object.keys(v).length, 0)} elements, both rendered here)`);
