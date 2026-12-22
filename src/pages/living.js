/* Living Room page: room status, doors and windows, blinds, speaker, scenes, lights with a tune panel,
   streamer selector, now playing, movie mode, TV inputs, apps and a remote. Everything comes from config.living. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { hasEntities } from '../config.js';
import { clamp, isEnt, esc, el } from '../util.js';
import { LIGHT, WHITES, COLOURS, SCENE, SEC } from '../theme/fixed.js';
import { sceneActive, badgeInk, badgeText, pictureSrc, ownMedia, nowInfo, autoPop } from './living-data.js';

const P = {
  alloff: 'M12 3v8M7 6.5a7 7 0 1010 0', back: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0012 3z',
  close: 'M6 6l12 12M18 6L6 18', door: 'M6 21V4a1 1 0 011-1h10a1 1 0 011 1v17M4 21h16M14 12h.01',
  down2: 'M12 5v14M6 13l6 6 6-6', drop: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  fire: 'M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z', home: 'M3 11l9-8 9 8M5 10v10h14V10',
  lamp: 'M9 3h6l2 8H7zM12 11v8M8 21h8', left: 'M19 12H5M11 6l-6 6 6 6', minus: 'M5 12h14',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  mute: 'M4 10v4h4l5 4V6L8 10zM17 9l5 6M22 9l-5 6', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', plus: 'M12 5v14M5 12h14',
  right: 'M5 12h14M13 6l6 6-6 6', sliders: 'M4 8h10M18 8h2M4 16h2M10 16h10M14 6v4M6 14v4',
  sofa: 'M5 11V8a2 2 0 012-2h10a2 2 0 012 2v3M3 13a2 2 0 014 0v2h10v-2a2 2 0 014 0v5H3zM5 18v2M19 18v2',
  check: 'M5 12.5l4.5 4.5L19 7.5', stop: 'M7 7h10v10H7z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  target: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3', tree: 'M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5',
  tv: 'M3 6h18v12H3zM8 21h8', up2: 'M12 19V5M6 11l6-6 6 6', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-4 4.5-6 8-6s7 2 8 6',
  prev: 'M7 5v14M18 5l-9 7 9 7z', next: 'M17 5v14M6 5l9 7-9 7z',
  vdn: 'M4 10v4h4l5 4V6L8 10zM17 10a3 3 0 010 4', vup: 'M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 010 6', win: 'M5 3h14v18H5zM12 3v18M5 12h14',
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.bulb}"/></svg>`;
/* a device counts as running only when its entity is on: off, unavailable and unknown all mean nothing is happening */
const alive = (s) => !!s && !['off', 'unavailable', 'unknown'].includes(s.state);
/* an app only runs on a device that is awake: standby keeps an old app_id */
const awake = (s) => alive(s) && s.state !== 'standby';
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colourTag = (a) => {
  if (!a) return '';
  if (a.color_mode === 'color_temp' && a.color_temp_kelvin) return WHITES.reduce((b, w) => (Math.abs(w[1] - a.color_temp_kelvin) < Math.abs(b[1] - a.color_temp_kelvin) ? w : b))[0];
  if (a.rgb_color) {
    const d = (h) => hexRgb(h).reduce((s, v, i) => s + (v - a.rgb_color[i]) ** 2, 0);
    return COLOURS.reduce((b, c) => (d(c[1]) < d(b[1]) ? c : b))[0];
  }
  return '';
};

const CSS = `
/* the grey second lines sit on lit tiles too, so they are a little stronger than the theme's usual soft ink */
:host{--lr-soft:max(var(--oriel-soft,.62),.86)}
#pgLiving .hd{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;font-weight:500;padding:0 4px;min-height:32px}
#pgLiving .hd small{font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--lr-soft));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* the scroller spans the rail's area and comes later in the DOM, so it lets taps through; only its blocks take them */
#lrScroll{position:absolute;left:0;right:0;top:72px;bottom:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:rgba(var(--oriel-ink),.3) transparent;display:flex;flex-wrap:wrap;justify-content:space-between;align-content:flex-start;gap:12px;padding:12px 24px 24px 100px;pointer-events:none}
#lrScroll .lrc{display:flex;flex-direction:column;gap:12px;flex:none;pointer-events:auto}
#lrScroll .lrc>.abs{position:relative;flex:none}
/* past 1280 the canvas widens: the band takes the whole row and Watch takes the spare width beside Remote */
#lrScroll #lrBandC{flex:1 1 100%}
#lrScroll #lrWatchC{flex:1 1 712px}
/* room band */
#lrBand{height:190px;padding:14px 16px;display:flex;gap:16px}
#lrArt{width:240px;flex:none;border-radius:20px;overflow:hidden;position:relative}
#lrArt .img{position:absolute;inset:0;background:radial-gradient(200px 140px at 50% 55%,${SCENE.panelGlow},transparent 75%),linear-gradient(160deg,${SCENE.panelA},${SCENE.panelB})}
#lrRm{position:absolute;inset:0;width:100%;height:100%}
#lrBd{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;gap:8px}
#lrTop{display:flex;align-items:center;gap:10px;min-height:40px}
#lrTitle{flex:1;min-width:0;font-size:26px;font-weight:300;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#lrChips{display:flex;gap:6px;flex:none;flex-wrap:nowrap}
#lrChips .chip{height:34px;cursor:pointer;white-space:nowrap;font-family:inherit;font-size:13px;color:rgb(var(--oriel-ink))}
#lrChips .chip.on{background:rgb(var(--oriel-accent-fill));color:rgb(var(--oriel-ink-on-accent))}
#lrSg{display:flex;gap:8px}
.sc{flex:1 1 0;min-width:0;height:46px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.3);display:flex;align-items:center;justify-content:center;gap:8px;padding:0 10px;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));font-family:inherit}
.sc span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sc .ic{width:20px;height:20px;flex:none}
.sc.on{background:rgba(var(--oriel-glass),.7);box-shadow:0 0 0 1.5px var(--c),0 0 16px 2px var(--c)}.sc.on .ic{color:var(--c);filter:saturate(1.4) brightness(.8)}
#lrLrow{display:flex;gap:8px;align-items:stretch}
#lrLgrid{display:flex;gap:8px;flex:1;min-width:0}
.lt{flex:1 1 0;min-width:0;min-height:46px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.3);padding:4px 6px 4px 12px;display:flex;align-items:center;gap:8px;cursor:pointer;position:relative;transition:box-shadow .2s;color:rgb(var(--oriel-ink))}
.lt .bi{display:grid;flex:none}.lt .bi .ic{width:18px;height:18px}
.lt .nm{flex:1;min-width:0;display:flex;flex-direction:column;font-size:13px;line-height:1.25}
.lt .nm span,.lt .nm small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lt .nm small{font-size:12px;color:rgba(var(--oriel-ink),var(--lr-soft))}
.lt.on{background:rgba(var(--oriel-glass),.66);box-shadow:0 0 0 1.5px var(--c),0 0 14px 1px var(--c)}.lt.on .bi{color:var(--c);filter:brightness(.8) saturate(1.5)}
.tune{width:32px;height:32px;border-radius:50%;border:0;display:grid;place-items:center;background:rgba(var(--oriel-glass),.7);cursor:pointer;color:rgb(var(--oriel-ink));padding:0;flex:none}.tune .ic{width:15px;height:15px}
#lrAllOff{flex:none;height:auto;min-height:46px;border-radius:16px;padding:0 14px;cursor:pointer;font-family:inherit;font-size:13px;color:rgb(var(--oriel-ink))}
/* watch */
#lrWatch{height:490px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.lrdv{display:flex;gap:4px;padding:3px;border-radius:20px;background:rgba(var(--oriel-glass),.35);flex:none}
.lrdv button{height:32px;padding:0 14px;border-radius:16px;border:0;background:transparent;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));display:flex;align-items:center;gap:6px;font-family:inherit;white-space:nowrap}
.lrdv button[aria-pressed=true]{background:rgb(var(--oriel-raised));box-shadow:0 2px 8px rgba(var(--oriel-shadow-deep),.18)}
.lrdv button i{width:8px;height:8px;border-radius:50%;background:rgba(var(--oriel-ink),.3)}.lrdv button.run i{background:rgb(var(--oriel-accent-strong))}
#lrNow{flex:none;min-height:76px;border-radius:20px;display:flex;align-items:center;gap:14px;padding:8px 14px;background:rgba(var(--oriel-glass),.34);border:1px solid rgba(var(--oriel-glass),.5);cursor:pointer;color:rgb(var(--oriel-ink))}
#lrNow.run{box-shadow:0 0 0 1.5px var(--c),0 0 22px -4px var(--c)}
.bd{display:grid;place-items:center;font-weight:700;color:var(--k);background:var(--c);flex:none;line-height:1;position:relative;overflow:hidden}
.bd img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#lrAp{width:50px;height:50px;border-radius:15px;font-size:20px;--c:rgba(var(--oriel-ink),.14);--k:rgb(var(--oriel-ink))}#lrAp .ic{width:24px;height:24px}
#lrNowB{flex:1;min-width:0;display:flex;align-items:center;gap:inherit;align-self:stretch;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer;border-radius:14px}
#lrNow .tx{flex:1;min-width:0}#lrNowT{display:block;font-size:18px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#lrNowSub{display:block;font-size:12.5px;color:rgba(var(--oriel-ink),var(--lr-soft));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.eq{display:none;gap:2px;align-items:flex-end;height:14px;margin-right:6px;vertical-align:-2px}.eq i{width:3px;height:10px;border-radius:2px;background:rgb(var(--oriel-accent-strong))}
.play .eq{display:inline-flex}.play .eq i{animation:lrEq .9s ease-in-out infinite alternate}.play .eq i:nth-child(2){animation-delay:-.3s}.play .eq i:nth-child(3){animation-delay:-.6s}
@keyframes lrEq{0%{height:4px}100%{height:14px}}
@media (prefers-reduced-motion:reduce){.play .eq i{animation:none}}
#lrNow .round.act,#lrNp .round.act{background:rgb(var(--oriel-accent-fill));color:rgb(var(--oriel-ink-on-accent))}
#lrAg{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-rows:minmax(96px,136px);gap:8px;flex:1;min-height:0;overflow-y:auto;align-content:start;scrollbar-width:thin;padding:2px}
.at{border-radius:18px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.3);display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;padding:10px;font-size:13px;cursor:pointer;text-align:left;color:rgb(var(--oriel-ink));position:relative;min-width:0;font-family:inherit}
.at .bd{width:36px;height:36px;border-radius:12px;font-size:16px}.at .bd .ic{width:20px;height:20px}
.at .n{display:block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.at .tag{display:none;font-size:12px;color:rgba(var(--oriel-ink),var(--lr-soft))}
.at.on{background:rgba(var(--oriel-glass),.62);box-shadow:0 0 0 1.5px var(--c),0 0 18px -2px var(--c)}.at.on .tag{display:block}
.hdmi{display:flex;gap:6px;flex:none}
.hdmi button{flex:1 1 0;min-width:0;min-height:52px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.34);font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));font-family:inherit;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hdmi button.on{box-shadow:0 0 0 1.5px rgb(var(--oriel-accent-strong));background:rgba(var(--oriel-glass),.7)}
.lrmm{flex:1.5 1 0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.25}.lrmm small{font-size:12px;opacity:.8}
.hdmi button.lrmm.on{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-strong)));color:rgb(var(--oriel-ink-on-accent));box-shadow:none}
/* control */
#lrControl{width:432px;height:490px;padding:14px 16px;display:flex;flex-direction:column;gap:12px}
#lrRemote{display:flex;gap:14px;align-items:center;flex:1 1 auto}
#lrDpad{display:grid;grid-template-columns:repeat(3,72px);grid-template-rows:repeat(3,72px);gap:6px;flex:none}
#lrDpad .round{width:72px;height:72px}#lrDpad .ok{background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));font-size:14px;font-weight:500}
#lrRbtn{flex:1;display:grid;grid-auto-rows:minmax(56px,72px);gap:8px;min-width:0}
#lrRbtn button{min-height:56px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.34);display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));font-family:inherit}
#lrRbtn .ic{width:18px;height:18px}
#lrSound{border-radius:20px;background:rgba(var(--oriel-glass),.3);border:1px solid rgba(var(--oriel-glass),.5);padding:10px 12px 12px;display:flex;flex-direction:column;gap:10px;margin-top:auto}
#lrSound .hd{min-height:28px}
.vol{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center}
.vol .v{text-align:center}.vol .v b{display:block;font-size:28px;font-weight:300;line-height:1;font-variant-numeric:tabular-nums}
.seg{display:flex;gap:3px;height:8px;margin-top:6px}.seg i{flex:1;border-radius:3px;background:rgba(var(--oriel-ink),.16)}.seg i.f{background:rgb(var(--oriel-accent-strong))}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.pillb{min-height:46px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.34);display:flex;align-items:center;gap:8px;padding:0 12px;font-size:13px;cursor:pointer;text-align:left;color:rgb(var(--oriel-ink));font-family:inherit}
.pillb .ic{width:18px;height:18px;flex:none}.pillb small{display:block;font-size:12px;color:rgba(var(--oriel-ink),var(--lr-soft))}.pillb.on{background:rgba(var(--oriel-glass),.7);box-shadow:0 0 0 1.5px rgb(var(--oriel-accent-strong))}
/* pop-ups */
.lrpop{position:absolute;inset:0;background:rgba(var(--oriel-scrim),.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;z-index:20}
.lrpop.show{display:flex}
.lrpop .pn{position:relative;width:520px;max-height:720px;overflow-y:auto;border-radius:28px;padding:18px 20px 20px;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.97),rgba(var(--oriel-sheet-b),.97));box-shadow:0 30px 70px rgba(var(--oriel-shadow-deep),.5);color:rgb(var(--oriel-ink));display:flex;flex-direction:column;gap:12px}
.lrpop .ph{display:flex;align-items:center;gap:10px;font-size:17px;font-weight:500}.lrpop .ph>span{flex:1;min-width:0}.lrpop .ph small{font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--lr-soft))}
#lrOg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ot{min-height:64px;border-radius:16px;background:rgba(var(--oriel-glass),.34);border:1px solid rgba(var(--oriel-glass),.5);display:flex;align-items:center;gap:10px;padding:8px 12px;font-size:13px;cursor:pointer;color:rgba(var(--oriel-ink),var(--lr-soft))}
.ot .ic{width:22px;height:22px;color:rgb(var(--oriel-ink));flex:none}.ot div{min-width:0}.ot b{font-weight:500;color:rgb(var(--oriel-ink));font-size:13px;display:block;white-space:nowrap}
.ot span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.ot.open{box-shadow:inset 0 0 0 1.5px var(--lr-amber)}.ot.open .ic{color:var(--lr-amber)}.ot.open b{color:var(--lr-amber-ink)}
#lrChips #lrOpenChip.open{background:var(--lr-amber);color:#2a1704;border-color:transparent}
#lrBg{display:grid;gap:8px}
.bt{min-height:64px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.34);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));font-family:inherit}.bt .ic{width:20px;height:20px}
#lrPanel .lab{font-size:12px;color:rgba(var(--oriel-ink),var(--lr-soft));margin-bottom:4px}
.pr{display:flex;gap:6px}.pr button{flex:1;height:44px;border-radius:14px;border:1px solid rgba(var(--oriel-ink),.1);background:rgba(var(--oriel-glass),.7);font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;color:rgb(var(--oriel-ink));font-family:inherit}
.pr button.on{background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark))}.pr button i{width:14px;height:14px;border-radius:50%;display:block;border:1px solid ${LIGHT.swatchEdge}}
.swr{display:flex;justify-content:space-between}.swr button{width:44px;height:44px;border-radius:50%;border:2px solid rgba(var(--oriel-ink),.15);cursor:pointer;padding:0}.swr button.on{box-shadow:0 0 0 3px rgb(var(--oriel-ink))}
#lrNp .pn{width:940px;padding:24px 26px}
#lrNp .bx{display:flex;gap:30px;align-items:center}
#lrNpArt{width:260px;height:260px;border-radius:30px;font-size:110px;--c:rgba(var(--oriel-ink),.14);--k:rgb(var(--oriel-ink))}
#lrNpArt .ic{width:110px;height:110px}#lrNpArt .art{object-fit:cover}
#lrNp .rt{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
#lrNpDev{align-self:flex-start;font-size:13px}
#lrNpT{font-size:44px;font-weight:300;line-height:1.15;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#lrNpA{font-size:18px;color:rgba(var(--oriel-ink),var(--lr-soft));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:1.2em}
#lrNpBar{margin-top:8px;display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;font-size:12px;font-variant-numeric:tabular-nums;color:rgba(var(--oriel-ink),var(--lr-soft))}
#lrNpBar .tr{height:6px;border-radius:3px;background:rgba(var(--oriel-ink),.14);overflow:hidden}#lrNpBar .tr i{display:block;height:100%;width:0;background:rgb(var(--oriel-accent-strong))}
#lrNp .ctl{display:flex;align-items:center;gap:16px;margin-top:14px}
#lrNp .ctl .round{width:58px;height:58px}#lrNp .ctl .big{width:80px;height:80px;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark))}
#lrNpVol{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:15px}#lrNpVol b{min-width:2.2em;text-align:center;font-weight:400;font-variant-numeric:tabular-nums}
#lrNp .bot{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#lrNp .bot .sp{flex:1}
#lrNp .bot>button{min-height:46px;border-radius:16px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.4);padding:0 16px;display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink));font-family:inherit}
#lrNp .bot>button .ic{width:18px;height:18px}#lrNp .bot>button.on{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-strong)));color:rgb(var(--oriel-ink-on-accent));border-color:transparent}
/* every small control gets a 44 px tap area */
:is(#lrChips .chip,.tune,.lrdv button,.pr button,.swr button,#lrAllOff,.lrpop .x){position:relative}
:is(#lrChips .chip,.tune,.lrdv button,.pr button,.swr button,#lrAllOff,.lrpop .x)::after{content:"";position:absolute;top:min(0px,calc(50% - 22px));bottom:min(0px,calc(50% - 22px));left:min(0px,calc(50% - 22px));right:min(0px,calc(50% - 22px))}
`;

const pop = (id, head, body, cls) => `<div id="${id}" class="lrpop" role="dialog" aria-modal="true"><div class="pn${cls ? ' ' + cls : ''}"><div class="ph">${head}<button type="button" class="round sm x" aria-label="${esc(S.close)}">${icon('close')}</button></div>${body}</div></div>`;

const HTML = () => `<div id="lrScroll">
  <div class="lrc" id="lrBandC"><div id="lrBand" class="abs glass">
    <div id="lrArt"><div class="img"></div><svg id="lrRm" viewBox="0 0 330 230" aria-hidden="true"></svg></div>
    <div id="lrBd">
      <div id="lrTop"><b id="lrTitle"></b><div id="lrChips">
        <span class="chip" id="lrPres">${icon('user')}<span>–</span></span><span class="chip" id="lrT">${icon('sun')}<span>–</span></span><span class="chip" id="lrH">${icon('drop')}<span>–</span></span><span class="chip" id="lrL">${icon('bulb')}<span>–</span></span>
        <button type="button" class="chip" id="lrOpenChip">${icon('door')}<span>–</span></button><button type="button" class="chip" id="lrBlindsChip">${icon('win')}<span>${esc(S.blinds)}</span></button></div></div>
      <div id="lrSg"></div>
      <div id="lrLrow"><div id="lrLgrid"></div><button type="button" class="chip" id="lrAllOff">${icon('alloff')}${esc(S.all_off)}</button></div>
    </div></div></div>
  <div class="lrc" id="lrWatchC"><div id="lrWatch" class="abs glass">
    <div class="hd"><span>${esc(S.watch)}</span><div class="lrdv" id="lrDv"></div></div>
    <div id="lrNow"><button type="button" id="lrNowB" aria-haspopup="dialog"><span class="bd" id="lrAp">${icon('play')}</span><span class="tx"><b id="lrNowT">–</b><span id="lrNowSub"><span class="eq" id="lrEq" aria-hidden="true"><i></i><i></i><i></i></span><span id="lrNowS">–</span></span></span></button>
      <button type="button" class="round sm" id="lrTvP" aria-label="${esc(S.tv_power)}">${icon('alloff')}</button><button type="button" class="round" id="lrPp" aria-label="${esc(S.play_pause)}">${icon('play')}</button></div>
    <div class="g" id="lrAg"></div>
    <div class="hdmi" id="lrHdRow"><span id="lrHd" style="display:contents"></span><button type="button" class="lrmm" id="lrMm">${esc(S.movie_mode)}<small id="lrMmS">${esc(S.off)}</small></button></div>
  </div></div>
  <div class="lrc" id="lrControlC"><div id="lrControl" class="abs glass">
    <div class="hd" id="lrRhd"><span>${esc(S.remote_title)}</span><small id="lrRdev"></small></div>
    <div id="lrRemote"><div id="lrDpad"></div><div id="lrRbtn"></div></div>
    <div id="lrSound"><div class="hd"><span id="lrSpk">${esc(S.sound)}</span><span class="chip" id="lrFmt" style="height:26px;font-size:12px">–</span></div>
      <div class="vol"><button type="button" class="round" id="lrVm" aria-label="${esc(S.volume_down)}">${icon('minus')}</button><div class="v"><b id="lrVv">–</b><div class="seg" id="lrSeg"></div></div><button type="button" class="round" id="lrVp" aria-label="${esc(S.volume_up)}">${icon('plus')}</button></div>
      <div class="row2"><button type="button" class="pillb" id="lrMute">${icon('mute')}<div>${esc(S.mute)}<small id="lrMuteS"></small></div></button><button type="button" class="pillb" id="lrNight">${icon('moon')}<div>${esc(S.night_sound)}<small>${esc(S.off)}</small></div></button></div></div>
  </div></div></div>
  ${pop('lrDoors', `<span>${esc(S.doors_windows)}</span>`, '<div id="lrOg"></div>')}
  ${pop('lrBlindsPop', `<span>${esc(S.blinds)} <small id="lrBsub"></small></span>`, '<div id="lrBg"></div>')}
  ${pop('lrPanel', `<span id="lrPn">–</span><small>${esc(S.tune_hint)}</small>`, `<div><div class="lab">${esc(S.brightness)}</div><div class="pr" id="lrPb"></div></div><div><div class="lab">${esc(S.white)}</div><div class="pr" id="lrPw"></div></div><div><div class="lab">${esc(S.colour)}</div><div class="swr" id="lrPc"></div></div>`)}
  ${pop('lrNp', `<span>${esc(S.now_playing)}</span>`, `<div class="bx"><div class="bd" id="lrNpArt">${icon('play')}</div><div class="rt"><span class="chip" id="lrNpDev">–</span><div id="lrNpT">–</div><div id="lrNpA"></div>
      <div id="lrNpBar"><span id="lrNpP">0:00</span><div class="tr"><i></i></div><span id="lrNpD">0:00</span></div>
      <div class="ctl"><button type="button" class="round" id="lrNpPrev" aria-label="${esc(S.prev_track)}">${icon('prev')}</button><button type="button" class="round big" id="lrNpPp" aria-label="${esc(S.play_pause)}">${icon('play')}</button><button type="button" class="round" id="lrNpNext" aria-label="${esc(S.next_track)}">${icon('next')}</button>
        <div id="lrNpVol"><button type="button" class="round sm" id="lrNpVm" aria-label="${esc(S.volume_down)}">${icon('minus')}</button><b id="lrNpVv">–</b><button type="button" class="round sm" id="lrNpVp" aria-label="${esc(S.volume_up)}">${icon('plus')}</button></div></div></div></div>
    <div class="bot"><div class="lrdv" id="lrNpDv"></div><span class="sp"></span><button type="button" id="lrNpRem">${icon('target')}${esc(S.remote_title)}</button><button type="button" id="lrNpMm">${icon('film')}${esc(S.movie_mode)}</button><button type="button" id="lrNpTv">${icon('alloff')}${esc(S.tv_power)}</button></div>`)}`;

const mmss = (s) => (s == null ? '' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'));

const LivingExt = {
  _lvInitPage() {
    const pg = document.createElement('div');
    pg.id = 'pgLiving'; pg.innerHTML = HTML();
    this._lvPg = pg;
    // build before attaching so getElementById works through the page
    const $ = (id) => pg.querySelector('#' + id) || this.shadowRoot.getElementById(id); /* the phone layout moves the pop-ups out of the page */
    this._lvBuild($);
    return pg;
  },

  _lvBuild($) {
    const c = this._lvc = this._c.living;
    if (this._lv && this._lv.key) window.removeEventListener('keydown', this._lv.key); /* a rebuild while a pop-up was open */
    const L = this._lv = { sel: -1, $, seq: -1, npPrev: undefined, npArmed: true, opener: null };
    const lights = c.lights.filter((l) => l && isEnt(l.entity));
    const devices = c.streamers.devices.filter((d) => d && (isEnt(d.media_player) || isEnt(d.remote)));
    const tv = c.tv || {}, sp = c.speaker || {}, mm = c.movie_mode || {};
    L.lights = lights; L.devices = devices;
    // band: title and status chips
    $('lrTitle').textContent = c.title || S.page_living;
    this.tap($('lrPres'), () => this.moreInfo(c.presence)); $('lrPres').classList.toggle('hide', !isEnt(c.presence));
    [['lrT', c.temperature], ['lrH', c.humidity], ['lrL', c.illuminance]].forEach(([id, e]) => { this.tap($(id), () => this.moreInfo(e)); $(id).classList.toggle('hide', !isEnt(e)); });
    // pop-ups: × and a tap outside close them
    ['lrDoors', 'lrBlindsPop', 'lrPanel', 'lrNp'].forEach((id) => {
      const p = $(id); p.querySelector('.x').addEventListener('click', () => this._lvPop(id, false));
      p.addEventListener('click', (e) => { if (e.target === p) this._lvPop(id, false); });
    });
    $('lrPx') || $('lrPanel').querySelector('.x').setAttribute('id', 'lrPx');
    // doors and windows
    L.open = c.openings.filter((o) => o && isEnt(o.entity)).map((o) => {
      const d = document.createElement('div'); d.className = 'ot';
      d.innerHTML = `${icon(o.icon === 'door' ? 'door' : 'win')}<div><span></span><b>–</b></div>`; d.querySelector('span').textContent = o.name || this.name(o.entity);
      this.tap(d, () => this.moreInfo(o.entity)); $('lrOg').appendChild(d);
      return { o, d, b: d.querySelector('b') };
    });
    $('lrOpenChip').addEventListener('click', () => this._lvPop('lrDoors', true));
    $('lrOpenChip').classList.toggle('hide', !L.open.length);
    // blinds
    const bl = c.blinds || {};
    $('lrBsub').textContent = bl.subtitle || '';
    const bbtn = [['up2', S.open, () => this.call('cover', 'open_cover', { entity_id: bl.cover })], ['stop', S.stop, () => this.call('cover', 'stop_cover', { entity_id: bl.cover })],
      ['down2', S.close_cover, () => this.call('cover', 'close_cover', { entity_id: bl.cover })]];
    if (isEnt(bl.my_position)) bbtn.push(['target', S.my_position, () => this.call('button', 'press', { entity_id: bl.my_position })]);
    bbtn.forEach(([ic, tx, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bt'; b.innerHTML = `${icon(ic)}<span></span>`; b.lastChild.textContent = tx; b.addEventListener('click', fn); $('lrBg').appendChild(b); });
    $('lrBg').style.gridTemplateColumns = `repeat(${bbtn.length},1fr)`;
    $('lrBlindsChip').addEventListener('click', () => this._lvPop('lrBlindsPop', true));
    $('lrBlindsChip').classList.toggle('hide', !isEnt(bl.cover));
    // sound
    const step = (d) => {
      const s = this.st(sp.media_player); if (!s) return;
      const v = clamp(this.ov('vol', Math.round((s.attributes.volume_level || 0) * 100)) + d, 0, 100);
      this.override('vol', v, 2500); this._lvVol();
      this.debounce('vol', 350, () => this.call('media_player', 'volume_set', { entity_id: sp.media_player, volume_level: v / 100 }));
    };
    L.step = step;
    $('lrVm').addEventListener('click', () => step(-5)); $('lrVp').addEventListener('click', () => step(5));
    $('lrNpVm').addEventListener('click', () => step(-5)); $('lrNpVp').addEventListener('click', () => step(5));
    $('lrNpVol').classList.toggle('hide', !isEnt(sp.media_player));
    $('lrSeg').innerHTML = '<i></i>'.repeat(10);
    $('lrMute').addEventListener('click', () => {
      const s = this.st(sp.media_player), m = !this.ov('mute', !!(s && s.attributes.is_volume_muted));
      this.override('mute', m, 2500); this.call('media_player', 'volume_mute', { entity_id: sp.media_player, is_volume_muted: m }); this._updateLiving();
    });
    $('lrNight').addEventListener('click', () => {
      const on = !this.ov('night', this.sv(sp.night_sound) === 'on');
      this.override('night', on, 2500); this.call('switch', on ? 'turn_on' : 'turn_off', { entity_id: sp.night_sound }); this._updateLiving();
    });
    $('lrNight').classList.toggle('hide', !isEnt(sp.night_sound));
    if (!isEnt(sp.night_sound)) $('lrMute').parentNode.style.gridTemplateColumns = '1fr';
    $('lrFmt').classList.toggle('hide', !isEnt(sp.audio_format));
    $('lrSound').classList.toggle('hide', !isEnt(sp.media_player));
    // scenes
    L.scenes = c.scenes.filter((s) => s && (isEnt(s.helper) || isEnt(s.scene))).map((s) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sc'; b.style.setProperty('--c', s.colour || LIGHT.scene);
      b.innerHTML = `${icon(s.icon || 'bulb')}<span></span>`; b.lastChild.textContent = s.name || this.name(s.helper || s.scene);
      b.addEventListener('click', () => this._lvScene(s)); $('lrSg').appendChild(b);
      return { s, b };
    });
    $('lrSg').classList.toggle('hide', !L.scenes.length);
    L.offIds = (c.scene_off_lights && c.scene_off_lights.length ? c.scene_off_lights : lights.map((l) => l.entity)).filter(isEnt);
    // lights: one row of compact tiles; colour lights have a tune button that opens the tune pop-up
    L.lt = lights.map((l, i) => {
      const d = document.createElement('div'); d.className = 'lt';
      d.innerHTML = `<span class="bi">${icon(l.icon || 'bulb')}</span><span class="nm"><span></span><small></small></span>${l.colour ? '<button type="button" class="tune" aria-label=""></button>' : ''}`;
      const nm = l.name || this.name(l.entity); d.querySelector('.nm span').textContent = nm;
      this.tap(d, () => this._lvToggle(l)); d.setAttribute('aria-label', nm);
      const tb = d.querySelector('.tune');
      if (tb) { tb.innerHTML = icon('sliders'); tb.setAttribute('aria-label', t('tune', { name: nm })); tb.addEventListener('click', (e) => { e.stopPropagation(); L.sel = i; this._updateLiving(); this._lvPop('lrPanel', true); }); }
      $('lrLgrid').appendChild(d);
      return { l, d, sub: d.querySelector('small') };
    });
    $('lrAllOff').addEventListener('click', () => {
      lights.forEach((l) => this._lvSet(l, { on: false }));
      this.call('homeassistant', 'turn_off', { entity_id: lights.map((l) => l.entity) }); this._updateLiving();
    });
    $('lrLrow').classList.toggle('hide', !lights.length);
    // streamer switch, in the Watch header and in the player
    const useSel = isEnt(c.streamers.selector) && devices.length > 1;
    L.dv = (useSel ? devices : []).map((dv) => {
      const mk = (box) => {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = dv.name || this.name(dv.media_player);
        b.addEventListener('click', () => { this.override('dev', dv.option, 3000); this.call('input_select', 'select_option', { entity_id: c.streamers.selector, option: dv.option }); this._updateLiving(); });
        $(box).appendChild(b); return b;
      };
      return { dv, bs: [mk('lrDv'), mk('lrNpDv')] };
    });
    $('lrDv').classList.toggle('hide', !L.dv.length); $('lrNpDv').classList.toggle('hide', !L.dv.length);
    // tune pop-up
    const mkb = (parent, html, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls; b.innerHTML = html; b.addEventListener('click', fn); parent.appendChild(b); return b; };
    L.pb = [10, 25, 50, 75, 100].map((v) => ({ v, b: mkb($('lrPb'), v + '%', '', () => this._lvTune({ br: v }, { brightness_pct: v })) }));
    L.pw = WHITES.map((w) => ({ n: w[0], b: mkb($('lrPw'), `<i style="background:${w[2]}"></i>${esc(S[w[0]])}`, '', () => this._lvTune({ rgb: hexRgb(w[2]), tag: w[0] }, { color_temp_kelvin: w[1] })) }));
    L.pc = COLOURS.map((w) => { const b = mkb($('lrPc'), '', '', () => this._lvTune({ rgb: hexRgb(w[1]), tag: w[0] }, { rgb_color: hexRgb(w[1]) })); b.style.background = w[1]; b.setAttribute('aria-label', S[w[0]]); return { n: w[0], b }; });
    // now playing card, TV, play/pause, Movie Mode, inputs
    const tvPower = () => this.call('media_player', alive(this.st(tv.media_player)) ? 'turn_off' : 'turn_on', { entity_id: tv.media_player });
    const pp = () => { const d = this._lvDev(); if (d && isEnt(d.media_player)) this.call('media_player', 'media_play_pause', { entity_id: d.media_player }); };
    const media = (svc) => () => { const d = this._lvDev(); if (d && isEnt(d.media_player)) this.call('media_player', svc, { entity_id: d.media_player }); };
    const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
    $('lrTvP').addEventListener('click', stop(tvPower)); $('lrNpTv').addEventListener('click', tvPower);
    $('lrTvP').classList.toggle('hide', !isEnt(tv.media_player)); $('lrNpTv').classList.toggle('hide', !isEnt(tv.media_player));
    const hasMp = devices.some((d) => isEnt(d.media_player));
    $('lrPp').addEventListener('click', stop(pp)); $('lrNpPp').addEventListener('click', pp);
    $('lrNpPrev').addEventListener('click', media('media_previous_track')); $('lrNpNext').addEventListener('click', media('media_next_track'));
    ['lrPp', 'lrNpPp', 'lrNpPrev', 'lrNpNext'].forEach((id) => $(id).classList.toggle('hide', !hasMp));
    this.tap($('lrNowB'), () => this._lvPop('lrNp', true));
    /* the card's edges open it too; its own buttons do their own thing */
    $('lrNow').addEventListener('click', (e) => { if (!e.target.closest('button')) this._lvPop('lrNp', true); });
    const mmTog = () => {
      const on = this.ov('mm', this.sv(mm.flag) === 'on');
      if (on && !isEnt(mm.stop)) return;
      this.override('mm', !on, 4000); this.runScript(on ? mm.stop : mm.start); this._updateLiving();
    };
    $('lrMm').addEventListener('click', mmTog); $('lrNpMm').addEventListener('click', mmTog);
    $('lrMm').classList.toggle('hide', !isEnt(mm.start)); $('lrNpMm').classList.toggle('hide', !isEnt(mm.start));
    L.hd = (tv.inputs || []).filter((x) => x && isEnt(x.script)).map((x, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.appendChild(document.createElement('span')).textContent = x.label || t('input_n', { n: i + 1 });
      b.addEventListener('click', () => { if (x.source) this.override('hdmi', x.source, 3000); this.runScript(x.script); this._updateLiving(); }); $('lrHd').appendChild(b);
      return { x, b };
    });
    $('lrHdRow').classList.toggle('hide', !L.hd.length && !isEnt(mm.start));
    $('lrNow').classList.toggle('hide', !isEnt(tv.media_player) && !devices.length);
    // apps: a badge in the app's colour with its first letter (or its own icon); the running one glows
    L.apps = c.apps.filter((a) => a && (a.close_all || isEnt(a.script) || a.package || a.app_id)).map((a) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'at' + (a.close_all ? ' stop' : '');
      const col = a.colour, ink = col ? badgeInk(col) : null;
      b.style.setProperty('--c', col || 'rgb(var(--oriel-accent-fill))'); b.style.setProperty('--k', ink || (col ? 'rgb(var(--oriel-on-dark))' : 'rgb(var(--oriel-ink-on-accent))'));
      const letter = !a.icon && !a.close_all ? badgeText(a.name) : '';
      b.innerHTML = `<span class="bd"></span><span><span class="n"></span>${a.close_all ? '' : `<small class="tag">${esc(S.playing)}</small>`}</span>`; /* close-all never runs */
      if (letter) b.firstChild.textContent = letter; else b.firstChild.innerHTML = icon(a.icon || (a.close_all ? 'close' : 'play'));
      this._lvPicture(b.firstChild, a.picture);
      b.querySelector('.n').textContent = a.name || (a.close_all ? S.close_all : '');
      b.lastChild.style.cssText = 'display:block;max-width:100%;min-width:0';
      b.addEventListener('click', () => { this.override('app', a.close_all ? '' : a.name, 8000); this._lvLaunch(a); this._updateLiving(); }); $('lrAg').appendChild(b);
      return { a, b };
    });
    $('lrAg').classList.toggle('hide', !L.apps.length);
    $('lrWatch').classList.toggle('hide', $('lrNow').classList.contains('hide') && !L.apps.length && $('lrHdRow').classList.contains('hide'));
    $('lrWatchC').classList.toggle('hide', $('lrWatch').classList.contains('hide')); /* an empty column would still take the spare width */
    // remote
    const rc = (cmd) => () => { const d = this._lvDev(); if (d && isEnt(d.remote)) this.call('remote', 'send_command', { entity_id: d.remote, command: cmd }); };
    [null, ['up2', 'DPAD_UP', S.up], null, ['left', 'DPAD_LEFT', S.left], ['OK', 'DPAD_CENTER', 'OK'], ['right', 'DPAD_RIGHT', S.right], null, ['down2', 'DPAD_DOWN', S.down], null].forEach((d) => {
      if (!d) { $('lrDpad').appendChild(document.createElement('span')); return; }
      const b = document.createElement('button'); b.type = 'button'; b.className = 'round' + (d[0] === 'OK' ? ' ok' : ''); b.innerHTML = d[0] === 'OK' ? 'OK' : icon(d[0]); b.setAttribute('aria-label', d[2]);
      b.addEventListener('click', rc(d[1])); $('lrDpad').appendChild(b);
    });
    const rb = [['back', S.back, rc('BACK')], ['home', S.home_button, rc('HOME')]];
    if (hasMp) rb.push(['play', S.play_pause, pp]);
    rb.forEach(([ic, tx, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = icon(ic) + esc(tx); b.addEventListener('click', fn); $('lrRbtn').appendChild(b); });
    const hasRemote = devices.some((d) => isEnt(d.remote));
    $('lrRemote').classList.toggle('hide', !hasRemote); $('lrRhd').classList.toggle('hide', !hasRemote);
    $('lrNpRem').classList.toggle('hide', !hasRemote);
    $('lrNpRem').addEventListener('click', () => { this._lvPop('lrNp', false); const u = $('lrDpad').querySelector('button'); if (u) u.focus(); });
    $('lrControl').classList.toggle('hide', !hasRemote && !isEnt(sp.media_player)); $('lrControlC').classList.toggle('hide', !hasRemote && !isEnt(sp.media_player));
    // room illustration
    if (c.room_render !== false) this._lvBuildRoom($('lrRm')); else $('lrArt').remove();
  },

  /* open or close one of the page's pop-ups (doors, blinds, tune, player); opening one closes the others */
  _lvPop(id, on) {
    const L = this._lv; if (!L) return;
    const r = this.shadowRoot, ids = ['lrDoors', 'lrBlindsPop', 'lrPanel', 'lrNp'];
    const el = r.getElementById(id) || L.$(id); if (!el) return;
    if (on) {
      ids.filter((x) => x !== id).forEach((x) => { const o = r.getElementById(x); if (o && o.classList.contains('show')) this._lvPop(x, false); });
      if (!el.classList.contains('show')) L.opener = r.activeElement || null;
      el.classList.add('show');
      if (id === 'lrNp') this._updateLiving();
      const x = el.querySelector('.x'); if (x) try { x.focus({ preventScroll: true }); } catch (e) { /* not focusable */ }
      if (!L.key) { L.key = (e) => { if (e.key === 'Escape' && !this._phone) { const o = ids.find((x2) => { const q = r.getElementById(x2); return q && q.classList.contains('show'); }); if (o) this._lvPop(o, false); } }; window.addEventListener('keydown', L.key); }
    } else {
      if (!el.classList.contains('show')) return;
      el.classList.remove('show');
      if (L.opener && L.opener.isConnected) try { L.opener.focus({ preventScroll: true }); } catch (e) { /* gone */ }
      L.opener = null;
      if (L.key && !ids.some((x) => { const q = r.getElementById(x); return q && q.classList.contains('show'); })) { window.removeEventListener('keydown', L.key); L.key = null; }
    }
  },
  /* kept for the phone sheet list: the tune pop-up */
  _lvPanel(on) { this._lvPop('lrPanel', on); },

  _lvInfo(l) {
    const s = this.st(l.entity), on = !!s && s.state === 'on', a = (s && s.attributes) || {};
    const base = { on };
    if (l.colour) { base.br = a.brightness != null ? Math.round(a.brightness / 2.55) : (on ? 100 : 0); base.rgb = a.rgb_color || null; base.tag = colourTag(a); }
    return this.ov('lx:' + l.entity, base);
  },
  _lvSet(l, patch) { this.override('lx:' + l.entity, Object.assign({}, this._lvInfo(l), patch), 2500); },
  _lvToggle(l) {
    const on = !this._lvInfo(l).on;
    this._lvSet(l, { on });
    this.call('homeassistant', on ? 'turn_on' : 'turn_off', { entity_id: l.entity }); this._updateLiving();
  },
  _lvTune(patch, data) {
    const l = this._lv.lights[this._lv.sel]; if (!l) return;
    this._lvSet(l, Object.assign({ on: true }, patch));
    this.call('light', 'turn_on', Object.assign({ entity_id: l.entity }, data)); this._updateLiving();
  },
  _lvScene(s) {
    const L = this._lv;
    if (isEnt(s.helper)) {
      this.override('sc:' + s.helper, this.sv(s.helper) !== 'on', 3000);
      this.call('input_boolean', 'toggle', { entity_id: s.helper });
    } else if (this._lvSceneOn(s)) {
      this.override('scn:' + s.scene, false, 4000);
      L.lights.filter((l) => L.offIds.includes(l.entity)).forEach((l) => this._lvSet(l, { on: false }));
      this.call('light', 'turn_off', { entity_id: L.offIds });
    } else { this.override('scn:' + s.scene, true, 4000); this.call('scene', 'turn_on', { entity_id: s.scene }); }
    this._updateLiving();
  },
  _lvSceneOn(s) {
    if (isEnt(s.helper)) return this.ov('sc:' + s.helper, this.sv(s.helper) === 'on');
    /* a plain scene: on while its lights still look as the scene left them (works after a reload); a tap holds the answer for 4 s */
    return this.ov('scn:' + s.scene, sceneActive(this.st(s.scene), (this._h && this._h.states) || {}, Date.now()));
  },
  // the streamer being controlled: whichever the selector helper points at, else the first
  _lvDev() {
    const c = this._lvc, L = this._lv, sel = this.ov('dev', this.sv(c.streamers.selector));
    return L.devices.find((d) => d.option && d.option === sel) || L.devices[0] || null;
  },
  _lvLaunch(a) {
    const d = this._lvDev();
    if (!d || d.launch !== 'android') { if (isEnt(a.script)) this.runScript(a.script); return; }
    if (a.close_all || a.send_home || !a.package) { if (isEnt(d.remote)) this.call('remote', 'send_command', { entity_id: d.remote, command: 'HOME' }); }
    else if (isEnt(d.media_player)) this.call('media_player', 'play_media', { entity_id: d.media_player, media_content_type: 'app', media_content_id: a.package });
  },
  // an app's own picture over its badge: the letter or icon goes only once the picture has loaded
  _lvPicture(el, picture) {
    const src = pictureSrc(picture); if (!src) return;
    const img = document.createElement('img'); img.alt = '';
    img.addEventListener('load', () => { if (img.parentNode === el) [...el.childNodes].forEach((n) => { if (n.nodeName !== 'IMG') n.remove(); }); });
    img.addEventListener('error', () => img.remove());
    el.appendChild(img);
    if (!src.startsWith('media-source://')) img.src = src;
    else this._h.callWS({ type: 'media_source/resolve_media', media_content_id: src }).then((r) => { img.src = r.url; }).catch(() => img.remove());
  },
  _lvRunning() {
    const L = this._lv, d = this._lvDev(), s = d && this.st(d.media_player), r = d && this.st(d.remote);
    // a stale package on an off remote (or a stale app_id on an off media player) must not light an app
    const act = awake(r) ? r.attributes.current_activity : undefined, id = awake(s) ? s.attributes.app_id : undefined;
    const a = L.apps.map((x) => x.a).find((x) => !x.close_all && ((x.package && (x.package === act || x.package === id)) || (x.app_id && x.app_id === id)));
    const n = this.ov('app', a ? a.name : '');
    return L.apps.map((x) => x.a).find((x) => !x.close_all && x.name === n) || null;
  },
  _lvVol() {
    const L = this._lv, s = this.st(this._lvc.speaker.media_player); if (!s || !L) return;
    const v = this.ov('vol', Math.round((s.attributes.volume_level || 0) * 100));
    L.$('lrVv').textContent = v; L.$('lrNpVv').textContent = v;
    [...L.$('lrSeg').children].forEach((i, n) => i.classList.toggle('f', n < Math.round(v / 10)));
  },

  _updateLiving() {
    const L = this._lv; if (!L || this._page !== 'living') return;
    const c = this._lvc, $ = L.$, css = (rgb) => (rgb ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` : LIGHT.default);
    const sp = c.speaker, tvc = c.tv, mmc = c.movie_mode;
    // room status
    const pr = this.sv(c.presence) === 'on'; $('lrPres').classList.toggle('on', pr); $('lrPres').lastChild.textContent = pr ? S.someone_here : S.empty;
    const tt = this.num(c.temperature), h = this.num(c.humidity), lx = this.num(c.illuminance);
    $('lrT').lastChild.textContent = tt != null ? Math.round(tt) + '°' : '–';
    $('lrH').lastChild.textContent = h != null ? Math.round(h) + '%' : '–';
    $('lrL').lastChild.textContent = lx != null ? Math.round(lx) + ' lx' : '–';
    // openings
    let open = 0;
    L.open.forEach(({ o, d, b }) => { const s = this.sv(o.entity), on = s === 'on'; if (on) open++; d.classList.toggle('open', on); b.textContent = s === undefined || s === 'unavailable' || s === 'unknown' ? '–' : (on ? S.is_open : S.closed); });
    const oc = $('lrOpenChip'); oc.lastChild.textContent = open ? t('n_open', { n: open }) : S.all_closed; oc.classList.toggle('open', !!open);
    const pal = this._dark ? SEC.dark : SEC.light; this._lvPg.style.setProperty('--lr-amber', pal.amber); this._lvPg.style.setProperty('--lr-amber-ink', pal.amberInk); /* open means amber, as on Security */
    // sound
    const so = this.st(sp.media_player);
    this._lvVol(); if (!so) { $('lrVv').textContent = '–'; $('lrNpVv').textContent = '–'; }
    $('lrSpk').textContent = (sp.label || (isEnt(sp.media_player) ? this.name(sp.media_player) : S.sound)) + (so && so.attributes.source ? ' · ' + so.attributes.source : '');
    const af = this.sv(sp.audio_format); $('lrFmt').textContent = af && !['unknown', 'unavailable'].includes(af) ? af : '–';
    const mu = this.ov('mute', !!(so && so.attributes.is_volume_muted)); $('lrMute').classList.toggle('on', mu); $('lrMuteS').textContent = so ? (mu ? S.muted : S.on) : '–';
    const nt = this.ov('night', this.sv(sp.night_sound) === 'on'); $('lrNight').classList.toggle('on', nt); $('lrNight').querySelector('small').textContent = nt ? S.on : S.off;
    // scenes
    L.scenes.forEach(({ s, b }) => b.classList.toggle('on', !!this._lvSceneOn(s)));
    // lights and the streamer switch
    const dev0 = this._lvDev();
    const info = L.lights.map((l) => this._lvInfo(l));
    L.lt.forEach(({ l, d, sub }, i) => {
      const f = info[i];
      d.classList.toggle('on', !!f.on); d.classList.toggle('sel', !!l.colour && i === L.sel);
      d.style.setProperty('--c', l.colour ? css(f.rgb) : LIGHT.default);
      sub.textContent = l.colour ? (f.on ? `${f.br}%${f.tag ? ' · ' + S[f.tag] : ''}` : S.off) : (f.on ? S.on : S.off);
    });
    L.dv.forEach(({ dv, bs }) => {
      const cur = dv === dev0, run = alive(this.st(dv.media_player)) || alive(this.st(dv.remote));
      bs.forEach((b) => { b.setAttribute('aria-pressed', cur ? 'true' : 'false'); b.classList.toggle('run', run); });
    });
    if (L.sel >= 0) {
      const sl = L.lights[L.sel], sf = info[L.sel];
      $('lrPn').textContent = sl.name || this.name(sl.entity);
      L.pb.forEach(({ v, b }) => b.classList.toggle('on', !!sf.on && sf.br === v));
      L.pw.forEach(({ n, b }) => b.classList.toggle('on', !!sf.on && sf.tag === n));
      L.pc.forEach(({ n, b }) => b.classList.toggle('on', !!sf.on && sf.tag === n));
    }
    // now playing
    const run = this._lvRunning(), st = dev0 && this.st(dev0.media_player), tv = this.st(tvc.media_player);
    // another app's media counts only while it plays: paused, it is left over from before
    const rem = dev0 && this.st(dev0.remote), own = ownMedia(run, awake(rem) ? rem.attributes.current_activity : undefined, st), live = alive(st) && (own || st.state === 'playing');
    const ss = live ? st.state : alive(st) ? 'idle' : 'off', ni = live ? nowInfo(st, Date.now()) : nowInfo(undefined, 0);
    const ap = $('lrAp'), card = $('lrNow');
    const badge = (el, big) => {
      if (run) {
        el.style.setProperty('--c', run.colour || 'rgb(var(--oriel-accent-fill))');
        el.style.setProperty('--k', (run.colour && badgeInk(run.colour)) || (run.colour ? 'rgb(var(--oriel-on-dark))' : 'rgb(var(--oriel-ink-on-accent))'));
        const l = !run.icon ? badgeText(run.name) : ''; if (l) el.textContent = l; else el.innerHTML = icon(run.icon || 'play');
        this._lvPicture(el, run.picture);
      } else { el.style.removeProperty('--c'); el.style.removeProperty('--k'); el.innerHTML = icon('play'); }
      if (big && ni.art) { const img = document.createElement('img'); img.className = 'art'; img.alt = ''; img.src = ni.art; img.addEventListener('error', () => img.remove()); el.appendChild(img); }
    };
    const sig = (run ? run.name + '|' + run.colour + '|' + run.icon + '|' + pictureSrc(run.picture) : '') + '|' + ni.art;
    if (L.apSig !== sig) { L.apSig = sig; badge(ap, false); badge($('lrNpArt'), true); }
    card.classList.toggle('run', !!run); if (run) card.style.setProperty('--c', run.colour || 'rgb(var(--oriel-accent-strong))');
    card.classList.toggle('play', ss === 'playing');
    const ovA = !!this._ov.app && this._ov.app.until > Date.now();
    const appName = run ? run.name : (!ovA && live && st.attributes.app_name && !/^com\./.test(st.attributes.app_name) ? st.attributes.app_name : '');
    $('lrNowT').textContent = ni.title || appName || S.nothing_running;
    const tvOn = alive(tv), src = tvOn ? tv.attributes.source : undefined, hd = this.ov('hdmi', src);
    const inp = L.hd.find(({ x }) => x.source && x.source === hd), labels = tvc.source_labels || {};
    const tvTxt = !tvOn ? S.tv_off : inp ? t('tv_on_input', { input: inp.x.label || '' }) : hd && labels[hd] ? t('tv_on_input', { input: labels[hd] }) : S.tv_on;
    const parts = [];
    if (ni.title && appName) parts.push(appName);
    if (dev0) parts.push((dev0.name || this.name(dev0.media_player)) + ' · ' + (ss === 'playing' ? S.playing : ss === 'paused' ? S.paused : run ? S.open : ss === 'on' ? S.on : ss === 'off' ? S.off : S.idle));
    if (isEnt(tvc.media_player)) parts.push(tvTxt);
    $('lrNowS').textContent = parts.join(' · ') || '–';
    $('lrPp').innerHTML = icon(ss === 'playing' ? 'pause' : 'play'); $('lrNpPp').innerHTML = $('lrPp').innerHTML;
    $('lrTvP').classList.toggle('act', tvOn); $('lrNpTv').classList.toggle('on', tvOn);
    $('lrRdev').textContent = dev0 ? dev0.name || this.name(dev0.media_player || dev0.remote) : '';
    // the player pop-up
    $('lrNpT').textContent = ni.title || appName || S.nothing_running;
    $('lrNpA').textContent = ni.artist;
    $('lrNpDev').textContent = parts.slice(ni.title && appName ? 1 : 0).join(' · ') || '–';
    $('lrNpBar').classList.toggle('hide', ni.dur == null);
    if (ni.dur != null) { $('lrNpP').textContent = mmss(ni.pos || 0); $('lrNpD').textContent = mmss(ni.dur); $('lrNpBar').querySelector('i').style.width = Math.round(100 * (ni.pos || 0) / ni.dur) + '%'; }
    const mm = this.ov('mm', this.sv(mmc.flag) === 'on');
    $('lrMmS').textContent = mm ? (mmc.on_text || S.on) : S.off; $('lrMm').classList.toggle('on', !!mm); $('lrNpMm').classList.toggle('on', !!mm);
    L.hd.forEach(({ x, b }) => b.classList.toggle('on', !!x.source && hd === x.source));
    const tag = own && ss === 'playing' ? S.playing : own && ss === 'paused' ? S.paused : S.open;
    L.apps.forEach(({ a, b }) => { const on = !!run && run.name === a.name, tg = b.querySelector('.tag'); b.classList.toggle('on', on); if (on && tg) tg.textContent = tag; });
    this._lvRoom(mm);
    // the player opens by itself when playback starts while this page shows (not on arriving, never over another pop-up or the clock)
    const cur = st ? st.state : undefined;
    /* a fresh visit, or a switch to another streamer, is not a playback start: take the state as it is */
    if (L.seq !== this._pageSeq || L.npDev !== dev0) { L.seq = this._pageSeq; L.npDev = dev0; L.npPrev = cur; L.npArmed = cur !== 'playing' && cur !== 'paused'; }
    const ap2 = autoPop(L.npPrev, cur, L.npArmed); L.npPrev = cur; L.npArmed = ap2.armed;
    if (ap2.open && !(this._arBlocked && this._arBlocked())) this._lvPop('lrNp', true);
  },

  // isometric room illustration; each light can glow in one spot of the drawing (render: uplighter | floor_lamp | ceiling | wall)
  _lvBuildRoom(RM) {
    const RX = 138.5, RY = 44, HH = 41, G = this._lv.g = {};
    const q = (x, y, z) => [RX + (x - y) * 1.126, RY + (x + y) * .65 - z];
    const ne = (tg, a) => el(tg, a, RM);
    const pg = (p, a) => ne('polygon', Object.assign({ points: p.map((v) => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' ') }, a));
    const bx = (x0, y0, x1, y1, z, h, tp, sl, sr) => { pg([q(x0, y1, z), q(x1, y1, z), q(x1, y1, z + h), q(x0, y1, z + h)], { fill: sl }); pg([q(x1, y0, z), q(x1, y1, z), q(x1, y1, z + h), q(x1, y0, z + h)], { fill: sr }); pg([q(x0, y0, z + h), q(x1, y0, z + h), q(x1, y1, z + h), q(x0, y1, z + h)], { fill: tp }); };
    const ring = (cx, cy, r, z) => { const p = []; for (let a = 0; a < 24; a++) p.push(q(cx + r * Math.cos(a / 24 * 6.2832), cy + r * Math.sin(a / 24 * 6.2832), z)); return p; };
    const glow = (c3, rx, ry, id) => { const p = q(c3[0], c3[1], c3[2]); G[id] = ne('ellipse', { cx: p[0], cy: p[1], rx, ry, filter: 'url(#lrb9)', opacity: 0, fill: SCENE.white }); };
    const d = ne('defs', {});
    d.innerHTML = '<filter id="lrb5" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.5"/></filter><filter id="lrb9" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="8"/></filter><linearGradient id="lrw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + SCENE.white + '" stop-opacity=".5"/><stop offset="1" stop-color="' + SCENE.white + '" stop-opacity=".1"/></linearGradient>';
    pg([q(0, 0, -5), q(134, 0, -5), q(134, 87, -5), q(0, 87, -5)], { fill: SCENE.shadow, opacity: .55, filter: 'url(#lrb5)' });
    pg([q(0, 0, 0), q(134, 0, 0), q(134, 87, 0), q(0, 87, 0)], { fill: SCENE.floor, opacity: .92, stroke: SCENE.edge });
    G.fw = ne('ellipse', { cx: q(67, 45, 0)[0], cy: q(67, 45, 0)[1], rx: 60, ry: 26, filter: 'url(#lrb9)', opacity: 0, fill: SCENE.white });
    pg([q(30, 16, 0), q(105, 16, 0), q(105, 72, 0), q(30, 72, 0)], { fill: SCENE.rug, opacity: .85 });
    pg([q(0, 0, 0), q(0, 87, 0), q(0, 87, HH), q(0, 0, HH)], { fill: 'url(#lrw)', stroke: SCENE.wallEdge });
    pg([q(0, 0, 0), q(134, 0, 0), q(134, 0, HH), q(0, 0, HH)], { fill: 'url(#lrw)', stroke: SCENE.wallEdge });
    pg([q(0, 25, 0), q(0, 65, 0), q(0, 65, 33), q(0, 25, 33)], { fill: SCENE.window, stroke: SCENE.white, 'stroke-width': 1 });
    for (let i = 1; i < 8; i++) { const a = q(0, 25 + i * 5, 1), b = q(0, 25 + i * 5, 32); ne('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: SCENE.blind, 'stroke-width': .8 }); }
    G.cvg = [pg([q(0, 16, 30), q(0, 74, 30), q(0, 74, 41), q(0, 16, 41)], { fill: SCENE.wallGlow, filter: 'url(#lrb9)', opacity: 0 }), pg([q(96, 0, 28), q(134, 0, 28), q(134, 0, 41), q(96, 0, 41)], { fill: SCENE.wallGlow, filter: 'url(#lrb9)', opacity: 0 })];
    G.cvs = [pg([q(0, 20, 35), q(0, 70, 35), q(0, 70, 37.5), q(0, 20, 37.5)], { fill: SCENE.wallGlow, opacity: 0 }), pg([q(100, 0, 33), q(132, 0, 33), q(132, 0, 35.5), q(100, 0, 35.5)], { fill: SCENE.wallGlow, opacity: 0 })];
    const a = q(12, 6, 0), b = q(12, 6, 26); glow([12, 4, 24], 10, 13, 'upg');
    G.up = ne('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: SCENE.lampOff, 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    bx(28, 0, 106, 26, 0, 10, ...SCENE.sofa); bx(28, 0, 106, 8, 10, 12, ...SCENE.back);
    bx(82, 26, 106, 56, 0, 10, ...SCENE.sofa); bx(84, 30, 104, 54, 10, 1.8, ...SCENE.screen);
    for (let i = 1; i < 4; i++) { const x = 28 + i * 19.5, a1 = q(x, 8, 10), a2 = q(x, 26, 10), b1 = q(x, 0, 22), b2 = q(x, 8, 22), b3 = q(x, 8, 10); ne('polyline', { points: [a1, a2].map((v) => v.join(',')).join(' '), stroke: SCENE.seam, 'stroke-width': .9, fill: 'none' }); ne('polyline', { points: [b1, b2, b3].map((v) => v.join(',')).join(' '), stroke: SCENE.seam2, 'stroke-width': .9, fill: 'none' }); }
    pg(ring(58, 46, 11, 0), { fill: SCENE.tableShadow }); pg(ring(58, 46, 11, 9), { fill: SCENE.tableTop, stroke: SCENE.tableRim, 'stroke-width': 2.2 });
    const tp = q(118, 8, 7), t0 = q(118, 8, 18); ne('line', { x1: tp[0], y1: tp[1], x2: t0[0], y2: t0[1], stroke: SCENE.stem, 'stroke-width': 2 });
    pg(ring(118, 8, 6, 7), { fill: SCENE.pot });
    [[118, 8, 22, 11, SCENE.leaves[0]], [114, 6, 29, 9, SCENE.leaves[1]], [122, 10, 31, 8, SCENE.leaves[2]]].forEach((cc) => { const p = q(cc[0], cc[1], cc[2]); ne('circle', { cx: p[0], cy: p[1], r: cc[3], fill: cc[4] }); });
    glow([128, 14, 44], 14, 9, 'flg'); glow([122, 0, 30], 18, 12, 'flw');
    const p0 = q(128, 14, 0), p1 = q(128, 14, 38); ne('line', { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: SCENE.lamp, 'stroke-width': 1.6 }); ne('ellipse', { cx: p1[0], cy: p1[1], rx: 9, ry: 3.5, fill: SCENE.lamp });
    G.sb = pg([q(51, 82, 7), q(81, 82, 7), q(81, 82, 25), q(51, 82, 25)], { fill: 'none', stroke: SCENE.tvGlow, 'stroke-width': 2.6, filter: 'url(#lrb5)', opacity: .25 });
    bx(46, 80, 86, 87, 0, 8, ...SCENE.unit); bx(52, 82, 80, 84, 8, 16, ...SCENE.tv);
    glow([67, 40, HH + 6], 22, 11, 'clg'); const cp = q(67, 40, HH + 6); G.cl = ne('ellipse', { cx: cp[0], cy: cp[1], rx: 9, ry: 4, fill: SCENE.white, opacity: .5 });
  },
  _lvRoom(mm) {
    const L = this._lv, G = L && L.g; if (!G || !G.up) return;
    const slot = (name) => { const l = L.lights.find((x) => x.render === name); return l ? this._lvInfo(l) : { on: false }; };
    const set = (e, col, o) => { e.setAttribute('fill', col); e.setAttribute('opacity', o); };
    const css = (rgb) => (rgb ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` : SCENE.wallGlow);
    const o = (f, m) => (f.on ? m * (.3 + .7 * (f.br != null ? f.br : 100) / 100) : 0);
    const dish = slot('uplighter'), thin = slot('floor_lamp'), ce = slot('ceiling'), w = slot('wall');
    const tc = css(thin.rgb), dc = css(dish.rgb), cc = css(ce.rgb), wc = SCENE.wallGlow;
    G.up.setAttribute('stroke', thin.on ? tc : SCENE.lampOff); G.up.setAttribute('opacity', thin.on ? 1 : .18); set(G.upg, tc, o(thin, .7));
    set(G.flg, dc, o(dish, .8)); set(G.flw, dc, o(dish, .55));
    set(G.clg, cc, o(ce, .8)); G.cl.setAttribute('fill', ce.on ? cc : SCENE.white); G.cl.setAttribute('opacity', ce.on ? 1 : .4);
    const top = Math.max(o(ce, 1), o(dish, 1), o(thin, 1));
    set(G.fw, ce.on ? cc : dish.on ? dc : tc, top ? .18 * top : 0);
    G.cvg.forEach((e) => set(e, wc, w.on ? .7 : 0)); G.cvs.forEach((e) => set(e, wc, w.on ? 1 : .15));
    G.sb.setAttribute('opacity', mm ? 1 : .25); G.sb.setAttribute('stroke', mm ? SCENE.mood : SCENE.tvGlow);
  },
};

registerPage({
  key: 'living', icon: 'sofa',
  label(c) { return c.living.title || S.page_living; },
  tab(c) { return c.living.title && c.living.title !== S.page_living ? c.living.title : S.tab_living; }, /* the phone tab bar's short label */
  css: CSS,
  enabled(c) { return hasEntities(c.living); },
  init() { const pg = this._lvInitPage(); return pg; },
  update() { this._updateLiving(); },
  stop() { const L = this._lv; if (L && L.key) { window.removeEventListener('keydown', L.key); L.key = null; } },
  methods: LivingExt,
});
