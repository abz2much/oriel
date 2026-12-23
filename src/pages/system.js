/* System page (sliders icon at the bottom of the rail, always shown). Design D: one answer at the top ("All good" or
   "N things need you"), a drawn tower on a status ring with each watched thing round it (connections, Backups, Nova),
   Home Assistant and the host on the left, the tablet's buttons, low batteries and the optional debug panel on the
   right. Unavailable entities are plain information in the Home Assistant card and never count as a problem. */
import { registerPage, VERSION } from '../core.js';
import { S, t } from '../strings.js';
import { entitiesIn } from '../config.js';
import { isEnt, bad, pad, esc } from '../util.js';
import { hubKind, connStatus, hostHigh, lowBatteries, unavailableRows, needs, headline, slots, layoutThings, pxState, pxNotice, watchRows } from './system-data.js';
import { sysPalette, defsSvg, ringSvg, towerSvg, thingSvg, lineSvg, ART_CSS, CX, CY } from './system-art.js';

const P = {
  reload: 'M20 12a8 8 0 11-2.4-5.7M20 4v5h-5', gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .6-1.4-1.4.6-2-3-1-1 2h-2l-1-2-3 1 .6 2L6 8.6 4 8 3 11l2 1v2l-2 1 1 3 2-.6 1.4 1.4-.6 2 3 1 1-2h2l1 2 3-1-.6-2 1.4-1.4 2 .6 1-3-2-1z',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', tick: 'M5 12.5l4.5 4.5L19 7.5', down: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14', server: 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
const num = (s) => { const v = parseFloat(s); return isNaN(v) ? null : v; };
const span = (v) => {
  const d = new Date(v); if (!v || isNaN(d)) return '';
  let m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000)); const dd = Math.floor(m / 1440); m -= dd * 1440; const hh = Math.floor(m / 60);
  return dd ? dd + ' d ' + hh + ' h' : hh + ' h ' + (m - hh * 60) + ' m';
};
const xesc = (s) => esc(String(s == null ? '' : s));
const DOMAINS = () => ({ switch: S.d_switch, sensor: S.d_sensor, binary_sensor: S.d_binary_sensor, light: S.d_light, media_player: S.d_media_player, button: S.d_button, number: S.d_number, select: S.d_select, camera: S.d_camera, climate: S.d_climate, cover: S.d_cover });

const CSS = `
#syWrap{position:absolute;left:var(--dx,0px);top:0;width:1280px;height:800px;pointer-events:none}
#syWrap>*{pointer-events:auto}
#pgSystem .abs{position:absolute}
#pgSystem .ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
#pgSystem .hd{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:500;gap:8px}
#pgSystem .hd small{font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#pgSystem .card{padding:16px 18px;overflow:hidden;display:flex;flex-direction:column}
#pgSystem .row{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13.5px;padding:7px 0;border-top:1px solid rgba(var(--oriel-ink),.09);min-height:34px}
#pgSystem .row.nb{border-top:0}
#pgSystem .row>span{color:rgba(var(--oriel-ink),.68);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pgSystem .row>b{font-weight:500;white-space:nowrap}
#pgSystem .tap{cursor:pointer}
#pgSystem .cap{font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin:14px 0 4px}
#pgSystem .pill{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:12px;font-size:12px;font-weight:500;background:rgba(var(--oriel-glass),.6);white-space:nowrap}
#pgSystem .pill.warn{background:rgb(var(--oriel-warn-bg-2));color:rgb(var(--oriel-warn-ink))}
#pgSystem button.pill{border:0;font-family:inherit;cursor:pointer;position:relative;color:inherit}
#pgSystem button.pill.warn{color:rgb(var(--oriel-warn-ink))}
#pgSystem button.pill::after{content:'';position:absolute;top:-10px;bottom:-10px;left:-6px;right:-6px}
#pgSystem button.pill:active{box-shadow:inset 0 0 0 999px rgba(var(--oriel-ink),.12);transform:scale(.96)}
#pgSystem .bar{height:8px;border-radius:4px;background:rgba(var(--oriel-ink),.12);margin:2px 0 6px;overflow:hidden}
#pgSystem .bar i{display:block;height:100%;border-radius:4px;background:rgb(var(--oriel-good-bar));transform:translateX(-100%);transition:transform .4s}
#pgSystem .bar i.mid{background:rgb(var(--oriel-warn-mark))} #pgSystem .bar i.hi{background:rgb(var(--oriel-bad-mark))}
#pgSystem .btn{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;margin-bottom:10px;border:1px solid rgba(var(--oriel-glass),.7);border-radius:18px;background:rgba(var(--oriel-glass),.5);color:rgb(var(--oriel-ink));font-size:14.5px;font-weight:500;cursor:pointer}
#pgSystem .btn small{display:block;font-size:12px;font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:1px}
#pgSystem .btn:active{background:rgba(var(--oriel-glass),.8)}
#syBtnA .tg{margin-left:auto;flex:none} #syBtnA.on .tg{background:rgb(var(--oriel-accent-strong))} #syBtnA.on .tg::after{left:14px}
#pgSystem button{font-family:inherit}
#syToast{position:absolute;left:50%;bottom:28px;transform:translateX(-50%);background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));border-radius:18px;padding:10px 18px;font-size:13.5px;opacity:0;pointer-events:none;transition:opacity .2s}
#syToast.on{opacity:1}
#syHA{left:100px;top:84px;width:300px} #syHost{left:100px;top:330px;width:300px}
#syUnRows{font-size:13px;line-height:1.5;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#syHead{left:418px;top:88px;width:570px;text-align:center;color:rgb(var(--oriel-ink))}
#syHeadL{display:flex;align-items:center;justify-content:center;gap:12px}
#syHeadI{width:44px;height:44px;border-radius:22px;display:grid;place-items:center;flex:none;background:rgb(var(--oriel-good-bg));color:rgb(var(--oriel-good-ink))}
#syHeadI.warn{background:rgb(var(--oriel-warn-bg-2));color:rgb(var(--oriel-warn-ink))}
#syHeadI .ic{width:24px;height:24px;stroke-width:2}
#syHeadT{font-size:40px;font-weight:300;line-height:1.1;white-space:nowrap}
#syHeadS{font-size:14.5px;margin-top:4px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap;overflow:hidden;display:flex;justify-content:center}
#syHeadS .it{min-width:0;overflow:hidden;text-overflow:ellipsis}
#syHeadS .mo{flex:none;white-space:pre}
#syArt{left:418px;top:170px;width:570px;height:606px;overflow:visible}
#syArt .syThing{cursor:pointer;outline:none}
#syArt .syThing:focus-visible .syPB{stroke:rgb(var(--oriel-ink));stroke-width:2}
#syArt .syName{font-size:15px;fill:rgb(var(--oriel-ink))}
#syArt .syPB{fill:rgba(var(--oriel-glass),.85)} #syArt .syPill{font-size:13px;fill:rgba(var(--oriel-ink),.75)}
#syArt .bad .syPB{fill:rgb(var(--oriel-warn-bg-2))} #syArt .bad .syPill{fill:rgb(var(--oriel-warn-ink));font-weight:600}
#syArt .syNext{font-size:12px;fill:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#syPx{left:100px;top:566px;width:300px}
#pgSystem #syPx .btn{margin:4px 0;min-height:52px;padding:9px 14px} #pgSystem #syPx .btn:last-child{margin-bottom:0}
#syPx .note{font-size:12.5px;line-height:1.4;margin:0 0 6px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
/* a column with no room left: shorter rows, then no small lines, then the card scrolls */
#wrap:not(.phone) #syPx.bare small{display:none} #wrap:not(.phone) #pgSystem #syPx.tight .btn{min-height:44px;padding:5px 14px} #wrap:not(.phone) #pgSystem #syPx.tight .row{min-height:28px;padding:4px 0} #wrap:not(.phone) #pgSystem #syPx.scroll{overflow:auto} #syPx.scroll>*{flex:none}
#syPx .btn:disabled{opacity:.45;cursor:default}
/* the question before Install or Restart */
#syConf{position:absolute;left:calc(0px - var(--dx,0px));top:0;width:calc(1280px + 2 * var(--dx,0px));height:800px;z-index:12;background:rgba(var(--oriel-scrim),.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;pointer-events:auto}
#syConf.show{display:flex}
#syConf .pn{width:420px;padding:24px;border-radius:28px;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.97),rgba(var(--oriel-sheet-b),.97));box-shadow:0 30px 70px rgba(var(--oriel-shadow-deep),.5);color:rgb(var(--oriel-ink))}
#syConf h3{margin:0 0 8px;font-weight:400;font-size:22px} #syConf p{margin:0;font-size:14px;line-height:1.45;color:rgba(var(--oriel-ink),.8);overflow-wrap:anywhere;max-height:40vh;overflow-y:auto}
#syConf .r{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
#syConf button{height:48px;border-radius:24px;border:0;font:inherit;font-size:15px;cursor:pointer;background:rgba(var(--oriel-ink),.1);color:rgb(var(--oriel-ink))}
#syConf button.go{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-lo)));font-weight:500;color:rgb(var(--oriel-on-accent))}
#syMoreL{left:640px;top:400px;width:300px;max-height:360px;overflow-y:auto;z-index:5}
#syMoreL .row{min-height:44px}
#syTab{left:1006px;top:84px;width:250px}
#syTab .ver{margin-top:auto;padding-top:14px}
#wrap:not(.phone) #syTab.bare .btn small{display:none} #wrap:not(.phone) #pgSystem #syTab.tight .btn{min-height:44px;padding:5px 14px;margin-bottom:6px} #wrap:not(.phone) #pgSystem #syTab.tight .row{min-height:28px;padding:4px 0} #wrap:not(.phone) #pgSystem #syTab.tight .cap{margin:8px 0 2px} #wrap:not(.phone) #syTab.tight .ver{padding-top:8px}
#syBatL .row,#syWatL .row{min-height:30px} #syBatL .row.nofit,#syWatL .row.nofit{display:none} #pgSystem b.gone{font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62))}
#syDbg{left:1006px;top:516px;width:250px;height:200px}
#syDbgL{flex:1;min-height:0;overflow-y:auto;margin-top:6px}
#syDbgL .row{font-size:12px;min-height:28px;padding:4px 0}
#syDbgL .row>span{font-family:ui-monospace,Menlo,monospace;font-size:12px}
` + ART_CSS;

const HTML = () => `<div id="syWrap">
  <div id="syHA" class="abs glass mid card"><div class="hd"><span>Home Assistant</span><small id="syVer"></small></div><div style="height:6px"></div>
    <div class="row nb" id="syUpR"><span>${esc(S.up_for)}</span><b id="syUp">-</b></div>
    <div class="row" id="syUpdR"><span>${esc(S.updates_waiting)}</span><b>-</b></div>
    <div id="syUnav"><div class="cap" id="syUnH"></div><div id="syUnRows" class="syUnRows"></div></div></div>
  <div id="syHost" class="abs glass mid card"><div class="hd"><span>${esc(S.host)}</span></div><div id="syHostRows"></div></div>
  <div id="syHead" class="abs" aria-live="polite"><div id="syHeadL"><div id="syHeadI">${ic('tick')}</div><div id="syHeadT">-</div></div><div id="syHeadS"><span class="it"></span><span class="mo"></span></div></div>
  <div id="syPx" class="abs glass mid card hide"></div>
  <svg id="syArt" class="abs" viewBox="0 0 570 600" role="group" aria-label="${esc(S.page_system)}"></svg>
  <div id="syMoreL" class="abs glass mid card hide" role="dialog"></div>
  <div id="syTab" class="abs glass mid card"><div class="hd"><span data-t="tab">${esc(S.tablet)}</span></div><div style="height:10px"></div>
    <button class="btn" id="syBtnR">${ic('reload')}<span>${esc(S.reload_dashboard)}<small>${esc(S.reload_hint)}</small></span></button>
    <button class="btn" id="syBtnS">${ic('gear')}<span>${esc(S.ha_settings)}<small>${esc(S.ha_settings_hint)}</small></span></button>
    <button class="btn" id="syBtnN">${ic('moon')}<span>${esc(S.nova_nap)}<small>${esc(S.nova_nap_hint)}</small></span></button>
    <button class="btn" id="syBtnA" role="switch" aria-checked="false">${ic('reload')}<span>${esc(S.auto_rotate)}<small id="syArSub"></small></span><i class="tg" aria-hidden="true"></i></button>
    <div id="syBat"><div class="cap" id="syBatH"></div><div id="syBatL"></div><div id="syBatM" class="row tap hide" data-more><span></span></div></div>
    <div id="syWat" class="hide"><div class="cap" id="syWatH">${esc(S.sy_watching)}</div><div id="syWatL"></div></div>
    <div class="hd ver"><span>Oriel</span><small>v${VERSION}</small></div></div>
  <div id="syDbg" class="abs glass mid card"><div class="hd"><span>${esc(S.debug)}</span><small id="syDbgS"></small></div><div id="syDbgL"></div></div>
  <div id="syConf"><div class="pn" role="dialog" aria-modal="true" aria-labelledby="syConfT" aria-describedby="syConfP"><h3 id="syConfT"></h3><p id="syConfP"></p><div class="r"><button type="button" id="syConfX">${esc(S.cancel)}</button><button type="button" class="go" id="syConfOk"></button></div></div></div>
  <div id="syToast" role="status"></div>
</div>`;

const SystemExt = {
  _syInitPage() {
    const pg = document.createElement('div');
    pg.id = 'pgSystem'; pg.innerHTML = HTML();
    const $ = (id) => pg.querySelector('#' + id) || this.shadowRoot.getElementById(id); /* the phone layout moves the question and the message out of the page */
    const c = this._syc = this._c.system || {}, g = this._c.general || {};
    this._sy = { pg, $, toastT: null, tick: null, sig: '', more: [], px: null, conf: null, pause: {}, pauseT: {} };
    const H = c.host || {}, B = c.backups || {};
    $('syBtnR').addEventListener('click', () => { try { location.reload(); } catch (e) { /* nothing */ } });
    $('syBtnS').addEventListener('click', () => this.navigate(g.settings_path || '/config'));
    $('syBtnA').addEventListener('click', () => { this._arSet(!this._arWanted()); this._syAuto(); }); /* per device; takes effect at once */
    $('syUpdR').addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#syUpBtn')) this.navigate('/config/updates'); }); /* the button is rebuilt, so the listener sits on its row */
    $('syBtnN').addEventListener('click', async () => {
      try { await this.call('nova', 'nap', { duration_minutes: 60 }); this._syToast(S.nova_napping); }
      catch (e) { this._syToast(S.nap_failed); console.warn('[oriel] system nap', e); }
    });
    $('syPx').addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) this._pxAsk(b.id === 'syPxI' ? 'install' : 'restart'); }); /* the buttons are rebuilt, so the listener sits on the card */
    $('syConfX').addEventListener('click', () => this._pxClose());
    $('syConfOk').addEventListener('click', () => this._pxGo());
    $('syConf').addEventListener('click', (e) => { if (e.target === $('syConf') && Date.now() >= this._sy.guard) this._pxClose(); });
    $('syConf').addEventListener('keydown', (e) => { if (e.key === 'Escape') this._pxClose(); });
    // host rows: only the ones configured
    const hr = $('syHostRows');
    [['cpu', S.processor, true], ['memory', S.memory, true], ['disk', S.disk, true], ['cpu_temperature', S.processor_temp, false]].forEach(([k, label, withBar]) => {
      if (!isEnt(H[k])) return;
      hr.insertAdjacentHTML('beforeend', `<div class="row nb tap" data-k="${k}"${withBar ? ' style="padding-bottom:0"' : ''}><span></span><b id="sy_${k}">-</b></div>${withBar ? `<div class="bar"><i id="sy_${k}B"></i></div>` : ''}`);
      const row = hr.querySelector(`[data-k="${k}"]`); row.firstChild.textContent = label; this.tap(row, () => this.moreInfo(H[k]));
    });
    $('syHost').classList.toggle('hide', !hr.children.length);
    this.tap($('syUpR'), () => this.moreInfo(H.uptime)); $('syUpR').classList.toggle('hide', !isEnt(H.uptime));
    // what is drawn round the tower: connections, then Backups, then Nova
    const nova = !!(this._c.nova && this._c.nova.enabled === true);
    const list = (Array.isArray(c.connections) ? c.connections : []).filter((x) => x && isEnt(x.entity)).map((x) => ({ type: 'conn', x, kind: hubKind(x.entity, x.kind), entity: x.entity }));
    if (isEnt(B.last) || isEnt(B.stale)) list.push({ type: 'backups', kind: 'backups', entity: isEnt(B.last) ? B.last : B.stale });
    if (nova) list.push({ type: 'nova', kind: 'nova' });
    this._sy.things = list;
    const open = (it) => { if (!it) return; if (it.type === 'nova') this._setPage('nova'); else this.moreInfo(it.entity); };
    const act = (e) => {
      const el = e.target.closest && e.target.closest('.syThing'); if (!el) return;
      if (el.hasAttribute('data-more')) { this._syMore(); return; }
      open(this._sy.things[Number(el.dataset.i)]);
    };
    $('syArt').addEventListener('click', act);
    $('syArt').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('syThing')) { e.preventDefault(); act(e); } });
    $('syMoreL').addEventListener('click', (e) => { const r = e.target.closest && e.target.closest('.row'); if (!r) return; this._syMore(false); if (r.dataset.e) this.moreInfo(r.dataset.e); else open(this._sy.things[Number(r.dataset.i)]); });
    pg.addEventListener('click', (e) => { const m = $('syMoreL'); if (!m.classList.contains('hide') && !m.contains(e.target) && !(e.target.closest && e.target.closest('[data-more]'))) this._syMore(false); });
    this.tap($('syBatM'), () => this._syMore(undefined, 'batt'));
    $('syBtnN').classList.toggle('hide', !nova);
    $('syDbg').classList.toggle('hide', !c.debug_panel);
    this._syPack();
    this._sy.tick = setInterval(() => { if (this._page === 'system') { try { this._updateSystem(); this._syPack(); } catch (e) { /* next tick */ } } }, 30000);
    return pg;
  },
  /* the side columns stack by the cards' real heights; the last card in each column fills to the bottom */
  _syPack() {
    const $ = this._sy && this._sy.$; if (!$) return;
    this._syTabFit();
    const px = $('syPx'), at = px.scrollTop; px.classList.remove('tight', 'bare', 'scroll');
    [['syHA', 'syHost', 'syPx'], ['syTab', 'syDbg']].forEach((ids) => {
      const shown = ids.map($).filter((n) => n && !n.classList.contains('hide'));
      if (!shown.length || !shown[0].offsetHeight) return; /* the page is not showing: measure when it is */
      let y = 84;
      shown.forEach((n, i) => {
        n.style.top = y + 'px';
        n.style.height = '';
        const room = 776 - y, over = n === px && !this._phone;
        if (over) ['tight', 'bare'].forEach((k) => { if (n.offsetHeight > room) n.classList.add(k); });
        if (over && n.offsetHeight > room) { n.classList.add('scroll'); n.style.height = Math.max(120, room) + 'px'; y += n.offsetHeight + 14; return; }
        /* the last card fills the column; Debug scrolls inside instead of growing past the bottom */
        if (i === shown.length - 1) n.style.height = (n.id === 'syDbg' ? Math.max(120, 776 - y) : Math.max(n.offsetHeight, 776 - y)) + 'px';
        y += n.offsetHeight + 14;
      });
    });
    if (at) px.scrollTop = at; /* measuring resets it */
  },
  /* Watching: the rows are built again only when what they say changes, so focus stays */
  _syWat(rows) {
    const Y = this._sy, box = Y.$('syWatL'), sig = JSON.stringify(rows); Y.watch = rows; Y.$('syWat').classList.toggle('hide', !rows.length);
    if (box.dataset.s === sig) return; box.dataset.s = sig; box.innerHTML = '';
    rows.forEach((w, i) => { const r = document.createElement('div'); r.className = 'row tap' + (i ? '' : ' nb'); r.innerHTML = '<span></span><b></b>'; r.firstChild.textContent = w.name; r.lastChild.textContent = w.text; r.lastChild.className = w.state === 'past' ? 'pill warn' : w.state === 'gone' ? 'gone' : ''; this.tap(r, () => this.moreInfo(w.entity)); box.appendChild(r); });
    const m = document.createElement('div'); m.className = 'row tap'; m.dataset.more = ''; m.innerHTML = '<span></span>'; this.tap(m, () => this._syMore(undefined, 'watch')); box.appendChild(m);
  },
  /* a phone shows every watched row, a tablet up to four. While the tablet's column (with 120 left for Debug) runs past the page:
     slimmer buttons, no small lines, fewer watched rows down to one line with the count, then fewer batteries */
  _syTabFit() {
    const Y = this._sy, $ = Y.$, tab = $('syTab'), n = (Y.watch || []).length, low = (Y.low || []).length, bats = low ? [...$('syBatL').children] : [], rows = [...$('syWatL').children], more = rows.pop();
    const watch = (k) => { if (!n) return; rows.forEach((r, i) => r.classList.toggle('nofit', i >= k)); $('syWatH').classList.toggle('hide', !k); more.classList.toggle('nofit', k >= n); more.firstChild.textContent = k ? t('sy_more', { n: n - k }) : `${S.sy_watching} · ${n}`; };
    const batt = (k) => { bats.forEach((r, i) => r.classList.toggle('nofit', i >= k)); $('syBatM').classList.toggle('hide', k >= low); $('syBatM').firstChild.textContent = t('sy_more', { n: low - k }); };
    let w = this._phone ? n : Math.min(4, n), b = bats.length; tab.classList.remove('tight', 'bare'); watch(w); batt(b); if (this._phone) return;
    tab.style.height = ''; const room = 692 - ($('syDbg').classList.contains('hide') ? 0 : 134), over = () => tab.offsetHeight > room;
    ['tight', 'bare'].forEach((c) => { if (over()) tab.classList.add(c); });
    while (w && over()) watch(--w);
    while (b > 1 && over()) batt(--b);
  },
  /* the Proxmox card: rebuilt only when what it says changes, so focus stays */
  _syPx(px) {
    const n = this._sy.$('syPx'); this._sy.px = px; n.classList.toggle('hide', !px); if (this._sy.conf && !this._pxCan(this._sy.conf)) this._pxClose(); if (!px) return;
    const u = px.updates, sig = JSON.stringify(px); if (n.dataset.s === sig) { this._pxBusy(); return; } n.dataset.s = sig;
    const rows = [], row = (label, v, warn) => `<div class="row${rows.length ? '' : ' nb'}"><span>${esc(label)}</span><b${warn ? ' class="pill warn"' : ''}>${esc(v)}</b></div>`;
    const btn = (id, i, label, sub) => `<button type="button" class="btn" id="${id}">${ic(i)}<span>${esc(label)}<small>${esc(sub)}</small></span></button>`;
    if (u) rows.push(row(S.px_updates, u.kind === 'bad' ? S.px_cant_check : u.kind === 'none' ? S.none : u.n == null ? S.px_waiting : t('n_waiting', { n: u.n }), u.kind !== 'none'));
    if (u && u.kind === 'bad') rows.push(`<div class="note">${esc(S.px_cant_check_why)}</div>`);
    if (px.canInstall) rows.push(btn('syPxI', 'down', S.px_install, S.px_install_sub));
    if (px.restart) rows.push(row(S.px_restart_needed, px.restart === 'yes' ? S.yes : px.restart === 'no' ? S.no : S.dash, px.restart === 'yes'));
    if (px.canRestart) rows.push(btn('syPxR', 'reload', S.px_restart, S.px_restart_sub));
    n.innerHTML = '<div class="hd"><span>Proxmox</span></div>' + rows.join(''); this._pxBusy();
  },
  /* the header notice: _hdrFit chooses the full text, or its icon and number, or hides it */
  _pxChip() {
    const nt = pxNotice(pxState(this._syc.proxmox, (id) => this.sv(id))); this._sy.nt = nt;
    let n = this.$('pxChip'); if (!n && !nt) return;
    if (!n) {
      n = document.createElement('span'); n.id = 'pxChip'; n.className = 'chip glass mid hide'; n.innerHTML = ic('server') + '<span></span>'; this.tap(n, () => this._setPage('system'));
      const last = this._pp[this._pp.length - 1]; this.$('hchips').insertBefore(n, last ? last.el.nextSibling : null);
    }
    if (nt) n.setAttribute('aria-label', nt.full);
  },
  _pxEnt(kind) { return ((this._syc || {}).proxmox || {})[kind === 'install' ? 'install_script' : 'restart']; },
  /* just pressed, or its script is still running */
  _pxPaused(kind) { const id = this._pxEnt(kind) || ''; return Date.now() < (this._sy.pause[kind] || 0) || (id.startsWith('script.') && this.sv(id) === 'on'); },
  _pxCan(kind) { const px = this._sy.px; return !!px && (kind === 'install' ? px.canInstall : px.canRestart) && !this._pxPaused(kind); },
  _pxBusy() { [['syPxI', 'install'], ['syPxR', 'restart']].forEach(([id, k]) => { const b = this._sy.$(id); if (b) b.disabled = this._pxPaused(k); }); },
  /* Home Assistant accepts a call to an entity that is missing or unavailable and does nothing, so say so instead. "unknown" is fine: a button never pressed */
  _pxGone(kind) { const id = this._pxEnt(kind), v = this.sv(id), gone = v === undefined || v === 'unavailable'; if (gone) this._syToast(t('px_gone', { id })); return gone; },
  _pxAsk(kind) {
    if (!this._pxCan(kind) || this._pxGone(kind)) return;
    const Y = this._sy, $ = Y.$, p = this._syc.proxmox, inst = kind === 'install';
    Y.conf = kind; Y.guard = Date.now() + 400;
    $('syConfT').textContent = inst ? S.px_install_q : S.px_restart_q;
    $('syConfP').textContent = (inst ? p.install_text : p.restart_text) || (inst ? S.px_install_text : S.px_restart_text);
    $('syConfOk').textContent = inst ? S.px_install_go : S.px_restart_go;
    $('syConf').classList.add('show');
    setTimeout(() => { try { $('syConfX').focus({ preventScroll: true }); } catch (e) { /* not shown */ } }, 30);
  },
  _pxClose() { if (!this._sy) return; this._sy.conf = null; this._sy.$('syConf').classList.remove('show'); },
  async _pxGo() {
    const Y = this._sy, kind = Y.conf; if (!kind || Date.now() < Y.guard) return; /* a tap meant for the page cannot confirm */
    Y.px = pxState(this._syc.proxmox, (id) => this.sv(id));
    const ok = this._pxCan(kind), id = this._pxEnt(kind); this._pxClose(); if (!ok || this._pxGone(kind)) return;
    const inst = kind === 'install', script = id.startsWith('script.');
    Y.pause[kind] = Date.now() + 60000; this._pxBusy();
    clearTimeout(Y.pauseT[kind]); Y.pauseT[kind] = setTimeout(() => this._pxBusy(), 60100);
    try { await this.call(script ? 'script' : 'button', script ? 'turn_on' : 'press', { entity_id: id }); this._syToast(inst ? S.px_install_started : S.px_restart_started); }
    catch (e) {
      const x = e && e.error && typeof e.error === 'object' ? e.error : e || {}, msg = x.message || (typeof x === 'string' ? x : '') || S.something_wrong;
      if (!inst && x.code === 3) { this._syToast(S.px_restart_started); return; } /* the restart took Home Assistant's connection with it */
      console.warn('[oriel] proxmox ' + kind, e); Y.pause[kind] = 0; this._pxBusy();
      this._syToast(x.code === 'unauthorized' ? S.px_ask_admin : msg);
    }
  },
  /* the "+N more" list, of the things round the tower, of everything watched or of the low batteries: toggles, or shows (true) / hides (false) */
  _syMore(show, kind) {
    const Y = this._sy, m = Y.$('syMoreL'), hid = m.classList.contains('hide'), k0 = kind || (show ? Y.moreKind : '') || 'things', on = show === undefined ? hid || k0 !== Y.moreKind : show;
    m.classList.toggle('hide', !on);
    if (!on) return;
    Y.moreKind = k0; const own = k0 !== 'things'; /* rows that open an entity */
    const more = k0 === 'batt' ? (Y.low || []).map(([name, v, e]) => ({ e, name, pill: Math.round(v) + '%', cls: 'pill warn' })) : own ? (Y.watch || []).map((w) => ({ e: w.entity, name: w.name, pill: w.text, cls: w.state === 'past' ? 'pill warn' : w.state === 'gone' ? 'gone' : '' })) : Y.more || [], sig = JSON.stringify([k0, more.map((x) => [x.i, x.e, x.name, x.pill, x.cls])]);
    if (m.dataset.s === sig && m.firstChild) return;
    m.dataset.s = sig;
    m.innerHTML = `<div class="hd"><span></span></div>` + more.map((x, k) => `<div class="row tap${k ? '' : ' nb'}" ${own ? `data-e="${esc(x.e)}"` : `data-i="${x.i}"`} role="button" tabindex="0"><span></span><b></b></div>`).join('');
    m.querySelector('.hd span').textContent = k0 === 'batt' ? S.low_batteries : own ? S.sy_watching : t('sy_more', { n: more.length });
    m.querySelectorAll('.row').forEach((r, k) => {
      r.firstChild.textContent = more[k].name; r.lastChild.textContent = more[k].pill; r.lastChild.className = more[k].cls || '';
      r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); } });
    });
  },
  /* the Auto rotate row: the switch shows what is in force on this device, the sub text what the config says about the timings */
  _syAuto() {
    const b = this._sy && this._sy.$ && this._sy.$('syBtnA'); if (!b) return;
    const on = this._arWanted(), { idle, after } = this._arTimings(), tx = t('auto_rotate_sub', { idle, after: Math.round(after / 6) / 10 });
    b.classList.toggle('on', on); if (b.getAttribute('aria-checked') !== String(on)) b.setAttribute('aria-checked', String(on));
    const sub = this._sy.$('syArSub'); if (sub.textContent !== tx) sub.textContent = tx;
  },
  _syToast(tx) {
    const n = this._sy.$('syToast'); if (!n) return; n.textContent = tx; n.classList.add('on');
    clearTimeout(this._sy.toastT); this._sy.toastT = setTimeout(() => n.classList.remove('on'), 3000);
  },
  _syStop() { if (this._sy && this._sy.tick) { clearInterval(this._sy.tick); this._sy.tick = null; Object.values(this._sy.pauseT).forEach(clearTimeout); } },
  _syWhen(v) {
    const d = new Date(v); if (!v || isNaN(d)) return '';
    const now = new Date(), tm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(d) - day(now)) / 86400000);
    if (diff === 0) return t('when_today', { t: tm }); if (diff === 1) return t('when_tomorrow', { t: tm }); if (diff === -1) return t('when_yesterday', { t: tm });
    let wd; try { wd = d.toLocaleDateString(this.lang(), { weekday: 'short' }); } catch (e) { wd = ''; }
    return wd + ' ' + tm;
  },

  /* one watched thing's state: { name, pill, next, bad } (connections also carry cs and other) */
  _syThingState(it, st) {
    if (it.type === 'conn') {
      const x = it.x, v = st(x.entity), s = connStatus(v, x.ok_state);
      return { name: x.name || this.name(x.entity), bad: !s.ok, cs: s, other: x.other_label, pill: !s.reporting ? S.not_reporting_cap : s.ok ? (x.ok_label || String(v)) : (x.other_label || S.offline) };
    }
    if (it.type === 'backups') {
      const B = this._syc.backups || {}, stale = st(B.stale) === 'on', last = st(B.last), next = st(B.next);
      return { name: S.sy_backups, bad: stale, pill: stale ? S.stale : !bad(last) ? this._syWhen(last) : st(B.stale) === 'off' ? S.up_to_date : '-', next: bad(next) ? '' : t('sy_next', { x: this._syWhen(next) }) };
    }
    this._nvc = this._nvc || this._c.nova; /* the Nova page sets this; the System page can draw before it does */
    const E = (this._c.nova && this._c.nova.entities) || {}, off = !this._nvDetected() || bad(st(E.status));
    return { name: 'Nova', bad: off, pill: this._nvState().txt };
  },

  /* the drawing: lines, the ring, the tower and each thing with its name and pill. Redrawn only when it changes. */
  _syDraw(rows, anyBad) {
    const pal = sysPalette(this._c.general && this._c.general.theme), pts = slots(rows.length), end = { x: CX, y: CY - 70 };
    const lines = rows.map((r, k) => `<g class="syL" data-i="${r.more ? 'm' : r.i}">${lineSvg({ x: pts[k].x, y: pts[k].y - 20 }, end, !!r.bad)}</g>`).join('');
    /* names and pills under each thing; on a phone the drawing is scaled down, so they are drawn 1.65 times larger (12 px or more at 360 px wide) to stay readable */
    const k = this._phone ? 1.65 : 1;
    const label = (r, p) => {
      const w = Math.max(60, String(r.pill).length * 7.2 * k + 26 * k), nw = String(r.name).length * 8 * k, half = Math.max(w, nw) / 2;
      const x = Math.max(half + 4, Math.min(566 - half, p.x)), y = p.y + 28 + 4 * k, ry = y + 6 * k, rh = 26 * k;
      return `<text class="syName" x="${x.toFixed(1)}" y="${y}" text-anchor="middle">${xesc(r.name)}</text><rect class="syPB" x="${(x - w / 2).toFixed(1)}" y="${ry}" width="${w.toFixed(1)}" height="${rh}" rx="${rh / 2}"/>`
        + `<text class="syPill" x="${x.toFixed(1)}" y="${ry + 18 * k}" text-anchor="middle">${xesc(r.pill)}</text>${r.next ? `<text class="syNext" x="${x.toFixed(1)}" y="${ry + rh + 16 * k}" text-anchor="middle">${xesc(r.next)}</text>` : ''}`;
    };
    const things = rows.map((r, k) => `<g class="syThing${r.bad ? ' bad' : ''}" ${r.more ? 'data-more=""' : `data-i="${r.i}"`} tabindex="0" role="button" aria-label="${xesc(r.name + ': ' + r.pill)}">`
      + `<g transform="translate(${pts[k].x} ${pts[k].y})">${thingSvg(r.more ? 'other' : r.kind, !!r.bad, pal)}</g>${label(r, pts[k])}</g>`).join('');
    const svg = defsSvg(pal) + lines + ringSvg(anyBad) + towerSvg(anyBad, pal) + things;
    if (this._sy.sig !== svg) { this._sy.sig = svg; const el = this._sy.$('syArt'); el.innerHTML = svg; el.setAttribute('viewBox', this._phone ? '0 0 570 660' : '0 0 570 600'); }
  },

  _updateSystem() {
    if (!this._sy || !this._h) return;
    const Sx = this._h.states, c = this._syc, $ = this._sy.$, get = (e) => (isEnt(e) && Sx[e]) || null, st = (e) => { const s = get(e); return s ? s.state : undefined; };
    const set = (id, tx) => { const n = $(id); if (n && n.textContent !== tx) n.textContent = tx; };
    const H = c.host || {}, U = c.updates || {}, B = c.backups || {};
    // Home Assistant
    const core = get(U.core), os = get(U.os);
    set('syVer', [core && core.attributes.installed_version ? 'Core ' + core.attributes.installed_version : '', os && os.attributes.installed_version ? 'OS ' + os.attributes.installed_version : ''].filter(Boolean).join(' · '));
    const pc = c.proxmox || {}, px = pxState(pc, st); this._syPx(px);
    const allUpd = Object.keys(Sx).filter((k) => k.startsWith('update.') && Sx[k].state === 'on' && !(px && k === pc.updates)).length; /* the Proxmox host has its own line */
    set('syUp', bad(st(H.uptime)) ? '-' : span(st(H.uptime)));
    /* the Update button: a real button only while updates wait; rebuilt only when that changes, so focus stays */
    const ur = $('syUpdR'), usig = String(allUpd);
    if (ur.dataset.s !== usig) {
      ur.dataset.s = usig;
      ur.innerHTML = allUpd ? `<span></span><span style="display:flex;align-items:center;gap:8px;overflow:visible"><b></b><button type="button" class="pill warn" id="syUpBtn" aria-label="${esc(S.open_updates)}">${esc(S.update)}</button></span>` : '<span></span><b></b>';
      ur.firstChild.textContent = S.updates_waiting; ur.querySelector('b').textContent = allUpd ? t('n_waiting', { n: allUpd }) : S.none;
    }
    const un = unavailableRows(Sx, DOMAINS());
    set('syUnH', t('sy_unavail', { n: un.total }));
    set('syUnRows', un.rows.map(([n, v]) => n + ' ' + v).join(' · '));
    $('syUnav').classList.toggle('hide', !un.total);
    // host
    const hv = {};
    const bar = (k, warn, hi) => {
      if (!isEnt(H[k])) return;
      const v = num(st(H[k])); hv[k] = v; set('sy_' + k, v == null ? '-' : (k === 'cpu_temperature' ? Math.round(v) + '°C' : v.toFixed(v < 10 ? 1 : 0).replace(/\.0$/, '') + '%'));
      const b = $('sy_' + k + 'B'); if (b) { b.style.transform = `translateX(${(v == null ? 0 : Math.max(0, Math.min(100, v))) - 100}%)`; b.className = v != null && v >= hi ? 'hi' : v != null && v >= warn ? 'mid' : ''; }
    };
    bar('cpu', 60, 85); bar('memory', 75, 90); bar('disk', 75, 90); bar('cpu_temperature');
    // batteries
    const lowPct = Number(c.low_battery_pct) || 20, low = lowBatteries(Sx, lowPct); this._sy.low = low;
    set('syBatH', low.length ? S.low_batteries : S.sy_batteries);
    const bl = $('syBatL'), bsig = JSON.stringify(low.slice(0, 5));
    if (bl.dataset.s !== bsig) {
      bl.dataset.s = bsig; bl.innerHTML = '';
      if (!low.length) { const d = document.createElement('div'); d.className = 'row nb'; d.innerHTML = '<span></span>'; d.firstChild.textContent = t('sy_batt_none', { p: lowPct }); bl.appendChild(d); }
      low.slice(0, 5).forEach(([n, v, k], i) => { const r = document.createElement('div'); r.className = 'row tap' + (i ? '' : ' nb'); r.innerHTML = '<span></span><b class="pill warn"></b>'; r.firstChild.textContent = n; r.lastChild.textContent = Math.round(v) + '%'; this.tap(r, () => this.moreInfo(k)); bl.appendChild(r); });
    }
    const watch = watchRows(c.watch, get); this._syWat(watch);
    // the things round the tower, and the headline
    const items = this._sy.things.map((it, i) => Object.assign({ i }, it, this._syThingState(it, st)));
    const conns = items.filter((x) => x.type === 'conn').map((x) => ({ name: x.name, ok: x.cs.ok, reporting: x.cs.reporting, other: x.other }));
    const nv = items.find((x) => x.type === 'nova');
    const list = needs({ updates: allUpd, stale: st(B.stale) === 'on', conns, high: hostHigh(hv), low: low.map((x) => [x[0], x[1]]), watch, nova: nv ? { bad: nv.bad } : null, px });
    const now = new Date(), hd = headline(list, pad(now.getHours()) + ':' + pad(now.getMinutes()));
    set('syHeadT', hd.head);
    /* "+N more" sits in its own span, so a long first item is cut, never the count of the rest */
    const moTx = list.length > 3 ? ' · ' + t('sy_more', { n: list.length - 3 }) : '', hs = $('syHeadS'), itTx = moTx ? hd.sub.slice(0, hd.sub.length - moTx.length) : hd.sub;
    if (hs.firstChild.textContent !== itTx) hs.firstChild.textContent = itTx; if (hs.lastChild.textContent !== moTx) hs.lastChild.textContent = moTx;
    const hi = $('syHeadI'), isig = hd.ok ? 'ok' : 'warn';
    if (hi.dataset.s !== isig) { hi.dataset.s = isig; hi.className = hd.ok ? '' : 'warn'; hi.innerHTML = ic(hd.ok ? 'tick' : 'warn'); }
    const { drawn, more } = layoutThings(items);
    this._sy.more = more;
    this._syDraw(more.length ? drawn.concat([{ more: true, name: t('sy_more', { n: more.length }), pill: S.sy_see_all, bad: more.some((x) => x.bad) }]) : drawn, !hd.ok);
    if (!$('syMoreL').classList.contains('hide')) this._syMore(true);
    if (c.debug_panel) this._syDebug();
  },

  /* every entity in the card config that does not exist, or is unavailable or unknown */
  _syDebug() {
    const $ = this._sy.$, Sx = this._h.states, cfg = Object.assign({}, this._c);
    if (!cfg.nova.enabled) cfg.nova = {};
    if (cfg.system && !(cfg.system.proxmox && cfg.system.proxmox.enabled)) cfg.system = Object.assign({}, cfg.system, { proxmox: {} });
    const ids = [...new Set(entitiesIn(cfg))].sort();
    const list = ids.map((id) => { const s = Sx[id]; return [id, !s ? 'missing' : bad(s.state) ? s.state : null]; }).filter((x) => x[1]);
    const nMiss = list.filter((x) => x[1] === 'missing').length, nUn = list.length - nMiss;
    set($('syDbgS'), list.length ? t('debug_summary', { a: nMiss, b: nUn, n: ids.length }) : t('debug_ok', { n: ids.length }));
    const sig = JSON.stringify(list), box = $('syDbgL');
    if (box.dataset.s === sig) return; box.dataset.s = sig; box.innerHTML = '';
    list.forEach(([id, why]) => {
      const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span></span><b></b>'; r.firstChild.textContent = id; r.lastChild.textContent = why === 'missing' ? S.missing_entity : why;
      if (why !== 'missing') { r.classList.add('tap'); this.tap(r, () => this.moreInfo(id)); }
      box.appendChild(r);
    });
    function set(n, tx) { if (n.textContent !== tx) n.textContent = tx; }
  },
};

registerPage({
  key: 'system', icon: 'sliders', bottom: true,
  label() { return S.page_system; },
  css: CSS,
  enabled() { return true; },
  init() { return this._syInitPage(); },
  update() { this._updateSystem(); this._syAuto(); this._syPack(); },
  always() { this._pxChip(); },
  stop() { this._syStop(); },
  methods: SystemExt,
});
