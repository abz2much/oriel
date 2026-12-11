/* Vacuum page. The first vacuum in config.vacuum.vacuums gets the full layout: its state on the left (no card), the base
   station drawing in the middle with a label on each configured part, the rooms under it (Dreame map camera) and a bar to
   start, pause or stop. Other vacuums get a small card each in the right column. Rooms are cleaned in the robot's own room
   order, and the numbers on the room buttons follow that order. Starting a clean, resuming and resetting the base counter
   always ask first; pause, stop and dock do not. Timers only run while the page is showing. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { isEnt, bad, tidy, hm, sameDay, esc } from '../util.js';
import { STATE } from '../theme/fixed.js';
import { MODE, fmtLeft, careItems, phaseOf, heroText, stationState, stationPart, nextRun, modeChoices, roomsOf, roomOrder } from './vacuum-data.js';
import { stationArt, robotArt, vacPalette } from './vacuum-art.js';

const [TL, TT] = STATE.teal, [AM, AT] = STATE.amber, [RD, RT] = STATE.red;
const VC_ICONS = { play: 'M8 5l11 7-11 7z', pause: 'M9 5v14M15 5v14', stop: 'M7 7h10v10H7z', dock: 'M4 12l8-7 8 7M6 11v9h12v-9M10 20v-5h4v5', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z' };
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${VC_ICONS[n] || ''}"/></svg>`;
const F1_BUTTONS = { docked: 'start', idle: 'start', cleaning: 'pause', paused: 'start', returning: 'stop', error: 'dock' };
/* where each part's label sits, from its point on the drawing */
const OFF = { clean_water: [-150, -60], dirty_water: [-200, 10], dust_bag: [140, -50], detergent: [120, -80], mop: [150, 60] };
const MODE_OPT = { sweep: 'sweeping', mop: 'sweeping_and_mopping' };
const ART_X = 340, ART_Y = 60, ART_W = 580;

const CSS = `
#pgVacuum .abs{position:absolute}
#vcWrap{position:absolute;left:var(--dx,0px);top:0;width:1280px;height:800px;pointer-events:none}
#vcWrap>*{pointer-events:auto}
#pgVacuum .ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
#pgVacuum .soft{color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#vcLeft{left:100px;top:84px;width:240px}
#vcName{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vcState{font-size:46px;font-weight:200;line-height:1.1;margin-top:8px;white-space:nowrap;cursor:pointer}
#vcLine{font-size:15px;line-height:1.3;margin-top:4px;min-height:20px}
#vcLine.am{color:var(--vc-am)}#vcLine.rd{color:var(--vc-rd);font-weight:500}
#vcBat{display:inline-flex;align-items:center;height:26px;padding:0 12px;border-radius:13px;font-size:12.5px;margin-top:12px;background:rgba(var(--oriel-glass),.4);border:1px solid rgba(var(--oriel-glass),.6);cursor:pointer;position:relative}
#vcBat::after{content:"";position:absolute;inset:-9px -3px}
#vcBat.warn{background:rgb(var(--oriel-warn-bg));color:rgb(var(--oriel-warn));border-color:rgb(var(--oriel-warn-line))}
#vcLast{font-size:12.5px;line-height:1.5;margin-top:14px;white-space:pre-line;cursor:pointer}
#vcNext{font-size:12.5px;line-height:1.5;margin-top:4px;cursor:pointer;min-height:19px}
#pgVacuum #vcNext.am{color:var(--vc-am)}
#vcLeft2{left:100px;top:340px;width:240px}
#vcCareH{font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase}
#vcCare{margin-top:8px}
.vcRing{display:flex;align-items:center;gap:12px;min-height:56px;cursor:pointer}
.vcRing svg{width:44px;height:44px;flex:none;transform:rotate(-90deg)}
.vcRing circle{fill:none;stroke-width:4}
.vcRing .tr{stroke:rgba(var(--oriel-ink),.14)} .vcRing .ar{stroke:rgb(var(--oriel-accent-strong));stroke-linecap:round}
.vcRing.warn .ar{stroke:var(--vc-am)} .vcRing.bad .ar{stroke:var(--vc-rd)}
.vcRing b{display:block;font-weight:500;font-size:14px} .vcRing small{display:block;font-size:12.5px}
#pgVacuum .vcRing.warn small{color:var(--vc-am)} #pgVacuum .vcRing.bad small{color:var(--vc-rd)}
#vcBaseLine{margin-top:16px;font-size:14px;cursor:pointer}
#vcBaseLine small{display:block;font-size:12.5px;margin-top:2px}
#vcBaseLine.bad small{color:var(--vc-rd)} #vcBaseLine em{font-style:normal;color:var(--vc-rd)}
#vcBaseB{margin-top:8px;height:44px;border-radius:22px;border:0;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));font:inherit;font-size:13px;padding:0 16px;cursor:pointer;display:none;white-space:nowrap}
#vcBaseLine.bad #vcBaseB{display:block}
#vcArt{left:${ART_X}px;top:${ART_Y}px;width:${ART_W}px;height:600px;pointer-events:none}
#vcArt.grey #vcPic{filter:grayscale(1);opacity:.45}
#vcPic svg,#vcLn{position:absolute;left:0;top:0;width:${ART_W}px;height:600px;overflow:visible}
#vcLn line{stroke:rgba(var(--oriel-ink),.55);stroke-width:1} #vcLn circle{fill:rgb(var(--oriel-ink))}
#vcArt .stm{animation:vcSteam 2.4s ease-in-out infinite;transform-box:fill-box;opacity:0}
@keyframes vcSteam{0%{opacity:0;transform:translateY(6px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-12px)}}
@media (prefers-reduced-motion:reduce){#vcArt .stm{animation:none;opacity:.8}.vcR.act{box-shadow:0 0 0 2px ${TL}!important}}
.vcLbl{position:absolute;min-height:44px;display:flex;flex-direction:column;justify-content:center;background:none;border:0;font:inherit;color:rgb(var(--oriel-ink));padding:0 2px;cursor:pointer;pointer-events:auto;white-space:nowrap}
.vcLbl.l{text-align:right;align-items:flex-end} .vcLbl.r{text-align:left;align-items:flex-start}
.vcLbl b{font-weight:500;font-size:14px} .vcLbl small{font-size:12.5px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
.vcLbl.bad small{color:var(--vc-rd);font-weight:500} .vcLbl.am small{color:var(--vc-am)}
.vcOut{position:absolute;transform:translate(-50%,-50%);font-size:22px;font-weight:600;white-space:nowrap}
#vcNow{left:900px;top:300px;width:340px}
#vcNow .h{font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase}
#vcNowR{font-size:40px;font-weight:200;line-height:1.15;color:var(--vc-tl);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
#vcNowS{font-size:14px;margin-top:4px;line-height:1.35}
#vcNowP{display:flex;align-items:center;gap:10px;margin-top:12px} #vcNowP span{font-size:14px}
#vcNowP i{display:block;width:170px;height:8px;border-radius:4px;background:rgba(var(--oriel-ink),.12);overflow:hidden}
#vcNowP i b{display:block;height:100%;border-radius:4px;background:${TL}}
#vcNowC{font-size:12.5px;margin-top:4px}
#vcRooms{left:330px;width:720px;top:auto;bottom:140px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.vcR{height:50px;border-radius:25px;border:1px solid rgba(var(--oriel-glass),.55);background:rgba(var(--oriel-glass),.34);display:flex;align-items:center;gap:8px;padding:0 18px;font:inherit;font-size:14px;color:rgb(var(--oriel-ink));cursor:pointer;white-space:nowrap}
.vcR .n{display:none;width:22px;height:22px;border-radius:11px;align-items:center;justify-content:center;font-size:12px;font-weight:600;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));margin-left:-8px}
.vcR.num .n{display:inline-flex}
.vcR small{font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
.vcR.sel{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-lo)));color:rgb(var(--oriel-on-accent));font-weight:500;border-color:transparent}
.vcR.act{background:rgba(var(--oriel-glass),.6);box-shadow:0 0 0 1.5px ${TL},0 0 14px 2px ${TL}}
.vcR.act small{color:var(--vc-tl)}
.vcR.next{background:rgba(var(--oriel-glass),.5)}
.vcR.off{cursor:default} #vcRooms.tight{gap:6px} #vcRooms.tight .vcR{height:44px;font-size:13px;padding:0 13px;gap:6px} .vcR.off:not(.act):not(.next){opacity:.5}
#vcBar{left:370px;top:700px;width:640px;height:60px;border-radius:30px;background:rgba(var(--oriel-ink-fill),.92);color:rgb(var(--oriel-on-dark));display:flex;align-items:center;gap:8px;padding:0 6px 0 24px}
#vcPicked{flex:1;min-width:0;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:rgba(var(--oriel-on-dark),.75)}
#vcMode{display:flex;height:44px;border-radius:22px;background:rgba(var(--oriel-on-dark),.1);padding:3px;flex:none}
#vcMode button{height:38px;border-radius:19px;border:0;background:none;font:inherit;font-size:13px;color:rgb(var(--oriel-on-dark));padding:0 14px;cursor:pointer;white-space:nowrap;position:relative}
#vcMode button::after{content:"";position:absolute;inset:-3px 0}
#vcMode button.on{background:rgb(var(--oriel-on-dark));color:rgb(var(--oriel-ink-fill));font-weight:500}
#vcBar .vcB{height:48px;border-radius:24px;border:0;background:rgba(var(--oriel-on-dark),.12);color:rgb(var(--oriel-on-dark));font:inherit;font-size:14px;padding:0 18px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap;flex:none}
#vcBar .vcB.pri{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-lo)));color:rgb(var(--oriel-on-accent));font-weight:500}
#vcBar .vcB .ic{width:18px;height:18px}
#vcMore{width:48px;height:48px;border-radius:24px;border:0;background:rgba(var(--oriel-on-dark),.12);color:rgb(var(--oriel-on-dark));font:inherit;font-size:20px;cursor:pointer;flex:none;line-height:1}
#vcOther{left:1060px;top:110px;width:196px;max-height:180px;overflow-y:auto}
.vcF1{padding:4px 0 14px}
.vcF1 .h{font-size:11px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vcF1 .row{display:flex;align-items:center;gap:10px;margin-top:8px;cursor:pointer}
.vcF1 .row svg{flex:none}
.vcF1 b{display:block;font-weight:500;font-size:13.5px;white-space:nowrap} .vcF1 small{display:block;font-size:12px;line-height:1.35}
.vcF1 .f1c{margin-top:10px}
.vcF1 .f1c .vcB{height:44px;border-radius:22px;border:1px solid rgba(var(--oriel-glass),.7);background:rgba(var(--oriel-glass),.45);font:inherit;font-size:13px;color:rgb(var(--oriel-ink));padding:0 16px;cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap}
.vcF1 .f1c .vcB.pri{background:rgba(var(--oriel-glass),.7)}
#vcMenu{position:absolute;z-index:18;display:none;min-width:150px;padding:6px;border-radius:20px;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.98),rgba(var(--oriel-sheet-b),.98));box-shadow:0 18px 40px rgba(var(--oriel-shadow-deep),.35);color:rgb(var(--oriel-ink))}
#vcMenu.show{display:block}
#vcMenu button{display:block;width:100%;height:44px;border:0;border-radius:14px;background:none;font:inherit;font-size:14px;text-align:left;padding:0 14px;color:rgb(var(--oriel-ink));cursor:pointer;white-space:nowrap}
#vcMenu button.on{background:rgba(var(--oriel-accent-fill),.7);color:rgb(var(--oriel-ink-on-accent));font-weight:500}
#vcMenu .stp{display:flex;align-items:center;gap:6px}
#vcMenu .stp button{width:52px;text-align:center;padding:0;font-size:22px}
#vcMenu .stp span{flex:1;text-align:center;font-size:14px;min-width:70px}
#vcMenu .hd{font-size:12px;padding:6px 14px 2px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#vcConf{position:absolute;left:calc(0px - var(--dx,0px));top:0;width:calc(1280px + 2 * var(--dx,0px));height:800px;background:rgba(var(--oriel-scrim),.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;z-index:20}
#vcConf.show{display:flex}
#vcConf .pn{width:460px;padding:24px;border-radius:28px;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.97),rgba(var(--oriel-sheet-b),.97));box-shadow:0 30px 70px rgba(var(--oriel-shadow-deep),.5);color:rgb(var(--oriel-ink))}
#vcConf h3{margin:0 0 6px;font-weight:400;font-size:22px}
#vcConf p{margin:0 0 6px;font-size:14px;line-height:1.4;color:rgba(var(--oriel-ink),.8)}
#vcConf p.nt{color:rgb(var(--oriel-bad));font-weight:500}
#vcConf .btns{display:flex;gap:8px;margin-top:16px}
#vcConf .btns button{flex:1;height:50px;border-radius:25px;border:0;font:inherit;font-size:15px;cursor:pointer;background:rgba(var(--oriel-ink),.1);color:rgb(var(--oriel-ink))}
#vcConf .btns button.go{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-lo)));font-weight:500;color:rgb(var(--oriel-on-accent))}
#vcToast{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));border-radius:20px;padding:10px 18px;font-size:12.5px;display:none;z-index:30;max-width:760px}
`;

const F1_HTML = (sfx, pal) => `<div id="vcF1${sfx}" class="vcF1"><div class="h" id="vcF1N${sfx}"></div>
  <div class="row" id="vcF1R${sfx}">${robotArt(52, pal)}<div><b><span id="vcF1S${sfx}">–</span> · <span id="vcF1B${sfx}">–</span>%</b><small class="soft" id="vcF1K${sfx}"></small></div></div>
  <div id="vcF1C${sfx}" class="f1c"></div></div>`;
const HTML = (extra) => `<div id="vcWrap">
  <div id="vcLeft" class="abs">
    <div id="vcName" class="soft"></div><div id="vcState">–</div><div id="vcLine"></div>
    <span id="vcBat">–</span>
    <div id="vcLast" class="soft"></div><div id="vcNext" class="soft"></div>
  </div>
  <div id="vcLeft2" class="abs">
    <div id="vcCareH" class="soft">${esc(S.care)}</div><div id="vcCare"></div>
    <div id="vcBaseLine">${esc(S.base_station)}<small id="vcBaseT" class="soft">–</small><button type="button" id="vcBaseB">${esc(S.mark_cleaned)}</button></div>
  </div>
  <div id="vcArt" class="abs"><div id="vcPic"></div><svg id="vcLn" aria-hidden="true"></svg><div id="vcLbls"></div><div class="vcOut hide"></div></div>
  <div id="vcNow" class="abs"><div class="h soft">${esc(S.now_in_hd)}</div><div id="vcNowR"></div><div id="vcNowS" class="soft"></div>
    <div id="vcNowP"><i><b></b></i><span></span></div><div id="vcNowC" class="soft">${esc(S.of_whole_clean)}</div></div>
  <div id="vcRooms" class="abs"></div>
  <div id="vcBar" class="abs"><div id="vcPicked"></div>
    <div id="vcMode" role="group"><button type="button" data-mode="sweep">${esc(S.mode_sweep)}</button><button type="button" data-mode="mop">${esc(S.mode_sweep_mop)}</button></div>
    <div id="vcBtns" style="display:contents"></div>
    <button type="button" id="vcMore" aria-label="${esc(S.more_settings)}">⋯</button></div>
  <div id="vcOther" class="abs">${extra}</div>
  <div id="vcConf"><div class="pn" role="dialog" aria-modal="true"><h3 id="vcCT">–</h3><p id="vcCP"></p><p class="nt" id="vcCN"></p>
    <div class="btns"><button type="button" id="vcCX">${esc(S.cancel)}</button><button type="button" class="go" id="vcCG">OK</button></div></div></div>
  <div id="vcMenu"></div>
  <div id="vcToast" role="status"></div>
</div>`;

const VacuumExt = {
  _vcInitPage() {
    const list = (this._c.vacuum.vacuums || []).filter((v) => v && isEnt(v.entity));
    const main = list[0], rest = list.slice(1, 4);
    const pg = document.createElement('div');
    pg.id = 'pgVacuum'; const pal = vacPalette(this._c.general && this._c.general.theme);
    pg.innerHTML = HTML(rest.map((v, i) => F1_HTML(i ? '_' + (i + 1) : '', pal)).join(''));
    const $ = (id) => pg.querySelector('#' + id) || this.shadowRoot.getElementById(id); /* the phone layout moves the pop-ups out of the page */
    const th = Object.assign({ warn_pct: 50, low_pct: 20, low_battery: 20 }, main.thresholds || {});
    this._vcc = Object.assign({ settings: [], schedule: [], consumables: [], station: [], base_clean: {}, clean_script: {} }, main, { th, night_from: this._c.vacuum.night_from, night_to: this._c.vacuum.night_to });
    this._vc = { pg, $, rest, vis: false, tm: null, sig: null, ver: 0, sel: [], queue: null, mode: null, trig: {}, trigAsked: false, artKey: '', unSince: 0, lastPh: null, pend: null, toastT: null, guard: 0, f1Key: {}, barKey: '' };
    this._vcBuild();
    this._vc.obs = new MutationObserver(() => this._vcVis()); this._vc.obs.observe(pg, { attributes: true, attributeFilter: ['class'] });
    this._vc.onVis = () => this._vcVis();
    document.addEventListener('visibilitychange', this._vc.onVis);
    return pg;
  },
  _vcTap(node, id) { if (!node || !isEnt(id)) return; this.tap(node, (e) => { e.stopPropagation(); this.moreInfo(id); }); },
  _vcName() { return this._vcc.name || this.name(this._vcc.entity); },
  _vcDreame() { return this._vcc.integration === 'dreame'; },
  _vcRoomsOn() { return this._vcDreame() && isEnt(this._vcc.map_camera); },

  _vcBuild() {
    const c = this._vcc, S0 = this._vc, $ = S0.$, B = c.base_clean || {};
    S0.pg.style.setProperty('--vc-tl', this._stateText ? this._stateText(TT) : TL);
    S0.pg.style.setProperty('--vc-am', this._stateText ? this._stateText(AT) : AM);
    S0.pg.style.setProperty('--vc-rd', this._stateText ? this._stateText(RT) : RD);
    $('vcName').textContent = this._vcName() + (c.map_title ? ' · ' + c.map_title : '');
    this._vcTap($('vcState'), c.entity); this._vcTap($('vcBat'), c.battery || c.entity); this._vcTap($('vcLast'), c.last_run); this._vcTap($('vcBaseLine'), B.days || B.date);
    S0.modeSet = (c.settings || []).find((s) => s && s.kind === 'mode' && isEnt(s.entity)) || null;
    S0.set = (c.settings || []).filter((s) => s && isEnt(s.entity) && s !== S0.modeSet && s.kind !== 'raw').map((s) => ({ s, d: null }));
    S0.sch = (c.schedule || []).filter((x) => x && isEnt(x.automation));
    if (S0.sch.length) this._vcTap($('vcNext'), S0.sch[0].automation);
    S0.cons = (c.consumables || []).filter((x) => x && (isEnt(x.percent) || isEnt(x.hours_left)));
    S0.sta = (c.station || []).filter((x) => x && isEnt(x.entity)).map((x) => ({ x, part: stationPart(x) }));
    S0.parts = [...new Set(S0.sta.map((o) => o.part).filter((p) => p !== 'other'))];
    $('vcCareH').classList.toggle('hide', !S0.cons.length); $('vcCare').classList.toggle('hide', !S0.cons.length);
    $('vcBaseLine').classList.toggle('hide', !isEnt(B.days) && !S0.sta.length);
    $('vcBaseB').classList.toggle('hide', !isEnt(B.reset_script));
    $('vcBaseB').addEventListener('click', (e) => {
      e.stopPropagation();
      this._vcAsk({ title: S.mark_cleaned_q, text: S.mark_cleaned_text, label: S.mark_cleaned, day: true, calls: [['script', 'turn_on', { entity_id: B.reset_script }]], msg: S.counter_reset });
    });
    $('vcCare').addEventListener('click', (e) => { const r = e.target.closest && e.target.closest('.vcRing'); if (r && isEnt(r.dataset.id)) this.moreInfo(r.dataset.id); });
    $('vcLbls').addEventListener('click', (e) => { const l = e.target.closest && e.target.closest('.vcLbl'); if (l && isEnt(l.dataset.id)) this.moreInfo(l.dataset.id); });
    $('vcRooms').addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.vcR'); if (b) this._vcPick(+b.dataset.id); });
    $('vcRooms').classList.toggle('hide', !this._vcRoomsOn());
    $('vcMode').addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button[data-mode]'); if (!b) return; S0.mode = b.dataset.mode; S0.ver++; this._updateVacuum(); });
    $('vcBtns').addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button[data-k]'); if (b) this._vcAct(b.dataset.k); });
    $('vcMore').addEventListener('click', (e) => { e.stopPropagation(); this._vcMore(); });
    $('vcMore').classList.toggle('hide', !S0.set.length);
    // small cards for the other vacuums
    S0.f1 = S0.rest.map((v, i) => {
      const sfx = i ? '_' + (i + 1) : '', q = (id) => $(id + sfx);
      q('vcF1N').textContent = v.name || this.name(v.entity);
      this._vcTap(q('vcF1R'), v.entity);
      return { v, i, q };
    });
    $('vcOther').classList.toggle('hide', !S0.f1.length);
    S0.pg.addEventListener('click', (e) => { if (S0.menu && !(e.target.closest && e.target.closest('#vcMenu'))) this._vcMenuClose(); });
    $('vcCX').addEventListener('click', () => this._vcClose());
    $('vcCG').addEventListener('click', () => this._vcGo());
    $('vcConf').addEventListener('click', (e) => { if (e.target === $('vcConf')) this._vcClose(); });
    const ids = [c.entity, c.state_sensor, c.error, c.problem, c.battery, c.progress, c.current_room, c.last_run, c.last_area, c.last_time, c.station_status, c.drying_left, c.drying_progress, B.days, B.date, S0.modeSet && S0.modeSet.entity];
    S0.sch.forEach((x) => ids.push(x.automation));
    S0.rest.forEach((v) => { ids.push(v.entity, v.battery); (v.schedule || []).forEach((x) => x && ids.push(x.automation)); });
    S0.set.forEach((o) => ids.push(o.s.entity)); S0.cons.forEach((x) => ids.push(x.percent, x.hours_left)); S0.sta.forEach((o) => ids.push(o.x.entity));
    S0.ids = ids.filter(isEnt);
  },

  _vcVis() {
    const S0 = this._vc; if (!S0) return;
    const on = !S0.pg.classList.contains('off') && !document.hidden;
    if (on === S0.vis) return; S0.vis = on;
    if (on) {
      S0.sig = null; this._updateVacuum();
      S0.tm = setInterval(() => { if (!S0.vis) return; S0.sig = null; try { this._updateVacuum(); } catch (e) { console.warn('[oriel] vacuum tick', e); } }, 30000);
    } else {
      clearInterval(S0.tm); S0.tm = null; clearTimeout(this._timers && this._timers.vcUn); clearTimeout(this._timers && this._timers.vcRef);
      this._vcClose(); this._vcMenuClose(); S0.sel = []; S0.mode = null;
    }
  },
  _vcStop() {
    const S0 = this._vc; if (!S0) return;
    clearInterval(S0.tm); S0.tm = null; clearTimeout(S0.toastT);
    if (this._timers) { clearTimeout(this._timers.vcUn); clearTimeout(this._timers.vcRef); clearTimeout(this._timers.vcWet); }
    if (S0.obs) S0.obs.disconnect();
    if (S0.onVis) document.removeEventListener('visibilitychange', S0.onVis);
    S0.vis = false;
  },

  /* ---------- state ---------- */
  /* the robot's phase; after 90 s of no reports it is unavailable (a short gap keeps the last phase) */
  _vcPhase() {
    const c = this._vcc, S0 = this._vc, vs = this.sv(c.entity), raw = isEnt(c.state_sensor) ? this.sv(c.state_sensor) : undefined;
    const gone = bad(vs) && (!isEnt(c.state_sensor) || bad(raw));
    if (gone) {
      if (!S0.unSince) S0.unSince = Date.now();
      if (!S0.lastPh || Date.now() - S0.unSince >= 90000) return { key: 'unavail', line: '', onDock: true, run: false, station: false, cleaningNow: false, raw };
      if (S0.vis) this.debounce('vcUn', 91000, () => { S0.sig = null; this._updateVacuum(); });
      return S0.lastPh;
    }
    S0.unSince = 0;
    const ph = Object.assign(phaseOf(vs, raw, this.num(c.progress)), { raw });
    S0.lastPh = ph; return ph;
  },
  _vcBatt(v) {
    v = v || this._vcc;
    const b = this.num(v.battery); if (b !== null) return b;
    const s = this.st(v.entity), a = s && s.attributes && s.attributes.battery_level;
    return Number.isFinite(+a) && a !== null && a !== '' ? +a : null;
  },
  _vcErr() {
    const c = this._vcc, e = this.sv(c.error), vs = this.st(c.entity), a = vs && vs.attributes && vs.attributes.error;
    if (!bad(e) && e !== 'no_error') return tidy(e);
    if (a && a !== 'No error' && !bad(a)) return String(a);
    if (this.sv(c.problem) === 'on') return S.problem_reported;
    return '';
  },
  _vcRoomList() { return this._vcRoomsOn() ? roomsOf(this.st(this._vcc.map_camera)) : []; },
  _vcRoom() { const r = this.sv(this._vcc.current_room); return bad(r) || r === undefined ? '' : String(r); },
  _vcModeLabel(opt) { return bad(opt) || opt === undefined ? '' : MODE[opt] ? S[MODE[opt]] : tidy(opt); },

  /* reads each schedule automation's own time trigger once (admins only; Home Assistant refuses others) */
  async _vcTriggers() {
    const S0 = this._vc, h = this._h; S0.trigAsked = true;
    if (!h || !h.user || !h.user.is_admin || !h.callWS) return;
    const WD = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
    const ids = [...new Set(S0.sch.map((x) => x.automation).concat(S0.rest.reduce((a, v) => a.concat((v.schedule || []).filter((x) => x && isEnt(x.automation)).map((x) => x.automation)), [])))];
    for (const id of ids) {
      try {
        const r = await h.callWS({ type: 'automation/config', entity_id: id }), cfg = (r && r.config) || {};
        const trs = [].concat(cfg.triggers || cfg.trigger || []), conds = [].concat(cfg.conditions || cfg.condition || []);
        if (trs.length !== 1) continue;
        const tr = trs[0], kind = tr.trigger || tr.platform;
        if (kind !== 'time' || typeof tr.at !== 'string' || !/^\d{1,2}:\d{2}/.test(tr.at)) continue;
        const wc = conds.find((x) => x && x.condition === 'time' && x.weekday);
        const weekdays = tr.weekday ? [].concat(tr.weekday).map((d) => WD[d]) : wc ? [].concat(wc.weekday).map((d) => WD[d]) : [];
        S0.trig[id] = { at: tr.at.slice(0, 5), weekdays: weekdays.filter((d) => d !== undefined) };
      } catch (e) { /* not allowed or not found: the card's own time stays */ }
    }
    S0.ver++; S0.sig = null; this._updateVacuum();
  },

  /* ---------- update ---------- */
  _updateVacuum() {
    const S0 = this._vc; if (!S0 || !this._h) return;
    if (!S0.trigAsked) this._vcTriggers();
    const c = this._vcc, cam = this.st(c.map_camera), at = (cam && cam.attributes) || {};
    const sig = S0.ids.map((id) => { const s = this.st(id); return s ? s.state : '-'; }).join('|') + '#' + JSON.stringify(Object.keys(at.rooms || {})) + '#' + this._vcErr() +
      '#' + (this.st(c.entity) ? JSON.stringify((this.st(c.entity).attributes || {}).battery_level) : '') + '#' + S0.ver + '#' + (S0.vis ? new Date().getMinutes() : '');
    if (sig === S0.sig) return; S0.sig = sig;
    const ph = S0.ph = this._vcPhase();
    // the rooms Oriel sent: kept while the run lasts, gone once it is over
    if (S0.queue) {
      const q = S0.queue, pr = this.num(c.progress), qi = q.names.indexOf(this._vcRoom());
      if (!ph.run) { if (q.seen || Date.now() - q.t > 120000) S0.queue = null; }
      else if (pr !== null && q.prog !== undefined && pr < q.prog - 20) S0.queue = null; /* progress started again: a different run */
      else { q.seen = true; if (pr !== null) q.prog = Math.max(q.prog === undefined ? 0 : q.prog, pr); if (ph.cleaningNow && qi > q.hi) q.hi = qi; } /* the furthest room reached: rooms before it are done */
    }
    S0.can = !ph.run && ph.key !== 'unavail';
    if (!S0.can) S0.sel = [];
    [this._vcLeftDraw, this._vcArtDraw, this._vcNowDraw, this._vcRoomsDraw, this._vcBarDraw, this._vcF1Draw].forEach((fn) => {
      try { fn.call(this); } catch (e) { console.warn('[oriel] vacuum section', e); }
    });
  },

  _vcWhen(d) {
    const now = new Date();
    if (sameDay(d, now)) return t('when_today', { t: hm(d) });
    if (sameDay(d, new Date(now.getTime() - 86400000))) return t('when_yesterday', { t: hm(d) });
    return this._vcDay(d) + ' ' + hm(d);
  },
  _vcDay(d) { try { return d.toLocaleDateString(this.lang(), { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return d.toDateString(); } },
  _vcNextText(entries) {
    const nr = nextRun(entries, this._h.states, new Date(), this._vc.trig);
    if (nr.when) return { text: t('next_when', { when: this._vcWhen(nr.when) }), off: false };
    if (nr.off) return { text: S.schedule_off, off: true };
    const lt = entries.map((x) => this.st(x.automation)).map((a) => a && a.attributes && a.attributes.last_triggered).filter(Boolean).map((x) => new Date(x)).sort((a, b) => b - a)[0];
    return { text: lt && !isNaN(lt) ? t('last_ran', { when: this._vcWhen(lt) }) : '', off: false };
  },

  /* ---------- left: state, last clean, next, care, base station ---------- */
  _vcLeftDraw() {
    const c = this._vcc, S0 = this._vc, $ = S0.$, ph = S0.ph, err = this._vcErr();
    let title, line, lc = '';
    if (ph.key === 'unavail') { title = S.vl_unavail; line = t('not_reported_for_while', { name: this._vcName() }); }
    else {
      const mode = S0.modeSet ? this._vcModeLabel(this.ov('vc:' + S0.modeSet.entity, this.sv(S0.modeSet.entity))) : '';
      const h = heroText(ph, ph.raw, { mode, rooms: S0.queue ? S0.queue.ids.length : 0 }); title = h.title; line = h.line;
      if (ph.station) lc = 'am';
      if (ph.key === 'error' || err) { line = err ? t('error_x', { e: err }) : t('reports_error', { name: this._vcName() }); lc = 'rd'; }
    }
    const st = $('vcState'); st.textContent = title; st.style.fontSize = title.length > 11 ? '38px' : '';
    st.style.color = ph.key === 'error' ? `var(--vc-rd)` : ph.run && ph.key !== 'paused' ? 'var(--vc-tl)' : ph.key === 'paused' ? 'var(--vc-am)' : '';
    const ln = $('vcLine'); ln.textContent = line; ln.className = lc;
    const b = this._vcBatt(), bc = $('vcBat'); bc.textContent = b === null ? '–' : Math.round(b) + '%'; bc.className = b !== null && b < c.th.low_battery ? 'warn' : '';
    let last = '';
    if (ph.run) { const tm = this.num(c.last_time); if (tm !== null) last = t('cleaning_for', { n: Math.round(tm) }); }
    else if (ph.key !== 'unavail') {
      const hs = this.sv(c.last_run), dt = bad(hs) || hs === undefined ? null : new Date(hs), ar = this.num(c.last_area), tm = this.num(c.last_time);
      if (dt && !isNaN(dt)) last = t('last_clean', { when: this._vcWhen(dt) });
      if (ar !== null && tm !== null && tm > 0) last += (last ? '\n' : '') + t('area_in_time', { a: Math.round(ar), m: Math.round(tm) });
    }
    $('vcLast').textContent = last;
    const nx = S0.sch.length ? this._vcNextText(S0.sch) : { text: '', off: false };
    $('vcNext').textContent = nx.text; $('vcNext').className = 'soft' + (nx.off ? ' am' : '');
    // care: the three things that need doing soonest
    if (S0.cons.length) {
      const items = careItems(S0.cons, this._h.states, c.th).slice(0, 3), C = 2 * Math.PI * 18;
      $('vcCare').innerHTML = items.map((x) => `<div class="vcRing ${x.level === 'ok' ? '' : x.level}" data-id="${esc(x.ids.hours_left && isEnt(x.ids.hours_left) ? x.ids.hours_left : x.ids.percent || '')}"><svg viewBox="0 0 44 44"><circle class="tr" cx="22" cy="22" r="18"/><circle class="ar" cx="22" cy="22" r="18" stroke-dasharray="${(C * Math.max(0, Math.min(100, x.pct === null ? 0 : x.pct)) / 100).toFixed(1)} ${C.toFixed(1)}"/></svg><div><b>${esc(x.name)}</b><small class="soft">${esc(t('x_left', { x: x.left }))}</small></div></div>`).join('');
    }
    // base station: when it was last cleaned, and any part that is not right
    const B = c.base_clean || {}, days = this.num(B.days), over = days !== null && days > (Number(B.limit_days) || 13);
    const badParts = S0.sta.map((o) => ({ o, s: stationState(o.x, this.sv(o.x.entity)) })).filter((p) => p.s.bad).map((p) => (p.o.x.name || this.name(p.o.x.entity)) + ' ' + (p.s.text === S.missing ? S.missing_lc : p.s.text.toLowerCase()));
    const bl = $('vcBaseLine'); bl.classList.toggle('bad', over);
    const dtx = days === null ? '' : days < 1 ? S.cleaned_today : t(Math.round(days) === 1 ? 'cleaned_1' : 'cleaned_n', { n: Math.round(days) });
    if (!this._phone && $('vcLeft').offsetHeight) $('vcLeft2').style.top = Math.max(300, 84 + $('vcLeft').offsetHeight + 24) + 'px'; /* care follows the state block, however many lines it has */
    $('vcBaseT').innerHTML = esc(dtx) + badParts.map((p, i) => `${dtx || i ? ' · ' : ''}<em>${esc(p)}</em>`).join('');
  },

  /* ---------- the drawing and its labels ---------- */
  _vcArtDraw() {
    const S0 = this._vc, $ = S0.$, ph = S0.ph, c = this._vcc;
    const robot = ph.key === 'unavail' || ph.onDock ? 'dock' : 'away', tower = S0.sta.length > 0;
    const key = robot + '|' + tower + '|' + S0.parts.join(',');
    if (key !== S0.artKey) {
      S0.artKey = key;
      const pal = vacPalette(this._c.general && this._c.general.theme);
      const a = S0.art = stationArt({ parts: S0.parts, robot, tower, pal });
      $('vcPic').innerHTML = a.svg;
      let ln = '', lb = '';
      const add = (part, id) => {
        const p = a.anchors[part], o = OFF[part]; if (!p || !o) return;
        const x = p[0] + o[0], y = p[1] + o[1], side = o[0] < 0 ? 'l' : 'r';
        ln += `<g data-part="${part}"><circle cx="${p[0]}" cy="${p[1]}" r="3.5"/><line x1="${p[0]}" y1="${p[1]}" x2="${x}" y2="${y}"/></g>`;
        const pos = side === 'l' ? `right:${ART_W - x + 6}px` : `left:${x + 6}px`;
        lb += `<button type="button" class="vcLbl ${side}" data-part="${part}" data-id="${esc(id || '')}" style="${pos};top:${y - 22}px"><b></b><small></small></button>`;
      };
      if (tower) S0.sta.forEach((o) => { if (o.part !== 'mop_pad' && o.part !== 'other') add(o.part, o.x.entity); });
      const mp = S0.sta.find((o) => o.part === 'mop_pad');
      if (robot === 'dock') add('mop', mp ? mp.x.entity : c.drying_left);
      $('vcLn').innerHTML = ln; $('vcLbls').innerHTML = lb;
      const out = $('vcArt').querySelector('.vcOut'); out.style.left = (a.robotAt[0] / a.box.w * 100) + '%'; out.style.top = (a.robotAt[1] / a.box.h * 100) + '%'; out.style.color = pal.text;
    }
    $('vcArt').classList.toggle('grey', ph.key === 'unavail');
    const out = $('vcArt').querySelector('.vcOut');
    out.classList.toggle('hide', robot !== 'away');
    out.textContent = ph.key === 'paused' ? S.vl_paused : ph.key === 'error' ? S.vl_error : ph.run ? S.out_cleaning : S.away;
    const set = (part, name, s) => {
      const l = $('vcLbls').querySelector(`.vcLbl[data-part="${part}"]`), g = $('vcLn').querySelector(`g[data-part="${part}"]`);
      const show = !!s; if (l) l.classList.toggle('hide', !show); if (g) g.style.display = show ? '' : 'none';
      if (!l || !s) return;
      l.firstChild.textContent = name; l.lastChild.textContent = s.text; l.classList.toggle('bad', !!s.bad); l.classList.toggle('am', !!s.am);
    };
    S0.sta.forEach((o) => { if (o.part !== 'mop_pad' && o.part !== 'other') set(o.part, o.x.name || this.name(o.x.entity), stationState(o.x, this.sv(o.x.entity))); });
    // the mop: drying or washing on the dock, else the mop pad sensor if there is one
    const mp = S0.sta.find((o) => o.part === 'mop_pad'), raw = ph.raw;
    let ms = null;
    if (robot === 'dock' && raw === 'drying') {
      const dl = this.st(c.drying_left), v = this.num(c.drying_left);
      ms = { text: v !== null && v > 0 ? t('drying_left', { x: fmtLeft(v, (dl.attributes && dl.attributes.unit_of_measurement) || 'min') }) : S.st_drying, am: true };
    } else if (robot === 'dock' && raw === 'washing') ms = { text: S.st_washing, am: true };
    else if (robot === 'dock' && mp) ms = stationState(mp.x, this.sv(mp.x.entity));
    set('mop', mp ? (mp.x.name || this.name(mp.x.entity)) : S.mop, ms);
    const stm = $('vcPic').querySelector('#vaSteam'); if (stm) stm.style.display = raw === 'drying' && ph.key !== 'unavail' ? '' : 'none';
  },

  /* ---------- NOW IN: where the run is ---------- */
  _vcNowDraw() {
    const S0 = this._vc, $ = S0.$, ph = S0.ph, c = this._vcc, q = S0.queue;
    const show = ph.run && ph.key !== 'unavail';
    $('vcNow').classList.toggle('hide', !show); if (!show) return;
    const room = this._vcRoom(), qi = q && room ? q.names.indexOf(room) : -1, next = q && qi >= 0 ? q.names[qi + 1] : '';
    let big = room || S.vl_cleaning, sub = '';
    if (ph.key === 'returning') { big = S.going_home; }
    else if (ph.station) { big = S.base_station; sub = next ? t('x_then_y', { x: S[ph.line] || '', y: next }) : S[ph.line] || ''; }
    else if (qi >= 0) sub = t('room_i_of_n', { i: qi + 1, n: q.names.length }) + (next ? ' · ' + t('x_next', { x: next }) : '');
    $('vcNowR').textContent = big; $('vcNowS').textContent = sub;
    const pr = this.num(c.progress), pp = $('vcNowP');
    pp.classList.toggle('hide', pr === null); $('vcNowC').classList.toggle('hide', pr === null);
    if (pr !== null) { pp.querySelector('b').style.width = Math.max(0, Math.min(100, pr)) + '%'; pp.querySelector('span').textContent = Math.round(pr) + '%'; }
  },

  /* ---------- rooms ---------- */
  _vcRoomsDraw() {
    const S0 = this._vc, $ = S0.$, ph = S0.ph, rg = $('vcRooms');
    if (!this._vcRoomsOn()) return;
    const list = this._vcRoomList(); rg.classList.toggle('hide', !list.length);
    const room = this._vcRoom(), q = S0.queue, ord = roomOrder(S0.sel, list);
    const cur = q ? Math.max(q.hi, q.names.indexOf(room)) : -1;
    rg.innerHTML = list.map((r) => {
      const act = ph.cleaningNow && r.name === room, qi = q ? q.ids.indexOf(r.id) : -1, nxt = !act && qi >= 0 && qi > cur && ph.run;
      const pi = S0.can ? ord.indexOf(r.id) : -1, num = pi >= 0 ? pi + 1 : ph.run && qi >= 0 ? qi + 1 : 0;
      const cls = 'vcR' + (pi >= 0 ? ' sel' : '') + (act ? ' act' : '') + (nxt ? ' next' : '') + (S0.can ? '' : ' off') + (num ? ' num' : '');
      const tag = act ? S.cleaning_lc : nxt ? S.next_lc : '';
      return `<button type="button" class="${cls}" data-id="${r.id}" aria-pressed="${pi >= 0}"><span class="n">${num || ''}</span><span>${esc(r.name)}</span>${tag ? `<small>${esc(tag)}</small>` : ''}</button>`;
    }).join('');
    rg.classList.remove('tight');
    rg.classList.toggle('tight', list.length > 6 || rg.offsetHeight > 60); /* smaller buttons rather than a second row over the drawing */
  },
  _vcPick(id) {
    const S0 = this._vc; if (!S0 || !S0.can) return;
    const i = S0.sel.indexOf(id); if (i >= 0) S0.sel.splice(i, 1); else S0.sel.push(id);
    S0.ver++; this._updateVacuum();
  },

  /* ---------- the bar ---------- */
  _vcBarDraw() {
    const c = this._vcc, S0 = this._vc, $ = S0.$, ph = S0.ph, list = this._vcRoomList(), names = (ids) => ids.map((id) => (list.find((r) => r.id === id) || {}).name).filter(Boolean);
    let picked = '';
    if (S0.can) picked = names(roomOrder(S0.sel, list)).join(' → ');
    else if (ph.run) picked = S0.queue ? S0.queue.names.join(' → ') : this._vcRoom();
    $('vcPicked').textContent = picked;
    const mc = S0.modeSet ? modeChoices(this.st(S0.modeSet.entity)) : { sweep: false, mop: false, current: null };
    const ovm = S0.modeSet ? this.ov('vc:' + S0.modeSet.entity, null) : null;
    const lit = S0.mode || (ovm === MODE_OPT.sweep ? 'sweep' : ovm === MODE_OPT.mop ? 'mop' : mc.current);
    const md = $('vcMode'); md.classList.toggle('hide', !S0.can || !(mc.sweep || mc.mop));
    md.querySelectorAll('button').forEach((b) => { const m = b.dataset.mode; b.classList.toggle('hide', !mc[m]); b.classList.toggle('on', m === lit); b.setAttribute('aria-pressed', String(m === lit)); });
    let keys;
    if (ph.key === 'unavail') keys = [];
    else if (ph.key === 'paused') keys = ['resume', 'stop', 'dock'];
    else if (ph.run) keys = ['pause', 'stop', 'dock'];
    else if (ph.key === 'error') keys = ['stop', 'dock'];
    else keys = ['go'].concat(!this._vcDreame() || !ph.onDock ? ['dock'] : []);
    const n = S0.sel.length, cs = c.clean_script || {};
    const goL = n ? t(n > 1 ? 'clean_n_rooms' : 'clean_one_room', { n }) : cs.label || (this._vcDreame() ? S.start_cleaning : S.start);
    const key = keys.join() + '|' + goL;
    if (key !== S0.barKey) {
      S0.barKey = key;
      const B = { go: ['pri', 'spark', goL], pause: ['pri', 'pause', S.pause], resume: ['pri', 'play', S.resume], stop: ['', 'stop', S.stop], dock: ['', 'dock', S.send_home] };
      $('vcBtns').innerHTML = keys.map((k) => `<button type="button" class="vcB ${B[k][0]}" data-k="${k}"${k === 'go' ? ' id="vcGoB"' : ''}>${ic(B[k][1])}<span>${esc(B[k][2])}</span></button>`).join('');
    }
  },

  /* ---------- other vacuums ---------- */
  _vcF1Draw() {
    const S0 = this._vc;
    S0.f1.forEach((f) => {
      const v = f.v, s = this.st(v.entity), st = s ? s.state : undefined, q = f.q;
      q('vcF1S').textContent = bad(st) ? S.not_reporting_cap : tidy(st);
      const b = this._vcBatt(v); q('vcF1B').textContent = b === null ? '–' : Math.round(b);
      const rooms = v.integration === 'dreame' && isEnt(v.map_camera), sch = (v.schedule || []).filter((x) => x && isEnt(x.automation));
      q('vcF1K').textContent = [rooms ? '' : S.whole_floor_only, sch.length ? this._vcNextText(sch).text : ''].filter(Boolean).join('\n');
      q('vcF1K').style.whiteSpace = 'pre-line';
      const k = F1_BUTTONS[st] || '', key = String(st), box = q('vcF1C');
      if (S0.f1Key[f.i] !== key) {
        S0.f1Key[f.i] = key; box.innerHTML = '';
        if (!k) return;
        const lab = k === 'start' ? (v.clean_script && v.clean_script.label) || S.start : { pause: S.pause, stop: S.stop, dock: S.dock }[k];
        const e = document.createElement('button'); e.type = 'button'; e.className = 'vcB' + (k === 'start' ? ' pri' : '');
        e.innerHTML = ic({ start: 'play', pause: 'pause', stop: 'stop', dock: 'dock' }[k]) + '<span></span>'; e.lastChild.textContent = lab;
        e.addEventListener('click', () => this._vcF1Act(f, k)); box.appendChild(e);
      }
    });
  },

  /* ---------- settings dropdown ---------- */
  _vcMenu(o, anchor) {
    const S0 = this._vc, $ = S0.$, id = o.s.entity, st = this.st(id), menu = $('vcMenu'); anchor = anchor || o.d;
    if (S0.menu === id) { this._vcMenuClose(); return; }
    if (!st || bad(st.state)) return;
    menu.innerHTML = '';
    if (o.s.kind === 'wet') {
      const a = st.attributes || {}, mn = Number.isFinite(+a.min) ? +a.min : 1, mx = Number.isFinite(+a.max) ? +a.max : 32, stp = Number.isFinite(+a.step) && +a.step > 0 ? +a.step : 1;
      const row = document.createElement('div'); row.className = 'stp';
      const minus = document.createElement('button'), plus = document.createElement('button'), val = document.createElement('span');
      minus.type = plus.type = 'button'; minus.textContent = '−'; plus.textContent = '+'; minus.setAttribute('aria-label', S.lower); plus.setAttribute('aria-label', S.raise);
      let cur = this.ov('vc:' + id, parseFloat(st.state)); val.textContent = t('n_of', { n: Math.round(cur), max: mx });
      const bump = (dir) => {
        cur = Math.max(mn, Math.min(mx, cur + dir * stp)); val.textContent = t('n_of', { n: Math.round(cur), max: mx });
        this.override('vc:' + id, cur, 6000); S0.ver++; this._updateVacuum();
        this.debounce('vcWet', 700, () => this.call('number', 'set_value', { entity_id: id, value: cur }));
      };
      minus.addEventListener('click', (e) => { e.stopPropagation(); bump(-1); }); plus.addEventListener('click', (e) => { e.stopPropagation(); bump(1); });
      row.appendChild(minus); row.appendChild(val); row.appendChild(plus); menu.appendChild(row);
    } else {
      const cur = this.ov('vc:' + id, st.state), opts = (st.attributes && st.attributes.options) || [];
      opts.forEach((op) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = op === cur ? 'on' : '';
        b.textContent = o.s.kind === 'mode' ? (MODE[op] ? S[MODE[op]] : tidy(op)) : tidy(op);
        b.addEventListener('click', (e) => {
          e.stopPropagation(); this._vcMenuClose();
          if (op === cur) return;
          this.call('select', 'select_option', { entity_id: id, option: op });
          this.override('vc:' + id, op, 6000); S0.ver++; this._updateVacuum(); this._vcLater();
        });
        menu.appendChild(b);
      });
      if (!opts.length) return;
    }
    if (this._phone) { const x = document.createElement('button'); x.type = 'button'; x.className = 'mx'; x.textContent = S.close; x.addEventListener('click', (e) => { e.stopPropagation(); this._vcMenuClose(); }); menu.appendChild(x); } /* a visible way to close the sheet */
    menu.classList.add('show'); S0.menu = id;
    let ax = 0, ay = 0, n = anchor; const wrap = $('vcWrap');
    while (n && n !== wrap) { ax += n.offsetLeft; ay += n.offsetTop; n = n.offsetParent; }
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(ax, 1280 - w - 8)) + 'px';
    menu.style.top = (ay + anchor.offsetHeight + 4 + h > 790 ? Math.max(8, ay - h - 4) : ay + anchor.offsetHeight + 4) + 'px';
  },
  _vcMenuClose() { const S0 = this._vc; if (!S0) return; S0.menu = null; const m = S0.$('vcMenu'); if (m) m.classList.remove('show'); },

  /* the ⋯ menu: the robot's other settings, each opening its own choices */
  _vcMore() {
    const S0 = this._vc, $ = S0.$, menu = $('vcMenu'), anchor = $('vcMore');
    if (S0.menu === 'more') { this._vcMenuClose(); return; }
    menu.innerHTML = '';
    S0.set.forEach((o) => {
      const s = this.st(o.s.entity), v = this.ov('vc:' + o.s.entity, s ? s.state : undefined);
      const tx = bad(v) || v === undefined ? '–' : o.s.kind === 'wet' ? t('n_of', { n: Math.round(parseFloat(v)), max: (s && s.attributes && s.attributes.max) || 32 }) : o.s.kind === 'mode' ? this._vcModeLabel(v) : tidy(v);
      const b = document.createElement('button'); b.type = 'button'; b.textContent = (o.s.label || this.name(o.s.entity)) + ' · ' + tx;
      b.addEventListener('click', (e) => { e.stopPropagation(); this._vcMenuClose(); this._vcMenu(o, anchor); });
      menu.appendChild(b);
    });
    if (this._phone) { const x = document.createElement('button'); x.type = 'button'; x.className = 'mx'; x.textContent = S.close; x.addEventListener('click', (e) => { e.stopPropagation(); this._vcMenuClose(); }); menu.appendChild(x); }
    menu.classList.add('show'); S0.menu = 'more';
    let ax = 0, ay = 0, n = anchor; const wrap = $('vcWrap');
    while (n && n !== wrap) { ax += n.offsetLeft; ay += n.offsetTop; n = n.offsetParent; }
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(ax + anchor.offsetWidth - w, 1280 - w - 8)) + 'px';
    menu.style.top = Math.max(8, ay - h - 6) + 'px';
  },

  /* ---------- controls ---------- */
  _vcAct(k) {
    const c = this._vcc, S0 = this._vc, e = { entity_id: c.entity }, name = this._vcName();
    if (k === 'pause' || k === 'stop' || k === 'dock') {
      const svc = { pause: 'pause', stop: 'stop', dock: 'return_to_base' }[k];
      this.call('vacuum', svc, e); this._vcToast({ pause: S.pausing, stop: S.stopping, dock: t('sending_to_dock', { name }) }[k]); this._vcLater(); return;
    }
    if (k === 'resume') { this._vcAsk({ title: S.resume_q, text: t('resume_text', { name }), label: S.resume, calls: [['vacuum', 'start', e]], msg: S.resuming }); return; }
    if (k !== 'go' || !S0.can) return;
    // the mode first (if it has to change), then the clean
    const calls = [], ms = S0.modeSet, mc = ms ? modeChoices(this.st(ms.entity)) : null, want = S0.mode && mc && mc[S0.mode] ? MODE_OPT[S0.mode] : null;
    if (want && want !== this.sv(ms.entity)) calls.push(['select', 'select_option', { entity_id: ms.entity, option: want }]);
    const modeTxt = this._vcModeLabel(want || (ms ? this.sv(ms.entity) : undefined));
    if (S0.sel.length) {
      const list = this._vcRoomList(), ids = roomOrder(S0.sel, list), names = ids.map((id) => (list.find((r) => r.id === id) || {}).name || t('room_n', { n: id }));
      calls.push(['dreame_vacuum', 'vacuum_clean_segment', { entity_id: c.entity, segments: ids }]);
      this._vcAsk({ title: t('clean_q', { label: names.reduce((a, x) => (a ? t('x_then_y', { x: a, y: x }) : x), '') }),
        text: modeTxt ? t('clean_rooms_mode', { name, mode: modeTxt }) : t(ids.length > 1 ? 'clean_rooms_text' : 'clean_room_text', { name }),
        label: S.clean, calls, msg: t('starting_x', { x: names.join(', ') }), mode: want, after: () => { S0.queue = { ids, names, t: Date.now(), seen: false, hi: -1 }; } });
      return;
    }
    const cs = c.clean_script || {};
    if (isEnt(cs.entity)) { calls.push(['script', 'turn_on', { entity_id: cs.entity }]); this._vcAsk({ title: cs.confirm_title || S.start_cleaning_q, text: cs.description || t('clean_text', { name }), label: S.clean, calls, msg: cs.toast || S.starting_clean, mode: want }); }
    else { calls.push(['vacuum', 'start', e]); this._vcAsk({ title: S.start_cleaning_q, text: t('clean_text', { name }), label: S.clean, calls, msg: S.starting_clean, mode: want }); }
  },
  _vcF1Act(f, k) {
    const e = { entity_id: f.v.entity }, name = f.v.name || this.name(f.v.entity), cs = f.v.clean_script || {};
    if (k === 'start') {
      const lc = name.charAt(0).toLowerCase() + name.slice(1);
      this._vcAsk({ title: t('start_x_q', { name: lc }), text: S.start_text, label: S.start, calls: [isEnt(cs.entity) ? ['script', 'turn_on', { entity_id: cs.entity }] : ['vacuum', 'start', e]], msg: t('starting_the', { x: lc }) });
      return;
    }
    const svc = { pause: 'pause', stop: 'stop', dock: 'return_to_base' }[k];
    this.call('vacuum', svc, e); this._vcToast({ pause: S.pausing, stop: S.stopping, dock: S.sending_it_to_dock }[k]); this._vcLater();
  },
  _vcAsk(spec) {
    const S0 = this._vc, $ = S0.$, h = new Date().getHours(), c = this._vcc;
    S0.pend = spec; S0.guard = Date.now() + 400;
    $('vcCT').textContent = spec.title; $('vcCP').textContent = spec.text;
    const night = !spec.day && (h >= c.night_from || h < c.night_to);
    $('vcCN').textContent = night ? S.night_sure : ''; $('vcCN').style.display = night ? '' : 'none';
    $('vcCG').textContent = spec.label; $('vcConf').classList.add('show');
    setTimeout(() => { try { $('vcCX').focus({ preventScroll: true }); } catch (e) { /* not shown */ } }, 30);
  },
  _vcClose() { const S0 = this._vc; if (!S0) return; S0.pend = null; const n = S0.$('vcConf'); if (n) n.classList.remove('show'); },
  /* runs the calls one after the other: the rooms go only once the mode has been set */
  async _vcGo() {
    const S0 = this._vc; if (!S0 || !S0.pend || Date.now() < S0.guard) return;
    const p = S0.pend; this._vcClose();
    if (p.mode && S0.modeSet) this.override('vc:' + S0.modeSet.entity, p.mode, 8000);
    S0.sel = []; S0.mode = null; S0.ver++; this._vcToast(p.msg); this._updateVacuum();
    try {
      for (const x of p.calls) await this.call(x[0], x[1], x[2]);
      if (p.after) p.after();
    } catch (e) { console.warn('[oriel] vacuum call', e); this._vcToast(S.vc_failed); }
    S0.ver++; S0.sig = null; this._updateVacuum(); this._vcLater();
  },
  _vcLater() { this.debounce('vcRef', 2500, () => { const S0 = this._vc; if (S0 && S0.vis) { S0.ver++; this._updateVacuum(); } }); },
  _vcToast(tx) {
    const S0 = this._vc, e = S0.$('vcToast'); if (!e) return; e.textContent = tx; e.style.display = 'block';
    clearTimeout(S0.toastT); S0.toastT = setTimeout(() => { e.style.display = 'none'; }, 2600);
  },
};

registerPage({
  key: 'vacuum', icon: 'vacuum',
  label() { return S.page_vacuum; },
  css: CSS,
  enabled(c) { return (c.vacuum.vacuums || []).some((v) => v && isEnt(v.entity)); },
  init() { return this._vcInitPage(); },
  update() { this._updateVacuum(); },
  stop() { this._vcStop(); },
  methods: VacuumExt,
});
