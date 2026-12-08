/* The scene page style was retired in 0.8.0. A config that still says general.page_style: scene (or any other value)
   must load the classic pages: no scene markup, no hidden panels, no errors, at tablet and phone size.
   Usage: node dev/no-scene.mjs   Nothing is sent anywhere. Exits 1 if any check fails. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
const PAGES = ['energy', 'climate', 'family', 'security', 'vacuum', 'system'];
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x || '']);
const browser = await chromium.launch();

for (const style of ['scene', 'fancy']) for (const [w, h] of [[1280, 800], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && /scene/i.test(m.text())) errors.push(m.text()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  const cfg = structuredClone(base); cfg.general.page_style = style;
  await page.evaluate(({ cfg, st, ws, api }) => {
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: { light: {}, climate: {}, script: {}, nova: {} }, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: ['nova'] },
      callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
  }, { cfg, st: mkStates(), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(600);
  const tag = `${style} ${w}x${h}`;
  for (const k of PAGES) {
    await page.evaluate((k) => document.querySelector('oriel-shell')._setPage(k), k);
    await page.waitForTimeout(400);
    const r = await page.evaluate((k) => {
      const e = document.querySelector('oriel-shell'), root = e.shadowRoot, p = e._pages[k];
      return {
        has: !!p, wrap: root.getElementById('wrap').className,
        scene: root.querySelectorAll('.scHero,.scArt,.scRow,.scHid,.scPop,.scC').length,
        shown: !!p && !p.el.classList.contains('off') && p.el.getBoundingClientRect().height > 0,
      };
    }, k);
    check(`${tag} ${k}: classic page shown, no scene markup`, r.has && r.shown && r.scene === 0 && !/\bscene\b|\bscnow\b/.test(r.wrap), JSON.stringify(r));
  }
  check(`${tag}: no errors`, errors.length === 0, errors.join('; '));
  await page.close();
}
await browser.close();
for (const [s, n, x] of results) console.log(`${s}  ${n}${x && s === 'FAIL' ? '  ' + x : ''}`);
if (results.some((r) => r[0] === 'FAIL')) process.exit(1);
