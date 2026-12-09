/* Climate page: a weather band on top (now, the next 12 hours, 5 days), a round dial per thermostat (drag the knob or
   tap − and +, with its own last 12 hours under it), and the rooms (humidity, trend, coldest and warmest, a window alert).
   Every part is optional. Forecasts come from weather.get_forecasts (websocket call_service with a response), cached.
   History: one request WITH attributes for the thermostats and the weather entity (current_temperature, hvac_action and
   the outside temperature are attributes), and one minimal request for the room sensors (the trend arrows). */
import { registerPage } from '../core.js';
import { S, t, HVAC, WX } from '../strings.js';
import { hasEntities } from '../config.js';
import { isEnt, bad, cap, esc, pad, icon } from '../util.js';
import { CARDS_CSS } from './cards.js';
import { CLIMATE, ENERGY } from '../theme/fixed.js';
import { dialRange, valueToAngle, angleToValue, statusOf, nextChange, soonest, trendOf, extremes, average, windowAlert, hourScale, heatingHours, attrHourly } from './climate-data.js';
import { dialSvg, wxIcon, sparkSvg } from './climate-art.js';

const FORECAST_MS = 30 * 60000, HISTORY_MS = 5 * 60000, RETRY_MS = 5 * 60000, MAX_DIALS = 4;
const CSS = `
#clGrid{position:absolute;left:120px;top:96px;width:1136px;height:680px;display:grid;gap:18px;grid-template-columns:minmax(0,1fr) 340px;grid-template-rows:196px minmax(0,1fr)}
#clGrid.nowx{grid-template-rows:minmax(0,1fr)} #clGrid.nowx #clTh,#clGrid.nowx #clRooms{grid-row:1}
#clGrid.noth #clRooms,#clGrid.norooms #clTh{grid-column:1/3}
#clWx{grid-column:1/3;grid-row:1;flex-direction:row;gap:22px;padding:18px 22px;align-items:stretch}
#clWx .bnow{width:220px;flex:none;display:flex;flex-direction:column;min-width:0}
#clWx .cnow{display:flex;align-items:center;gap:14px;margin:10px 0 6px}
#clWx .cnow .wx{width:52px;height:52px;flex:none}
#clWxT{font-size:56px;font-weight:200;line-height:1;font-variant-numeric:tabular-nums}
#clWx .dr .soft{color:rgba(var(--oriel-ink),max(.8,var(--oriel-soft,.62)))} /* the daily lows: clear of 4.5:1 on every renderer */
#clWx .ln2{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#clHrs{flex:1;min-width:0;border-radius:18px;background:rgba(var(--oriel-glass),.25);padding:8px 12px;display:flex;flex-direction:column}
#clHrs .cap,#clTh .cap2{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:rgba(var(--oriel-ink),.78)} /* stronger than soft: these sit on an inner tile */
#clHrsSvg{flex:1;min-height:0} #clHrsSvg svg{display:block;width:100%;height:100%;overflow:visible}
#clDays{width:290px;flex:none;display:flex;flex-direction:column;justify-content:space-between}
#clDays .dr{display:grid;grid-template-columns:44px 30px minmax(0,1fr) 40px 44px;align-items:center;font-size:14px;min-height:30px;border-top:1px solid rgba(var(--oriel-ink),.1)}
#clDays .dr:first-child{border-top:0} #clDays .dr .wx{width:24px;height:24px} #clDays .dr b{font-weight:500;text-align:right;padding-right:8px;font-variant-numeric:tabular-nums}
#clDays .dr .crain{font-size:12px;text-align:right}
#clTh{grid-column:1;grid-row:2;padding:18px 22px}
#clTh h3{display:flex;align-items:baseline;gap:10px} #clMore{font-size:12px}
#clDials{flex:1;min-height:0;display:grid;gap:14px;margin-top:8px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
#clDials.n1{grid-template-columns:minmax(0,420px);justify-content:center}
#clDials.n4{grid-template-rows:minmax(0,1fr) minmax(0,1fr)}
#clTh .dc{border-radius:22px;background:rgba(var(--oriel-glass),.25);padding:8px 14px 6px;display:flex;flex-direction:column;align-items:center;min-height:0;min-width:0;--dz:206px}
#clDials.n1 .dc{--dz:220px}
#clTh .dname{position:relative;z-index:1;align-self:flex-start;max-width:100%;border:0;background:none;color:inherit;font:inherit;font-size:15px;font-weight:500;padding:0;cursor:pointer;text-align:left}
#clTh .dname span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} /* the ellipsis here, so the button's tap area is not clipped */
#clTh .dname::after{content:"";position:absolute;left:-10px;right:-10px;top:-14px;bottom:-14px}
#clTh .dw{position:relative;width:var(--dz);height:var(--dz);flex:none;margin-top:-6px}
#clTh .dial{position:absolute;inset:0;border-radius:50%;touch-action:pan-y;outline:none}
#clTh .khit{position:absolute;width:max(44px,22%);aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);touch-action:none;cursor:grab;z-index:2} /* only the knob starts a drag; the rest of the dial lets the page scroll */
#clTh .dial[aria-disabled="true"] .khit{display:none}
#clTh .dial:focus-visible{box-shadow:0 0 0 3px rgba(var(--oriel-accent),.8)}
#clTh .dial[aria-disabled="true"]{cursor:default}
#clTh .dial .cart,#clTh .dial .dsv{width:100%;height:100%;display:block}
#clTh .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center;padding-bottom:8%}
#clTh .mid .clbl,#clTh .mid .cnw,#clTh .mid .cst{font-size:12px;line-height:1.25}
#clTh .mid .cnw{font-size:13px}
#clTh .mid .ctgt{font-size:44px;font-weight:200;line-height:1.08;font-variant-numeric:tabular-nums}
#clTh .mid .cst{margin-top:4px;display:flex;align-items:center;gap:4px} #clTh .mid .cst .ic{width:14px;height:14px}
#clTh .ctl2{position:absolute;left:50%;bottom:calc(var(--dz) * .015);transform:translateX(-50%);display:flex;gap:8px}
#clTh .sp2{width:100%;margin-top:2px;min-height:0}
#clTh .sp2 .spk{display:block;width:100%;height:40px}
#clTh .sp2 .cap2{display:flex;justify-content:space-between;gap:6px;text-transform:none;letter-spacing:0;margin-top:2px;white-space:nowrap}
#clTh .sp2 .cap2 span{overflow:hidden;text-overflow:ellipsis}
#clTh .sp2 .empty{padding:6px 0;text-align:center}
#clDials.n4 .dc{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr);column-gap:12px;align-items:center;--dz:136px;padding:8px 12px}
#clDials.n4 .dw{display:contents}
#clDials.n4 .dial{position:relative;width:var(--dz);height:var(--dz);grid-column:1;grid-row:1/4}
#clDials.n4 .dname{grid-column:2;grid-row:1}
#clDials.n4 .ctl2{position:static;transform:none;grid-column:2;grid-row:2;margin:6px 0}
#clDials.n4 .sp2{grid-column:2;grid-row:3;align-self:end}
#clDials.n4 .mid .ctgt{font-size:28px} #clDials.n4 .mid .clbl{display:none} #clDials.n4 .mid{padding-bottom:0}
#clFoot{display:flex;justify-content:space-between;align-items:center;gap:12px;border-top:1px solid rgba(var(--oriel-ink),.12);padding-top:10px;margin-top:10px;flex:none;min-height:54px}
#clNext{font-size:13px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px}
#clTh .boost{height:44px;border-radius:22px;padding:0 18px;background:transparent;border:1px solid rgba(var(--oriel-ink),.3);color:rgb(var(--oriel-ink));font-size:14px;flex:none;margin-left:auto}
#clTh .boost.on{background:${ENERGY.heatOn};border-color:transparent;color:rgb(var(--oriel-on-dark))}
#clRooms{grid-column:2;grid-row:2;padding:18px 20px}
#clAlert{margin-top:10px;border-radius:16px;padding:8px 12px;display:flex;gap:10px;align-items:center;background:rgb(var(--oriel-bad-bg));color:rgb(var(--oriel-bad-ink));cursor:pointer;flex:none;min-height:44px}
#clAlert .ic{width:20px;height:20px} #clAlert b{display:block;font-weight:500;font-size:13px} #clAlert small{display:block;font-size:12px}
#clRl{flex:1;min-height:0;display:flex;flex-direction:column;margin-top:8px;overflow:hidden}
#clRl .rr{display:grid;grid-template-columns:minmax(0,1fr) auto 58px 16px;gap:6px;align-items:center;font-size:14px;min-height:46px;border-top:1px solid rgba(var(--oriel-ink),.12);flex:none}
#clRl .rr .cnm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#clRl .rr .tag{font-size:12px;font-weight:500;padding:1px 7px;border-radius:9px;margin-left:6px}
#clRl .rr .hm{font-size:12px;display:flex;align-items:center;gap:2px} #clRl .rr .hm .ic{width:13px;height:13px}
#clRl .rr b{font-size:20px;font-weight:300;text-align:right;font-variant-numeric:tabular-nums}
#clRl .rr i{font-style:normal;text-align:center;font-size:14px}
`;
const HTML = () => `<div class="pgc" id="clWrap"><div id="clGrid">
  <section id="clWx" class="card glass">
    <div class="bnow"><div class="hd"><h3>${esc(S.weather_title)}</h3><span class="pill" id="clWxP"></span></div>
      <div class="cnow tap" id="clNow"><span id="clWxI"></span><span id="clWxT">–</span></div>
      <div class="ln2 soft" id="clWxF"></div><div class="ln2 soft" id="clWxL"></div></div>
    <div id="clHrs"><div class="cap soft">${esc(S.next_12_hours)}</div><div id="clHrsSvg" role="img"></div></div>
    <div id="clDays"></div>
  </section>
  <section id="clTh" class="card glass"><div class="hd"><h3>${esc(S.heating_title)}<span class="soft" id="clMore"></span></h3><span class="pill" id="clHp"></span></div>
    <div id="clDials"></div>
    <div id="clFoot"><span class="soft" id="clNext"></span></div></section>
  <section id="clRooms" class="card glass"><div class="hd"><h3>${esc(S.rooms)}</h3><span class="pill" id="clAvg"></span></div>
    <div id="clAlert" class="hide" role="button" tabindex="0">${icon('win')}<div><b></b><small></small></div></div>
    <div id="clRl"></div></section>
</div></div>`;

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const deg1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

const ClimateExt = {
  _clInit() {
    this.addCss('cards', CARDS_CSS);
    const pg = document.createElement('div'); pg.id = 'pgClimate'; pg.innerHTML = HTML();
    const $ = (id) => pg.querySelector('#' + id), c = this._c.climate;
    const cl = this._cl = { pg, $, fc: { daily: { t: 0 }, hourly: { t: 0 } }, hist: { t: 0 }, rh: { t: 0 }, sig: {}, drag: null };
    const all = (c.thermostats || []).filter((x) => x && isEnt(x.entity));
    cl.th = all.slice(0, MAX_DIALS); cl.thAll = all.length;
    cl.range = dialRange(c.dial_min, c.dial_max);
    cl.wx = isEnt(c.weather) ? c.weather : '';
    // rooms: the page's own list, else the temperature sensors of the Home house plan
    const own = (c.rooms || []).filter((r) => r && isEnt(r.temperature));
    const house = []; ((this._c.home.house || {}).floors || []).forEach((f) => (f.rooms || []).forEach((r) => { if (r && isEnt(r.temperature)) house.push(r); }));
    cl.rooms = (own.length ? own : house).map((r) => ({ name: r.name || this.name(r.temperature), entity: r.temperature, hum: isEnt(r.humidity) ? r.humidity : '' }));
    $('clWx').classList.toggle('hide', !cl.wx); $('clTh').classList.toggle('hide', !cl.th.length); $('clRooms').classList.toggle('hide', !cl.rooms.length);
    const g = $('clGrid'); g.classList.toggle('nowx', !cl.wx); g.classList.toggle('noth', !cl.th.length); g.classList.toggle('norooms', !cl.rooms.length);
    if (cl.wx) this.tap($('clNow'), () => this.moreInfo(cl.wx));
    if (cl.thAll > MAX_DIALS) $('clMore').textContent = t('showing_x_of_y', { n: MAX_DIALS, m: cl.thAll });
    // one dial card per thermostat
    const box = $('clDials'); box.className = cl.th.length <= 1 ? 'n1' : cl.th.length === 2 ? 'n2' : 'n4'; cl.dials = [];
    cl.th.forEach((x) => {
      const d = document.createElement('div'); d.className = 'dc'; d.dataset.id = x.entity;
      d.innerHTML = `<button type="button" class="dname"><span></span></button><div class="dw"><div class="dial" role="slider" tabindex="0"><div class="cart"></div>
        <div class="mid"><span class="clbl soft">${esc(S.set_to)}</span><span class="ctgt">–</span><span class="cnw soft"></span><span class="cst"></span></div><div class="khit" aria-hidden="true"></div></div>
        <div class="ctl2"><button type="button" class="sb" aria-label="${esc(S.lower)}">${icon('minus')}</button><button type="button" class="sb" aria-label="${esc(S.raise)}">${icon('plus')}</button></div></div>
        <div class="sp2"></div>`;
      const nm = x.name || this.name(x.entity), dial = d.querySelector('.dial'), [bm, bp] = d.querySelectorAll('.ctl2 button');
      d.querySelector('.dname span').textContent = nm; dial.setAttribute('aria-label', nm);
      this.tap(d.querySelector('.dname'), () => this.moreInfo(x.entity));
      bm.addEventListener('click', () => this._bump(x.entity, -1, x.step)); bp.addEventListener('click', () => this._bump(x.entity, 1, x.step));
      dial.addEventListener('keydown', (e) => {
        const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!dir) return;
        e.preventDefault(); if (dial.getAttribute('aria-disabled') !== 'true') this._bump(x.entity, dir, x.step);
      });
      this._clDragOn(dial, x, d.querySelector('.khit'));
      box.appendChild(d);
      cl.dials.push({ x, name: nm, d, dial, bm, bp, mid: d.querySelector('.mid'), kh: d.querySelector('.khit'), art: d.querySelector('.cart'), sp: d.querySelector('.sp2') });
    });
    // boost: this page's own config, else the Home room panel's
    const B = this._boostCfg(c.boost); this._clBoost = null;
    if (cl.th.length && [B.start, B.timer, B.switch].some(isEnt)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'boost';
      b.addEventListener('click', () => this._toggleBoost(B)); $('clFoot').appendChild(b); this._clBoost = { btn: b, cfg: B };
    }
    const al = $('clAlert'), openFirst = () => { if (cl.alert) this.moreInfo(cl.alert.first.id); };
    this.tap(al, openFirst); al.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFirst(); } });
    return pg;
  },
  _clStop() { if (this._cl) this._cl.drag = null; this._cl = null; this._clBoost = null; },
  _clPal() { return this._dark ? CLIMATE.dark : CLIMATE.light; },

  /* ---------- dials ---------- */
  /* drag the knob (or press on the ring): the screen follows in steps; one set_temperature when let go */
  _clDragOn(dial, x, kh) {
    const valueAt = (e) => {
      const cl = this._cl, b = dial.getBoundingClientRect(), k = 300 / (b.width || 300);
      const deg = (Math.atan2((e.clientY - b.top) * k - 150, (e.clientX - b.left) * k - 150) * 180) / Math.PI;
      const s = this.st(x.entity), a = (s && s.attributes) || {}, step = this._step(x.entity, x.step);
      const v = angleToValue(deg, cl.range.min, cl.range.max, step);
      return Math.min(num(a.max_temp) ?? 30, Math.max(num(a.min_temp) ?? 5, v));
    };
    kh.addEventListener('pointerdown', (e) => {
      const cl = this._cl; if (!cl || dial.getAttribute('aria-disabled') === 'true') return;
      e.preventDefault(); try { kh.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event has no capture */ }
      clearTimeout(this._timers['t:' + x.entity]); /* a − or + still waiting to be sent would undo this drag */
      const s = this.st(x.entity), start = s ? num(this.ov('t:' + x.entity, s.attributes.temperature)) : null;
      cl.drag = { id: x.entity, pid: e.pointerId, start, v: start }; /* the value moves only when the pointer does */
    });
    kh.addEventListener('pointermove', (e) => {
      const cl = this._cl, d = cl && cl.drag; if (!d || d.id !== x.entity || d.pid !== e.pointerId) return;
      const v = valueAt(e); if (v !== d.v) { d.v = v; this._renderThermo(); }
    });
    const end = (e, send) => {
      const cl = this._cl, d = cl && cl.drag; if (!d || d.id !== x.entity || d.pid !== e.pointerId) return;
      cl.drag = null;
      const s = this.st(x.entity);
      if (send && s && !bad(s.state) && num(s.attributes.temperature) != null && d.v != null && d.v !== d.start) {
        this.override('t:' + x.entity, d.v, 10000);
        this.call('climate', 'set_temperature', { entity_id: x.entity, temperature: d.v });
      }
      this._renderThermo();
    };
    kh.addEventListener('pointerup', (e) => end(e, true));
    kh.addEventListener('pointercancel', (e) => end(e, false));
    kh.addEventListener('lostpointercapture', (e) => end(e, false)); /* capture taken away (page hidden, a dialog): end with no call */
  },
  _renderThermo() {
    const cl = this._cl; if (!cl || !cl.dials) return;
    const pal = this._clPal(), R = cl.range; let heating = 0;
    cl.dials.forEach((D) => {
      const { x, dial, bm, bp, mid } = D, s = this.st(x.entity), st = statusOf(s), ok = st.key !== 'unavailable', a = ok ? s.attributes : {};
      if (cl.drag && cl.drag.id === x.entity && (!ok || num(a.temperature) == null)) cl.drag = null; /* the target went away: the drag ends, nothing is sent */
      const dragging = cl.drag && cl.drag.id === x.entity;
      const tgt = !ok ? null : dragging ? cl.drag.v : num(this.ov('t:' + x.entity, a.temperature)), now = ok ? num(a.current_temperature) : null;
      if (st.key === 'heating') heating++;
      const word = st.key === 'heating' ? HVAC.heating : st.key === 'idle' ? HVAC.idle : st.key === 'off' ? HVAC.off : st.key === 'other' ? cap(st.word) : S.not_reporting_cap;
      const sig = JSON.stringify([R, now, tgt, st.key, word, !!this._dark, dial.clientWidth]);
      if (D.sig !== sig) {
        D.sig = sig;
        D.art.innerHTML = dialSvg({ min: R.min, max: R.max, now, target: tgt, key: st.key, id: x.entity.replace(/\W/g, '_'), pal, fs: (12 * 300) / (dial.clientWidth || 206) });
        D.art.style.filter = st.key === 'heating' ? `drop-shadow(0 0 18px ${pal.glow})` : '';
        mid.querySelector('.ctgt').textContent = tgt != null ? deg1(tgt) + '°' : '–';
        mid.querySelector('.cnw').textContent = now != null ? t('now_cap', { t: deg1(now) }) : '';
        const stt = mid.querySelector('.cst'); stt.innerHTML = (st.key === 'heating' ? icon('fire') : '') + esc(word);
        stt.style.color = st.key === 'heating' ? pal.heatInk : 'rgba(var(--oriel-ink),var(--oriel-soft,.62))';
        dial.setAttribute('aria-disabled', String(!ok || tgt == null));
        dial.setAttribute('aria-valuemin', String(num(a.min_temp) ?? 5)); dial.setAttribute('aria-valuemax', String(num(a.max_temp) ?? 30));
        if (tgt != null) dial.setAttribute('aria-valuenow', String(tgt)); else dial.removeAttribute('aria-valuenow');
        dial.setAttribute('aria-valuetext', ok && tgt != null ? t('dial_text', { t: deg1(tgt), n: now != null ? deg1(now) : '–', s: word.toLowerCase() }) : word);
      }
      if (tgt != null) { const ang = (valueToAngle(tgt, R.min, R.max) * Math.PI) / 180; D.kh.style.left = ((150 + 118 * Math.cos(ang)) / 3) + '%'; D.kh.style.top = ((150 + 118 * Math.sin(ang)) / 3) + '%'; }
      bm.disabled = bp.disabled = !ok || tgt == null;
    });
    const hp = cl.$('clHp'); hp.textContent = heating ? t('heating_n', { n: heating }) : S.all_idle;
    hp.style.background = heating ? pal.heatTag : ''; hp.style.color = heating ? pal.heatInk : '';
    cl.heating = heating > 0;
    this._clRenderNext();
  },
  /* the soonest scheduled change, with the thermostat's name when there are several */
  _clRenderNext() {
    const cl = this._cl, el = cl.$('clNext'), now = Date.now();
    const list = cl.dials.filter((D) => isEnt(D.x.next_time)).map((D) => {
      const s = this.st(D.x.entity), target = s && !bad(s.state) ? num(this.ov('t:' + D.x.entity, s.attributes.temperature)) : null;
      return { name: D.name, change: nextChange({ time: this.st(D.x.next_time), temp: this.st(D.x.next_temperature), target, now, lang: this.lang() }) };
    });
    const first = soonest(list), txt = first ? (cl.dials.length > 1 ? first.name + ' · ' : '') + first.change.text : '';
    if (el.dataset.t !== txt) { el.dataset.t = txt; el.textContent = txt; }
  },

  /* ---------- weather ---------- */
  _clFeatures() { const s = this.st(this._cl.wx), f = s && Number(s.attributes.supported_features); return { daily: !!(f & 1), hourly: !!(f & 2) }; },
  async _clFetchForecast(type) {
    const cl = this._cl, slot = cl.fc[type]; if (!cl || slot.busy || !this._h) return;
    slot.busy = true;
    try {
      const r = await this._h.callWS({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type }, target: { entity_id: cl.wx }, return_response: true });
      const body = (r && r.response) || r || {}, f = body[cl.wx] && body[cl.wx].forecast;
      slot.items = Array.isArray(f) ? f : []; slot.err = !Array.isArray(f); slot.t = Date.now();
    } catch (e) { slot.err = true; slot.t = Date.now() - FORECAST_MS + RETRY_MS; }
    slot.busy = false;
    if (this._cl === cl) this._clRenderWeather();
  },
  _clRenderWeather() {
    const cl = this._cl; if (!cl || !cl.wx) return;
    const $ = cl.$, s = this.st(cl.wx), a = (s && s.attributes) || {}, ok = !!s && !bad(s.state), ft = this._clFeatures(), pal = this._clPal();
    const from = Date.now() - 3600000, hours = ft.hourly ? (cl.fc.hourly.items || []).filter((x) => Date.parse(x.datetime) >= from).slice(0, 12) : [];
    const d0 = ft.daily && cl.fc.daily.items && cl.fc.daily.items[0];
    const temp = ok ? num(a.temperature) : null, fl = ok ? num(a.apparent_temperature) : null, w = ok ? num(a.wind_speed) : null, h = ok ? num(a.humidity) : null;
    const rp = hours.length ? num(hours[0].precipitation_probability) : d0 ? num(d0.precipitation_probability) : null;
    const nsig = JSON.stringify([ok && s.state, temp, fl, w, h, rp, a.wind_speed_unit, !!this._dark]);
    if (cl.sig.now !== nsig) {
      cl.sig.now = nsig;
      $('clWxT').textContent = temp != null ? Math.round(temp) + '°' : '–';
      $('clWxP').textContent = ok ? (WX[s.state] || cap(String(s.state).replace(/[-_]/g, ' '))) : '–';
      $('clWxI').innerHTML = ok ? wxIcon(s.state, (this._dark ? CLIMATE.wx : CLIMATE.wxLight)) : '';
      $('clWxF').textContent = [fl != null ? t('feels_short', { t: Math.round(fl) }) : '', w != null ? t('wind_x', { w: Math.round(w) + (a.wind_speed_unit ? ' ' + a.wind_speed_unit : '') }) : ''].filter(Boolean).join(' · ');
      $('clWxL').textContent = [rp != null ? t('rain_x', { p: Math.round(rp) }) : '', h != null ? t('humidity_x', { h: Math.round(h) }) : ''].filter(Boolean).join(' · ');
    }
    // 5 days: weekday, icon, high, low, rain chance
    const dsig = JSON.stringify([ft.daily, cl.fc.daily.items, cl.fc.daily.err, this.lang(), !!this._dark]);
    $('clDays').classList.toggle('hide', !ft.daily);
    if (ft.daily && cl.sig.days !== dsig) {
      cl.sig.days = dsig; const box = $('clDays'); box.innerHTML = '';
      const items = (cl.fc.daily.items || []).slice(0, 5);
      if (!items.length) box.innerHTML = `<div class="empty">${esc(cl.fc.daily.err ? S.forecast_unavailable : S.forecast_loading)}</div>`;
      items.forEach((d) => {
        const dt = new Date(d.datetime), row = document.createElement('div'); row.className = 'dr';
        let wd = ''; try { wd = dt.toLocaleDateString(this.lang(), { weekday: 'short' }); } catch (e) { wd = ''; }
        const hh = num(d.temperature), ll = num(d.templow), p = num(d.precipitation_probability);
        row.innerHTML = `<span></span>${wxIcon(d.condition, (this._dark ? CLIMATE.wx : CLIMATE.wxLight))}<b></b><span class="soft"></span><span class="crain"></span>`;
        const [n, , b, l, r] = row.children; n.textContent = wd; b.textContent = hh != null ? Math.round(hh) + '°' : '–'; l.textContent = ll != null ? Math.round(ll) + '°' : '';
        r.textContent = p != null ? Math.round(p) + '%' : ''; r.style.color = pal.coldInk;
        row.setAttribute('aria-label', [wd, WX[d.condition] || '', hh != null ? Math.round(hh) + '°' : '', ll != null ? t('low_x', { l: Math.round(ll) }) : '', p != null ? t('rain_x', { p: Math.round(p) }) : ''].filter(Boolean).join(', '));
        box.appendChild(row);
      });
    }
    // next 12 hours: temperature on a true scale, rain chance as bars, the hour every third hour
    $('clHrs').classList.toggle('hide', !ft.hourly);
    const box = $('clHrsSvg'), W = Math.max(240, Math.round(box.clientWidth || 500)), HT = Math.max(110, Math.round(box.clientHeight || 136));
    const hsig = JSON.stringify([ft.hourly, hours, cl.fc.hourly.err, W, HT, !!this._dark]);
    if (ft.hourly && cl.sig.hours !== hsig) {
      cl.sig.hours = hsig;
      if (!hours.length) { box.innerHTML = `<div class="empty">${esc(cl.fc.hourly.err ? S.forecast_unavailable : S.forecast_loading)}</div>`; return; }
      const vals = hours.map((x) => num(x.temperature)), rain = hours.map((x) => num(x.precipitation_probability)), sc = hourScale(vals);
      const n = hours.length, X = (i) => Math.round(14 + (i * (W - 28)) / Math.max(1, n - 1)), T = 18, B = Math.round(HT * 0.5), Y = (v) => Math.round(B - ((v - sc.lo) / (sc.hi - sc.lo)) * (B - T));
      const RB = HT - 22, RH = Math.round(HT * 0.24), ink = 'rgb(var(--oriel-ink))', soft = 'rgba(var(--oriel-ink),var(--oriel-soft,.62))', o = [];
      o.push(`<svg viewBox="0 0 ${W} ${HT}" aria-hidden="true"><line x1="0" x2="${W}" y1="${T}" y2="${T}" stroke="rgba(var(--oriel-ink),.1)"/><line x1="0" x2="${W}" y1="${B}" y2="${B}" stroke="rgba(var(--oriel-ink),.1)"/>`);
      const top = rain.map((p, i) => [p, i]).filter(([p]) => p != null && p >= 10).sort((a2, b2) => b2[0] - a2[0]).slice(0, 2).map(([, i]) => i);
      rain.forEach((p, i) => {
        if (p == null) return; const hh = Math.max(4, Math.round((p / 100) * RH));
        o.push(`<rect x="${X(i) - 7}" y="${RB - hh}" width="14" height="${hh}" rx="3" fill="${pal.rainBar}"/>`);
        if (top.includes(i)) o.push(`<text x="${X(i)}" y="${RB - hh - 4}" font-size="12" text-anchor="middle" fill="${pal.coldInk}">${Math.round(p)}%</text>`);
      });
      let seg = []; const flush = () => { if (seg.length > 1) o.push(`<path d="M${seg.join('L')}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`); seg = []; };
      vals.forEach((v, i) => { if (v == null) flush(); else seg.push(`${X(i)} ${Y(v)}`); }); flush();
      const ok2 = vals.map((v, i) => [v, i]).filter(([v]) => v != null);
      if (ok2.length) {
        const lowI = ok2.reduce((m, p) => (p[0] < m[0] ? p : m))[1], firstI = ok2[0][1], lastI = ok2[ok2.length - 1][1];
        [...new Set([firstI, lowI, lastI])].forEach((i) => {
          const below = i === lowI && i !== firstI && i !== lastI, anchor = i === firstI ? 'start' : i === lastI ? 'end' : 'middle';
          o.push(`<text x="${X(i) + (i === firstI ? -6 : i === lastI ? 6 : 0)}" y="${below ? Y(vals[i]) + 16 : Y(vals[i]) - 7}" font-size="12" text-anchor="${anchor}" fill="${ink}">${Math.round(vals[i])}°</text>`);
        });
      }
      hours.forEach((x, i) => { if (i % 3 === 0) o.push(`<text x="${X(i)}" y="${HT - 4}" font-size="12" text-anchor="middle" fill="${soft}">${pad(new Date(x.datetime).getHours())}</text>`); });
      o.push('</svg>');
      box.innerHTML = o.join('');
      box.setAttribute('aria-label', S.next_12_hours + ': ' + hours.map((x, i) => `${pad(new Date(x.datetime).getHours())}:00 ${vals[i] != null ? Math.round(vals[i]) + '°' : '–'}${rain[i] != null ? ', ' + t('rain_x', { p: Math.round(rain[i]) }) : ''}`).join('; '));
    }
  },

  /* ---------- history: the small charts under the dials, and the room trends ---------- */
  async _clFetchHistory() {
    const cl = this._cl; if (!cl || cl.hist.busy || !this._h || !cl.th.length) return;
    cl.hist.busy = true;
    const now = Date.now() / 1000, hour = Math.floor(now / 3600) * 3600, start = hour - 11 * 3600, ids = cl.th.map((x) => x.entity).concat(cl.wx ? [cl.wx] : []);
    try {
      // attributes are required (current_temperature, hvac_action and the weather's temperature are attributes)
      const r = await this._h.callWS({ type: 'history/history_during_period', start_time: new Date(start * 1000).toISOString(), end_time: new Date(now * 1000).toISOString(), entity_ids: ids, include_start_time_state: true, significant_changes_only: false, minimal_response: false, no_attributes: false });
      const out = cl.wx ? attrHourly((r && r[cl.wx]) || [], start, 12, 'temperature', now) : null;
      cl.hist.data = {}; cl.th.forEach((x) => { const rows = (r && r[x.entity]) || []; cl.hist.data[x.entity] = { vals: attrHourly(rows, start, 12, 'current_temperature', now), heat: heatingHours(rows, start, 12, now) }; });
      cl.hist.out = out && out.some((v) => v != null) ? out : null; cl.hist.start = start; cl.hist.err = false; cl.hist.t = Date.now();
    } catch (e) { cl.hist.err = true; cl.hist.t = Date.now() - HISTORY_MS + RETRY_MS; }
    cl.hist.busy = false;
    if (this._cl === cl) this._clRenderHistory();
  },
  _clRenderHistory() {
    const cl = this._cl; if (!cl || !cl.dials) return;
    const H = cl.hist, pal = this._clPal(), sig0 = JSON.stringify([H.data, H.out, H.err, H.start, !!this._dark]);
    if (cl.sig.hist === sig0) return; cl.sig.hist = sig0;
    const all = []; Object.values(H.data || {}).forEach((d) => all.push(...d.vals.filter((v) => v != null))); (H.out || []).forEach((v) => { if (v != null) all.push(v); });
    const lo = all.length ? Math.floor(Math.min(...all)) - 1 : 0, hi = all.length ? Math.ceil(Math.max(...all)) + 1 : 1;
    cl.dials.forEach(({ x, sp, name }) => {
      const d = (H.data || {})[x.entity];
      if (!d || !d.vals.some((v) => v != null)) { sp.innerHTML = `<div class="empty">${esc(H.err ? S.history_unavailable : H.data ? S.no_history : S.forecast_loading)}</div>`; return; }
      const last = d.vals.filter((v) => v != null).pop();
      sp.innerHTML = sparkSvg({ vals: d.vals, outside: H.out, heat: d.heat, lo, hi, w: 300, h: 40, pal })
        + `<div class="cap2 soft"><span>${pad(new Date(H.start * 1000).getHours())}:00</span><span>${esc(H.out ? S.last_12h_out : S.last_12h)}</span><span>${esc(S.now_word)}</span></div>`;
      sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', `${name}, ${S.last_12h}: ${deg1(last)}°`);
    });
  },
  async _clFetchRoomHistory() {
    const cl = this._cl; if (!cl || cl.rh.busy || !this._h || !cl.rooms.length) return;
    cl.rh.busy = true;
    const now = Date.now() / 1000, ids = cl.rooms.map((r) => r.entity);
    try {
      const r = await this._h.callWS({ type: 'history/history_during_period', start_time: new Date((now - 2 * 3600) * 1000).toISOString(), end_time: new Date(now * 1000).toISOString(), entity_ids: ids, include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true });
      cl.rh.trend = {};
      ids.forEach((id) => {
        const pts = ((r && r[id]) || []).map((e) => { const s = e.s !== undefined ? e.s : e.state, tt = e.lu !== undefined ? e.lu : Date.parse(e.last_updated || e.last_changed) / 1000; return { t: tt, v: bad(s) ? null : num(s) }; }).filter((p) => Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
        cl.rh.trend[id] = trendOf(pts, now);
      });
      cl.rh.t = Date.now();
    } catch (e) { cl.rh.trend = {}; cl.rh.t = Date.now() - HISTORY_MS + RETRY_MS; }
    cl.rh.busy = false;
    if (this._cl === cl) this._clRenderRooms();
  },

  /* ---------- rooms ---------- */
  _clRenderRooms() {
    const cl = this._cl; if (!cl || !cl.rooms.length) return;
    const pal = this._clPal(), trend = cl.rh.trend || {};
    const rows = cl.rooms.map((r) => {
      const s = this.st(r.entity), v = s && !bad(s.state) ? num(s.state) : null, hs = r.hum ? this.st(r.hum) : null, h = hs && !bad(hs.state) ? num(hs.state) : null;
      return { r, v, h, tr: trend[r.entity] || null };
    });
    // the window alert: an open window while any thermostat heats
    const g = this._c.general || {}, wins = [].concat(g.windows || []).filter(isEnt).map((id) => { const s = this.st(id); return s ? { id, name: this.name(id), state: s.state, last_changed: s.last_changed } : null; }).filter(Boolean);
    const al = windowAlert(wins, !!cl.heating, Date.now()); cl.alert = al;
    const asig = JSON.stringify(al);
    if (cl.sig.alert !== asig) {
      cl.sig.alert = asig; const e = cl.$('clAlert'); e.classList.toggle('hide', !al);
      if (al) {
        e.querySelector('b').textContent = al.count > 1 ? t('windows_open_n', { n: al.count }) : t('window_open_x', { n: al.first.name });
        e.querySelector('small').textContent = al.count === 1 && al.first.mins != null ? t('open_mins_heating', { m: al.first.mins }) : S.heating_on;
      }
    }
    const ex = extremes(rows.map((x) => ({ id: x.r.entity, v: x.v }))), avg = average(rows.map((x) => ({ v: x.v })));
    const sig = JSON.stringify([rows.map((x) => [x.r.entity, x.v, x.h, x.tr]), ex && [ex.cold.id, ex.warm.id], !!this._dark]); if (cl.sig.rooms === sig) return; cl.sig.rooms = sig;
    const p = cl.$('clAvg'); p.textContent = avg != null ? t('avg_x', { t: deg1(avg) }) : ''; p.classList.toggle('hide', avg == null);
    const box = cl.$('clRl'); box.innerHTML = '';
    rows.forEach(({ r, v, h, tr }) => {
      const div = document.createElement('div'); div.className = 'rr tap';
      div.innerHTML = '<span class="cnm"></span><span class="hm soft"></span><b></b><i aria-hidden="true"></i>';
      const nm = div.querySelector('.cnm'); nm.textContent = r.name;
      const tag = ex && ex.cold.id === r.entity ? ['coldest', pal.coldTag, pal.coldInk] : ex && ex.warm.id === r.entity ? ['warmest', pal.heatTag, pal.heatInk] : null;
      if (tag) { const s = document.createElement('span'); s.className = 'tag'; s.textContent = S[tag[0]]; s.style.background = tag[1]; s.style.color = tag[2]; nm.appendChild(s); }
      const hm = div.querySelector('.hm'); if (h != null) hm.innerHTML = icon('drop') + esc(Math.round(h) + '%');
      div.querySelector('b').textContent = v != null ? deg1(v) + '°' : '–';
      const ar = div.querySelector('i'); ar.textContent = tr === 'up' ? '↑' : tr === 'down' ? '↓' : tr === 'flat' ? '→' : '';
      ar.style.color = tr === 'up' ? pal.heatInk : tr === 'down' ? pal.coldInk : 'rgba(var(--oriel-ink),var(--oriel-soft,.62))';
      div.setAttribute('aria-label', [r.name, v != null ? deg1(v) + '°' : '–', h != null ? t('humidity_x', { h: Math.round(h) }) : '', tr ? S['trend_' + tr] : '', tag ? S[tag[0]] : ''].filter(Boolean).join(', '));
      this.tap(div, () => this.moreInfo(r.entity));
      box.appendChild(div);
    });
  },

  _updateClimate() {
    const cl = this._cl; if (!cl || !this._h) return;
    const now = Date.now();
    if (cl.wx) {
      const f = this._clFeatures();
      if (f.daily && now - cl.fc.daily.t > FORECAST_MS) this._clFetchForecast('daily');
      if (f.hourly && now - cl.fc.hourly.t > FORECAST_MS) this._clFetchForecast('hourly');
      this._clRenderWeather();
    }
    if (cl.th.length) { this._renderThermo(); if (now - cl.hist.t > HISTORY_MS) this._clFetchHistory(); }
    if (cl.rooms.length && now - cl.rh.t > HISTORY_MS) this._clFetchRoomHistory();
    this._clRenderRooms(); this._renderBoost();
    if (cl.hist.data || cl.hist.err) this._clRenderHistory();
  },
};

registerPage({
  key: 'climate', icon: 'thermo',
  label() { return S.page_climate; },
  css: CSS,
  enabled(c) { return hasEntities(c.climate); },
  init() { return this._clInit(); },
  update() { this._updateClimate(); },
  stop() { this._clStop(); },
  methods: ClimateExt,
});
