/* UX review checks (0.7.6), with the mock hass. Exits 1 if any check fails.
   1. scene style: every text on Home and Living room (light tune panel open) reads against what is really behind it,
      measured on pixels: the text is hidden, the background under each text box is sampled, the text colour is blended over it.
      Target 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold).
   Usage: node dev/ux.mjs   Nothing is sent anywhere. */
import './freeze-time.mjs';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { mkStates, CALLWS_SRC, CALLAPI_SRC } from './mock.mjs';
import { THEMES } from '../src/theme/themes.js';

const bundle = fs.readFileSync('dist/oriel.js', 'utf8');
const base = JSON.parse(fs.readFileSync('dev/configs/full-nova.json', 'utf8'));
const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x || '']);
const browser = await chromium.launch();

async function open(cfg, { w = 1280, h = 800, nova = true, extra = {} } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api, nova }) => {
    window.__calls = []; window.__ws = []; window.__api = [];
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: Object.assign({ light: {}, climate: {}, script: {} }, nova ? { nova: {} } : {}), language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: nova ? ['nova'] : [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return Promise.resolve(); }, callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
  }, { cfg, st: Object.assign(mkStates(), extra), ws: CALLWS_SRC, api: CALLAPI_SRC, nova });
  await page.waitForTimeout(600);
  return { page, errors };
}
const go = async (page, k) => { await page.evaluate((k) => document.querySelector('oriel-shell')._setPage(k), k); await page.waitForTimeout(500); };

/* every visible text box on the page: its rectangle, colour (with the opacity of its ancestors), size and weight */
const TEXTS = (scope) => {
  const r0 = document.querySelector('oriel-shell').shadowRoot, r = scope ? r0.querySelector(scope) : r0, out = [];
  const walk = (root) => root.querySelectorAll('*').forEach((el) => {
    if (el.shadowRoot) walk(el.shadowRoot);
    if (el.closest('svg') || !(el instanceof HTMLElement)) return;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    if (el.matches('input,select,textarea,option')) return;
    const b = el.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.right <= 0 || b.bottom <= 0 || b.left >= innerWidth || b.top >= innerHeight) return;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden') return;
    let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement || (n.getRootNode() && n.getRootNode().host)) op *= +getComputedStyle(n).opacity;
    if (op < 0.05) return;
    /* the text's own rectangle, not the box (padding around a word is background, the word is what must read) */
    const rg = document.createRange(); const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); rg.selectNodeContents(tn); const tb = rg.getBoundingClientRect();
    const c = cs.color.match(/[\d.]+/g).map(Number);
    out.push({ t: tn.textContent.trim().slice(0, 32), x: Math.max(0, tb.left), y: Math.max(0, tb.top), w: Math.min(innerWidth, tb.right) - Math.max(0, tb.left), h: Math.min(innerHeight, tb.bottom) - Math.max(0, tb.top), c: [c[0], c[1], c[2], (c[3] ?? 1) * op], px: parseFloat(cs.fontSize), wt: +cs.fontWeight });
  });
  walk(r); return out;
};
const HIDE = '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}';

const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/* measures every text on the page as it is now; returns the ones under target */
async function lowContrast(page, scope) {
  const texts = await page.evaluate(TEXTS, scope || null);
  const css = await page.evaluate((h) => { const s = document.createElement('style'); s.id = '__hide'; s.textContent = h; document.querySelector('oriel-shell').shadowRoot.appendChild(s); const g = document.createElement('style'); g.id = '__hide2'; g.textContent = h; document.head.appendChild(g); return true; }, HIDE);
  await page.waitForTimeout(80);
  const png = (await page.screenshot()).toString('base64');
  await page.evaluate(() => { document.querySelector('oriel-shell').shadowRoot.getElementById('__hide').remove(); document.getElementById('__hide2').remove(); });
  /* mean background colour under each text, from the screenshot with the text hidden */
  const bgs = await page.evaluate(async ({ png, boxes }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    const k = img.width / innerWidth;
    return boxes.map((b) => { const d = g.getImageData(Math.round(b.x * k), Math.round(b.y * k), Math.max(1, Math.round(b.w * k)), Math.max(1, Math.round(b.h * k))).data; let r = 0, gg = 0, bb = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; } return [r / n, gg / n, bb / n]; });
  }, { png, boxes: texts });
  const low = [];
  texts.forEach((t, i) => {
    const bg = bgs[i], a = t.c[3], fg = [0, 1, 2].map((j) => t.c[j] * a + bg[j] * (1 - a));
    const large = t.px >= 24 || (t.px >= 18.66 && t.wt >= 700), target = large ? 3 : 4.5, cr = ratio(fg, bg);
    if (cr < target) low.push(`"${t.t}" ${cr.toFixed(2)}:1 (needs ${target}; text ${fg.map(Math.round)} on ${bg.map(Math.round)})`);
  });
  return { n: texts.length, low };
}

// ---- 1. scene style: Home and Living room text reads
{
  const cfg = structuredClone(base); cfg.general.page_style = 'scene';
  const { page, errors } = await open(cfg);
  await go(page, 'home');
  const home = await lowContrast(page);
  check(`scene Home: every text reads (${home.n} measured)`, home.low.length === 0, home.low.join('; '));
  await go(page, 'living');
  const opened = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot; if (!r.querySelector('.pr button')) { const t = r.querySelector('.tune'); if (t) t.click(); } return !!r.querySelector('.pr button'); });
  await page.waitForTimeout(300);
  const liv = await lowContrast(page);
  check('scene Living room: the light tune panel is open', opened);
  check(`scene Living room: every text reads, tune panel included (${liv.n} measured)`, liv.low.length === 0, liv.low.join('; '));
  await go(page, 'nova');
  const nv = await lowContrast(page);
  check(`scene Nova: every text reads (${nv.n} measured)`, nv.low.length === 0, nv.low.join('; '));
  check('scene pages: no page errors', errors.length === 0, errors.join('; '));
  await page.close();
}

// ---- 3. touch: the small controls take a tap anywhere in a 44 x 44 square around their centre (their invisible tap area counts)
/* each control is tried at its centre and 21 px out in eight directions: the element there must be the control or inside it */
const REACH = (sel) => {
  const r = document.querySelector('oriel-shell').shadowRoot, out = [];
  r.querySelectorAll(sel).forEach((el) => {
    if (!el.getBoundingClientRect().width || el.closest('.hide,.off')) return;
    el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2, miss = [];
    for (const [dx, dy] of [[0, 0], [-21, 0], [21, 0], [0, -21], [0, 21], [-21, -21], [21, -21], [-21, 21], [21, 21]]) {
      const hit = r.elementFromPoint(cx + dx, cy + dy);
      if (!hit || (hit !== el && !el.contains(hit))) miss.push(`${dx},${dy}`);
    }
    if (miss.length) out.push(`${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 20)} misses ${miss.join(' ')}`);
  });
  return out;
};
const SMALL = {
  home: '#room .hr .round.sm',
  living: '.tune, #lrTvP, .hdmi button, #lrAllOff',
  family: '.lnk',
  nova: '#nvNew, #nvBp, #nvRadd, #pgNova .nvB',
  system: '#syUpBtn',
};
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const { page } = await open(base, { w, h });
  for (const [k, sel] of Object.entries(SMALL)) {
    await go(page, k);
    const n = await page.evaluate((s) => document.querySelector('oriel-shell').shadowRoot.querySelectorAll(s).length, sel);
    await page.evaluate((s) => { const el = document.querySelector('oriel-shell').shadowRoot.querySelector(s); if (el) el.scrollIntoView({ block: 'center' }); }, sel);
    await page.waitForTimeout(150);
    const miss = await page.evaluate(REACH, sel);
    check(`${w}x${h} ${k}: ${n} small controls each take taps across 44 x 44`, n > 0 && miss.length === 0, miss.join('; '));
  }
  await page.close();
}

// ---- 2. Climate: each hour of the forecast shows its temperature, and its chance of rain when there is one (no hover on a tablet)
{
  const { page } = await open(base);
  await go(page, 'climate'); await page.waitForTimeout(400);
  const bars = await page.evaluate(() => [...document.querySelector('oriel-shell').shadowRoot.querySelectorAll('#clHours i')].map((b) => ({ txt: b.innerText.replace(/\s+/g, ' ').trim(), title: b.title })));
  check(`Climate: every hourly bar shows its temperature (${bars.length} bars)`, bars.length >= 6 && bars.every((b) => /-?\d+°/.test(b.txt)), bars.map((b) => b.txt || '(none)').join(' | '));
  const rainy = bars.filter((b) => /[1-9]\d*%/.test(b.title)), dry = bars.filter((b) => !/[1-9]\d*%/.test(b.title));
  check(`Climate: the ${rainy.length} hours with a chance of rain show it`, rainy.length > 0 && rainy.every((b) => /\d+%/.test(b.txt)), rainy.map((b) => b.txt).join(' | '));
  check(`Climate: the ${dry.length} dry hours show no rain figure`, dry.every((b) => !/%/.test(b.txt)), dry.map((b) => b.txt).join(' | '));
  await page.close();
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const cfg = structuredClone(base); cfg.general.theme = id;
    const { page } = await open(cfg); await go(page, 'climate'); await page.waitForTimeout(300);
    const r = await lowContrast(page, '#clHours'); if (r.low.length || !r.n) low.push(id + ': ' + (r.n ? r.low.join(', ') : 'nothing measured'));
    await page.close();
  }
  check(`Climate: the hourly figures read in all ${Object.keys(THEMES).length} themes`, low.length === 0, low.join('; '));
}

// ---- 4. Home shopping pop-up: on a touch screen it opens without the keyboard (no focus in the text field); with a mouse it still focuses
for (const touch of [true, false]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: touch, isMobile: false });
  await page.setContent('<!doctype html><html><body style="margin:0"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api }) => { window.__calls = []; window.__ws = []; window.__api = []; const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: {}, language: 'en-GB', locale: { language: 'en-GB' }, config: { currency: 'GBP', components: [] }, callService: () => Promise.resolve(), callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') }; },
  { cfg: base, st: mkStates(), ws: CALLWS_SRC, api: CALLAPI_SRC });
  await page.waitForTimeout(500);
  const media = await page.evaluate(() => matchMedia('(hover: none)').matches);
  await page.evaluate(() => document.querySelector('oriel-shell')._openShop());
  await page.waitForTimeout(300);
  const focused = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot; return !!r.activeElement && r.activeElement.id === 'shopIn'; });
  check(`Shopping pop-up on a ${touch ? 'touch screen' : 'mouse'} (hover: none is ${media}): text field ${touch ? 'not ' : ''}focused`, touch ? !focused : focused);
  await page.close();
}

// ---- 7. scene Vacuum: the second vacuum's name and state are not cut off; the schedule does not show its time twice
{
  const cfg = structuredClone(base); cfg.general.page_style = 'scene'; cfg.vacuum.vacuums[1].name = 'Second floor hallway vacuum'; /* a long real-world name: it may wrap to two lines, never be cut */
  const { page } = await open(cfg);
  await go(page, 'vacuum'); await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const root = document.querySelector('oriel-shell').shadowRoot;
    const cut = [...root.querySelectorAll('#pgVacuum .scC h3, #pgVacuum .scC .s2, #pgVacuum .scC small, #wrap .scC h3, #wrap .scC .s2')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim());
    const sch = [...root.querySelectorAll('.scC[data-open="vcSch"] li')].map((li) => [...li.children].map((c) => c.textContent.trim()));
    return { cut: [...new Set(cut)], sch };
  });
  check('scene Vacuum: no card name or state cut off', r.cut.length === 0, r.cut.join(' | '));
  check('scene Vacuum: schedule lines show their time once', r.sch.length > 0 && r.sch.every(([a, b]) => !b || !a.includes(b)), JSON.stringify(r.sch));
  await page.close();
}

// ---- 11. battery levels say they are batteries (Security device health, System low batteries)
{
  const { page } = await open(base);
  await go(page, 'security');
  const sec = await page.evaluate(() => [...document.querySelector('oriel-shell').shadowRoot.querySelectorAll('.scHb')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter((s) => /\d%/.test(s)));
  check('Security device health: each battery level says "battery"', sec.length > 0 && sec.every((s) => /battery/i.test(s)), sec.join(' | '));
  await go(page, 'system');
  const sys = await page.evaluate(() => [...document.querySelector('oriel-shell').shadowRoot.querySelectorAll('#syLow .row')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  check('System low batteries: each row says "battery"', sys.length > 0 && sys.every((s) => /battery/i.test(s)), sys.join(' | '));
  await page.close();
}

// ---- B1. Home in every theme: the quick action subtitles and the Coming up day and time read on the real tile (the bottom of the screen is darker)
{
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const cfg = structuredClone(base); cfg.general.theme = id;
    const { page } = await open(cfg); await go(page, 'home');
    for (const sc of ['#qa', '#cu']) { const r = await lowContrast(page, sc); if (!r.n || r.low.length) low.push(id + ' ' + sc + ': ' + (r.n ? r.low.join(', ') : 'nothing measured')); }
    await page.close();
  }
  check(`Home: quick actions and Coming up read in all ${Object.keys(THEMES).length} themes`, low.length === 0, low.join('; '));
}

// ---- B1b. Living room in every theme: the hero's presence chip and the Apps hint read on what is really behind them
{
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const cfg = structuredClone(base); cfg.general.theme = id;
    const { page } = await open(cfg); await go(page, 'living');
    for (const sc of ['#lrHero', '#lrApps']) { const r = await lowContrast(page, sc); if (!r.n || r.low.length) low.push(id + ' ' + sc + ': ' + (r.n ? r.low.join(', ') : 'nothing measured')); }
    await page.close();
  }
  check(`Living room: hero and Apps read in all ${Object.keys(THEMES).length} themes`, low.length === 0, low.join('; '));
}

// ---- B2. scene style: no live label on a drawing sits under the header's chips and buttons
{
  const cfg = structuredClone(base); cfg.general.page_style = 'scene';
  const { page } = await open(cfg);
  const hits = [];
  for (const k of ['energy', 'climate', 'family', 'security', 'vacuum', 'system']) {
    await go(page, k);
    hits.push(...await page.evaluate((k) => {
      const r = document.querySelector('oriel-shell').shadowRoot, out = [];
      const hdr = [...r.querySelectorAll('#hchips > *, #hdr-r > *, #nvPill')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect());
      r.querySelectorAll('.page:not(.off) .scLab rect').forEach((rc) => {
        const b = rc.getBoundingClientRect(), lab = rc.parentNode.textContent.trim();
        hdr.forEach((h) => { if (b.left < h.right && b.right > h.left && b.top < h.bottom && b.bottom > h.top) out.push(`${k}: "${lab}" under the header`); });
      });
      return out;
    }, k));
  }
  check('scene labels stay clear of the header on every scene page', hits.length === 0, [...new Set(hits)].join('; '));
  await page.close();
}

// ---- B3. Nova: the Suggestions card counts every waiting suggestion, not only the ten Nova lists
{
  const list = Array.from({ length: 10 }, (_, i) => ({ id: 's' + i, text: 'Suggestion ' + (i + 1) }));
  const { page } = await open(base, { extra: { 'sensor.nova_suggestions': { entity_id: 'sensor.nova_suggestions', state: '12', attributes: { suggestions: list } } } });
  await go(page, 'nova');
  const r = await page.evaluate(() => { const s = document.querySelector('oriel-shell').shadowRoot; return { sc: s.getElementById('nvSc').textContent, rows: s.querySelectorAll('#nvSl .nvSr').length }; });
  check('Nova: Suggestions card says 12 waiting when Nova counts 12 and lists 10', /12/.test(r.sc) && r.rows === 10, JSON.stringify(r));
  await page.close();
}

// ---- B4. Energy: the forecast legend explains the pale part of Today's bar (solar made so far)
{
  const { page } = await open(base);
  await go(page, 'energy');
  const lg = await page.evaluate(() => document.querySelector('oriel-shell').shadowRoot.querySelector('#pgEnergy .bands').innerText.replace(/\s+/g, ' '));
  check('Energy: forecast legend has "Made so far"', /made so far/i.test(lg), lg);
  await page.close();
}

// ---- B5. red only for problems: the close-all app tile is neutral and says "Close all" without a name; grid import is plain text
{
  const cfg = structuredClone(base); cfg.living.apps = cfg.living.apps.map((a) => (a.close_all ? { icon: 'close', close_all: true } : a));
  const { page } = await open(cfg);
  await go(page, 'living');
  const tile = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot, b = [...r.querySelectorAll('#lrAg .at')].pop(); const probe = document.createElement('i'); probe.style.background = 'rgb(var(--oriel-bad-bg))'; b.appendChild(probe); const bad = getComputedStyle(probe).backgroundColor; probe.remove(); return { txt: b.textContent.trim(), bg: getComputedStyle(b).backgroundColor, bad }; });
  check('Living: the close-all tile is not filled with the alert colour', tile.bg !== tile.bad, JSON.stringify(tile));
  check('Living: the close-all tile says "Close all" when it has no name', tile.txt === 'Close all', JSON.stringify(tile));
  await go(page, 'energy');
  const imp = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot; return [...r.querySelectorAll('#pgEnergy .bad')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()); });
  check('Energy: grid import is not shown in the alert colour', !imp.some((t) => /import/i.test(t)), JSON.stringify(imp));
  await page.close();
}

// ---- B6. phone Home: the room controls come first, then quick actions, Coming up, energy, the drawing and Today
{
  const { page } = await open(base, { w: 390, h: 844 });
  await go(page, 'home');
  const tops = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot; return Object.fromEntries(['room', 'qa', 'cu', 'energy', 'stage', 'today'].map((id) => [id, Math.round(r.getElementById(id).getBoundingClientRect().top)])); });
  const order = Object.entries(tops).sort((a, b) => a[1] - b[1]).map((x) => x[0]).join(',');
  check('phone Home order: room, quick actions, Coming up, energy, drawing, Today', order === 'room,qa,cu,energy,stage,today', order + ' ' + JSON.stringify(tops));
  await page.close();
}

// ---- B7. Household bins: soonest collection first
{
  const { page } = await open(base);
  await go(page, 'family'); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const e = document.querySelector('oriel-shell'), fm = e._fm, r = e.shadowRoot; return { next: fm.bs.next, labels: fm.bins.map((b) => b.label || e.name(b.entity)), dom: [...r.querySelectorAll('#fmBinRows .bn .nm span:last-child')].map((s) => s.textContent) }; });
  const want = r.labels.map((l, i) => [l, r.next[i] < 0 || r.next[i] == null ? 1e9 : r.next[i]]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  check('Household bins: tiles in collection order, soonest first', JSON.stringify(r.dom) === JSON.stringify(want), JSON.stringify(r));
  await page.close();
}

// ---- B7b. the scene style's Bins panel: soonest first too, whatever order the config lists them in
for (const rev of [false, true]) {
  const cfg = structuredClone(base); cfg.general.page_style = 'scene'; if (rev) cfg.family.bins.reverse();
  const { page } = await open(cfg);
  await go(page, 'family'); await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const e = document.querySelector('oriel-shell'), fm = e._fm, r = e.shadowRoot; return { next: fm.bs.next, labels: fm.bins.map((b) => b.label || e.name(b.entity)), dom: [...r.querySelectorAll('.scC .bins > div')].map((d) => d.firstChild.textContent) }; });
  const want = r.labels.map((l, i) => [l, r.next[i] < 0 || r.next[i] == null ? 1e9 : r.next[i]]).sort((a, b) => a[1] - b[1]).map((x) => x[0]).slice(0, 3);
  check(`scene Household bins: soonest first (config order ${rev ? 'reversed' : 'as given'})`, r.dom.length > 0 && JSON.stringify(r.dom) === JSON.stringify(want), JSON.stringify(r));
  await page.close();
}

// ---- D1. scene drawings: a label with a long state stays on the screen (it goes to the left of its spot when the right has no room)
{
  const robot = structuredClone(mkStates()['vacuum.robot']); robot.state = 'charging_completed';
  for (const [w, h] of [[1280, 800], [1472, 941]]) {
    const cfg = structuredClone(base); cfg.general.page_style = 'scene';
    const { page, errors } = await open(cfg, { w, h, extra: { 'vacuum.robot': robot } });
    const out = [];
    for (const k of ['energy', 'climate', 'family', 'security', 'vacuum', 'system']) {
      await go(page, k);
      const r = await page.evaluate(() => [...document.querySelector('oriel-shell').shadowRoot.querySelectorAll('.page:not(.off) .scLab rect')].filter((e) => e.getBoundingClientRect().width).map((e) => { const b = e.getBoundingClientRect(); return { t: e.parentNode.textContent.trim(), l: Math.round(b.left), r: Math.round(b.right) }; }));
      r.filter((x) => x.l < 0 || x.r > w).forEach((x) => out.push(`${k}: "${x.t}" ${x.l}..${x.r}`));
      if (k === 'vacuum' && !r.some((x) => /Charging completed/i.test(x.t))) out.push('vacuum: long robot label not found ' + JSON.stringify(r));
    }
    check(`${w}x${h} scene drawings: every label inside the screen, a long vacuum state included`, out.length === 0 && errors.length === 0, out.concat(errors).join('; '));
    await page.close();
  }
}

// ---- C1. first run: with nothing set, Home says how to start; once anything is set the card is gone
{
  const SETUP = () => {
    const r = document.querySelector('oriel-shell').shadowRoot, c = r.getElementById('setup');
    if (!c) return { shown: false };
    const b = c.getBoundingClientRect(), a = c.querySelector('a'), cs = getComputedStyle(c);
    const shown = !c.classList.contains('hide') && cs.display !== 'none' && b.width > 0;
    const hdr = [...r.querySelectorAll('#hchips > *, #hdr-r > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
    const tabs = r.getElementById('tabs'), tb = tabs && tabs.offsetParent ? tabs.getBoundingClientRect() : null;
    return { shown, title: (c.querySelector('b') || {}).textContent, href: a && a.href, target: a && a.target, rel: a && a.rel, aw: a && a.getBoundingClientRect().width, ah: a && a.getBoundingClientRect().height,
      inside: b.left >= 0 && b.right <= innerWidth && b.top >= 0, underHeader: hdr.some((h) => b.left < h.right && b.right > h.left && b.top < h.bottom && b.bottom > h.top), underTabs: !!tb && b.bottom > tb.top };
  };
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const { page, errors } = await open({}, { w, h, nova: false });
    await go(page, 'home');
    const s = await page.evaluate(SETUP);
    check(`${w}x${h} first run: Home shows the set-up card`, s.shown && s.title === 'Set up Oriel', JSON.stringify(s));
    check(`${w}x${h} first run: "How to set up" opens the README quick start in a new tab, 44 px tall`, /github\.com\/abz2much\/oriel#quick-start$/.test(s.href || '') && s.target === '_blank' && /noopener/.test(s.rel || '') && s.ah >= 44, JSON.stringify(s));
    check(`${w}x${h} first run: the card is inside the screen, clear of the header${w < 700 ? ' and the tab bar' : ''}`, s.inside && !s.underHeader && !s.underTabs, JSON.stringify(s));
    check(`${w}x${h} first run: no page errors`, errors.length === 0, errors.join('; '));
    await page.close();
  }
  for (const cfg of [base, { home: { room_panel: { lights: [{ name: 'Ceiling', entity: 'light.kitchen' }] } } }]) {
    const { page } = await open(cfg);
    await go(page, 'home');
    const s = await page.evaluate(SETUP);
    check(`set-up card hidden once ${cfg === base ? 'everything' : 'one light'} is set`, !s.shown, JSON.stringify(s));
    await page.close();
  }
}

await browser.close();
let failed = 0;
for (const [s, n, x] of results) { console.log(`${s}  ${n}${x ? '  ' + x : ''}`); if (s === 'FAIL') failed++; }
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
