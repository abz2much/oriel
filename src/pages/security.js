/* Security page, camera first: the latest camera large with the others underneath and a 24-hour strip of events;
   on the right the house status (a pulsing shield and Change mode), doors and windows as room tiles, and batteries.
   Read-only: it never calls a service. Change mode opens the alarm's own dialog, which asks for the code. Live camera
   video only starts on a tap and stops on Stop, when you leave the page, when the tab is hidden, and after live_seconds.
   Everything comes from config.security. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { hasEntities } from '../config.js';
import { isEnt, hm, bad, sameDay, esc } from '../util.js';
import { STATE, CAM, SEC } from '../theme/fixed.js';
import { createLiveCard } from '../live-card.js';
import { featuredCamera, roomTiles, stripMarks, armBands, batteryRows } from './security-data.js';

const STATES = {
  disarmed: { l: 'alarm_disarmed', c: STATE.green[0], t: STATE.green[1], an: 'scRing 4s' },
  armed_home: { l: 'alarm_armed_home', c: STATE.teal[0], t: STATE.teal[1], an: 'scRing 2.6s' },
  armed_night: { l: 'alarm_armed_night', c: STATE.teal[0], t: STATE.teal[1], an: 'scRing 2.6s' },
  armed_away: { l: 'alarm_armed_away', c: STATE.away[0], t: STATE.away[1], an: 'scRing 2.6s' },
  armed_vacation: { l: 'alarm_armed_vacation', c: STATE.away[0], t: STATE.away[1], an: 'scRing 2.6s' },
  armed_custom_bypass: { l: 'alarm_armed_custom', c: STATE.teal[0], t: STATE.teal[1], an: 'scRing 2.6s' },
  arming: { l: 'alarm_arming', c: STATE.amber[0], t: STATE.amber[1], an: 'scRing 1s' },
  pending: { l: 'alarm_pending', c: STATE.amber[0], t: STATE.amber[1], an: 'scRing 1s' },
  triggered: { l: 'alarm_triggered', c: STATE.red[0], t: STATE.red[1], an: 'scRing .6s' },
  unknown: { l: 'alarm_unknown', c: STATE.grey[0], t: STATE.grey[1], an: 'none' },
};
const P = {
  shield: 'M12 2.5l8 3.2v6.1c0 4.9-3.4 8.4-8 10.2-4.6-1.8-8-5.3-8-10.2V5.7z', door: 'M6 21V4a1 1 0 011-1h10a1 1 0 011 1v17M4 21h16M14 12h.01',
  doorOpen: 'M6 21V4l8-1.5v20L6 21zM14 3h4v18h-4M4 21h16M11 12h.01', win: 'M5 3h14v18H5zM12 3v18M5 12h14', winOpen: 'M5 3h14v18H5zM5 3l7 3v15l-7-3zM12 12h7',
  cam: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-4 4.5-6 8-6s7 2 8 6', play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4',
  check: 'M8.5 12l2.5 2.5 4.5-5',
};
const ic = (n, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
const words = (v) => String(v).replace(/_/g, ' ');
const isWin = (it) => (it.window !== undefined ? !!it.window : /window|win\b/i.test((it.label || '') + ' ' + (it.name || '') + ' ' + it.entity));

const CSS = `
#pgSecurity .abs{position:absolute}
#scWrap{position:absolute;left:var(--dx,0px);top:0;width:1280px;height:800px;pointer-events:none}
#scWrap>*{pointer-events:auto}
#pgSecurity .ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
#pgSecurity .scHd{display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:500;gap:8px;min-height:26px}
#pgSecurity .scHd small{font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pgSecurity .chip{height:26px;font-size:12px;padding:0 10px;white-space:nowrap;position:relative;cursor:pointer}
#pgSecurity .chip::after{content:"";position:absolute;left:-3px;right:-3px;top:min(0px,calc(50% - 23px));bottom:min(0px,calc(50% - 23px))}
#pgSecurity .chip.bad{background:rgb(var(--oriel-bad-bg));color:rgb(var(--oriel-bad));border-color:rgb(var(--oriel-bad-line-2))}
#pgSecurity .chip.ok{background:rgba(var(--oriel-ok-fill),.55);color:rgb(var(--oriel-ink))}
#pgSecurity .chip.warn{background:rgb(var(--oriel-warn-bg));color:rgb(var(--oriel-warn));border-color:rgb(var(--oriel-warn-line))}
#scFeat,#scThumbs,#scStrip,#scHero,#scDoors,#scBat{border-radius:26px}
/* the featured camera: a picture, so its text is always white */
#scFeat{left:100px;top:84px;width:760px;height:410px;overflow:hidden;background:linear-gradient(150deg,${CAM.tileA},${CAM.tileB});color:${CAM.text};cursor:pointer}
#scFeat.tall{height:534px}
#scFeat img,.scTh img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none}
#scFeat .scLive{position:absolute;inset:0;background:${CAM.video};display:none;color:${CAM.text};font-size:13px;align-items:center;justify-content:center}
#scFeat.live .scLive{display:flex} #scFeat .scLive>*{width:100%;height:100%;display:block}
#scFeat .scL{position:absolute;left:22px;top:16px;font-size:20px;font-weight:500;text-shadow:0 1px 6px ${CAM.shadow};z-index:3;white-space:nowrap}
#scFeat .scTag{position:absolute;right:16px;top:16px;height:28px;padding:0 12px;border-radius:14px;font-size:13px;font-weight:600;display:none;align-items:center;z-index:3;background:var(--sc-amber);color:#2a1704}
#scFeat .scTag.on{display:flex} #scFeat .scTag.mo{background:${CAM.chip};color:${CAM.text}}
#scFeat .scTm{position:absolute;left:22px;bottom:16px;font-size:13px;color:${CAM.soft};text-shadow:0 1px 4px ${CAM.shadow};z-index:3;white-space:nowrap}
#scFeat .scBt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:76px;height:76px;border-radius:38px;background:${CAM.btn};border:1px solid ${CAM.btnLine};display:grid;place-items:center;color:${CAM.text};cursor:pointer;padding:0;z-index:4;backdrop-filter:blur(8px)}
#scFeat .scBt .ic{width:30px;height:30px;fill:currentColor;stroke:none}
#scFeat.live .scBt{top:auto;bottom:14px;left:auto;right:14px;transform:none;width:48px;height:48px;border-radius:24px;background:${CAM.btnLive}}
#scFeat.live .scBt .ic{width:20px;height:20px}
/* a chosen live card: fitted inside the box without cropping; its own controls run along its bottom, so Oriel's Stop moves to the top right and the time and tag hide */
#scFeat.chosen .scLive>*{height:auto;min-height:100%;flex:none} /* _scFit narrows a card taller than the box */
#scFeat.chosen.live .scTm,#scFeat.chosen.live .scTag{display:none} #scFeat.chosen.live .scBt{top:14px;bottom:auto}
#scFeat.off{opacity:.6}#scFeat.off .scBt{display:none}
#scNova{position:absolute;left:22px;right:120px;bottom:40px;z-index:3;font-size:13px;line-height:1.4;text-shadow:0 1px 4px ${CAM.shadow};display:none}
#scNova.on{display:block} #scNova div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
#scNova b{font-weight:600;margin-right:6px}
#scThumbs{left:100px;top:506px;width:760px;height:112px;display:grid;gap:12px;grid-template-columns:repeat(4,1fr)}
.scTh{position:relative;border-radius:18px;overflow:hidden;background:linear-gradient(150deg,${CAM.tileA},${CAM.tileB});color:${CAM.text};cursor:pointer;border:0;padding:0;font:inherit;text-align:left}
.scTh .scL{position:absolute;left:12px;top:9px;font-size:14px;font-weight:500;text-shadow:0 1px 4px ${CAM.shadow};z-index:2;white-space:nowrap}
.scTh .scB{position:absolute;right:8px;top:8px;height:20px;padding:0 8px;border-radius:10px;font-size:12px;font-weight:600;background:${CAM.chip};display:none;align-items:center;z-index:2}
.scTh .scB.on{display:flex} .scTh .scB.p{background:var(--sc-amber);color:#2a1704}
.scTh .scTm{position:absolute;left:12px;bottom:8px;font-size:12px;color:${CAM.soft};text-shadow:0 1px 4px ${CAM.shadow};z-index:2}
.scTh.off{opacity:.55}
#scStrip{left:100px;top:630px;width:760px;height:146px;padding:12px 20px}
#scStrip.top{top:84px}
#scBar{position:relative;height:46px;margin-top:6px;border-radius:12px;background:var(--sc-track)}
.scBand{position:absolute;top:0;bottom:0;background:var(--sc-band);border-left:2px solid var(--sc-band-edge);border-right:2px solid var(--sc-band-edge)}
.scBand.l0{border-left:0;border-radius:12px 0 0 12px}.scBand.r0{border-right:0;border-radius:0 12px 12px 0}
.scDot{position:absolute;top:50%;width:44px;height:44px;transform:translate(-50%,-50%);display:grid;place-items:center;border:0;background:none;padding:0;cursor:pointer;color:var(--k-ink)}
.scDot::before{content:"";position:absolute;width:28px;height:28px;border-radius:14px;background:var(--k);border:2px solid var(--sc-ring)}
.scDot .ic{width:15px;height:15px;position:relative;stroke-width:2.2}
.scDot.sel::before{box-shadow:0 0 0 3px var(--k)}
.scDot b{position:absolute;right:0;top:0;min-width:18px;height:18px;border-radius:9px;background:rgb(var(--oriel-ink));color:var(--sc-ring);font-size:12px;font-weight:700;display:grid;place-items:center;padding:0 4px}
#scTks{position:relative;height:16px;margin-top:3px}
.scTk{position:absolute;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));transform:translateX(-50%);white-space:nowrap}
.scTk:first-child{transform:none}.scTk:last-child{transform:translateX(-100%)}
#scCapt{display:block;margin-top:8px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;min-height:20px;background:none;border:0;padding:0;color:inherit;font-family:inherit;text-align:left;width:100%}
/* status: the shield's rings are the page's one animation */
#scHero{left:876px;top:84px;width:380px;height:248px;padding:18px 20px;overflow:hidden;background-image:radial-gradient(circle at 100% 0%,color-mix(in srgb,var(--gc) 18%,transparent),transparent 60%)}
#scHero.alert{background-color:rgb(var(--oriel-bad-bg))}
.scTop{display:flex;align-items:center;gap:14px}
.scShield{position:relative;width:66px;height:66px;flex:none;cursor:pointer}
.scShield svg{position:relative;width:66px;height:66px;fill:color-mix(in srgb,var(--gc) 22%,transparent);stroke:var(--gt);stroke-width:1.3;stroke-linejoin:round}
.scShield svg .ck{fill:none;stroke-width:1.8;stroke-linecap:round}
.scShield i{position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--gc);opacity:0;animation:var(--an,none) infinite ease-out}
.scShield i+i{animation-delay:calc(var(--d,2.6s) / 2)}
@keyframes scRing{0%{transform:scale(.8);opacity:.7}100%{transform:scale(1.45);opacity:0}}
@media (prefers-reduced-motion:reduce){.scShield i{animation:none!important;opacity:.6;transform:none}}
#scState{font-size:32px;font-weight:300;line-height:1.05;cursor:pointer;flex:1;min-width:0}
#scMode{position:absolute;right:16px;top:16px;height:44px;border-radius:22px;padding:0 16px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;background:color-mix(in srgb,var(--gc) 16%,transparent);border:1px solid color-mix(in srgb,var(--gc) 50%,transparent);color:rgb(var(--oriel-ink))}
#scMode:disabled{opacity:.5;cursor:default}
#scHero .scTop{padding-right:118px}
#scSub{font-size:14px;margin-top:10px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scWho{font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#scPanels{display:flex;gap:6px;margin-top:8px;overflow:hidden;flex-wrap:nowrap}
#scPanels .chip{flex:0 1 auto;min-width:0} #scPanels .chip.last{flex:none} #scPanels .chip .tx{min-width:0;overflow:hidden;text-overflow:ellipsis}   /* panel names shorten with …; "Last alarm" always shows whole */
.scStats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
.scSt{border-radius:14px;background:rgba(var(--oriel-ink),.06);padding:7px 10px;cursor:pointer;min-width:0}
.scSt b{display:block;font-size:19px;font-weight:400;white-space:nowrap}
.scSt span{font-size:12px;color:rgba(var(--oriel-ink),.88);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.scSt.lo b{color:var(--sc-amber-ink)}
#scDoors{left:876px;top:344px;width:380px;height:250px;padding:14px 18px;display:flex;flex-direction:column}
#scTiles{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;grid-auto-rows:minmax(0,1fr);overflow:auto}
#scTiles.c3{grid-template-columns:1fr 1fr 1fr}
.scTile{border-radius:14px;background:rgba(var(--oriel-ink),.05);padding:6px 10px;cursor:pointer;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:3px;min-height:38px}
.scTile.hot{box-shadow:inset 0 0 0 1.5px var(--sc-amber)}
.scTr{display:flex;align-items:center;gap:6px;min-width:0}
.scTn{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.scPp{width:9px;height:9px;border-radius:5px;flex:none;display:none}
.scPp.on{display:block;background:var(--sc-here);box-shadow:0 0 0 4px color-mix(in srgb,var(--sc-here) 22%,transparent)}
.scPp.off{display:block;background:rgba(var(--oriel-ink),.25)}
.scIcs{display:flex;align-items:center;gap:3px;min-width:0}
.scIc{width:22px;height:22px;display:grid;place-items:center;border:0;background:none;padding:0;cursor:pointer;color:var(--sc-closed);position:relative}
.scIc .ic{width:18px;height:18px}
.scIc.open{color:var(--sc-amber)} .scIc.na{color:rgba(var(--oriel-ink),.35)}
.scOw{font-size:12px;font-weight:600;color:var(--sc-amber-ink);margin-left:4px;white-space:nowrap}
#scBat{left:876px;top:606px;width:380px;height:170px;padding:14px 18px;display:flex;flex-direction:column;overflow:hidden}
#scBl{margin-top:6px;display:flex;flex-direction:column;gap:5px}
.scBr{display:grid;grid-template-columns:112px 1fr 82px;gap:10px;align-items:center;font-size:13px;cursor:pointer;min-height:20px}
.scBr span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scBr .tr{height:8px;border-radius:4px;background:var(--sc-track);overflow:hidden;display:block}
.scBr .tr i{display:block;height:100%;border-radius:4px;background:var(--lv)}
.scBr em{font-style:normal;text-align:right;color:var(--lv-ink);white-space:nowrap}
#scMore{font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:2px}
#scHubs{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
`;
const HTML = () => `<div id="scWrap">
  <div id="scFeat" class="abs">
    <img alt=""><div class="scLive"></div><span class="scL"></span><span class="scTag"></span>
    <div id="scNova"></div>
    <button type="button" class="scBt" aria-label="${esc(S.play)}">${ic('play')}</button><span class="scTm">–</span>
  </div>
  <div id="scThumbs" class="abs"></div>
  <div id="scStrip" class="abs glass">
    <div class="scHd"><span id="scEvT"></span><small id="scEvS"></small></div>
    <div id="scBar"></div><div id="scTks"></div>
    <button type="button" id="scCapt"></button>
  </div>
  <div id="scHero" class="abs glass mid">
    <button type="button" id="scMode">${esc(S.sc_change_mode)} ›</button>
    <div class="scTop"><div class="scShield"><i></i><i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P.shield}"/><path class="ck" d="${P.check}"/></svg></div><div id="scState">–</div></div>
    <div id="scSub"></div><div id="scWho"></div>
    <div id="scPanels"></div>
    <div class="scStats"><div class="scSt" id="scS1"><b>–</b> <span></span></div><div class="scSt" id="scS2"><b>–</b> <span></span></div><div class="scSt" id="scS3"><b>–</b> <span></span></div></div>
  </div>
  <div id="scDoors" class="abs glass">
    <div class="scHd"><span>${esc(S.doors_and_windows)}</span><span class="chip ok" id="scOpenChip">–</span></div>
    <div id="scTiles"></div>
  </div>
  <div id="scBat" class="abs glass">
    <div class="scHd"><span>${esc(S.sc_batteries)}</span><span style="display:flex;gap:6px"><span class="chip" id="scTamper">–</span><span class="chip" id="scBatPill">–</span></span></div>
    <div id="scBl"></div><div id="scMore"></div><div id="scHubs"></div>
  </div>
</div>`;

const SecurityExt = {
  _scInitPage() {
    const pg = document.createElement('div');
    pg.id = 'pgSecurity'; pg.innerHTML = HTML();
    const $ = (id) => pg.querySelector('#' + id);
    const c = this._c.security;
    this._scc = Object.assign({}, c, { alarm: isEnt(c.alarm) ? c.alarm : this._c.general.alarm, events_hours: Number(c.events_hours) > 0 ? Number(c.events_hours) : 24 });
    this._sc = { pg, $, vis: false, tm: null, n: 0, events: null, alarmEv: [], evOk: true, evBusy: false, live: null, tok: 0, liveTimer: null, feat: -1, pick: null, sel: null };
    this._scBuild();
    // visibility is read from the page's own class, so timers and streams follow whichever page is showing
    this._sc.obs = new MutationObserver(() => this._scVis()); this._sc.obs.observe(pg, { attributes: true, attributeFilter: ['class'] });
    this._sc.onVis = () => { if (document.hidden) this._scStopLive(); };
    document.addEventListener('visibilitychange', this._sc.onVis);
    return pg;
  },
  _scTap(node, id) { if (!node || !isEnt(id)) return; this.tap(node, (e) => { e.stopPropagation(); this.moreInfo(id); }); },
  _scList(e) { return [].concat(e || []).map((x) => (typeof x === 'string' ? { entity: x } : x)).filter((x) => x && isEnt(x.entity)); },

  _scBuild() {
    const c = this._scc, S0 = this._sc, $ = S0.$;
    // status
    const hasAlarm = isEnt(c.alarm);
    this._scTap($('scState'), c.alarm); this._scTap(S0.pg.querySelector('.scShield'), c.alarm);
    $('scMode').addEventListener('click', (e) => { e.stopPropagation(); this.moreInfo(c.alarm); });
    S0.linked = (c.linked_panels || []).map((p) => ({ p, ents: this._scList(p.entities) })).filter((x) => x.ents.length).map((x) => {
      const s = document.createElement('span'); s.className = 'chip'; s.innerHTML = '<span class="tx"></span>'; $('scPanels').appendChild(s); this._scTap(s, x.ents[0].entity);
      return Object.assign(x, { el: s, tx: s.firstChild, mm: 0 });
    });
    S0.cLast = document.createElement('span'); S0.cLast.className = 'chip last'; $('scPanels').appendChild(S0.cLast); this._scTap(S0.cLast, c.alarm);
    // doors and windows, merged with presence into room tiles
    S0.open = []; S0.tiles = [];
    const tiles = roomTiles(c.openings, c.presence);
    $('scTiles').classList.toggle('c3', tiles.length > 8);
    tiles.forEach((tl) => {
      const d = document.createElement('div'); d.className = 'scTile';
      d.innerHTML = '<div class="scTr"><span class="scTn"></span><span class="scPp" role="img"></span></div><div class="scIcs"></div>';
      d.querySelector('.scTn').textContent = tl.name;
      const T = { tl, d, pp: d.querySelector('.scPp'), ics: [], ow: null };
      tl.sensors.forEach((it) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'scIc'; const w = isWin(it); b.innerHTML = ic(w ? 'win' : 'door');
        const label = it.label || it.name || this.name(it.entity); b.setAttribute('aria-label', label);
        this._scTap(b, it.entity); d.querySelector('.scIcs').appendChild(b);
        const r = { it: Object.assign({ label }, it), b, w }; T.ics.push(r); S0.open.push(r);
      });
      if (tl.sensors.length) { T.ow = document.createElement('span'); T.ow.className = 'scOw'; d.querySelector('.scIcs').appendChild(T.ow); }
      this.tap(d, () => { const o = T.ics.find((r) => this.sv(r.it.entity) === 'on'); const id = o ? o.it.entity : tl.presence.find((x) => this.sv(x) === 'on') || (T.ics[0] ? T.ics[0].it.entity : tl.presence[0]); this.moreInfo(id); });
      $('scTiles').appendChild(d); S0.tiles.push(T);
    });
    $('scDoors').classList.toggle('hide', !tiles.length);
    // cameras: one featured, the rest as thumbnails
    S0.cams = (c.cameras || []).filter((x) => x && isEnt(x.camera)).slice(0, 6).map((cfg) => ({ cfg }));
    const F = { el: $('scFeat'), img: $('scFeat').querySelector('img'), live: $('scFeat').querySelector('.scLive'), btn: $('scFeat').querySelector('.scBt'), nm: $('scFeat').querySelector('.scL'), tm: $('scFeat').querySelector('.scTm'), tag: $('scFeat').querySelector('.scTag') };
    S0.F = F;
    F.img.addEventListener('load', () => { F.img.style.display = 'block'; F.tm.textContent = t('snapshot_at', { t: hm(new Date()) }); });
    F.img.addEventListener('error', () => { F.img.style.display = 'none'; F.tm.textContent = S.no_snapshot; });
    F.btn.addEventListener('click', (e) => { e.stopPropagation(); this._scPlay(); });
    F.el.addEventListener('click', () => { const m = S0.cams[S0.feat]; if (m && !F.el.classList.contains('live')) this.moreInfo(m.cfg.camera); });
    $('scFeat').classList.toggle('hide', !S0.cams.length);
    $('scThumbs').classList.toggle('hide', S0.cams.length < 2);
    $('scFeat').classList.toggle('tall', S0.cams.length === 1);
    $('scThumbs').style.gridTemplateColumns = `repeat(${Math.max(4, S0.cams.length - 1)},1fr)`;
    // the strip moves up when there are no cameras
    $('scStrip').classList.toggle('top', !S0.cams.length);
    $('scEvT').textContent = t('last_n_hours', { n: c.events_hours });
    $('scEvS').textContent = S.sc_strip_hint;
    $('scCapt').addEventListener('click', () => { const o = S0.sel; if (o && isEnt(o.e)) this.moreInfo(o.e); });
    $('scStrip').classList.toggle('hide', !this._scEvIds().length);
    // batteries
    // bound once here: _scHero runs on every update and keeps S0.openNow current
    this.tap($('scS1'), () => { const f = (S0.openNow || [])[0] || S0.open[0]; if (f) this.moreInfo(f.it.entity); });
    this.tap($('scTamper'), () => { if (S0.tamperOn && S0.tamperOn[0]) this.moreInfo(S0.tamperOn[0]); });
    $('scBat').classList.toggle('hide', !((c.batteries || []).length || (c.hubs || []).length || S0.open.length));
    $('scHero').classList.toggle('hide', !hasAlarm && !S0.open.length);
    S0.thumbSig = '';
  },

  /* ---------- visibility and timers ---------- */
  _scVis() {
    const S0 = this._sc; if (!S0) return;
    const on = !S0.pg.classList.contains('off');
    if (on === S0.vis) return; S0.vis = on;
    if (on) { S0.n = 0; this._scSnaps(); this._scEvents(); S0.tm = setInterval(() => this._scTick(), (Number(this._scc.snapshot_seconds) || 30) * 1000); }
    else { clearInterval(S0.tm); S0.tm = null; this._scStopLive(); }
  },
  _scTick() { const S0 = this._sc; if (!S0 || !S0.vis) return; S0.n++; this._scSnaps(); if (S0.n % 2 === 0) this._scEvents(); },
  _scStop() {
    const S0 = this._sc; if (!S0) return;
    clearInterval(S0.tm); S0.tm = null; clearTimeout(S0.evT); this._scStopLive();
    if (S0.obs) S0.obs.disconnect();
    if (S0.onVis) document.removeEventListener('visibilitychange', S0.onVis);
    S0.vis = false;
  },

  /* ---------- cameras ---------- */
  _scPic(cam, img) {
    const ms = (Number(this._scc.snapshot_seconds) || 30) * 1000, s = this.st(cam), pic = s && s.attributes && s.attributes.entity_picture;
    if (!s || bad(s.state) || !pic) { img.style.display = 'none'; return false; }
    const src = pic + (pic.indexOf('?') >= 0 ? '&' : '?') + 'sc=' + Math.floor(Date.now() / ms);
    if (img.getAttribute('src') !== src) img.src = src;
    return true;
  },
  _scSnaps() {
    const S0 = this._sc; if (!S0) return;
    const m = S0.cams[S0.feat];
    if (m && !S0.F.el.classList.contains('live')) {
      const s = this.st(m.cfg.camera);
      if (!s || bad(s.state)) S0.F.tm.textContent = S.not_available;
      else if (!this._scPic(m.cfg.camera, S0.F.img)) S0.F.tm.textContent = S.no_snapshot;
    }
    (S0.th || []).forEach((x) => { const ok = this._scPic(x.cfg.camera, x.img); x.tm.textContent = ok ? '' : (bad(this.sv(x.cfg.camera)) ? S.not_available : S.no_snapshot); });
  },
  async _scPlay() {
    const S0 = this._sc, F = S0.F, m = S0.cams[S0.feat]; if (!m) return;
    if (F.el.classList.contains('live')) { this._scStopLive(); return; } // also while loading, or after a failed load
    const tok = ++S0.tok;
    F.live.textContent = S.starting; F.el.classList.add('live'); F.btn.innerHTML = ic('stop'); F.btn.setAttribute('aria-label', S.stop);
    try {
      const { card, chosen } = await createLiveCard(m.cfg.camera, m.cfg, this._c.general);
      if (S0.tok !== tok) return;           // stopped while the card was loading
      card.hass = this._h; F.live.textContent = ''; F.live.appendChild(card);
      S0.live = { card }; F.el.classList.toggle('chosen', chosen);
      if (chosen) { S0.ro = new ResizeObserver(() => this._scFit()); S0.ro.observe(card); }
      if (!chosen) S0.liveTimer = setTimeout(() => this._scStopLive(), (Number(this._scc.live_seconds) || 120) * 1000); /* a chosen card runs its own timer */
    } catch (e) {
      console.warn('[oriel] security live view failed', e);
      if (S0.tok === tok) F.live.textContent = S.live_unavailable;
    }
  },
  _scStopLive() {
    const S0 = this._sc; if (!S0) return;
    S0.tok++; clearTimeout(S0.liveTimer); S0.liveTimer = null;
    if (S0.ro) { S0.ro.disconnect(); S0.ro = null; } S0.last = null; S0.fixed = false;
    const F = S0.F;
    if (F && F.el.classList.contains('live')) { F.el.classList.remove('live', 'chosen'); F.live.textContent = ''; F.btn.innerHTML = ic('play'); F.btn.setAttribute('aria-label', S.play); }
    S0.live = null;
  },
  /* a chosen card taller than the featured box: narrow it so it keeps its shape (centred, never cropped) */
  _scFit() {
    const S0 = this._sc, card = S0 && S0.live && S0.live.card; if (!card || !card.isConnected) return;
    const box = S0.F.live, h = card.offsetHeight, w = card.offsetWidth; if (!h || !w || S0.fixed) return;
    const last = S0.last; S0.last = { w, h };
    if (last && w < last.w - 1 && h >= last.h - 1) { S0.fixed = true; card.style.width = ''; return; } /* its height does not follow its width: leave it at full width */
    const want = Math.min(box.clientWidth, Math.floor(w * box.clientHeight / h));
    if (Math.abs(want - w) > 1) card.style.width = want + 'px';
  },
  /* what a camera last saw: its person sensor if it has one in the last day, else its motion sensor */
  _scSaw(cfg) {
    const now = Date.now();
    for (const [k, w] of [['person', S.person], ['motion', S.motion]]) {
      const s = isEnt(cfg[k]) ? this.st(cfg[k]) : null; if (!s || bad(s.state)) continue;
      const lc = Date.parse(s.last_changed); if (s.state !== 'on' && !(now - lc < 86400000)) continue;
      return { k, w, on: s.state === 'on', at: lc };
    }
    return null;
  },
  _scCamsUpdate() {
    const S0 = this._sc, $ = S0.$, F = S0.F; if (!S0.cams.length) return;
    const now = Date.now(), auto = featuredCamera(S0.cams.map((m) => m.cfg), this._h ? this._h.states : {}, now);
    const am = S0.cams[auto], autoKey = am ? auto + ':' + ['person', 'motion'].map((k) => { const s = isEnt(am.cfg[k]) && this.st(am.cfg[k]); return s ? s.last_changed : ''; }).join() : '';
    if (S0.pick && (now - S0.pick.at > 120000 || S0.pick.key !== autoKey)) S0.pick = null;
    let i = S0.pick ? S0.pick.i : auto;
    if (S0.live && S0.feat >= 0) i = S0.feat; // never swap away from live video
    if (i !== S0.feat) { S0.feat = i; this._scStopLive(); F.img.style.display = 'none'; F.img.removeAttribute('src'); this._scSnaps(); }
    S0.autoKey = autoKey;
    const m = S0.cams[S0.feat], st = this.st(m.cfg.camera), dead = !st || bad(st.state);
    F.nm.textContent = m.cfg.name || this.name(m.cfg.camera);
    F.el.classList.toggle('off', dead);
    if (dead && !F.el.classList.contains('live')) F.tm.textContent = S.not_available;
    const saw = this._scSaw(m.cfg);
    F.tag.classList.toggle('on', !!saw); F.tag.classList.toggle('mo', !!saw && saw.k === 'motion');
    if (saw) F.tag.textContent = t('sc_seen', { what: saw.w, t: saw.on ? S.sc_now : hm(new Date(saw.at)) });
    // thumbnails: every other camera, in config order
    const others = S0.cams.map((x, k) => k).filter((k) => k !== S0.feat), sig = others.join();
    if (sig !== S0.thumbSig) {
      S0.thumbSig = sig; $('scThumbs').textContent = '';
      S0.th = others.map((k) => {
        const x = S0.cams[k], b = document.createElement('button'); b.type = 'button'; b.className = 'scTh';
        b.innerHTML = '<img alt=""><span class="scL"></span><span class="scB"></span><span class="scTm"></span>';
        b.querySelector('.scL').textContent = x.cfg.name || this.name(x.cfg.camera);
        const o = { k, cfg: x.cfg, b, img: b.querySelector('img'), bd: b.querySelector('.scB'), tm: b.querySelector('.scTm') };
        o.img.addEventListener('load', () => { o.img.style.display = 'block'; });
        o.img.addEventListener('error', () => { o.img.style.display = 'none'; });
        b.addEventListener('click', (e) => { e.stopPropagation(); this._scStopLive(); S0.pick = { i: k, at: Date.now(), key: S0.autoKey }; this._scCamsUpdate(); });
        $('scThumbs').appendChild(b); return o;
      });
      this._scSnaps();
    }
    (S0.th || []).forEach((o) => {
      const s2 = this.st(o.cfg.camera); o.b.classList.toggle('off', !s2 || bad(s2.state));
      const sw = this._scSaw(o.cfg), fresh = sw && (sw.on || now - sw.at < 3600000);
      o.bd.classList.toggle('on', !!fresh); o.bd.classList.toggle('p', !!fresh && sw.k === 'person');
      if (fresh) o.bd.textContent = t('sc_seen', { what: sw.w, t: sw.on ? S.sc_now : hm(new Date(sw.at)) });
    });
    if (S0.live && S0.live.card) { try { S0.live.card.hass = this._h; } catch (e) { /* card gone */ } }
  },

  /* ---------- events (logbook) ---------- */
  _scEvIds() {
    const c = this._scc, S0 = this._sc, ids = [c.alarm, c.doorbell].filter(isEnt);
    S0.open.forEach((r) => ids.push(r.it.entity));
    S0.cams.forEach((m) => { if (isEnt(m.cfg.person)) ids.push(m.cfg.person); });
    return ids;
  },
  async _scEvents() {
    const S0 = this._sc, c = this._scc; if (!S0 || S0.evBusy || !this._h) return;
    const ids = this._scEvIds(); if (!ids.length) return;
    S0.evBusy = true;
    try {
      const now = new Date(), start = new Date(now.getTime() - c.events_hours * 3600000);
      const r = await this._h.callWS({ type: 'logbook/get_events', start_time: start.toISOString(), end_time: now.toISOString(), entity_ids: ids });
      S0.events = this._scBuildEvents(Array.isArray(r) ? r : []); S0.evOk = true;
    } catch (e) { console.warn('[oriel] security events failed', e); S0.evOk = false; }
    S0.evBusy = false;
    try { this._scStrip(); } catch (e) { console.warn('[oriel] security strip draw', e); }
  },
  _scBuildEvents(raw) {
    const c = this._scc, S0 = this._sc, now = Date.now(), lab = {}, camOf = {};
    S0.open.forEach((r) => { lab[r.it.entity] = { l: r.it.label, w: r.w }; });
    S0.cams.forEach((m) => { if (isEnt(m.cfg.person)) camOf[m.cfg.person] = m.cfg.name || this.name(m.cfg.camera); });
    const ts = (e) => { const w = e.when; return typeof w === 'number' ? (w > 1e12 ? w : w * 1000) : Date.parse(w); };
    const evs = raw.map((e) => ({ t: ts(e), id: e.entity_id, s: e.state })).filter((e) => Number.isFinite(e.t) && e.id).sort((a, b) => a.t - b.t);
    S0.alarmEv = evs.filter((e) => e.id === c.alarm).map((e) => ({ t: e.t, s: e.s }));
    const out = [], grp = {}, ALARM = { disarmed: S.ev_disarmed, armed_home: S.ev_armed_home, armed_away: S.ev_armed_away, armed_night: S.ev_armed_night, triggered: S.ev_triggered, pending: S.ev_pending };
    evs.forEach((e) => {
      if (e.id === c.alarm) { if (ALARM[e.s]) out.push({ t: e.t, i: 'shield', x: ALARM[e.s], hi: e.s === 'triggered', e: e.id }); return; }
      if (e.id === c.doorbell) {
        if (e.s !== 'on') return; const g = grp[e.id];
        if (g && e.t - g.t1 < 120000) { g.t1 = e.t; return; }
        grp[e.id] = { t1: e.t }; out.push({ t: e.t, i: 'bell', x: S.ev_doorbell, e: e.id }); return;
      }
      if (camOf[e.id]) {
        if (e.s !== 'on') return; const g = grp[e.id];
        if (g && e.t - g.t1 < 300000) { g.t1 = e.t; return; }
        grp[e.id] = { t1: e.t }; out.push({ t: e.t, i: 'cam', x: t('ev_person', { cam: camOf[e.id] }), e: e.id }); return;
      }
      const L = lab[e.id]; if (!L) return;
      let g = grp[e.id];
      if (e.s === 'on') {
        if (g && e.t - g.t1 < 600000) { g.n++; g.t1 = e.t; g.o.closed = false; }
        else { const o = { t: e.t, i: L.w ? 'win' : 'door', e: e.id, n: 1, closed: false, L: L.l }; g = grp[e.id] = { o, n: 1, t1: e.t }; out.push(o); }
        g.o.n = g.n;
      } else if (e.s === 'off' && g) { g.t1 = e.t; g.o.closed = true; }
    });
    out.forEach((o) => {
      if (o.L) {
        const still = this.sv(o.e) === 'on';
        o.x = t('ev_opened', { name: o.L }) + (o.closed ? S.ev_and_closed : (still ? S.ev_still_open : '')) + (o.n > 1 ? t('ev_times', { n: o.n }) : '');
      }
    });
    return out.filter((o) => now - o.t < c.events_hours * 3600000 + 60000).sort((a, b) => a.t - b.t);
  },
  /* the strip: alarm shading, a dot per event (close ones merged), hour labels, and a caption for the chosen dot */
  _scStrip() {
    const S0 = this._sc, $ = S0.$, c = this._scc, now = Date.now(), bar = $('scBar'), pal = this._scPal();
    bar.textContent = '';
    armBands(S0.alarmEv, now, c.events_hours, this.sv(c.alarm)).forEach(([a, b]) => {
      const d = document.createElement('span'); d.className = 'scBand' + (a <= 0 ? ' l0' : '') + (b >= 100 ? ' r0' : '');
      d.style.left = a + '%'; d.style.width = (b - a) + '%'; bar.appendChild(d);
    });
    const gap = bar.clientWidth ? Math.max(3, (32 / bar.clientWidth) * 100) : 3;   // 32 px: a dot is 28 px wide
    const marks = S0.events ? stripMarks(S0.events, now, c.events_hours, gap) : [];
    if (S0.sel && (S0.sel.auto || !marks.some((m) => m.e === S0.sel.e && m.t === S0.sel.t))) S0.sel = null;
    if (!S0.sel && marks.length) { const m = marks[marks.length - 1], last = m.items[m.items.length - 1]; S0.sel = { e: last.e, t: m.t, x: last.x, at: last.t, auto: true }; }
    marks.forEach((m) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'scDot'; b.dataset.k = m.hi ? 'hi' : m.i;
      const col = m.hi ? pal.hi : m.i === 'cam' ? pal.cam : m.i === 'shield' ? pal.shield : m.i === 'bell' ? pal.bell : pal.door;
      b.style.left = m.x + '%'; b.style.setProperty('--k', col[0]); b.style.setProperty('--k-ink', col[1]);
      b.innerHTML = ic(m.i === 'cam' ? 'cam' : m.i) + (m.n > 1 ? `<b>${m.n}</b>` : '');
      const last = m.items[m.items.length - 1];
      b.setAttribute('aria-label', hm(new Date(last.t)) + ' · ' + last.x + (m.n > 1 ? ' · ' + t('sc_n_events', { n: m.n }) : ''));
      b.addEventListener('click', (e) => { e.stopPropagation(); S0.sel = { e: last.e, t: m.t, x: last.x, at: last.t }; this._scCapt(); bar.querySelectorAll('.scDot').forEach((x) => x.classList.toggle('sel', x === b)); });
      if (S0.sel && S0.sel.e === last.e && S0.sel.t === m.t) b.classList.add('sel');
      bar.appendChild(b);
    });
    // hour labels at the ends and quarters
    const tk = $('scTks'); tk.textContent = '';
    [0, 25, 50, 75, 100].forEach((p) => { const s = document.createElement('span'); s.className = 'scTk'; s.style.left = p + '%'; s.textContent = p === 100 ? S.sc_now : hm(new Date(now - c.events_hours * 3600000 * (1 - p / 100))); tk.appendChild(s); });
    $('scEvS').textContent = S0.evOk ? S.sc_strip_hint : S.could_not_refresh;
    this._scCapt();
  },
  _scCapt() {
    const S0 = this._sc, cap = S0.$('scCapt'), n = this._scc.events_hours;
    if (S0.events === null) { cap.textContent = S0.evOk ? S.loading : S.events_unavailable; return; }
    if (!S0.sel) { cap.textContent = t('nothing_to_report', { n }); return; }
    cap.textContent = hm(new Date(S0.sel.at)) + ' · ' + S0.sel.x;
  },

  /* ---------- update ---------- */
  _scPal() { return this._dark ? SEC.dark : SEC.light; },
  _updateSecurity() {
    if (!this._sc) return;
    const run = (name, fn) => { try { fn.call(this); } catch (e) { console.warn('[oriel] security ' + name, e); } };
    run('colours', this._scColours); run('hero', this._scHero); run('nova', this._scNova); run('tiles', this._scTiles);
    run('cameras', this._scCamsUpdate); run('batteries', this._scBatteries);
    run('events', function () {
      // refresh the events soon after the alarm, a door, the doorbell or a person sensor changes, not only on the timer
      const S0 = this._sc, c = this._scc, a = this.st(c.alarm);
      const sig = (a ? a.state + a.last_changed : '') + '|' + S0.open.map((r) => (this.sv(r.it.entity) === 'on' ? 1 : 0)).join('') + this.sv(c.doorbell) + S0.cams.map((m) => this.sv(m.cfg.person)).join('');
      if (S0.sig !== undefined && S0.sig !== sig) { clearTimeout(S0.evT); S0.evT = setTimeout(() => this._scEvents(), 2500); }
      S0.sig = sig;
    });
  },
  _scColours() {
    const S0 = this._sc, p = this._scPal(), k = this._dark ? 'd' : 'l'; if (S0.palK === k) return; S0.palK = k;
    const st = S0.pg.style;
    [['amber', p.amber], ['amber-ink', p.amberInk], ['closed', p.closed], ['here', p.here], ['track', p.track], ['band', p.band], ['band-edge', p.bandEdge], ['ring', p.ring]].forEach(([n, v]) => st.setProperty('--sc-' + n, v));
    if (S0.events) this._scStrip();
  },
  _scWhen(d, now) {
    if (!d || isNaN(d)) return '';
    if (sameDay(d, now)) return t('time_today', { t: hm(d) });
    if (sameDay(d, new Date(now.getTime() - 86400000))) return t('time_yesterday', { t: hm(d) });
    return this._scDay(d);
  },
  _scDay(d) { try { return d.toLocaleDateString(this.lang(), { day: 'numeric', month: 'short' }); } catch (e) { return d.toDateString(); } },

  _scHero() {
    const c = this._scc, S0 = this._sc, $ = S0.$, now = new Date();
    const a = isEnt(c.alarm) ? this.st(c.alarm) : null, s = a && !bad(a.state) ? a.state : 'unknown', T = STATES[s] || STATES.unknown;
    const hero = $('scHero'), tx = this._stateText(T.t), word = this._classic ? 'rgb(var(--oriel-ink))' : tx; /* Classic's mid-tone glass: the word in ink, the shield keeps the colour */
    hero.style.setProperty('--gc', T.c); hero.style.setProperty('--gt', tx);
    hero.style.setProperty('--an', T.an === 'none' ? 'none' : 'scRing ' + T.an.split(' ')[1]); hero.style.setProperty('--d', T.an.split(' ')[1] || '2.6s');
    hero.classList.toggle('alert', s === 'triggered');
    $('scState').textContent = S[T.l]; $('scState').style.color = word;
    $('scMode').disabled = !a || s === 'unknown';
    S0.pg.querySelector('.scShield .ck').style.display = /^armed_/.test(s) ? '' : 'none';
    const rows = S0.open, open = [], missing = [];
    rows.forEach((r) => { const v = this.sv(r.it.entity); if (v === 'on') open.push(r); else if (bad(v)) missing.push(r); });
    let sub;
    if (s === 'triggered') {
      const os = a.attributes && a.attributes.open_sensors, k = os && typeof os === 'object' ? Object.keys(os)[0] : null;
      const hit = k && rows.find((r) => r.it.entity === k), fs = k && this.st(k);
      sub = k ? t('triggered_by', { name: hit ? hit.it.label : (fs && fs.attributes.friendly_name) || k }) : S.alarm_has_triggered;
    } else if (s === 'unknown' && isEnt(c.alarm)) sub = S.alarm_not_reporting;
    else if (!rows.length) sub = '';
    else if (open.length) sub = t('n_open_list', { n: open.length, list: open.slice(0, 2).map((r) => r.it.label).join(', ') }) + (open.length > 2 ? t('plus_more', { n: open.length - 2 }) : '');
    else if (rows.length - missing.length === 0) sub = S.no_openings_reporting;
    else sub = t('all_closed_n', { n: rows.length - missing.length });
    if (s !== 'triggered' && s !== 'unknown' && missing.length) sub += t('n_not_reporting', { n: missing.length });
    $('scSub').textContent = sub;
    // who and when: names are never shown, only whether it was automatic
    const by = a && a.attributes && a.attributes.changed_by, lc = a && new Date(a.last_changed);
    $('scWho').textContent = s === 'unknown' ? '' : s === 'triggered' ? t('sounding_since', { t: hm(lc) })
      : (by ? (/automation/i.test(by) ? S.changed_auto : S.changed_hand) : S.changed) + ' · ' + this._scWhen(lc, now);
    // linked panels: amber if one disagrees with the main panel for over a minute, or is not reporting
    const EXPECT = { disarmed: 'disarmed', armed_home: 'armed_home', armed_away: 'armed_away' };
    S0.linked.forEach((L) => {
      const vals = L.ents.map((x) => this.sv(x.entity)), nm = L.p.name || this.name(L.ents[0].entity), suf = L.p.suffix || '';
      let txt;
      if (vals.length === 1) txt = bad(vals[0]) ? S.not_reporting : words(vals[0]) + suf;
      else if (vals.every((v) => v === vals[0])) txt = bad(vals[0]) ? S.not_reporting : words(vals[0]) + suf;
      else txt = L.ents.map((x, i) => (x.label ? x.label + ' ' : '') + (bad(vals[i]) ? '–' : words(vals[i]))).join(', ');
      L.tx.textContent = L.el.title = nm + ': ' + txt;
      if (L.p.compare !== false && vals.length === 1) {
        const mism = EXPECT[s] && !bad(vals[0]) && vals[0] !== EXPECT[s];
        if (mism) { if (!L.mm) L.mm = Date.now(); } else L.mm = 0;
        L.el.classList.toggle('warn', (!!L.mm && Date.now() - L.mm > 60000) || bad(vals[0]));
      }
    });
    const lt = a && a.attributes && a.attributes.last_triggered, ld = lt ? new Date(lt) : null;
    S0.cLast.style.display = ld && !isNaN(ld) ? '' : 'none';
    if (ld && !isNaN(ld)) S0.cLast.textContent = t('last_alarm', { d: sameDay(ld, now) ? S.today_lc : this._scDay(ld) });
    // three numbers
    const stat = (id, n, word, lo) => { const e = $(id); e.style.display = n === null ? 'none' : ''; if (n === null) return; e.firstChild.textContent = n; e.lastChild.textContent = word; e.classList.toggle('lo', !!lo); };
    const known = rows.length - missing.length;
    stat('scS1', rows.length ? `${known - open.length} / ${rows.length}` : null, S.sc_closed, open.length > 0);
    const inUse = S0.tiles.filter((T) => T.tl.presence.some((x) => this.sv(x) === 'on')).length, hasP = S0.tiles.some((T) => T.tl.presence.length);
    stat('scS2', hasP ? String(inUse) : null, inUse === 1 ? S.sc_room_in_use : S.sc_rooms_in_use);
    const B = this._scBatList();
    stat('scS3', (c.batteries || []).length ? String(B.low) : null, B.low === 1 ? S.sc_low_battery : S.sc_low_batteries, B.low > 0);
    S0.openNow = open;
  },

  // Nova's recent camera lines (only with Nova on), over the bottom of the featured camera
  _scNova() {
    const N = this._c.nova, S0 = this._sc, $ = S0.$, box = $('scNova');
    const id = N.enabled ? N.entities.camera_summary : '';
    const s = isEnt(id) ? this.st(id) : null, cut = Date.now() - 12 * 3600000;
    const list = (s && Array.isArray(s.attributes.recent) ? s.attributes.recent : [])
      .filter((r) => r && r.text && Date.parse(r.time) >= cut).sort((x, y) => Date.parse(y.time) - Date.parse(x.time)).slice(0, 1);
    const sig = JSON.stringify(list);
    if (S0.nvSig !== sig) {
      S0.nvSig = sig; box.textContent = '';
      list.forEach((r) => {
        const d = document.createElement('div'); d.innerHTML = `<b>${esc(S.nova_saw)}</b><span></span>`;
        d.lastChild.textContent = String(r.text).replace(/\s+/g, ' ') + ' · ' + hm(new Date(r.time));
        d.addEventListener('click', (e) => { e.stopPropagation(); this.moreInfo(id); }); box.appendChild(d);
      });
    }
    box.classList.toggle('on', list.length > 0 && !!S0.cams.length);
  },

  _scTiles() {
    const S0 = this._sc, $ = S0.$, armedAway = this.sv(this._scc.alarm) === 'armed_away'; let n = 0;
    S0.tiles.forEach((T) => {
      let k = 0;
      T.ics.forEach((r) => {
        const v = this.sv(r.it.entity), on = v === 'on';
        if (on) { n++; k++; }
        r.b.classList.toggle('open', on); r.b.classList.toggle('na', bad(v));
        const want = on ? (r.w ? 'winOpen' : 'doorOpen') : (r.w ? 'win' : 'door');
        if (r.ic !== want) { r.ic = want; r.b.innerHTML = ic(want); }
        r.b.setAttribute('aria-label', r.it.label + ': ' + (bad(v) ? S.not_reporting : on ? S.open_lc : S.sc_closed));
      });
      if (T.ow) T.ow.textContent = k ? t('n_open', { n: k }) : '';
      const pv = T.tl.presence.map((x) => this.sv(x)), here = pv.indexOf('on') >= 0, dead = pv.length && pv.every(bad);
      T.pp.className = 'scPp' + (!T.tl.presence.length ? '' : here ? ' on' : dead ? ' off' : '');
      T.pp.setAttribute('aria-label', t('sc_room_state', { room: T.tl.name, state: dead ? S.not_reporting : here ? (T.tl.wording === 'motion' ? S.movement : S.someone_here) : S.clear_lc }));
      T.d.classList.toggle('hot', k > 0 || (here && armedAway));
    });
    const chip = $('scOpenChip'); chip.textContent = n ? t('n_open', { n }) : S.none_open;
    chip.classList.toggle('warn', n > 0); chip.classList.toggle('ok', n === 0);
    chip.onclick = () => { const f = S0.open.find((r) => this.sv(r.it.entity) === 'on'); if (f) this.moreInfo(f.it.entity); };
  },

  _scBatList() {
    const c = this._scc;
    const list = (c.batteries || []).map((b) => (Array.isArray(b) ? { name: b[0], entity: b[1] } : b)).filter((b) => b && isEnt(b.entity))
      .map((b) => ({ n: b.name || this.name(b.entity), e: b.entity, v: this.num(b.entity) })).filter((b) => b.v !== null);
    return batteryRows(list, c.low_battery_pct);
  },
  _scBatteries() {
    const c = this._scc, S0 = this._sc, $ = S0.$, p = this._scPal(), B = this._scBatList();
    const pill = $('scBatPill'); pill.textContent = t('sc_n_low', { n: B.low }); pill.style.display = (c.batteries || []).length ? '' : 'none';
    pill.classList.toggle('warn', B.low > 0); pill.classList.toggle('ok', B.low === 0);
    const sig = JSON.stringify([B, !!this._dark]);
    if (S0.batSig !== sig) {
      S0.batSig = sig; $('scBl').textContent = '';
      B.list.forEach((b) => {
        const r = document.createElement('div'); r.className = 'scBr'; r.dataset.lv = b.lv;
        const col = p[b.lv], fill = b.lv === 'low' ? p.amber : col;
        r.style.setProperty('--lv', fill); r.style.setProperty('--lv-ink', p.textInk ? 'rgb(var(--oriel-ink))' : col);
        r.innerHTML = '<span></span> <span class="tr"><i></i></span> <em></em>';
        r.firstChild.textContent = b.n; r.querySelector('i').style.width = Math.max(2, Math.min(100, Math.round(b.v))) + '%';
        r.querySelector('em').textContent = t('pct_battery', { v: Math.round(b.v) });
        this.tap(r, () => this.moreInfo(b.e)); $('scBl').appendChild(r);
      });
    }
    const more = (n) => { $('scMore').textContent = n ? t('sc_and_more', { n }) : ''; $('scMore').style.display = n ? '' : 'none'; };
    more(B.more);
    // hubs and "sensors not reporting" as chips
    const cells = [];
    (c.hubs || []).filter((h) => h && isEnt(h.entity)).slice(0, 4).forEach((h) => {
      const v = this.sv(h.entity), ok = h.ok_state !== undefined && h.ok_state !== '' ? String(h.ok_state) : null;
      cells.push({ l: (h.name || this.name(h.entity)) + ' · ' + (bad(v) ? S.not_reporting : ok !== null && v === ok ? (h.ok_label || words(v)) : words(v)), bad: bad(v) || (ok !== null && v !== ok), e: h.entity });
    });
    const miss = S0.open.filter((r) => bad(this.sv(r.it.entity))).length + S0.tiles.filter((T) => T.tl.presence.length && T.tl.presence.every((x) => bad(this.sv(x)))).length;
    if (S0.open.length || S0.tiles.length) cells.push({ l: S.sensors_not_reporting + ' · ' + (miss ? String(miss) : S.none), bad: miss > 0, e: null });
    const hs = JSON.stringify(cells);
    if (S0.hubSig !== hs) {
      S0.hubSig = hs; $('scHubs').textContent = '';
      cells.forEach((x) => { const s = document.createElement('span'); s.className = 'chip ' + (x.bad ? 'bad' : 'ok'); s.textContent = x.l; if (x.e) this._scTap(s, x.e); $('scHubs').appendChild(s); });
    }
    // tamper: any tamper sensor that is on
    const hass = this._h, on = [];
    if (hass && hass.states) for (const id of Object.keys(hass.states)) { if (id.indexOf('binary_sensor.') === 0 && id.indexOf('tamper') > 0) { const s = hass.states[id]; if (s.attributes && s.attributes.device_class === 'tamper' && s.state === 'on') on.push(id); } }
    S0.tamperOn = on;
    const tp = $('scTamper'); tp.classList.toggle('bad', on.length > 0); tp.classList.toggle('ok', !on.length);
    tp.textContent = on.length ? t('tamper_on', { name: (hass.states[on[0]].attributes.friendly_name || on[0]).replace(/ tamper.*$/i, '') }) + (on.length > 1 ? ' +' + (on.length - 1) : '') : S.tamper_clear;
    // fit: drop battery rows (down to two) while the card overflows, e.g. with larger text
    const card = $('scBat'), rows = [...$('scBl').children]; rows.forEach((r) => { r.style.display = ''; });
    if (!this._phone) for (let k = rows.length - 1; k >= 2 && card.scrollHeight > card.clientHeight + 1; k--) { rows[k].style.display = 'none'; more(B.more + rows.length - k); }
  },
};

registerPage({
  key: 'security', icon: 'shield',
  label() { return S.page_security; },
  css: CSS,
  enabled(c) { return hasEntities(Object.assign({}, c.security, { low_battery_pct: 0 })); },
  init() { return this._scInitPage(); },
  update() { this._updateSecurity(); },
  always() { if (this._page !== 'security' && this._sc && this._sc.live) { try { this._sc.live.card.hass = this._h; } catch (e) { /* card gone */ } } },
  stop() { this._scStop(); },
  methods: SecurityExt,
});
