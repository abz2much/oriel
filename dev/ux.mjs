/* UX review checks (0.7.6), with the mock hass. Exits 1 if any check fails.
   Text contrast is measured on pixels: the text is hidden, the background under each text box is sampled, the text colour
   is blended over it. Target 4.5:1, or 3:1 for large text (24 px, or 18.66 px bold).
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

async function open(cfg, { w = 1280, h = 800, nova = true, extra = {}, at = null, lang = 'en-GB' } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  if (at) await page.clock.install({ time: at });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><html><body style="margin:0;background:#2a2420"><oriel-shell style="display:block;width:100vw"></oriel-shell></body></html>');
  await page.addScriptTag({ content: bundle, type: 'module' });
  await page.waitForFunction(() => customElements.get('oriel-shell'));
  await page.evaluate(({ cfg, st, ws, api, nova, lang }) => {
    window.__calls = []; window.__ws = []; window.__api = [];
    const e = document.querySelector('oriel-shell'); e.setConfig(cfg);
    e.hass = { states: st, services: Object.assign({ light: {}, climate: {}, script: {} }, nova ? { nova: {} } : {}), language: lang, locale: { language: lang }, config: { currency: 'GBP', components: nova ? ['nova'] : [] },
      callService: (d, s, data) => { window.__calls.push([d, s, data]); return Promise.resolve(); }, callWS: eval('(' + ws + ')'), callApi: eval('(' + api + ')') };
  }, { cfg, st: Object.assign(mkStates(), extra), ws: CALLWS_SRC, api: CALLAPI_SRC, nova, lang });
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
  nova: '#nvNew, #nvBp, #nvRall, #nvNap, #nvShh, #nvLk, #nvMicBig, #pgNova .nvB',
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

// ---- 2. Climate: the next 12 hours label every third hour, the start, lowest and end temperatures, and the rain chance of the wettest hours (no hover on a tablet)
{
  const { page } = await open(base);
  await go(page, 'climate'); await page.waitForTimeout(400);
  const o = await page.evaluate(() => { const svg = document.querySelector('oriel-shell').shadowRoot.querySelector('#clHrsSvg svg'); const tx = svg ? [...svg.querySelectorAll('text')].map((x) => x.textContent) : []; return { hrs: tx.filter((x) => /^\d\d$/.test(x)).length, deg: tx.filter((x) => /^-?\d+°$/.test(x)).length, rain: tx.filter((x) => /^\d+%$/.test(x)).length }; });
  check(`Climate: the hourly chart labels 4 hours, 2–3 temperatures and up to 2 rain chances`, o.hrs === 4 && o.deg >= 2 && o.deg <= 3 && o.rain >= 1 && o.rain <= 2, JSON.stringify(o));
  await page.close();
  const low = [];
  for (const id of Object.keys(THEMES)) {
    const cfg = structuredClone(base); cfg.general.theme = id;
    const { page } = await open(cfg); await go(page, 'climate'); await page.waitForTimeout(300);
    for (const sc of ['#clWx', '#clRooms', '#clTh']) { const r = await lowContrast(page, sc); if (r.low.length || !r.n) low.push(id + ' ' + sc + ': ' + (r.n ? r.low.join(', ') : 'nothing measured')); }
    await page.close();
  }
  check(`Climate: the weather band, dials and rooms read in all ${Object.keys(THEMES).length} themes`, low.length === 0, low.join('; '));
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

// ---- 11. battery levels say they are batteries (Security device health, System low batteries)
{
  const { page } = await open(base);
  await go(page, 'security');
  const sec = await page.evaluate(() => [...document.querySelector('oriel-shell').shadowRoot.querySelectorAll('.scBr')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter((s) => /\d%/.test(s)));
  check('Security device health: each battery level says "battery"', sec.length > 0 && sec.every((s) => /battery/i.test(s)), sec.join(' | '));
  await go(page, 'system');
  /* System lists low batteries in their own section of the Tablet card: the heading says what the numbers are */
  const sys = await page.evaluate(() => { const r = document.querySelector('oriel-shell').shadowRoot, h = r.getElementById('syBatH');
    return { head: h ? h.innerText.trim() : '', rows: [...r.querySelectorAll('#syBatL .row')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()) }; });
  check('System low batteries: under a "Low batteries" heading, each row has its level', /batter/i.test(sys.head) && sys.rows.length > 0 && sys.rows.every((s) => /\d%/.test(s)), sys.head + ': ' + sys.rows.join(' | '));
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
    for (const sc of ['#lrBand', '#lrWatch']) { const r = await lowContrast(page, sc); if (!r.n || r.low.length) low.push(id + ' ' + sc + ': ' + (r.n ? r.low.join(', ') : 'nothing measured')); }
    await page.close();
  }
  check(`Living room: hero and Apps read in all ${Object.keys(THEMES).length} themes`, low.length === 0, low.join('; '));
}

// ---- B3. Nova: the Suggestions card counts every waiting suggestion, not only the ten Nova lists
{
  const list = Array.from({ length: 10 }, (_, i) => ({ id: 's' + i, text: 'Suggestion ' + (i + 1) }));
  const { page } = await open(base, { extra: { 'sensor.nova_suggestions': { entity_id: 'sensor.nova_suggestions', state: '12', attributes: { suggestions: list } } } });
  await go(page, 'nova');
  const r = await page.evaluate(() => { const s = document.querySelector('oriel-shell').shadowRoot; return { n: s.getElementById('nvSn').textContent, rows: s.querySelectorAll('#nvSl .nvSr').length }; });
  check('Nova: Suggestions badge says 12 when Nova counts 12 and lists 10', r.n === '12' && r.rows === 10, JSON.stringify(r));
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
  const r = await page.evaluate(() => { const e = document.querySelector('oriel-shell'), fm = e._fm, r = e.shadowRoot; return { next: fm.bs.next, labels: fm.bins.map((b) => b.label || e.name(b.entity)), dom: [...r.querySelectorAll('#fmBinArt .bin .nm span:last-child, #fmBinArt .bn .nm span:last-child')].map((s) => s.textContent) }; });
  const want = r.labels.map((l, i) => [l, r.next[i] < 0 || r.next[i] == null ? 1e9 : r.next[i]]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  check('Household bins: drawn in collection order, soonest first', JSON.stringify(r.dom) === JSON.stringify(want), JSON.stringify(r));
  await page.close();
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

// ---- D. the clock: time and date first in the header, on every page
{
  const AT = new Date(2026, 11, 23, 10, 45), CLK = () => {
    const r = document.querySelector('oriel-shell').shadowRoot, k = r.getElementById('clk'), B = (e) => e.getBoundingClientRect(), shown = !!k && k.getClientRects().length > 0, tm = shown && k.querySelector('b'), dt = shown && k.querySelector('span');
    if (!tm || !dt) return { clk: shown };
    const cs = getComputedStyle(k), others = [...r.querySelectorAll('#hchips > *, #hdr-r > *, #nvPill')].filter((e) => e !== k && e.getClientRects().length && getComputedStyle(e).visibility === 'visible').map(B);
    const hits = [B(tm), B(dt)].reduce((n, a) => n + others.filter((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top).length, 0);
    return { clk: true, time: tm.textContent, date: dt.textContent, timePx: parseFloat(getComputedStyle(tm).fontSize), datePx: parseFloat(getComputedStyle(dt).fontSize), bg: cs.backgroundColor, border: cs.borderTopWidth, index: [...r.getElementById('hchips').children].indexOf(k), role: k.getAttribute('role'), label: k.getAttribute('aria-label'), overlaps: hits };
  };
  const { page, errors } = await open(base, { at: AT }), pages = [];
  for (const k of ['home', 'living', 'energy', 'climate', 'family', 'security', 'vacuum', 'nova', 'system']) { await go(page, k); pages.push(Object.assign({ k }, await page.evaluate(CLK))); }
  const c = pages[0];
  check('clock: time and date on every page', pages.every((p) => p.time === '10:45' && p.date === 'Wed 23 Dec'), JSON.stringify(pages));
  check('clock: 34 and 17 px, no pill', c.timePx === 34 && c.datePx === 17 && c.bg === 'rgba(0, 0, 0, 0)' && c.border === '0px', JSON.stringify(c));
  check('clock: first in the header', c.index === 0, JSON.stringify(c));
  check('clock: read out as one thing, with the long date', c.role === 'group' && /^10:45, Wednesday,? 23 December$/.test(c.label || ''), JSON.stringify(c));
  check('clock: no page errors', errors.length === 0, errors.join(' | ')); await page.close();
  const noClk = structuredClone(base); noClk.general.clock = false;
  const o = await open(noClk, { at: AT }), off = await o.page.evaluate(CLK); await o.page.close();
  check('clock off: no time or date in the header', off.clk === false && c.time === '10:45', JSON.stringify(off));
  /* Home: today's date once. The header has it, so the line above the greeting and the pill on Coming up only show with the clock off */
  const DATES = () => { const r = document.querySelector('oriel-shell').shadowRoot, vis = (e) => !!e && e.getClientRects().length > 0 && !!e.textContent, g = r.getElementById('gHi').getBoundingClientRect(), h = r.getElementById('clk').getBoundingClientRect(); return { n: [r.querySelector('#clk span'), r.getElementById('gDate'), r.querySelector('#cu .pill')].map(vis), hi: vis(r.getElementById('gHi')), clear: g.top >= h.bottom }; };
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const got = []; for (const cf of [base, noClk]) { const x = await open(cf, { at: AT, w, h }); await go(x.page, 'home'); got.push(await x.page.evaluate(DATES)); await x.page.close(); }
    check(`${w}x${h} Home shows today's date once, in the header`, got[0].n.join() === 'true,false,false' && got[0].hi && got[0].clear, JSON.stringify(got[0]));
    check(`${w}x${h} Home with the clock off: the date is back above the greeting and on Coming up`, got[1].n.join() === 'false,true,true', JSON.stringify(got[1]));
  }
  const m = await open(base, { at: new Date(2026, 11, 23, 23, 59, 40) }), was = await m.page.evaluate(CLK); await m.page.clock.runFor(40000); const after = await m.page.evaluate(CLK); await m.page.close();
  check('clock: the date changes at midnight', was.date === 'Wed 23 Dec' && after.date === 'Thu 24 Dec', JSON.stringify([was, after]));
  const langs = [];
  for (const lang of ['de', 'ar']) { const l = await open(base, { at: AT, lang }); langs.push(Object.assign({ lang }, await l.page.evaluate(CLK))); await l.page.close(); }
  check('clock: German and Arabic dates overlap nothing', langs.every((l) => l.overlaps === 0 && l.time && l.date && !/[,،]/.test(l.date)), JSON.stringify(langs));
}

await browser.close();
let failed = 0;
for (const [s, n, x] of results) { console.log(`${s}  ${n}${x ? '  ' + x : ''}`); if (s === 'FAIL') failed++; }
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
