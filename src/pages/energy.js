/* Energy page: live flow, battery, today, house use chart, solar forecast, big consumers and a health strip.
   Read-only: it never calls a service. Everything comes from config.energy. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { hasEntities } from '../config.js';
import { isEnt, cap, pad, hm, esc, el, parseHistory, binsOf, wattHours } from '../util.js';
import { ENERGY, STRING_COL } from '../theme/fixed.js';
import { houseArt, solarArt, gridArt, battArt, battLevel } from './energy-art.js';
import { flowSplit, rankConsumers, sumChanges, sumDevices, fmtPower, isHeatPump } from './energy-data.js';

const P = {
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  down: 'M12 4v12M7 11l5 5 5-5M5 20h14', up: 'M12 20V8M7 13l5-5 5 5M5 4h14', eur: 'M17 6a6 6 0 100 12M5 10h9M5 14h9',
  heatp: 'M4 6h16v12H4zM8 12a3 3 0 106 0 3 3 0 00-6 0M17 9v6',
  dryer: 'M6 3h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM10 14c1-2 3-2 4 0M7.5 6h.01',
  washer: 'M6 3h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM7.5 6h.01M10.5 6h.01',
  dish: 'M6 3h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2zM4 8h16M12 12a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  oven: 'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM3 9h18M7 13h10v4H7z',
  micro: 'M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2zM15 9v6M7 9h5v6H7z',
  cook: 'M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM6 9a2.2 2.2 0 104.4 0 2.2 2.2 0 10-4.4 0M13.6 9a2.2 2.2 0 104.4 0 2.2 2.2 0 10-4.4 0M9.8 15a2.2 2.2 0 104.4 0 2.2 2.2 0 10-4.4 0',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 016 0v3',
  leaf: 'M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19c3-5 6-8 9-10', bat: 'M3 8h15a1 1 0 011 1v6a1 1 0 01-1 1H3a1 1 0 01-1-1V9a1 1 0 011-1zM21 11v2M6 11v2',
  home2: 'M4 11l8-7 8 7v9H4z', fridge: 'M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM6 10h12M9 6v2M9 13v3',
  plug: 'M9 3v5M15 3v5M7 8h10v3a5 5 0 01-10 0zM12 16v5',
};
const devIcon = (n) => { const s = n.toLowerCase(); return /heat ?pump/.test(s) ? 'heatp' : /wash/.test(s) ? 'washer' : /dry/.test(s) ? 'dryer' : /dish/.test(s) ? 'dish' : /oven|cook|hob/.test(s) ? 'oven' : /fridge|freez/.test(s) ? 'fridge' : 'plug'; };
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.bolt}"/></svg>`;
const sv = el;
const k2 = (v) => v.toFixed(2);
/* an amount that shows as zero (0.00 kW, £0.00) gets the class z: dimmed on the phone */
const zero = (el) => el.classList.toggle('z', /\d/.test(el.textContent) && !/[1-9]/.test(el.textContent));
const nice = (s) => cap(String(s).replace(/_/g, ' '));

const CSS = `
#pgEnergy .abs{position:absolute}
#enWrap{position:absolute;left:var(--dx,0px);top:0;width:1280px;height:800px;pointer-events:none;font-variant-numeric:tabular-nums}
#enWrap>*{pointer-events:auto}
#enWrap>.deco{pointer-events:none}
#pgEnergy .ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
#pgEnergy .hd{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:500;gap:8px}
#pgEnergy .hd small{font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap}
#pgEnergy .dark .hd small,#pgEnergy .black .hd small{color:rgba(var(--oriel-on-dark),.6)}
#pgEnergy .chip{white-space:nowrap}
#pgEnergy .chip.sm{height:26px;font-size:12px;padding:0 10px}
#pgEnergy .chip.dk{background:rgba(var(--oriel-on-dark),.1);border-color:rgba(var(--oriel-on-dark),.16);color:rgb(var(--oriel-on-dark))}
#pgEnergy .chip.tp,#pgEnergy .tp{position:relative;cursor:pointer}
#pgEnergy .chip.tp::after,#pgEnergy .tl.tp::after,#enFTxt span::after{content:"";position:absolute;left:-4px;right:-4px;top:min(0px,calc(50% - 23px));bottom:min(0px,calc(50% - 23px))}
#enBBig{position:relative} #enBBig::after{content:"";position:absolute;top:min(0px,calc(50% - 23px));bottom:min(0px,calc(50% - 23px));left:min(0px,calc(50% - 23px));right:min(0px,calc(50% - 23px))}
#pgEnergy .tap{cursor:pointer}
/* the flow: source cards, the house in the middle, the moving lines */
#enLines{left:0;top:0;width:1280px;height:800px}
#enLines .tr{fill:none;stroke:rgba(var(--oriel-ink),.1);stroke-width:3;stroke-linecap:round}
#enLines .fl{fill:none;stroke-width:5;stroke-linecap:round;stroke-dasharray:.1 11;opacity:0;animation:enmv .9s linear infinite}
#enLines .fl.on{opacity:1} #enFS{stroke:${ENERGY.solarDot}} #enFG{stroke:${ENERGY.grid}} #enFB{stroke:${ENERGY.batt}} #enLines .fl.rev{animation-direction:reverse}
@keyframes enmv{to{stroke-dashoffset:-22.2}}
@media (prefers-reduced-motion:reduce){#enLines .fl{animation:none}}
#enWrap .fp{position:absolute;transform:translate(-50%,-50%);height:24px;padding:0 10px;border-radius:12px;background:rgba(var(--oriel-glass),.9);font-size:12.5px;font-weight:500;display:none;align-items:center;white-space:nowrap;box-shadow:0 4px 10px rgba(var(--oriel-shadow),.16);color:rgb(var(--oriel-ink))}
#enWrap .fp.on{display:flex}
#pgEnergy .src{width:300px;height:182px;display:flex;align-items:center;padding:0 14px 0 4px;box-sizing:border-box;cursor:pointer;color:rgb(var(--oriel-ink))}
#pgEnergy .src>svg{flex:none}
#pgEnergy .src>div{min-width:0}
#enSolC{left:100px;top:84px} #enGridC{left:100px;top:282px}
#pgEnergy .lab{font-size:12px;letter-spacing:.08em;text-transform:uppercase;font-weight:500;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#pgEnergy .dark .lab{color:rgba(var(--oriel-on-dark),.6)}
#pgEnergy .src .v{font-size:38px;font-weight:200;line-height:1;margin-top:4px;white-space:nowrap}
#pgEnergy .v em,#enVHouse em,#enBatC .big em{font-style:normal;font-size:15px;margin-left:3px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#pgEnergy .pill{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:12px;font-size:12px;font-weight:500;margin-top:8px;white-space:nowrap;background:rgba(var(--oriel-ink),.08)}
#enSolP.on{background:${ENERGY.pillSolar}} #enGridP.imp{background:${ENERGY.pillGrid}} #enGridP.exp{background:${ENERGY.pillExport}}
#pgEnergy .src .s{font-size:12.5px;line-height:1.4;margin-top:8px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#pgEnergy .src .s b{font-weight:500;color:rgb(var(--oriel-ink))}
#enSolC.night #enSun{display:none} #enSolC.night #enArrPv{opacity:.55}
#enCen{left:416px;top:84px;width:524px;height:88px;text-align:center;color:rgb(var(--oriel-ink))}
#enSplit{display:flex;justify-content:center;gap:14px;font-size:12.5px;margin-top:6px;height:16px;color:rgba(var(--oriel-ink),.72)}
#enSplit span{display:flex;align-items:center;gap:5px} #enSplit i{width:8px;height:8px;border-radius:50%;display:block} #enSplit b{font-weight:500;color:rgb(var(--oriel-ink))}
#enVHouse{font-size:42px;font-weight:200;line-height:1;margin-top:8px;cursor:pointer;display:inline-block;position:relative}
#enVHouse::after,#enCons .ap2::after{content:"";position:absolute;left:0;right:0;top:min(0px,calc(50% - 22px));bottom:min(0px,calc(50% - 22px))}
#enVHouse em{font-size:17px}
#enCen .hl{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:rgba(var(--oriel-ink),.58);margin-top:4px}
#enSur{left:518px;top:174px;width:320px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;background:${ENERGY.surplusBg};border:1px solid ${ENERGY.surplusEdge};color:rgb(var(--oriel-ink));white-space:nowrap}
#enSur b{font-weight:500}
#enHouseW{left:416px;top:210px;width:524px;height:266px}
#enHouseW svg{display:block}
#enNote{left:416px;top:458px;width:524px;font-size:12px;text-align:center;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
/* battery */
#enBatC{left:956px;top:84px;width:300px;height:380px;padding:16px 18px;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}
#enBatC .art{position:absolute;right:10px;top:8px;width:104px;height:120px;pointer-events:none}
#enBatC .bhd{min-height:116px;display:flex;flex-direction:column;align-items:flex-start;flex:none} /* keeps the bar below the drawing */
#enBatC .big{font-size:42px;font-weight:200;line-height:1;margin-top:4px;width:max-content}
#enBatC .big em{color:rgba(var(--oriel-on-dark),.6)}
#enBState{align-self:flex-start;margin-top:8px;background:rgba(var(--oriel-on-dark),.12);color:rgb(var(--oriel-on-dark));max-width:150px;overflow:hidden;text-overflow:ellipsis}
#enBatC .sbar{position:relative;height:8px;border-radius:4px;background:rgba(var(--oriel-on-dark),.14);margin-top:auto;flex:none}
#enBatC .sbar i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:rgb(var(--oriel-accent))}
#enBatC .sbar u{position:absolute;top:-3px;bottom:-3px;width:2px;background:rgba(var(--oriel-on-dark),.7);border-radius:1px}
#enBatC .sbl{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:rgba(var(--oriel-on-dark),.6);margin-top:5px;flex:none}
#enBatC .sbl b{font-weight:400;color:rgb(var(--oriel-on-dark))}
#enEst{font-size:12.5px;line-height:1.3;margin-top:6px;color:rgb(var(--oriel-accent));min-height:16px;flex:none}
#enPacks{display:flex;flex-direction:column;flex:none}
#enBatC .pk{display:grid;grid-template-columns:1fr auto;gap:0 8px;align-items:center;border-radius:14px;background:rgba(var(--oriel-on-dark),.07);border:1px solid rgba(var(--oriel-on-dark),.1);padding:3px 12px;margin-top:5px;cursor:pointer;min-height:36px;box-sizing:border-box}
#enBatC .pk b{font-weight:400;font-size:13px}
#enBatC .pk .p{font-size:18px;font-weight:200;text-align:right}
#enBatC .pk small{grid-column:1/-1;font-size:12px;color:rgba(var(--oriel-on-dark),.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* today */
#enToday{left:100px;top:478px;width:1156px;height:70px}
#enTg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;height:100%}
#enTg .tl{height:auto;border-radius:20px;padding:7px 14px;display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;min-width:0;color:rgb(var(--oriel-ink))}
#enTg .tl small{font-size:12px;line-height:1.2;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));display:flex;align-items:center;gap:6px;white-space:nowrap}
#enTg .tl small i{width:7px;height:7px;border-radius:50%;display:block;flex:none} #enTg .tl small span{min-width:0;overflow:hidden;text-overflow:ellipsis}
#enTg .tl small .stc{flex:none;margin-left:auto}
#enTg .tl b{font-weight:300;font-size:23px;line-height:1;white-space:nowrap}
#enTg .tl b em{font-style:normal;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-left:3px}
#enTg .tl.good b{color:rgb(var(--oriel-good))}#enTg .tl.bad b{color:rgb(var(--oriel-bad))}
/* the cards along the bottom */
#enFc,#enChart,#enCons{top:560px;width:376px;height:176px;padding:14px 16px;box-sizing:border-box;overflow:hidden}
#enFc{left:100px} #enChart{left:490px} #enCons{left:880px}
#enFTxt{font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:4px;white-space:nowrap;display:flex;gap:10px}
#enFTxt span{position:relative;cursor:pointer}
#enFc .bands{display:flex;flex-wrap:wrap;gap:0 10px;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#enFc .bands span{display:flex;align-items:center;gap:5px}#enFc .bands i{width:9px;height:9px;border-radius:50%;display:block}
#enChart .k{font-size:12.5px;margin-top:4px;display:flex;gap:10px;white-space:nowrap;color:rgba(var(--oriel-on-dark),.6)}
#enChart .k b{font-weight:400;color:rgb(var(--oriel-on-dark))}
#enChart .k small{font-size:12.5px}
#enChart .u{color:rgb(var(--oriel-accent))}
#enChart .lg{display:flex;gap:10px;font-size:12px;color:rgba(var(--oriel-on-dark),.6)}
#enChart .lg span{display:flex;align-items:center;gap:5px}#enChart .lg i{width:10px;height:10px;border-radius:3px;display:block}
#enFcS,#enCh{display:block}
#enMach{margin-top:2px}
#enCons .ap2{position:relative;display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:3px 10px;align-items:center;margin-top:9px;font-size:13px;cursor:pointer;color:rgb(var(--oriel-ink))}
#enCons .ap2 .ic{grid-row:1/3}
#enCons .ap2 span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#enCons .ap2 small{font-size:12.5px;text-align:right;white-space:nowrap}
#enCons .ap2 small em{font-style:normal;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-left:6px}
#enCons .ap2 .bar{grid-column:2/4;height:5px;border-radius:3px;background:rgba(var(--oriel-ink),.1);overflow:hidden}
#enCons .ap2 .bar i{display:block;width:0;height:100%;border-radius:3px;background:${ENERGY.heat}}
#enCons .ap2.run small{color:rgb(var(--oriel-ink));font-weight:500}
#enCons .ap2.nofit{display:none} #enBatC .nofit{display:none}
#enAllB{position:relative;height:26px;margin:-5px 0;padding:0 11px;border-radius:13px;border:0;font:inherit;font-size:12px;cursor:pointer;background:rgba(var(--oriel-glass),.6);color:rgb(var(--oriel-ink))} #enAllB::after{content:"";position:absolute;inset:-9px -4px}
/* every device: the panel's top stays, the list scrolls; two columns read downwards */
#enAll{position:absolute;left:calc(0px - var(--dx,0px));top:0;width:calc(1280px + 2 * var(--dx,0px));height:800px;z-index:12;background:rgba(var(--oriel-scrim),.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center}
#enAll.show{display:flex}
#enAll .pn{width:820px;max-height:720px;box-sizing:border-box;padding:24px 26px;border-radius:28px;display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.97),rgba(var(--oriel-sheet-b),.97));box-shadow:0 30px 70px rgba(var(--oriel-shadow-deep),.5);color:rgb(var(--oriel-ink))}
#enAll .top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex:none;margin-bottom:12px} #enAll h3{margin:0;font-weight:400;font-size:22px} #enAll .top small{display:block;margin-top:3px;font-size:13.5px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#enAllX{height:44px;padding:0 20px;border-radius:22px;border:0;flex:none;font:inherit;font-size:14px;cursor:pointer;background:rgba(var(--oriel-ink),.1);color:inherit}
#enAllL{min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-flow:column;column-gap:34px}
#enAllL .dv{display:grid;grid-template-columns:22px minmax(0,1fr) auto minmax(66px,auto);gap:4px 10px;align-items:center;align-content:center;min-height:58px;box-sizing:border-box;padding:4px 0;font-size:14.5px;border-top:1px solid rgba(var(--oriel-ink),.09)} #enAllL .dv:focus-visible{outline-offset:-2px}
#enAllL .dv .ic{grid-row:1/3} #enAllL .dv span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#enAllL .dv em{font-style:normal;text-align:right;font-size:13px;white-space:nowrap;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))} #enAllL .dv.run em{color:rgb(var(--oriel-ink));font-weight:500} #enAllL .dv b{font-weight:500;text-align:right;font-size:13.5px;white-space:nowrap}
#enAllL .bar{grid-column:2/5;height:5px;border-radius:3px;background:rgba(var(--oriel-ink),.1);overflow:hidden} #enAllL .bar i{display:block;width:0;height:100%;border-radius:3px;background:${ENERGY.heat}}
#enAllL .m{grid-column:2/5;font-size:12px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#enHealth{left:100px;top:744px;width:1156px;height:36px;border-radius:18px;display:flex;align-items:center;gap:6px;padding:0 8px;box-sizing:border-box}
#enHealth .chip{height:26px;font-size:12px;padding:0 10px;gap:6px}
#enHealth .sp{flex:1}
#enHealth .dot{width:8px;height:8px;border-radius:50%;background:rgb(var(--oriel-good-mark));display:block}
#enHealth .dot.bad{background:rgb(var(--oriel-bad-mark))}
`;

/* the lines run from each source card to the house; "forward" is towards the house */
const LN = { sol: 'M400 175 C 478 175, 480 344, 548 366', grid: 'M400 373 C 462 373, 480 398, 545 394', bat: 'M956 270 C 896 270, 880 350, 812 366' };
const HTML = (c) => `<div id="enWrap">
  <svg id="enLines" class="abs deco" viewBox="0 0 1280 800" aria-hidden="true">
    <path id="enTrS" class="tr" d="${LN.sol}"/><path id="enTrG" class="tr" d="${LN.grid}"/><path id="enTrB" class="tr" d="${LN.bat}"/>
    <path id="enFS" class="fl" d="${LN.sol}"/><path id="enFG" class="fl" d="${LN.grid}"/><path id="enFB" class="fl" d="${LN.bat}"/>
  </svg>
  <span class="fp deco" id="enPS" style="left:476px;top:256px"></span>
  <span class="fp deco" id="enPG" style="left:470px;top:386px"></span>
  <span class="fp deco" id="enPB" style="left:890px;top:304px"></span>
  <div id="enSolC" class="abs glass src">${solarArt((c.panels || {}).columns || 5, (c.panels || {}).rows || 3)}<div><div class="lab">${esc(S.solar)}</div><div class="v" id="enVSol">–</div><span class="pill" id="enSolP"></span><div class="s" id="enSPV"></div></div></div>
  <div id="enGridC" class="abs glass src">${gridArt()}<div><div class="lab">${esc(S.flow_grid)}</div><div class="v" id="enVGrid">–</div><span class="pill" id="enGridP"></span><div class="s" id="enSGrid"></div></div></div>
  <div id="enCen" class="abs"><div id="enSplit"></div><div id="enVHouse">–</div><div class="hl">${esc(S.en_house_now)}</div></div>
  <div id="enSur" class="abs hide">${ic('sun')}<span></span></div>
  <div id="enHouseW" class="abs deco">${houseArt()}</div>
  <div id="enNote" class="abs deco">${esc(S.grid_derived_note)}</div>
  <div id="enBatC" class="abs dark">
    ${battArt()}
    <div class="bhd"><div class="lab">${esc(S.battery)}</div>
    <div class="big tap" id="enBBig"><span id="enBSoc">–</span><em>%</em></div>
    <span class="pill" id="enBState"></span></div>
    <div class="sbar"><i id="enBFill"></i><u id="enBRes"></u></div>
    <div class="sbl"><span id="enBResT"></span><span id="enBKwh"></span></div>
    <div id="enEst"></div>
    <div id="enPacks"></div>
    <div class="sbl tap" id="enBChR"><span>${esc(S.en_charged_today)}</span><b id="enBCh">–</b></div>
    <div class="sbl tap" id="enBDisR"><span>${esc(S.en_discharged_today)}</span><b id="enBDis">–</b></div>
    <div class="sbl" id="enBWarR"><span>${esc(S.warranty_cycles)}</span><b id="enBWar">–</b></div>
  </div>
  <div id="enToday" class="abs"><div id="enTg"></div></div>
  <div id="enFc" class="abs glass">
    <div class="hd"><span>${esc(S.solar_forecast)}</span><span class="chip sm on tp" id="enFPeak">${ic('sun')}<span></span></span></div>
    <div id="enFTxt"><span id="enFLeft"></span><span id="enFTom"></span></div>
    <svg id="enFcS" viewBox="0 0 340 86" width="340" height="86" style="margin-top:2px"></svg>
    <div class="bands"><span><i style="background:${ENERGY.bandHigh}"></i><b id="enBand2" style="font-weight:400"></b></span><span><i style="background:${ENERGY.bandMid}"></i><b id="enBand1" style="font-weight:400"></b></span><span><i style="background:${ENERGY.bandLow}"></i><b id="enBand0" style="font-weight:400"></b></span><span id="enBandMade" class="hide"><i style="background:linear-gradient(rgba(var(--oriel-glass),.55),rgba(var(--oriel-glass),.55)),${ENERGY.bandMid}"></i><b style="font-weight:400">${esc(S.made_so_far)}</b></span></div>
  </div>
  <div id="enChart" class="abs black tap">
    <div class="hd"><span>${esc(S.house_use_vs)}</span></div>
    <div class="k"><span><b id="enCTot">–</b> <small>${esc(S.kwh_used_so_far)}</small></span><span class="u" id="enCUp"></span></div>
    <svg id="enCh" viewBox="0 0 340 88" width="340" height="88" style="margin-top:4px" aria-hidden="true"></svg>
    <div class="lg"><span><i style="background:rgb(var(--oriel-on-dark))"></i>${esc(S.today)}</span><span><i style="border:1px dashed rgba(var(--oriel-on-dark),.5)"></i>${esc(S.yesterday)}</span><span id="enLgSol"><i style="background:rgb(var(--oriel-accent))"></i>${esc(S.solar_today)}</span></div>
  </div>
  <div id="enCons" class="abs glass">
    <div class="hd"><span>${esc(S.big_consumers)}</span><small id="enConsSub">${esc(S.energy_used)}</small><button type="button" id="enAllB" class="hide" aria-haspopup="dialog"></button></div>
    <div id="enMach"></div>
  </div>
  <div id="enHealth" class="abs glass mid"></div>
  <div id="enAll"><div class="pn" role="dialog" aria-modal="true" aria-labelledby="enAllT" aria-describedby="enAllS"><div class="top"><div><h3 id="enAllT">${esc(S.en_all_devices)}</h3><small id="enAllS"></small></div><button type="button" id="enAllX">${esc(S.close)}</button></div><div id="enAllL"></div></div></div>
</div>`;

const EnergyExt = {
  _enInitPage() {
    const pg = document.createElement('div');
    this._enc = this._c.energy;
    pg.id = 'pgEnergy'; pg.innerHTML = HTML(this._enc);
    const $ = (id) => pg.querySelector('#' + id) || this.$(id); /* on the phone the All devices list is moved out of the page */
    this._en = { hist: null, histAt: 0, busy: false, $ };
    this._enBuild($);
    return pg;
  },
  _enTap(node, id) { if (!node || !isEnt(id)) return; node.style.cursor = 'pointer'; this.tap(node, (e) => { e.stopPropagation(); this.moreInfo(id); }); },
  _enSolar() { return this._enc.solar_power || this._c.home.energy_card.solar_power; },
  _enHouse() { return this._enc.house_power || this._c.home.energy_card.house_power; },
  _enGridEnt() { const g = this._enc.grid; return g.mode === 'derived' ? g.inverter_ac : g.entity; },
  _enSocIds() { return (this._enc.battery.soc || []).filter(isEnt); },
  _enSocFallback() { return this._c.home.energy_card.battery_soc; },

  _enBuild($) {
    const c = this._enc, E = this._en, B = c.battery, TD = c.today, FC = c.forecast, HL = c.health;
    const sol = this._enSolar(), house = this._enHouse(), grid = this._enGridEnt();
    E.has = { sol: isEnt(sol), grid: isEnt(grid), house: isEnt(house), bat: isEnt(c.battery_power) || this._enSocIds().length > 0 || isEnt(this._enSocFallback()) };
    E.strings = (c.pv_strings || []).filter((s) => s && isEnt(s.entity));
    $('enSPV').classList.toggle('hide', !E.strings.length);
    this._enTap($('enSolC'), sol); this._enTap($('enGridC'), grid); this._enTap($('enVHouse'), house); this._enTap($('enChart'), house);
    this._enTap($('enBBig'), isEnt(this._enSocFallback()) ? this._enSocFallback() : this._enSocIds()[0]);
    this._enTap($('enFLeft'), FC.remaining_today); this._enTap($('enFTom'), (FC.days || [])[1]); this._enTap($('enFPeak'), FC.peak_today);
    $('enNote').classList.toggle('hide', c.grid.mode !== 'derived');
    // sources: a card, its line and its label only when set
    [['enSolC', 'enTrS', 'enFS', 'enPS', E.has.sol], ['enGridC', 'enTrG', 'enFG', 'enPG', E.has.grid], ['enBatC', 'enTrB', 'enFB', 'enPB', E.has.bat]]
      .forEach(([card, tr, fl, pl, on]) => [card, tr, fl, pl].forEach((id) => $(id).classList.toggle('hide', !on)));
    const mid = E.has.house || E.has.sol || E.has.grid || E.has.bat;
    ['enCen', 'enHouseW', 'enLines'].forEach((id) => $(id).classList.toggle('hide', !mid));
    // battery card: packs, today lines, warranty
    E.packs = (B.packs || []).filter((p) => p && [p.soc, p.health, p.cycles, p.temperature].some(isEnt)).map((p, i) => {
      const d = document.createElement('div'); d.className = 'pk';
      d.innerHTML = '<b></b><span class="p">–</span><small></small>'; d.firstChild.textContent = p.name || t('pack_n', { n: i + 1 });
      $('enPacks').appendChild(d); this._enTap(d, p.soc || p.health);
      return { p, d, v: d.querySelector('.p'), s: d.querySelector('small') };
    });
    $('enBChR').classList.toggle('hide', !isEnt(TD.battery_charged)); this._enTap($('enBChR'), TD.battery_charged);
    $('enBDisR').classList.toggle('hide', !isEnt(TD.battery_discharged)); this._enTap($('enBDisR'), TD.battery_discharged);
    $('enBWarR').classList.toggle('hide', !(Number(B.warranty_cycles) > 0) || !E.packs.some((x) => isEnt(x.p.cycles)));
    // today row (the battery's charged energy is on the battery card)
    E.tiles = [['sun', S.solar_yield, TD.solar_yield, ''], ['home2', S.house_use, TD.house_use, ''], ['down', S.grid_import, TD.grid_import, ''], ['up', S.grid_export, TD.grid_export, 'good'], ['eur', S.net_cost, TD.net_cost, 'bad', 'money'], ['bolt', S.en_price_label, c.price, '', 'price']]
      .filter((x) => isEnt(x[2])).map((x) => {
        const d = document.createElement('div'); d.className = 'tl tp glass ' + x[3];
        d.innerHTML = `<small>${ic(x[0])}<span></span></small><b>–</b>`; d.querySelector('small span').textContent = x[1];
        if (x[4] === 'money') { const sc = document.createElement('span'); sc.className = 'stc hide'; sc.id = 'enSc'; d.querySelector('small').appendChild(sc); }
        $('enTg').appendChild(d); this._enTap(d, x[2]);
        return { x, kind: x[4] || 'kwh', d, b: d.querySelector('b') };
      });
    $('enToday').classList.toggle('hide', !E.tiles.length);
    // chart, forecast
    $('enChart').classList.toggle('hide', !E.has.house);
    $('enLgSol').classList.toggle('hide', !E.has.sol);
    const bands = FC.bands && FC.bands.length === 2 ? FC.bands : [10, 20];
    $('enBand2').textContent = t('band_high', { n: bands[1] }); $('enBand1').textContent = t('band_mid', { a: bands[0], b: bands[1] }); $('enBand0').textContent = t('band_low', { n: bands[0] });
    $('enFLeft').classList.toggle('hide', !isEnt(FC.remaining_today)); $('enFTom').classList.toggle('hide', !isEnt((FC.days || [])[1]));
    $('enFPeak').classList.toggle('hide', !isEnt(FC.peak_today) && !isEnt(FC.peak_tomorrow));
    $('enFc').classList.toggle('hide', !(FC.days || []).some(isEnt) && !isEnt(FC.remaining_today));
    // Big consumers: HA's Energy settings when it lists devices (loaded later), else the configured heat pump and appliances
    E.cons = null; E.consAt = 0; E.consBusy = false;
    // the bottom drawings take the room their card has left: redraw them when the text around them changes size (larger text, or the page first showing)
    if (typeof ResizeObserver === 'function') {
      E.ro = new ResizeObserver(() => { if (this._phone || !this._h) return; E.fcSig = null; E.chartSig = null; const n = new Date(); try { this._enForecast(n); this._enChartDraw(n); } catch (e) { /* drawn again on the next update */ } });
      [$('enFc'), $('enChart')].forEach((card) => [...card.children].forEach((c) => { if (c.tagName.toLowerCase() !== 'svg') E.ro.observe(c); }));
    }
    this._enConsFallback();
    $('enAllB').addEventListener('click', () => this._enAllOpen());
    $('enAllX').addEventListener('click', () => this._enAllClose());
    $('enAll').addEventListener('click', (e) => { if (e.target === $('enAll') && Date.now() - E.allAt > 400) this._enAllClose(); }); /* the second half of a double tap on the button lands here */
    /* on the window while the list is open: after a tap on its title nothing in it has focus. Keys pressed outside the card (a Home Assistant dialog over it) are not ours. */
    E.allKey = (e) => {
      const p = e.composedPath(); if (p[0] !== document.body && !p.includes(this)) return;
      if (e.key === 'Escape') { this._enAllClose(); return; }
      if (e.key !== 'Tab') return;
      const f = [$('enAllX'), ...$('enAllL').querySelectorAll('[tabindex="0"]')], i = f.indexOf(this.shadowRoot.activeElement), to = i < 0 ? 0 : i + (e.shiftKey ? -1 : 1);
      e.preventDefault(); f[(to + f.length) % f.length].focus();
    };
    // health strip
    const h = $('enHealth'), mk = (id, show) => { const s = document.createElement('span'); s.className = 'chip tp'; if (!show) s.classList.add('hide'); h.appendChild(s); this._enTap(s, id); return s; };
    E.online = (HL.inverter_online_from || []).filter(isEnt);
    E.hl = {
      inv: mk(E.online[0], E.online.length > 0), flt: mk(HL.fault_count, isEnt(HL.fault_count)), mode: mk(HL.operating_mode, isEnt(HL.operating_mode)),
      grid: mk(HL.grid_mode, isEnt(HL.grid_mode)), feed: mk(HL.feed_in_mode, isEnt(HL.feed_in_mode)), hz: mk(HL.frequency || HL.voltage, isEnt(HL.frequency) || isEnt(HL.voltage)),
      tmp: mk(HL.inverter_temperature, isEnt(HL.inverter_temperature)), fos: mk(HL.fossil_share, isEnt(HL.fossil_share)),
    };
    const sp = document.createElement('span'); sp.className = 'sp'; h.appendChild(sp);
    const ro = document.createElement('span'); ro.className = 'chip'; ro.innerHTML = `${ic('lock')}${esc(S.read_only)}`; h.appendChild(ro);
    h.classList.toggle('hide', !Object.keys(E.hl).some((k) => !E.hl[k].classList.contains('hide')));
  },

  /* Big consumers rows. rows: [{ name, icon, entity, kind: 'hp' | 'app' | 'dev', ... }]; rebuilt only when the list changes */
  _enConsRows(rows, sub, all = 0) { /* all: how many devices the All devices list has; with no more than the card shows, there is no button */
    const E = this._en, $ = E.$, box = $('enMach'), sig = rows.map((r) => r.kind + ':' + r.name).join('|');
    $('enConsSub').textContent = sub; $('enConsSub').classList.toggle('hide', all > 3);
    $('enAllB').textContent = t('en_all_n', { n: all }); $('enAllB').classList.toggle('hide', all <= 3);
    $('enCons').classList.toggle('hide', !rows.length);
    if (E.consSig === sig) return; E.consSig = sig;
    box.innerHTML = '';
    E.rows = rows.map((r) => {
      const d = document.createElement('div'); d.className = 'ap2';
      d.innerHTML = `${ic(r.icon)}<span></span><small>–</small><div class="bar"><i></i></div>`; d.children[1].textContent = r.name;
      box.appendChild(d); this._enTap(d, r.entity);
      return Object.assign({}, r, { d, s: d.querySelector('small'), bar: d.querySelector('.bar'), fill: d.querySelector('.bar i') });
    });
  },
  _enConsFallback() {
    const c = this._enc, HP = c.consumers.heat_pump, apps = this.appliances(), rows = [];
    if (isEnt(HP.power)) rows.push({ kind: 'hp', name: S.heat_pump || 'Heat pump', icon: 'heatp', entity: HP.power });
    (c.consumers.appliances || []).forEach((nm) => { const a = apps.find((x) => x.name === nm); if (a) rows.push({ kind: 'app', name: a.name, icon: a.icon, entity: a.state, a }); });
    this._enConsRows(rows, S.energy_used);
  },
  /* reads HA's Energy settings and today's kWh per device; on any failure keeps the configured rows */
  async _enConsLoad() {
    const E = this._en; if (!this._h || E.consBusy) return; E.consBusy = true; E.consAt = Date.now();
    try {
      const prefs = await this._h.callWS({ type: 'energy/get_prefs' });
      const list = ((prefs && prefs.device_consumption) || []).filter((d) => d && d.stat_consumption && !d.included_in_stat);
      if (!list.length) { E.cons = null; this._enConsFallback(); E.consBusy = false; return; }
      const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()), ids = list.map((d) => d.stat_consumption), kwh = {};
      try {
        const st = await this._h.callWS({ type: 'recorder/statistics_during_period', start_time: mid.toISOString(), end_time: now.toISOString(), statistic_ids: ids, period: 'hour', types: ['change'], units: { energy: 'kWh' } });
        ids.forEach((id) => { const v = sumChanges(st, id); if (v !== null) kwh[id] = v; });
      } catch (e) { console.warn('[oriel] energy statistics failed', e); }
      E.cons = { prefs, kwh };
    } catch (e) { console.warn('[oriel] energy settings not read', e); E.cons = null; this._enConsFallback(); }
    E.consBusy = false;
    this._enConsDraw();
  },
  _enConsDraw() {
    const E = this._en; if (!E.cons) return;
    const all = rankConsumers(E.cons.prefs, E.cons.kwh, this._h, Infinity), top = all.slice(0, 3);
    if (!top.length) { this._enConsFallback(); return; }
    this._enConsRows(top.map((x) => ({ kind: 'dev', name: x.name, icon: devIcon(x.name), entity: x.power || x.energy, energy: x.energy, power: x.power })), S.en_from_energy, all.length);
    const max = Math.max(0.01, ...top.map((x) => x.kwh || 0));
    E.rows.forEach((r, i) => { const x = top[i]; if (!x || r.kind !== 'dev') return;
      r.s.innerHTML = (x.kwh === null ? '–' : x.kwh.toFixed(1) + ' kWh') + `<em>${x.kw === null ? '' : esc(k2(x.kw) + ' kW')}</em>`;
      r.fill.style.width = (x.kwh === null ? 0 : Math.round(x.kwh / max * 100)) + '%'; r.bar.classList.toggle('hide', x.kwh === null); r.d.classList.toggle('run', x.kw !== null && x.kw > 0.05); });
  },

  /* ---------- All devices ---------- */
  _enAllOpen() {
    const E = this._en; if (!E.cons) return;
    E.allAt = Date.now(); E.all = null; E.$('enAll').classList.add('show'); window.addEventListener('keydown', E.allKey); this._enAllDraw(); E.$('enAllL').scrollTop = 0;
    setTimeout(() => { try { E.$('enAllX').focus({ preventScroll: true }); } catch (e) { /* closed again */ } }, 30);
  },
  _enAllClose() {
    const E = this._en; if (!E) return; window.removeEventListener('keydown', E.allKey); if (!E.$('enAll').classList.contains('show')) return;
    E.$('enAll').classList.remove('show'); E.all = null; try { E.$('enAllB').focus({ preventScroll: true }); } catch (e) { /* not shown */ }
  },
  /* The rows keep the order they opened in, so nothing moves under a finger; they are built again only when the devices themselves change.
     When the Energy settings stop loading, the last list stays. */
  _enAllDraw() {
    const E = this._en, $ = E.$; if (!$('enAll').classList.contains('show')) return;
    const from = E.cons || (E.all && E.all.from); if (!from) return;
    const hp = this._enc.consumers.heat_pump, list = rankConsumers(from.prefs, from.kwh, this._h, Infinity), sig = list.map((x) => x.energy).sort().join('|'), box = $('enAllL');
    if (!E.all || E.all.sig !== sig) {
      box.innerHTML = ''; box.style.gridTemplateRows = `repeat(${Math.ceil(list.length / 2)},auto)`;
      E.all = { sig, rows: list.map((x) => {
        const d = document.createElement('div'), month = isEnt(hp.month) && isHeatPump(x, hp); d.className = 'dv';
        d.innerHTML = `${ic(devIcon(x.name))}<span></span><em></em><b></b><div class="bar"><i></i></div>${month ? '<small class="m"></small>' : ''}`; d.children[1].textContent = x.name;
        box.appendChild(d); this._enTap(d, x.power || x.energy);
        return { id: x.energy, d, kw: d.querySelector('em'), kwh: d.querySelector('b'), fill: d.querySelector('.bar i'), m: d.querySelector('.m') };
      }) };
    }
    E.all.from = from;
    const max = Math.max(0.01, ...list.map((x) => x.kwh || 0)), sum = sumDevices(list), mo = this._enKwh(hp.month);
    E.all.rows.forEach((r) => {
      const x = list.find((y) => y.energy === r.id);
      r.kw.textContent = x.kw === null ? '–' : fmtPower(x.kw); r.kwh.textContent = x.kwh === null ? '–' : x.kwh.toFixed(1) + ' kWh';
      r.fill.style.width = Math.round((x.kwh || 0) / max * 100) + '%'; r.d.classList.toggle('run', x.kw !== null && x.kw > 0.05);
      if (r.m) r.m.textContent = mo === null ? '–' : t('en_kwh_month', { n: +mo.toFixed(1) });
    });
    $('enAllS').textContent = [sum.kw === null ? '' : t('en_kw_now', { v: fmtPower(sum.kw) }), sum.kwh === null ? '' : t('kwh_today', { v: sum.kwh.toFixed(1) })].filter(Boolean).join(' · ');
  },

  /* ---------- helpers ---------- */
  _enKw(id) { const s = this.st(id); if (!s) return null; const v = parseFloat(s.state); if (!Number.isFinite(v)) return null; return s.attributes.unit_of_measurement === 'kW' ? v : v / 1000; },
  _enKwh(id) { const s = this.st(id); if (!s) return null; const v = parseFloat(s.state); if (!Number.isFinite(v)) return null; const u = s.attributes.unit_of_measurement; return u === 'Wh' ? v / 1000 : u === 'MWh' ? v * 1000 : v; },
  _enSoc() {
    const a = this._enSocIds().map((id) => this.num(id)).filter((v) => v !== null);
    if (a.length) return a.reduce((x, y) => x + y, 0) / a.length;
    return this.num(this._enSocFallback());
  },
  _enBattKw() { const c = this._enc; let b = this._enKw(c.battery_power); if (b !== null && c.battery_power_positive === 'discharging') b = -b; return b; },
  _enGridKw() {
    const g = this._enc.grid;
    if (g.mode === 'derived') { const H = this._enKw(this._enHouse()), AC = this._enKw(g.inverter_ac); return H !== null && AC !== null ? H + AC : null; }
    const v = this._enKw(g.entity); return v === null ? null : (g.positive === 'export' ? -v : v);
  },

  /* ---------- update ---------- */
  /* On the phone the cards are one column and size themselves; on the tablet Big consumers hides rows that do not fit. */
  _enPack() {
    const E = this._en; if (!E || !E.rows) return;
    E.rows.forEach((r) => r.d.classList.remove('nofit'));
    if (this._phone) return;
    const cons = E.$('enCons'); if (!cons.offsetHeight) return;
    const room = cons.clientHeight - parseFloat(getComputedStyle(cons).paddingBottom);
    E.rows.forEach((r) => { if (r.d.offsetTop + r.d.offsetHeight > room) r.d.classList.add('nofit'); });
    this._enPackBat();
  },
  /* The Battery card on the tablet: when its rows do not fit (two packs, a two-line estimate, larger text), leave out
     warranty cycles, then discharged today, then charged today, rather than cut them off at the bottom. */
  _enPackBat() {
    const $ = this._en.$, c = $('enBatC'), opt = ['enBWarR', 'enBDisR', 'enBChR'].map((id) => $(id));
    opt.forEach((e) => e.classList.remove('nofit'));
    if (this._phone || !c.offsetHeight) return;
    const bottom = () => { let b = 0; [...c.children].forEach((e) => { if (!e.classList.contains('art') && e.offsetHeight) b = Math.max(b, e.offsetTop + e.offsetHeight); }); return b; };
    const room = c.clientHeight - parseFloat(getComputedStyle(c).paddingBottom);
    for (const e of opt) { if (bottom() <= room) break; if (e.offsetHeight) e.classList.add('nofit'); }
  },
  _updateEnergy() {
    const c = this._enc, E = this._en; if (!E) return;
    const $ = E.$, now = new Date(), lang = this.lang(), T = 0.05;
    const S0 = this._enKw(this._enSolar()), H = this._enKw(this._enHouse()), B = this._enBattKw(), grid = this._enGridKw();
    const f = flowSplit({ solar: S0, house: H, battery: B, grid });
    // the lines: solar always runs to the house; the battery and the grid run either way
    const line = (fl, pl, v, rev) => { const on = v !== null && Math.abs(v) > T; $(fl).classList.toggle('on', on); $(fl).classList.toggle('rev', on && rev); $(pl).classList.toggle('on', on); if (on) $(pl).textContent = t('en_kw', { v: k2(Math.abs(v)) }); };
    line('enFS', 'enPS', S0 === null ? null : Math.max(S0, 0), false);
    line('enFB', 'enPB', B, B !== null && B > 0);
    line('enFG', 'enPG', grid, grid !== null && grid < 0);
    // the ring and the split line
    const sh = f.shares, arcs = [['enRgS', sh.solar], ['enRgB', sh.battery], ['enRgG', sh.grid]];
    let at = 0;
    arcs.forEach(([id, v]) => { const len = Math.round(v * 1000) / 10; $(id).setAttribute('stroke-dasharray', `${len} ${100 - len}`); $(id).setAttribute('stroke-dashoffset', String(-at)); at += len; });
    const parts = [[S.solar, sh.solar, ENERGY.solarDot, E.has.sol], [S.battery, sh.battery, ENERGY.batt, E.has.bat], [S.flow_grid, sh.grid, ENERGY.grid, E.has.grid]].filter((p) => p[3]);
    $('enSplit').innerHTML = (sh.solar + sh.battery + sh.grid) > 0 ? parts.map(([n, v, col]) => `<span><i style="background:${col}"></i>${esc(n)} <b>${Math.round(v * 100)}%</b></span>`).join('') : '';
    const val = (v) => (v === null ? '–' : k2(v)) + '<em>kW</em>';
    $('enVHouse').innerHTML = val(H); zero($('enVHouse'));
    // surplus
    const sur = f.spare > T && E.has.sol; $('enSur').classList.toggle('hide', !sur);
    if (sur) $('enSur').lastChild.textContent = t('en_surplus', { v: k2(f.spare) });
    // solar card
    $('enVSol').innerHTML = val(S0); zero($('enVSol'));
    const gen = S0 !== null && S0 > T;
    $('enSolP').textContent = S0 === null ? '–' : gen ? S.en_generating : S.en_no_sun; $('enSolP').classList.toggle('on', gen);
    $('enSolC').classList.toggle('night', S0 !== null && !gen);
    const pv = E.strings.map((s) => this._enKw(s.entity));
    $('enSPV').innerHTML = E.strings.map((s, i) => `${esc(s.name || 'PV' + (i + 1))} <b>${pv[i] === null ? '–' : k2(pv[i])}</b>`).join(' · ');
    // grid card
    $('enVGrid').innerHTML = val(grid === null ? null : Math.abs(grid)); zero($('enVGrid'));
    const gs = grid === null ? '' : grid > T ? 'imp' : grid < -T ? 'exp' : '';
    $('enGridP').textContent = grid === null ? '–' : gs === 'imp' ? S.importing : gs === 'exp' ? S.exporting : S.balanced;
    $('enGridP').classList.toggle('imp', gs === 'imp'); $('enGridP').classList.toggle('exp', gs === 'exp');
    // battery card
    const Bc = c.battery, capk = (this._enKwh(Bc.capacity) || Number(Bc.capacity_kwh) || null), res = Number(Bc.reserve_pct) || 0;
    const soc = this._enSoc(), socT = soc === null ? '–' : String(Math.round(soc));
    $('enBSoc').textContent = socT; $('enBFill').style.width = (soc || 0) + '%';
    $('enBLv').setAttribute('points', battLevel(soc || 0));
    $('enBRes').style.left = res + '%'; $('enBRes').classList.toggle('hide', !res); $('enBResT').textContent = res ? t('reserve_pct', { n: res }) : '';
    $('enBState').textContent = B === null ? '–' : B > T ? t('charging_kw', { kw: k2(B) }) : B < -T ? t('discharging_kw', { kw: k2(-B) }) : S.idle;
    $('enBKwh').textContent = soc === null || !capk ? '' : t('kwh_of', { a: (soc / 100 * capk).toFixed(1), b: Math.round(capk * 10) / 10 });
    let est = '';
    if (capk && soc !== null && B !== null && B > T && soc < 99.5) { const m = Math.round((100 - soc) / 100 * capk / B * 60); est = t('full_in', { h: Math.floor(m / 60), m: pad(m % 60), at: hm(new Date(now.getTime() + m * 60000)) }); }
    else if (capk && soc !== null && B !== null && B < -T && soc > res) { const m = Math.round((soc - res) / 100 * capk / -B * 60); est = t('reserve_in', { h: Math.floor(m / 60), m: pad(m % 60), at: hm(new Date(now.getTime() + m * 60000)) }); }
    $('enEst').textContent = est;
    const kwhT = (id) => { const v = this._enKwh(id); return v === null ? '–' : v.toFixed(1) + ' kWh'; };
    $('enBCh').textContent = kwhT(c.today.battery_charged); $('enBDis').textContent = kwhT(c.today.battery_discharged);
    let cyc = null;
    E.packs.forEach((pk) => {
      const sc = this.num(pk.p.soc), soh = this.num(pk.p.health), cy = this.num(pk.p.cycles), tp = this.num(pk.p.temperature);
      pk.v.textContent = sc === null ? '–' : Math.round(sc) + '%';
      pk.s.textContent = [soh !== null ? t('health_pct', { n: Math.round(soh) }) : '', cy !== null ? t('n_cycles', { n: Math.round(cy) }) : '', tp !== null ? Math.round(tp) + '°C' : ''].filter(Boolean).join(' · ');
      if (cy !== null) cyc = cyc === null ? cy : Math.max(cyc, cy);
    });
    const wc = Number(Bc.warranty_cycles) || 0;
    $('enBWar').textContent = cyc === null || !wc ? '–' : Math.round(cyc).toLocaleString(lang) + ' / ' + wc.toLocaleString(lang);
    // today row
    E.tiles.forEach((tl) => {
      const s = this.st(tl.x[2]);
      if (!s || !Number.isFinite(parseFloat(s.state))) { tl.b.innerHTML = '–'; zero(tl.b); return; }
      const v = parseFloat(s.state);
      if (tl.x[3]) { tl.d.classList.toggle('good', (tl.x[3] === 'good') !== (v < 0)); tl.d.classList.toggle('bad', (tl.x[3] === 'bad') !== (v < 0)); }
      if (tl.kind === 'money') tl.b.textContent = this.money(v);
      else if (tl.kind === 'price') tl.b.innerHTML = esc(this.money(v)) + '<em>/kWh</em>';
      else tl.b.innerHTML = v.toFixed(1) + '<em>kWh</em>';
      zero(tl.b);
    });
    const sc = Number(c.today.standing_charge), scEl = $('enSc'); /* the standing charge belongs to Net cost: shown only with that tile */
    if (scEl) { scEl.classList.toggle('hide', !sc); scEl.textContent = sc ? t('en_standing_day', { v: this.money(sc) }) : ''; scEl.title = sc ? t('standing_note', { v: this.money(sc) }) : ''; }
    this._enForecast(now);
    // consumers
    if (E.cons) this._enConsDraw();
    (E.rows || []).forEach((r) => {
      if (r.kind === 'hp') { const HP = c.consumers.heat_pump, kw = this._enKw(HP.power), kd = this.num(HP.today); r.s.innerHTML = (kw === null ? '–' : k2(kw) + ' kW') + (isEnt(HP.today) && kd !== null ? `<em>${esc(t('kwh_today', { v: kd.toFixed(1) }))}</em>` : ''); r.bar.classList.add('hide'); r.d.classList.toggle('run', kw !== null && kw > T); }
      else if (r.kind === 'app') { const s = this._appState(r.a); r.s.textContent = s.text; r.bar.classList.add('hide'); r.d.classList.toggle('run', !!s.run); }
    });
    this._enAllDraw();
    if (!E.consBusy && now.getTime() - E.consAt > 300000) this._enConsLoad();
    // health
    const HL = c.health, H2 = E.hl, fc = this.num(HL.fault_count), hz = this.num(HL.frequency), vt = this.num(HL.voltage), it = this.num(HL.inverter_temperature), fo = this.num(HL.fossil_share);
    const online = E.online.some((id) => this.num(id) !== null), dot = (bad) => `<i class="dot${bad ? ' bad' : ''}"></i>`;
    H2.inv.innerHTML = dot(!online) + esc(online ? S.inverter_online : S.inverter_offline);
    H2.flt.innerHTML = dot(fc !== null && fc > 0) + esc(fc === null ? S.faults_unknown : fc > 0 ? t(fc === 1 ? 'one_fault' : 'n_faults', { n: fc }) : S.no_faults);
    const sm = (id) => { const v = this.sv(id); return v === undefined || v === 'unknown' || v === 'unavailable' ? '–' : v; };
    H2.mode.textContent = nice(sm(HL.operating_mode));
    H2.grid.textContent = sm(HL.grid_mode) === 'grid' ? S.grid_connected : t('grid_mode', { v: sm(HL.grid_mode).replace(/_/g, ' ') });
    H2.feed.textContent = t('feed_in', { v: sm(HL.feed_in_mode).replace(/_/g, ' ') });
    H2.hz.textContent = [isEnt(HL.frequency) ? (hz === null ? '–' : hz.toFixed(2) + ' Hz') : '', isEnt(HL.voltage) ? (vt === null ? '–' : Math.round(vt) + ' V') : ''].filter(Boolean).join(' · ');
    H2.tmp.textContent = t('inverter_temp', { v: it === null ? '–' : Math.round(it) + '°C' });
    H2.fos.innerHTML = ic('leaf') + esc(t('fossil', { v: fo === null ? '–' : Math.round(fo) + '%' }));
    if (!E.busy && isEnt(this._enHouse()) && (!E.hist || now - E.histAt > 300000)) this._enLoad();
    this._enChartDraw(now);
  },

  _enForecast(now) {
    const c = this._enc, E = this._en, $ = E.$, FC = c.forecast, days = (FC.days || []).filter(isEnt).slice(0, 8);
    if (!days.length && !isEnt(FC.remaining_today)) return;
    const solY = c.today.solar_yield;
    const pw = this._phone ? Math.max(260, ($('enFc').clientWidth || 342) - 32) : 0; /* phone: drawn at the card's real width so the labels stay 12 px */
    const fh = pw ? 142 : this._enFit($('enFc'), $('enFcS'), 86);
    const vals = days.map((id) => this._enKwh(id)), sig = vals.map((v) => (v === null ? '' : v.toFixed(1))).join() + '|' + (this._enKwh(solY) || 0).toFixed(1) + '|' + now.getDate() + '|' + pw + '|' + fh;
    const left = this._enKwh(FC.remaining_today), tom = vals[1];
    $('enFLeft').textContent = t('left_today', { v: left === null ? '–' : left.toFixed(1) });
    $('enFTom').textContent = t('tomorrow_kwh', { v: tom === null || tom === undefined ? '–' : tom.toFixed(1) });
    const p0 = Date.parse(this.sv(FC.peak_today)), p1 = Date.parse(this.sv(FC.peak_tomorrow));
    let txt = '–';
    if (Number.isFinite(p0) && p0 > now.getTime()) txt = t('best_time', { t: hm(new Date(p0)) });
    else if (Number.isFinite(p1)) txt = t('best_tomorrow', { t: hm(new Date(p1)) });
    $('enFPeak').lastChild.textContent = txt;
    if (E.fcSig === sig) return; E.fcSig = sig;
    $('enBandMade').classList.toggle('hide', !(this._enKwh(solY) > 0.05) || !(vals[0] > 0)); /* the pale part of Today's bar */
    const s = $('enFcS'); s.innerHTML = '';
    const bands = FC.bands && FC.bands.length === 2 ? FC.bands : [10, 20];
    const W = pw || 340, HT = fh, gap = pw ? 8 : 10, bw = Math.min(pw ? 56 : 34, (W - 12 - (vals.length - 1) * gap) / Math.max(1, vals.length)), base = HT - 24, BH = base - 18, max = Math.max(24, ...vals.map((v) => v || 0)), gen = this._enKwh(solY);
    s.setAttribute('viewBox', `0 0 ${W} ${HT}`); s.setAttribute('width', W); s.setAttribute('height', HT); /* the box keeps the drawing's proportions at any width */
    const col = (v) => (v >= bands[1] ? ENERGY.bandHigh : v >= bands[0] ? ENERGY.bandMid : ENERGY.bandLow);
    vals.forEach((v, i) => {
      const x = i * (bw + gap) + 6, vv = v === null ? 0 : v, h = Math.max(vv / max * BH, v === null ? 0 : 3);
      if (v !== null) {
        sv('rect', { x, y: base - h, width: bw, height: h, rx: 6, fill: col(vv), opacity: .9 }, s);
        if (i === 0 && gen !== null && gen > 0.05) { const h0 = Math.min(gen, vv) / max * BH; sv('rect', { x, y: base - h0, width: bw, height: h0, rx: 6, fill: 'rgba(var(--oriel-glass),.55)' }, s); }
      }
      const tx = sv('text', { x: x + bw / 2, y: base - h - 6, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 500, 'font-family': 'Outfit,sans-serif', fill: 'rgb(var(--oriel-ink))' }, s); tx.textContent = v === null ? '–' : vv.toFixed(1);
      const d = new Date(now.getTime() + i * 86400000), l = sv('text', { x: x + bw / 2, y: base + 18, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Outfit,sans-serif', fill: 'rgba(var(--oriel-ink),var(--oriel-soft,.62))' }, s);
      let wd; try { wd = d.toLocaleDateString(this.lang(), { weekday: 'short' }); } catch (e) { wd = ''; }
      l.textContent = i === 0 ? S.today : wd;
      const hit = sv('rect', { x: x - 6, y: 0, width: bw + gap, height: HT, fill: 'transparent', style: 'cursor:pointer' }, s);
      hit.addEventListener('click', (e) => { e.stopPropagation(); this.moreInfo(days[i]); });
    });
  },

  /* the tablet's bottom cards have a fixed height: a drawing gets the room its card has left (larger text takes more), never more than max */
  _enFit(card, svg, max) {
    if (!card || !card.offsetHeight) return max;
    const px = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0;
    let used = px(card, 'paddingTop') + px(card, 'paddingBottom') + px(svg, 'marginTop');
    [...card.children].forEach((c) => { if (c !== svg) used += c.offsetHeight + px(c, 'marginTop') + px(c, 'marginBottom'); });
    return Math.max(44, Math.min(max, Math.floor(card.clientHeight - used)));
  },
  async _enLoad() {
    const E = this._en, house = this._enHouse(), sol = this._enSolar(); if (!this._h || E.busy) return; E.busy = true;
    try {
      const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y0 = new Date(mid.getTime() - 86400000);
      const ids = [house].concat(isEnt(sol) ? [sol] : []);
      const res = await this._h.callWS({ type: 'history/history_during_period', start_time: y0.toISOString(), end_time: now.toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
      const hp = parseHistory(res && res[house]), sp = parseHistory(res && res[sol]), m = mid.getTime() / 1000, n = now.getTime() / 1000;
      E.hist = { today: binsOf(hp, m), yesterday: binsOf(hp, m - 86400), solar: binsOf(sp, m), total: wattHours(hp, m, n) / 1000, ySoFar: wattHours(hp, m - 86400, m - 86400 + (n - m)) / 1000 };
      E.histAt = Date.now(); E.chartSig = '';
      this._enChartDraw(now);
    } catch (e) { console.warn('[oriel] energy history failed', e); E.histAt = Date.now() - 240000; }
    E.busy = false;
  },

  _enChartDraw(now) {
    const E = this._en, h = E.hist, $ = E.$;
    const pw = this._phone ? Math.max(260, ($('enChart').clientWidth || 342) - 32) : 0; /* phone: drawn at the card's real width so the labels stay 12 px */
    const ch = pw ? 122 : this._enFit($('enChart'), $('enCh'), 88);
    if (!h) { if (!pw) { $('enCh').setAttribute('height', ch); $('enCh').setAttribute('viewBox', `0 0 340 ${ch}`); } return; } /* no history yet: the empty drawing still fits its card */
    const bin = Math.floor((now.getHours() * 60 + now.getMinutes()) / 180), sig = bin + '|' + h.total.toFixed(1) + '|' + E.histAt + '|' + pw + '|' + ch;
    if (E.chartSig === sig) return; E.chartSig = sig;
    $('enCTot').textContent = h.total.toFixed(1); zero($('enCTot'));
    const up = $('enCUp');
    if (h.ySoFar > 0.05) { const pct = Math.round((h.total / h.ySoFar - 1) * 100); up.textContent = t(pct < 0 ? 'vs_yesterday_less' : 'vs_yesterday_more', { pct: Math.abs(pct) }); up.style.color = pct <= 0 ? ENERGY.trendDown : ENERGY.trendUp; } else up.textContent = '';
    const s = $('enCh'); s.innerHTML = '';
    const W = pw || 340, gap = pw ? 8 : 10, bw = (W - 12 - 7 * gap) / 8, HT = ch, H = HT - 22;
    s.setAttribute('viewBox', `0 0 ${W} ${HT}`); s.setAttribute('width', W); s.setAttribute('height', HT);
    const max = Math.max(1, ...h.today, ...h.yesterday, ...h.solar) * 1.1, pts = [];
    h.yesterday.forEach((v, i) => { const x = i * (bw + gap) + 6, hh = v / max * H; if (hh > 1) sv('rect', { x, y: H - hh, width: bw, height: hh, rx: 5, fill: 'none', stroke: 'rgba(var(--oriel-on-dark),.28)', 'stroke-dasharray': '2 3' }, s); });
    h.today.forEach((v, i) => { if (i > bin) return; const x = i * (bw + gap) + 6, hh = Math.max(3, v / max * H); sv('rect', { x, y: H - hh, width: bw, height: hh, rx: 5, fill: 'rgb(var(--oriel-on-dark))', opacity: i === bin ? .55 : .92 }, s); });
    if (isEnt(this._enSolar())) h.solar.forEach((v, i) => { if (i > bin) return; pts.push([i * (bw + gap) + 6 + bw / 2, H - v / max * H]); });
    if (pts.length > 1) sv('path', { d: 'M' + pts.map((p) => p.join(',')).join(' L'), fill: 'none', stroke: 'rgb(var(--oriel-accent))', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
    pts.forEach((p, i) => sv('circle', { cx: p[0], cy: p[1], r: i === pts.length - 1 ? 4.5 : 3, fill: 'rgb(var(--oriel-accent))', stroke: 'rgb(var(--oriel-black))', 'stroke-width': 2 }, s));
    for (let i = 0; i < 8; i++) { const tx = sv('text', { x: i * (bw + gap) + 6 + bw / 2, y: H + 18, 'text-anchor': 'middle', 'font-size': 12, 'font-family': 'Outfit,sans-serif', fill: 'rgba(var(--oriel-on-dark),.6)' }, s); tx.textContent = i * 3; }
  },
};

registerPage({
  key: 'energy', icon: 'bolt',
  label() { return S.page_energy; },
  css: CSS,
  enabled(c) { return hasEntities(c.energy); },
  init() { return this._enInitPage(); },
  update() { this._updateEnergy(); this._enPack(); },
  leave() { this._enAllClose(); },
  stop() { this._enAllClose(); },
  methods: EnergyExt,
});
