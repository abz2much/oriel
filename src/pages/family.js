/* Household page, as in the approved mockup B (10 Dec 2026): Today (date, calendar key, countdown, today's timeline with
   a "now" line) over the bins drawn as wheelie bins; Coming up for the next seven days; the shopping list over To do and
   Nova reminders, as tabs when both are set up. Every card is optional. A list never shows half a row: rows that do not
   fit are left out and a "+ N more" line says how many. Coming up on Home (the #cu card) is unchanged. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { hasEntities } from '../config.js';
import { isEnt, esc, icon, pad } from '../util.js';
import { BIN, LINE, IDLE, SEC } from '../theme/fixed.js';
import { isHex, lum, hex } from '../theme/colour.js';
import { CARDS_CSS, layoutCols, fitRows, capRows } from './cards.js';
import { parseEvent, spanOf, day0, dayIdx, todayTimeline, countdown, inWords, comingDays, binDue, binPill, binSize, failedCalendars } from './family-data.js';
import { binSvg } from './family-art.js';

const CAL_MS = 10 * 60000, DAY = 86400000;
const CU_MS = 5 * 60000, CU_LIST = 7, CU_LOOK = 14, CU_GAP = 16, CU_COL = 692; /* Coming up on Home: refresh every 5 minutes; list 7 days, look 14 days ahead for the empty message */
const WEIGHTS = [400, 340, 420]; /* column widths in the approved mockup B */
const PHONE_EVENTS = 6; /* the phone lists every shopping and to-do item (the page scrolls); the calendar shows this many events until "+N more" is tapped */
const CSS = `
#cu{right:24px;bottom:24px;width:344px;padding:12px 16px 4px;display:flex;flex-direction:column;z-index:3;cursor:pointer;background:linear-gradient(140deg,rgba(var(--oriel-glass),.48),rgba(var(--oriel-glass),.32))} /* firmer glass than other panels: it sits where the page is darkest, and its small text must still read */
#cu .h{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 4px 6px;min-height:34px}
#cu .h b{font-size:22px;font-weight:400}
#cu .pill{border-radius:14px;padding:3px 10px;font-size:12px;background:rgba(var(--oriel-glass),.5);white-space:nowrap}
#cu .cr{display:flex;align-items:center;gap:12px;min-height:52px;border-top:1px solid rgba(var(--oriel-ink),.14);padding:0 4px}
#cu .cr.hide{display:none}
#cu .bar{width:4px;align-self:stretch;margin:9px 0;border-radius:2px;flex:none}
#cu .tx{flex:1;min-width:0}
#cu .tx b{display:block;font-size:16px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cu .tx span{display:block;font-size:12px;color:rgba(var(--oriel-ink),.78);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cu .tm{font-size:16px;white-space:nowrap;font-variant-numeric:tabular-nums}
#cu .none{border-top:1px solid rgba(var(--oriel-ink),.14);padding:12px 4px 14px;font-size:14px}
#cu .none span{display:block;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:2px}
#pgFamily .card{padding:20px 22px}
#pgFamily .add{display:flex;align-items:center;gap:8px;min-height:48px;flex:none}
#pgFamily input{flex:1;min-width:0;height:44px;border:0;background:transparent;padding:0;font:inherit;font-size:14px;color:rgb(var(--oriel-ink));border-radius:8px}
#pgFamily input::placeholder{color:rgba(var(--oriel-ink),.75)}
#pgFamily .fmList{list-style:none;margin:0;padding:0}
#pgFamily .fmList li{display:flex;align-items:center;gap:12px;min-height:44px;border-top:1px solid rgba(var(--oriel-ink),.14);font-size:14px;cursor:pointer}
#pgFamily .fmList .ck{width:22px;height:22px;border-radius:7px;border:2px solid rgba(var(--oriel-ink),.7);flex:none}
#pgFamily .fmList li.done span:last-child{text-decoration:line-through;opacity:.6}
#pgFamily .fmList li.done .ck{background:rgb(var(--oriel-accent));border-color:rgb(var(--oriel-accent-strong))}
#pgFamily .fmList .ck .ic{display:none}
#pgFamily .fmList li:first-child{border-top-color:rgba(var(--oriel-ink),.14)}
#fmToday{flex:1 1 auto}
#fmToday .wd{font-size:15px}
#fmDate{display:flex;align-items:flex-end;gap:14px;margin-top:2px}
#fmDate .dn{font-size:64px;font-weight:200;line-height:1}
#fmDate .mo{font-size:22px;font-weight:300;padding-bottom:6px}
#fmKey{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 10px;font-size:12px;min-width:0}
#fmKey .k{display:flex;align-items:center;gap:5px;white-space:nowrap}
#fmKey .k i,#fmLine .d{width:10px;height:10px;border-radius:5px;flex:none}
#fmCount{display:inline-block;align-self:flex-start;margin-top:12px;font-size:15px;padding:6px 12px;border-radius:14px;background:rgba(var(--oriel-accent),.28);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#fmLine{position:relative;margin-top:14px;padding-left:20px;display:flex;flex-direction:column;gap:12px}
#fmLine::before{content:"";position:absolute;left:4px;top:4px;bottom:4px;width:2px;background:rgba(var(--oriel-ink),.2)}
#fmLine .it{position:relative;font-size:15px;min-width:0}
#fmLine .it b{display:block;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fmLine .it small{display:block;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fmLine .it .d{position:absolute;left:-20px;top:5px}
#fmLine .it.past{opacity:.58}
#fmNow{position:relative;height:2px;margin:2px 0 2px -20px;border-radius:1px}
#fmNow::before{content:"";position:absolute;left:0;top:-3px;width:8px;height:8px;border-radius:4px;background:inherit}
#fmNow span{position:absolute;right:0;top:-10px;font-size:12px;font-weight:500;padding:0 6px;border-radius:8px;color:rgb(var(--oriel-ink));background:rgb(var(--oriel-raised,var(--oriel-glass)));box-shadow:inset 0 0 0 1.5px currentColor}
#fmBins{flex:none;height:236px}
#fmBinArt{display:flex;gap:16px;align-items:flex-end;justify-content:center;flex:1;min-height:0;padding-top:6px;flex-wrap:wrap}
#fmBinArt .bin{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:13px;text-align:center;min-width:0;cursor:pointer}
#fmBinArt .bin svg{display:block;transition:transform .2s}
#fmBinArt .bin.due svg{transform:translateY(-8px)}
#fmBinArt .bin .nm{display:flex;align-items:center;gap:4px;white-space:nowrap}
#fmBinArt .bin .nm .ic{width:14px;height:14px}
#fmBinArt .bin .dy{font-size:18px;white-space:nowrap}
#fmBinArt.m{gap:10px} #fmBinArt.m .bin .dy{font-size:15px} #fmBinArt.m .bin{font-size:12px}
#fmBinArt.s{gap:4px 6px;align-content:flex-end;padding-top:0} #fmBinArt.s .bin{flex:0 0 calc((100% - 30px) / 6);font-size:11px;gap:2px} #fmBinArt.s .bin .nm,#fmBinArt.s .bin .dy{max-width:100%;overflow:hidden;text-overflow:ellipsis} #fmBinArt.s .bin .dy{font-size:13px} #fmBinArt.s .bn{flex:1 1 0;min-width:0;padding:4px 8px;font-size:11px} #fmBinArt.s .bn span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fmBinArt .bn{border-radius:14px;padding:6px 10px;font-size:12px;display:flex;flex-direction:column;cursor:pointer}
#fmBinPill.due{color:#2a1704;font-weight:500}
#fmComing{flex:1 1 auto}
#fmComing .day .cap{font-size:12px;text-transform:uppercase;margin:10px 0 2px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#fmComing .ev{display:flex;align-items:center;gap:10px;min-height:44px;border-top:1px solid rgba(var(--oriel-ink),.14);font-size:15px}
#fmComing .ev .bar{width:4px;align-self:stretch;margin:9px 0;border-radius:2px;flex:none}
#fmComing .ev .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fmComing .ev .r{white-space:nowrap;font-variant-numeric:tabular-nums}
#fmCalNote{font-size:12px;margin-top:6px}
#fmShop{flex:1 1 auto}
#fmLists{flex:none;height:236px}
#fmLists .lb{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
#fmLists .lb.hide{display:none}
#fmLists.tabs .lb .hd{display:none}
#fmTabs{display:flex;gap:6px;background:rgba(var(--oriel-glass),.3);border-radius:22px;padding:4px;flex:none;margin-bottom:4px}
#fmTabs.hide{display:none}
#fmTabs button{flex:1;min-height:44px;border:0;border-radius:18px;background:none;color:rgb(var(--oriel-ink));font-size:14px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#fmTabs button[aria-selected=true]{background:rgba(var(--oriel-glass),.85)}
#fmRemBody .nvRr{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:44px;padding:0;border-top:1px solid rgba(var(--oriel-ink),.14);border-bottom:0;font-size:14px}
#fmRemBody .nvRr small{font-size:14px;color:rgb(var(--oriel-ink));white-space:nowrap}
#fmRemBody .nvRr span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;
const HTML = () => `<div class="pgc" id="fmWrap"><div class="cols">
  <div class="col" id="fmC1"><section id="fmToday" class="card glass"><div class="hd"><span class="wd soft" id="fmWd"></span><div id="fmKey"></div></div>
      <div id="fmDate"><span class="dn"></span><span class="mo"></span></div><span id="fmCount" class="hide"></span>
      <div class="fit"><div id="fmLine"></div></div><div class="more soft hide" id="fmLineMore"></div></section>
    <section id="fmBins" class="card glass"><div class="hd"><h3>${esc(S.bins)}</h3><span class="pill hide" id="fmBinPill"></span></div><div id="fmBinArt"></div></section></div>
  <div class="col" id="fmC2"><section id="fmComing" class="card glass"><div class="hd"><h3>${esc(S.coming_up)}</h3><span class="pill">${esc(S.coming_up_7)}</span></div><div class="sm soft hide" id="fmCalNote"></div><div class="fit" id="fmComingBody"></div><div class="more soft hide" id="fmComingMore"></div></section></div>
  <div class="col" id="fmC3"><section id="fmShop" class="card glass"></section>
    <section id="fmLists" class="card glass"><div id="fmTabs" role="tablist" class="hide"><button type="button" role="tab" id="fmTabTodo" aria-controls="fmTodoBody"></button><button type="button" role="tab" id="fmTabRem" aria-controls="fmRemBody"></button></div>
      <div class="lb" id="fmTodoBody" role="tabpanel"></div>
      <div class="lb" id="fmRemBody" role="tabpanel"><div class="hd"><h3>${esc(S.reminders)}</h3><span class="pill">${esc(S.from_nova)}</span></div><div class="fit" id="fmRemList"></div><div class="more soft hide" id="fmRemMore"></div></div></section></div>
</div></div>`;
const fetchCal = (self, id, a, b) => self._h.callApi('GET', 'calendars/' + id + '?start=' + encodeURIComponent(a.toISOString()) + '&end=' + encodeURIComponent(b.toISOString()));
const FamilyExt = {
  /* ---------- Coming up (a card on Home, under the room panel; uses the calendars set for this page) ---------- */
  /* The calendars' events are fetched once into one store, shared by the Coming up card and the idle clock (the store exists
     whenever calendars are set, even with the card switched off). */
  _calStore() {
    if (this._cs) return this._cs;
    const cals = (this._c.family.calendars || []).filter((c) => c && isEnt(c.entity)).slice(0, 8);
    return cals.length ? (this._cs = { cals, t: 0, key: '', data: null, err: false, busy: false }) : null;
  },
  _calStale() { const cs = this._cs; return !!cs && !cs.busy && (Date.now() - cs.t > CU_MS || cs.key !== new Date().toDateString()); },
  /* upcoming events, soonest first (today's first, timed before all-day), finished ones left out; d = days from today */
  _calItems(now) {
    const cs = this._cs, base = day0(now), items = [];
    ((cs && cs.data) || []).forEach((list) => list.forEach((e) => {
      const [s, en] = spanOf(e, base);
      if (en < 0 || s > CU_LOOK) return;
      if (!e.allDay && (e.end > e.start ? e.end <= now : e.start < now)) return; /* finished */
      items.push({ e, d: Math.max(s, 0) });
    }));
    items.sort((x, y) => x.d - y.d || (x.e.allDay - y.e.allDay) || x.e.start - y.e.start || x.e.title.localeCompare(y.e.title));
    return items;
  },
  _cuInit() {
    const home = this.$('pgHome'), cs = this._calStore();
    if (!home || !cs || this._c.home.calendar === false) return;
    const el = document.createElement('div'); el.id = 'cu'; el.className = 'abs glass mid hide';
    el.innerHTML = `<div class="h"><b>${esc(S.coming_up)}</b><span class="pill"></span></div><div class="rows"></div>`;
    el.setAttribute('aria-label', S.coming_up + ' · ' + S.page_family);
    this.tap(el, () => this._setPage('family'));
    home.appendChild(el);
    this._cu = Object.assign(cs, { el, fitT: 0, fitted: false, sig: undefined });
  },
  _cuStop() { const cu = this._cu; this._cs = null; if (!cu) return; cu.el.remove(); this._cu = null; const r = this.$('room'); if (r) r.style.maxHeight = ''; },
  async _calFetch() {
    const cu = this._calStore(); if (!cu || cu.busy || !this._h) return; cu.busy = true;
    const base = day0(new Date()), end = new Date(base.getTime() + (CU_LOOK + 1) * DAY);
    const res = await Promise.all(cu.cals.map(async (c) => { try { const r = await fetchCal(this, c.entity, base, end); return Array.isArray(r) ? r : []; } catch (e) { return null; } }));
    if (this._cs !== cu) return;
    if (res.some((r) => r !== null)) cu.data = res.map((r, i) => (r || []).map(parseEvent).filter(Boolean).map((e) => Object.assign(e, { ci: i })));
    cu.err = !cu.data; cu.t = Date.now(); cu.key = base.toDateString(); cu.busy = false;
    this._cuUpdate();
  },
  /* the calendar's colour: the colour-blind-safe pair, then the theme's green and ink; the title says which calendar it is.
     onDark: the idle clock's fixed colours (theme tokens would vanish on its dark page). */
  _cuColour(i, onDark) {
    if (onDark) return IDLE.bars[i % 4];
    const pair = LINE[this._dark ? 'dark' : this._classic ? 'classic' : 'light'];
    return [pair[0], 'rgb(var(--oriel-accent-strong))', 'rgba(var(--oriel-ink),.85)', pair[1]][i % 4];
  },
  _cuRender() {
    const cu = this._cu; if (!cu) return;
    const now = new Date(), base = day0(now), rows = cu.el.querySelector('.rows'), fmt = (d, o) => { try { return d.toLocaleDateString(this.lang(), o); } catch (e) { return ''; } };
    const pill = cu.el.querySelector('.pill'); pill.textContent = fmt(now, { weekday: 'short', day: 'numeric', month: 'short' }); pill.classList.toggle('hide', !!this._c.general.clock); /* the header has the date */
    const items = this._calItems(now);
    const list = items.filter((x) => x.d < CU_LIST).slice(0, 3), sig = JSON.stringify([list.map((x) => [x.e.title, x.d, +x.e.start, x.e.allDay, x.e.ci]), items.length && items[0].d, cu.err, this.lang(), !!this._dark, !!this._classic]) + now.toDateString();
    if (cu.sig === sig) return; cu.sig = sig; cu.fitted = false;
    rows.innerHTML = '';
    if (!list.length) {
      const nx = items[0], n = document.createElement('div'); n.className = 'none';
      n.textContent = cu.err ? S.calendar_unavailable : S.nothing_coming_up;
      if (nx && !cu.err) { const sp = document.createElement('span'); sp.textContent = t('next_event', { d: fmt(new Date(base.getTime() + nx.d * DAY + 7200000), { weekday: 'short', day: 'numeric', month: 'short' }) }); n.appendChild(sp); }
      rows.appendChild(n); return;
    }
    list.forEach(({ e, d }) => {
      const r = document.createElement('div'); r.className = 'cr';
      r.innerHTML = '<i class="bar"></i><div class="tx"><b></b><span></span></div><span class="tm"></span>';
      r.querySelector('.bar').style.background = this._cuColour(e.ci);
      r.querySelector('b').textContent = e.title; r.title = e.title;
      const day = new Date(base.getTime() + d * DAY + 7200000);
      r.querySelector('.tx span').textContent = d === 0 ? S.today : d === 1 ? S.tomorrow_cap : fmt(day, d < 7 ? { weekday: 'short' } : { weekday: 'short', day: 'numeric', month: 'short' });
      r.querySelector('.tm').textContent = e.allDay ? S.all_day : pad(e.start.getHours()) + ':' + pad(e.start.getMinutes());
      rows.appendChild(r);
    });
  },
  /* The card is as tall as its rows. It takes the space under the room panel: rows that do not fit are left out
     (none at all: the card hides) and the room panel is held above it. Needs Home on screen to measure. */
  _cuFit() {
    const cu = this._cu, room = this.$('room'); if (!cu || this._page !== 'home' || !cu.sig) return;
    cu.el.classList.remove('hide'); room.style.maxHeight = '';
    if (this._phone) { cu.el.querySelectorAll('.cr, .none').forEach((r) => r.classList.remove('hide')); cu.fitted = true; return; } /* phone: one column that scrolls, every row shows */
    const rows = [...cu.el.querySelectorAll('.cr, .none')]; rows.forEach((r) => r.classList.remove('hide'));
    const used = room.classList.contains('hide') ? 0 : room.scrollHeight + CU_GAP, avail = CU_COL - used;
    const hs = rows.map((r) => r.offsetHeight), chrome = cu.el.offsetHeight - hs.reduce((x, y) => x + y, 0);
    let n = rows.length, h = chrome + hs.reduce((x, y) => x + y, 0);
    while (n > 0 && h > avail) { n--; rows[n].classList.add('hide'); h -= hs[n]; }
    cu.el.classList.toggle('hide', n === 0);
    if (!room.classList.contains('hide')) room.style.maxHeight = (n === 0 ? CU_COL : CU_COL - cu.el.offsetHeight - CU_GAP) + 'px';
    cu.fitted = true;
  },
  _cuUpdate() {
    const cu = this._cu; if (!cu || !this._h) return;
    if (this._calStale()) this._calFetch();
    if (cu.data || cu.err) { this._cuRender(); }
    if (this._page === 'home' && (!cu.fitted || Date.now() - cu.fitT > 1500)) { cu.fitT = Date.now(); this._cuFit(); }
  },
  _fmInit() {
    this.addCss('cards', CARDS_CSS);
    const pg = document.createElement('div'); pg.id = 'pgFamily'; pg.innerHTML = HTML();
    const $ = (id) => pg.querySelector('#' + id), F = this._c.family;
    const fm = this._fm = { pg, $, cal: { t: 0, key: '' }, bs: { t: 0, key: '' }, sig: {}, views: [], fits: [], tab: 'todo' };
    fm.shop = isEnt(F.shopping) ? F.shopping : ''; fm.todo = isEnt(F.todo) ? F.todo : '';
    fm.cals = (F.calendars || []).filter((c) => c && isEnt(c.entity)).slice(0, 8);
    fm.bins = (F.bins || []).filter((b) => b && isEnt(b.entity));
    fm.rem = this._c.nova.enabled === true && F.reminders !== false && isEnt(this._c.nova.entities.reminders);
    $('fmShop').classList.toggle('hide', !fm.shop); $('fmToday').classList.toggle('hide', !fm.cals.length); $('fmComing').classList.toggle('hide', !fm.cals.length);
    $('fmBins').classList.toggle('hide', !fm.bins.length); $('fmLists').classList.toggle('hide', !fm.todo && !fm.rem);
    const both = !!(fm.todo && fm.rem);
    $('fmLists').classList.toggle('tabs', both); $('fmTabs').classList.toggle('hide', !both);
    $('fmTodoBody').classList.toggle('hide', !fm.todo); $('fmRemBody').classList.toggle('hide', !fm.rem || both);
    if (both) [['fmTabTodo', 'todo'], ['fmTabRem', 'rem']].forEach(([id, k]) => $(id).addEventListener('click', () => { fm.tab = k; this._fmTabs(); this._fmFit(); }));
    if (fm.shop) this._fmTodoCard($('fmShop'), fm.shop, S.shopping_list, true);
    if (fm.todo) this._fmTodoCard($('fmTodoBody'), fm.todo, S.todo_list, false);
    this._fmTabs();
    fm.tick = setInterval(() => { if (this._fm === fm && this._h) this._updateFamily(); }, 15000); /* the countdown, the now line and the day move without a state update from HA */
    layoutCols(pg, WEIGHTS);
    this._cuInit();
    return pg;
  },
  _fmStop() {
    this._cuStop();
    const fm = this._fm; if (!fm) return;
    clearInterval(fm.tick);
    fm.views.forEach(([id, fn]) => { if (this._td && this._td[id]) this._td[id].views.delete(fn); });
    this._fm = null;
  },
  /* the To do / Reminders tabs (only when both are set up) */
  _fmTabs() {
    const fm = this._fm; if (!fm || !fm.todo || !fm.rem) return;
    const $ = fm.$, todo = fm.tab === 'todo', left = ((this._todo(fm.todo).items) || []).filter((i) => i.status !== 'completed').length;
    $('fmTabTodo').textContent = t('fm_tab_todo', { n: left }); $('fmTabRem').textContent = t('fm_tab_rem', { n: this._nvRemList().length });
    $('fmTabTodo').setAttribute('aria-selected', String(todo)); $('fmTabRem').setAttribute('aria-selected', String(!todo));
    $('fmTabTodo').tabIndex = todo ? 0 : -1; $('fmTabRem').tabIndex = todo ? -1 : 0;
    $('fmTodoBody').classList.toggle('hide', !todo); $('fmRemBody').classList.toggle('hide', todo);
  },
  /* re-measure every list that trims itself (only meaningful while the page is showing) */
  _fmFit() { const fm = this._fm; if (!fm || this._page !== 'family') return; fm.fits.forEach((f) => { try { f(); } catch (e) { console.warn('[oriel] family fit', e); } }); },
  /* one list card. The shopping card also has the add box and "Clear done"; the to-do card only ticks. */
  _fmTodoCard(card, id, title, full) {
    card.innerHTML = `<div class="hd"><h3></h3><span class="pill"></span></div>${full ? `<form class="add" autocomplete="off"><input placeholder="${esc(S.add_item)}" aria-label="${esc(S.add_item)}" enterkeyhint="done"><button type="submit" class="sb" aria-label="${esc(S.add)}">${icon('plus')}</button></form>` : ''}<div class="fit"><ul class="fmList"></ul></div><div class="more soft"><span class="mn"></span><span class="sep"> · </span><button type="button" class="lnk">${esc(S.clear_done)}</button></div>`;
    card.querySelector('h3').textContent = title;
    const pill = card.querySelector('.pill'), box = card.querySelector('.fit'), ul = card.querySelector('ul'), foot = card.querySelector('.more'), mn = card.querySelector('.mn'), sep = card.querySelector('.sep'), clr = card.querySelector('.lnk');
    const empty = full ? S.nothing_on_list : S.nothing_to_do;
    let hidden = 0;
    const fit = () => {
      if (this._page !== 'family' || card.closest('.hide')) return; /* a hidden page or tab has no height to measure */
      const rows = [...ul.children].filter((r) => r.tagName === 'LI');
      mn.textContent = t('more_n', { n: 99 }); foot.classList.remove('hide'); sep.classList.remove('hide'); mn.classList.remove('hide');
      hidden = this._phone ? capRows(rows, Infinity) : fitRows(box, rows); /* phone: every item, the page scrolls */
      mn.textContent = hidden ? t('more_n', { n: hidden }) : ''; mn.classList.toggle('hide', !hidden); sep.classList.toggle('hide', !hidden || !full);
      clr.classList.toggle('hide', !full); foot.classList.toggle('hide', !hidden && !full);
    };
    const view = () => {
      const left = this._todoRows(ul, id, empty);
      pill.textContent = left ? t(left === 1 ? 'items_one' : 'items_many', { n: left }) : '';
      pill.classList.toggle('hide', !left);
      clr.disabled = !(this._todo(id).items || []).some((i) => i.status === 'completed');
      this._fmTabs(); fit();
    };
    if (full) {
      const inp = card.querySelector('input');
      card.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const tx = inp.value.trim(); if (tx) { inp.value = ''; this._todoAdd(id, tx); } });
      clr.addEventListener('click', () => this._todoClear(id));
    }
    this._todo(id).views.add(view); this._fm.views.push([id, view]); this._fm.fits.push(fit);
    view();
  },

  /* ---------- calendars: today and the next seven days, fetched together ---------- */
  async _fmFetchCalendar() {
    const fm = this._fm; if (!fm || fm.cal.busy || !this._h) return; fm.cal.busy = true;
    const base = day0(new Date()), end = new Date(base.getTime() + 8 * DAY + 3600000);
    const res = await Promise.all(fm.cals.map(async (c) => { try { const r = await fetchCal(this, c.entity, base, end); return Array.isArray(r) ? r : []; } catch (e) { return null; } }));
    fm.cal.events = res.flatMap((r, i) => (r || []).map(parseEvent).filter(Boolean).map((e) => Object.assign(e, { ci: i, cal: fm.cals[i].name || this.name(fm.cals[i].entity) })));
    fm.cal.failed = failedCalendars(res, fm.cals.map((c) => c.name || this.name(c.entity)));
    fm.cal.t = Date.now(); fm.cal.key = base.toDateString(); fm.cal.busy = false; fm.cal.data = true;
    if (this._fm === fm) { fm.sig.today = fm.sig.coming = null; this._fmRenderToday(); this._fmRenderComing(); }
  },
  _fmFmt(d, o) { try { return d.toLocaleDateString(this.lang(), o); } catch (e) { return ''; } },
  _fmTime(d) { try { return d.toLocaleTimeString(this.lang(), { hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); } },
  /* the Today card: date, key, countdown, the timeline and the now line. Redrawn when the minute or the events change. */
  _fmRenderToday() {
    const fm = this._fm; if (!fm || !fm.cals.length) return;
    const now = new Date(), $ = fm.$, evs = fm.cal.events || [];
    const sig = JSON.stringify([now.getHours(), now.getMinutes(), now.toDateString(), fm.cal.t, this.lang(), !!this._dark, !!this._classic, !!this._phone]);
    if (fm.sig.today !== sig) {
      fm.sig.today = sig;
      $('fmWd').textContent = this._fmFmt(now, { weekday: 'long' });
      $('fmDate').firstChild.textContent = String(now.getDate()); $('fmDate').lastChild.textContent = this._fmFmt(now, { month: 'long' });
      const key = $('fmKey'); key.innerHTML = ''; key.classList.toggle('hide', fm.cals.length < 2);
      if (fm.cals.length > 1) fm.cals.forEach((c, i) => { const k = document.createElement('span'); k.className = 'k'; k.innerHTML = '<i></i><span></span>'; k.firstChild.style.background = this._cuColour(i); k.lastChild.textContent = c.name || this.name(c.entity); key.appendChild(k); });
      const cd = fm.cal.data ? countdown(evs, now) : null, cnt = $('fmCount');
      cnt.classList.toggle('hide', !cd); cnt.textContent = cd ? t('fm_countdown', { title: cd.title, in: inWords(cd.mins) }) : '';
      const line = $('fmLine'); line.innerHTML = '';
      if (fm.cal.failed && fm.cal.failed.all) line.innerHTML = `<div class="empty">${esc(S.calendar_unavailable)}</div>`;
      else if (fm.cal.data) {
        const { items, nowAt } = todayTimeline(evs, now);
        const nowEl = () => { const n = document.createElement('div'); n.id = 'fmNow'; n.style.background = LINE[this._dark ? 'dark' : this._classic ? 'classic' : 'light'][1]; n.innerHTML = '<span></span>'; n.firstChild.textContent = this._fmTime(now); return n; };
        items.forEach(({ e, past }, i) => {
          if (i === nowAt) line.appendChild(nowEl());
          const it = document.createElement('div'); it.className = 'it' + (past ? ' past' : ''); it.dataset.ev = '1';
          it.innerHTML = '<i class="d"></i><b></b><small></small>'; it.firstChild.style.background = this._cuColour(e.ci);
          it.querySelector('b').textContent = e.title; it.querySelector('small').textContent = (e.allDay ? S.all_day : this._fmTime(e.start)) + (e.cal ? ' · ' + e.cal : '');
          line.appendChild(it);
        });
        if (nowAt >= items.length && items.length) line.appendChild(nowEl());
        if (!items.length) line.innerHTML = `<div class="empty">${esc(S.nothing_planned)}</div>`;
      }
    }
    this._fmFitToday();
  },
  _fmFitToday() {
    const fm = this._fm; if (!fm || this._page !== 'family') return;
    const box = fm.$('fmLine').parentNode, more = fm.$('fmLineMore'), rows = [...fm.$('fmLine').querySelectorAll('[data-ev]')];
    more.textContent = t('more_n', { n: 99 }); more.classList.remove('hide');
    let hidden = 0;
    if (this._phone) capRows(rows, Infinity);
    else { /* finished events go first (oldest first), then rows from the end, so what is still to come stays */
      rows.forEach((r) => r.classList.remove('hide'));
      const order = rows.filter((r) => r.classList.contains('past')).concat(rows.filter((r) => !r.classList.contains('past')).reverse());
      for (const r of order) { if (box.scrollHeight <= box.clientHeight + 1) break; r.classList.add('hide'); hidden++; }
    }
    more.textContent = t('more_n', { n: hidden }); more.classList.toggle('hide', !hidden);
  },
  /* Coming up: the next seven days, grouped by day; days with nothing are left out */
  _fmRenderComing() {
    const fm = this._fm; if (!fm || !fm.cal.data) return;
    const now = new Date(), body = fm.$('fmComingBody'), note = fm.$('fmCalNote'), f = fm.cal.failed || { all: false, names: [] };
    const sig = JSON.stringify([now.toDateString(), fm.cal.t, this.lang(), !!this._dark, !!this._classic, !!this._phone]);
    if (fm.sig.coming !== sig) {
      fm.sig.coming = sig; body.innerHTML = '';
      note.classList.toggle('hide', f.all || !f.names.length); note.textContent = f.names.length && !f.all ? t('fm_cal_failed', { n: f.names.join(', ') }) : '';
      if (f.all) body.innerHTML = `<div class="empty">${esc(S.calendar_unavailable)}</div>`;
      else {
        const days = comingDays(fm.cal.events || [], now, 7);
        if (!days.length) body.innerHTML = `<div class="empty">${esc(S.nothing_planned)}</div>`;
        days.forEach(({ d, date, ev }) => {
          const sec = document.createElement('div'); sec.className = 'day';
          const label = this._fmFmt(date, { weekday: 'short', day: 'numeric' });
          sec.innerHTML = '<div class="cap"></div>'; sec.firstChild.textContent = d === 1 ? S.tomorrow_cap + ' · ' + label : label;
          ev.forEach(({ e }) => {
            const row = document.createElement('div'); row.className = 'ev'; row.dataset.ev = '1';
            row.innerHTML = '<i class="bar"></i><span class="t"></span><span class="r"></span>'; row.firstChild.style.background = this._cuColour(e.ci);
            row.querySelector('.t').textContent = e.title; row.querySelector('.r').textContent = e.allDay ? S.all_day : this._fmTime(e.start);
            if (e.cal) row.setAttribute('aria-label', e.title + ', ' + row.querySelector('.r').textContent + ', ' + e.cal);
            sec.appendChild(row);
          });
          body.appendChild(sec);
        });
      }
    }
    this._fmFitComing();
  },
  /* leave out the events that do not fit, and any day left with none, then say how many */
  _fmFitComing() {
    const fm = this._fm; if (!fm || this._page !== 'family') return;
    const body = fm.$('fmComingBody'), more = fm.$('fmComingMore'), secs = [...body.querySelectorAll('.day')], rows = [...body.querySelectorAll('[data-ev]')];
    secs.forEach((s) => s.classList.remove('hide')); more.textContent = t('more_n', { n: 99 }); more.classList.remove('hide');
    const hidden = this._phone ? capRows(rows, fm.calOpen ? Infinity : PHONE_EVENTS) : fitRows(body, rows);
    secs.forEach((s) => { const evs = [...s.querySelectorAll('[data-ev]')]; if (evs.length && evs.every((r) => r.classList.contains('hide'))) s.classList.add('hide'); });
    if (this._phone && (hidden || fm.calOpen)) { /* "+N more" opens the rest; "Show less" closes it again */
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.textContent = fm.calOpen ? S.show_less : t('more_n', { n: hidden }); b.setAttribute('aria-expanded', fm.calOpen ? 'true' : 'false');
      b.addEventListener('click', () => { fm.calOpen = !fm.calOpen; this._fmFitComing(); });
      more.textContent = ''; more.appendChild(b); more.classList.remove('hide');
    } else { more.textContent = t('more_n', { n: hidden }); more.classList.toggle('hide', !hidden); }
  },

  /* ---------- bins ---------- */
  async _fmFetchBins() {
    const fm = this._fm; if (!fm || fm.bs.busy || !this._h) return; fm.bs.busy = true;
    const base = day0(new Date()), end = new Date(base.getTime() + 28 * DAY);
    const res = await Promise.all(fm.bins.map(async (b) => { try { const r = await fetchCal(this, b.entity, base, end); return Array.isArray(r) ? r : []; } catch (e) { return null; } }));
    fm.bs.next = res.map((r) => {
      if (!r) return null;
      const days = r.map(parseEvent).filter(Boolean).map((e) => Math.max(0, spanOf(e, base)[0])).sort((a, b) => a - b);
      return days.length ? days[0] : -1;
    });
    fm.bs.base = base; fm.bs.t = Date.now(); fm.bs.key = base.toDateString(); fm.bs.busy = false;
    if (this._fm === fm) this._fmRenderBins();
  },
  _fmBinColour(b) {
    const c = String(b.colour || '').trim().toLowerCase(), l = String(b.label).toLowerCase(), guess = /black/.test(l) ? 'black' : /brown/.test(l) ? 'brown' : /green/.test(l) ? 'green' : '';
    return BIN[c] || (isHex(c) ? c : BIN[guess] || '');
  },
  /* the bins drawn, soonest first; the ones out today or tonight lifted with a bell; past six, small tiles */
  _fmRenderBins() {
    const fm = this._fm; if (!fm || !fm.bs.next) return;
    const sig = JSON.stringify([fm.bs.next, fm.bs.key, this.lang(), !!this._dark]); if (fm.sig.bins === sig) return; fm.sig.bins = sig;
    const box = fm.$('fmBinArt'); box.innerHTML = '';
    const at = (i) => { const d = fm.bs.next[i]; return d == null || d < 0 ? Infinity : d; };
    const order = fm.bins.map((b, i) => i).sort((x, y) => at(x) - at(y) || x - y);
    const labels = fm.bins.map((b) => b.label || this.name(b.entity)), due = binDue(fm.bs.next), dueSet = new Set(due.today.concat(due.tomorrow));
    const pill = fm.$('fmBinPill'), ptxt = binPill(due, labels);
    pill.textContent = ptxt; pill.classList.toggle('hide', !ptxt); pill.classList.toggle('due', !!ptxt);
    pill.style.background = ptxt ? (this._dark ? SEC.dark : SEC.light).amber : ''; /* amber, as open doors on Security and the Living room */
    const { size, drawn } = binSize(fm.bins.length); box.className = size;
    const W = { l: 64, m: 44, s: 36 }[size];
    order.forEach((i, k) => {
      const b = fm.bins[i], d = fm.bs.next[i], col = this._fmBinColour(b), label = labels[i];
      let txt = d == null ? '–' : d < 0 ? S.bin_none : d === 0 ? S.bin_today : d === 1 ? S.bin_tomorrow : '';
      if (d >= 2) txt = this._fmFmt(new Date(fm.bs.base.getTime() + d * DAY + 7200000), { weekday: 'short', day: 'numeric' }) || txt;
      const el = document.createElement('div');
      if (k < drawn) {
        el.className = 'bin' + (dueSet.has(i) ? ' due' : '');
        el.innerHTML = binSvg({ colour: col, w: dueSet.has(i) ? W + 10 : W, dark: !!this._dark }) + `<span class="nm">${dueSet.has(i) ? icon('bell') : ''}<span></span></span><span class="dy"></span>`;
      } else {
        el.className = 'bn'; el.style.background = col || 'rgba(var(--oriel-ink),.12)';
        const dark = col && isHex(col) ? lum(hex(col)) < 0.5 : false; el.style.color = dark ? 'rgb(var(--oriel-on-dark))' : 'rgb(var(--oriel-ink))';
        el.innerHTML = '<span class="nm"><span></span></span><span class="dy"></span>';
      }
      el.querySelector('.nm span:last-child').textContent = label; el.querySelector('.dy').textContent = txt;
      el.setAttribute('role', 'button'); el.setAttribute('aria-label', label + ': ' + txt);
      this.tap(el, () => this.moreInfo(b.entity)); box.appendChild(el);
    });
  },

  /* "Today 20:00", "Tomorrow 09:00", "Thu 18:30" */
  _fmWhen(v) {
    const d = new Date(v); if (!v || isNaN(d)) return '';
    const base = day0(new Date()), i = dayIdx(d, base), tm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (i === 0) return t('bin_today') + ' ' + tm; if (i === 1) return S.bin_tomorrow + ' ' + tm;
    let wd = ''; try { wd = d.toLocaleDateString(this.lang(), i > 1 && i < 7 ? { weekday: 'short' } : { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { wd = ''; }
    return wd + ' ' + tm;
  },
  _fmRenderReminders() {
    const fm = this._fm; if (!fm || !fm.rem) return;
    const list = this._nvRemList(), sig = JSON.stringify(list) + this.lang();
    if (fm.sig.rem !== sig) { fm.sig.rem = sig; this._nvRemRows(fm.$('fmRemList'), list, S.nothing_due, (v) => this._fmWhen(v)); this._fmTabs(); }
    if (this._page !== 'family' || fm.$('fmRemBody').classList.contains('hide')) return;
    const body = fm.$('fmRemList'), more = fm.$('fmRemMore'); more.textContent = t('more_n', { n: 99 }); more.classList.remove('hide');
    const rr = [...body.querySelectorAll('.nvRr')], hidden = this._phone ? capRows(rr, Infinity) : fitRows(body, rr);
    more.textContent = t('more_n', { n: hidden }); more.classList.toggle('hide', !hidden);
  },

  _updateFamily() {
    const fm = this._fm; if (!fm || !this._h) return;
    const now = Date.now(), key = new Date().toDateString();
    if (!fm.loaded) { fm.loaded = true; if (fm.shop) this._todoLoad(fm.shop); if (fm.todo) this._todoLoad(fm.todo); }
    if (fm.shop) this._todoWatch(fm.shop); if (fm.todo) this._todoWatch(fm.todo);
    if (fm.cals.length && (now - fm.cal.t > CAL_MS || fm.cal.key !== key)) this._fmFetchCalendar();
    if (fm.bins.length && (now - fm.bs.t > CAL_MS || fm.bs.key !== key)) this._fmFetchBins();
    this._fmRenderToday(); this._fmRenderComing(); this._fmRenderReminders(); this._fmFit();
  },
};

registerPage({
  key: 'family', icon: 'family',
  label() { return S.page_family; },
  css: CSS,
  enabled(c) { return hasEntities(c.family); },
  init() { return this._fmInit(); },
  update() { this._updateFamily(); },
  always() { this._cuUpdate(); },
  stop() { this._fmStop(); },
  methods: FamilyExt,
});
