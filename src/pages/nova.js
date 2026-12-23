/* Nova page and header pill. Nova is a separate Home Assistant integration (a general AI
   assistant); Oriel only talks to it when nova.enabled is true AND the integration is detected (its `nova` services
   exist). Off or not installed: no page, no pill, no websocket calls.
   Backend calls used (from the original Oriel module): websocket nova/chat {text} -> {ok, reply} | {ok:false, error},
   websocket nova/chat_new, services nova.nap / shush / unshush / lockdown / briefing /
   suggestion_accept (gone in Nova 10: its own page approves instead) / suggestion_dismiss. */
import { registerPage } from '../core.js';
import { S, t } from '../strings.js';
import { isEnt, hm, bad, sameDay, esc } from '../util.js';

// PLACEHOLDER: link to Nova's documentation. Nova lives in its own repository; the owner will supply this link.
export const NOVA_DOCS_URL = '';

const P = {
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z', send: 'M5 12h14M13 6l6 6-6 6',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4', play: 'M8 5l11 7-11 7z',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 018 0v3', moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z',
  mute: 'M4 10v4h4l5 4V6L8 10zM17 9l5 6M22 9l-5 6', new: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
const errText = (e) => (e && (e.message || e.error || (e.body && e.body.message))) || String(e || S.something_wrong);
const repText = (r) => ({ daily: S.daily_lc, weekly: S.weekly_lc, hourly: S.hourly_lc }[r] || String(r));
const isAuth = (e) => /unauthori[sz]ed|admin/i.test(((e && e.code) || '') + ' ' + errText(e));

const ORB = `<svg viewBox="-80 -80 160 160" aria-hidden="true"><defs><radialGradient id="nvGO" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#5b544d"/><stop offset=".6" stop-color="#2b2622"/><stop offset="1" stop-color="#1c1815"/></radialGradient><filter id="nvGS" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter></defs><circle class="nvGlow" r="70" fill="#c9b8ff" filter="url(#nvGS)"/><circle r="62" fill="url(#nvGO)"/><path transform="scale(3.9) translate(-12 -10)" d="${P.spark}" fill="#f4efe9"/></svg>`;

const CSS = `
#nvWrap{position:absolute;left:var(--dx,0px);top:0;width:1280px;height:800px;pointer-events:none}
#nvWrap>*{pointer-events:auto}
#pgNova .ic{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
#pgNova .nvHd{display:flex;align-items:center;font-size:15px;font-weight:500;gap:10px}
#pgNova .nvHd small{margin-left:auto;font-size:12.5px;font-weight:400;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
:is(#pgNova,#nvConf,#nvSheet) button{font-family:inherit;cursor:pointer}
#pgNova button:disabled,#pgNova input:disabled{opacity:.45;cursor:default}
:is(#pgNova,#nvConf,#nvSheet) .nvB{height:44px;border-radius:22px;border:1px solid rgba(var(--oriel-glass),.5);background:rgba(var(--oriel-glass),.34);display:flex;align-items:center;justify-content:center;gap:7px;font-size:13.5px;color:rgb(var(--oriel-ink));padding:0 16px;white-space:nowrap}
:is(#pgNova,#nvConf,#nvSheet) .nvB:active{background:rgb(var(--oriel-raised))}
:is(#pgNova,#nvConf,#nvSheet) .nvB .ic{width:17px;height:17px}
#pgNova .nvIn{height:48px;border-radius:24px;border:0;padding:0 16px;font:inherit;font-size:14.5px;min-width:0}
#nvChat,#nvSug,#nvNext,#nvCtl{position:absolute}
#pgNova .nvB{position:relative} #pgNova .nvB::after{content:"";position:absolute;top:min(0px,calc(50% - 23px));bottom:min(0px,calc(50% - 23px));left:min(0px,calc(50% - 23px));right:min(0px,calc(50% - 23px))}
#nvChat{left:100px;top:84px;width:620px;height:692px;padding:18px;display:flex;flex-direction:column;gap:12px;border-radius:28px}
#nvChat .nvHd>i{width:30px;height:30px;border-radius:50%;background:rgb(var(--oriel-raised));display:grid;place-items:center}
#nvChat .nvHd>i .ic{width:16px;height:16px}
#nvChat .nvHd b{font-size:17px;font-weight:500}
#nvSt{height:28px;font-size:12.5px;font-weight:400;display:flex;align-items:center;gap:6px;padding:0 12px;border-radius:14px;background:rgba(var(--oriel-nova-glass),.5)}
#nvSt i{width:8px;height:8px;border-radius:50%;display:none} #nvSt i.ok,#nvSt i.amb,#nvSt i.red{display:block}
#nvSt i.ok{background:rgb(var(--oriel-good-mark))} #nvSt i.amb{background:rgb(var(--oriel-warn-mark))} #nvSt i.red{background:rgb(var(--oriel-bad-dot))}
#nvChat #nvNew{margin-left:auto;height:34px;font-size:12.5px;padding:0 12px;display:none}
#nvIdle{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center}
#nvIdle>svg{width:184px;height:184px;flex:none}
#nvIdle .nvGlow{opacity:.32;animation:nvBreathe 5s ease-in-out infinite}
@keyframes nvBreathe{50%{opacity:.5}}
@media (prefers-reduced-motion: reduce){#nvIdle .nvGlow{animation:none}}
#nvIdle h1{margin:4px 0 0;font-size:32px;font-weight:200}
#nvIdle p{margin:0;font-size:14px;opacity:.7}
#nvMicBig{margin-top:22px;width:92px;height:92px;border-radius:50%;border:0;padding:0;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));display:grid;place-items:center;box-shadow:0 0 0 10px rgba(var(--oriel-ink-fill),.14)}
#nvMicBig .ic{width:36px;height:36px;stroke-width:1.8}
#nvLog{flex:1;min-height:0;overflow-y:auto;display:none;flex-direction:column;gap:9px;padding:2px}
#nvLog>:first-child{margin-top:auto}
#nvLog .m{font-size:14.5px;line-height:1.38;background:rgba(var(--oriel-nova-glass),.55);border-radius:18px 18px 18px 4px;padding:10px 14px;align-self:flex-start;max-width:84%;white-space:pre-wrap;word-wrap:break-word}
#nvLog .m.me{align-self:flex-end;background:rgba(var(--oriel-my-bubble),.85);color:rgb(var(--oriel-on-dark));border-radius:18px 18px 4px 18px}
#nvLog .m.err{background:rgb(var(--oriel-bad-bg));color:rgb(var(--oriel-bad-ink))}
#nvWrap.chatting #nvIdle{display:none} #nvWrap.chatting #nvLog{display:flex} #nvWrap.chatting #nvNew{display:flex}
#nvForm{display:flex;gap:8px;align-items:center;margin:0}
#nvForm input{flex:1;color:rgb(var(--oriel-on-nova));background:rgba(var(--oriel-nova-glass),.6)}
#nvForm .round{width:48px;height:48px;background:rgba(var(--oriel-nova-glass),.6);color:rgb(var(--oriel-on-nova))}
#nvForm .mic{display:none;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark))}
#nvWrap.chatting #nvForm .mic{display:grid}
#nvSug{left:736px;top:84px;width:520px;height:392px;padding:18px;border-radius:28px;display:flex;flex-direction:column;gap:6px}
#nvSn{min-width:24px;height:24px;border-radius:12px;padding:0 7px;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));font-size:12.5px;font-weight:600;display:none;place-items:center}
#nvSn.on{display:grid}
#nvSl{flex:1;min-height:0;overflow-y:auto}
.nvSr{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(var(--oriel-ink),.08);font-size:14px;line-height:1.35}
.nvSr:last-child{border:0}
.nvSr .tx small{display:block;color:rgb(var(--oriel-bad-ink));font-size:12px;margin-top:2px}
#nvSl .nvSr .nvB.yes{background:linear-gradient(150deg,rgb(var(--oriel-accent-hi)),rgb(var(--oriel-accent-lo)));color:rgb(var(--oriel-on-accent));font-weight:500;border:0}
#nvSl .nvEmpty{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;font-size:14px;color:rgba(var(--oriel-ink),.75)}
#nvSl .nvEmpty b{font-size:22px;font-weight:300;color:rgb(var(--oriel-ink))}
#nvEn{border-top:1px solid rgba(var(--oriel-ink),.09);padding-top:10px;font-size:13px;line-height:1.35;display:none;gap:8px;align-items:flex-start;cursor:pointer}
#nvEn.on{display:flex}
#nvEn .ic{width:17px;height:17px;margin-top:1px;opacity:.7}
#nvEn span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#nvNext{left:736px;top:492px;width:520px;height:176px;padding:16px 18px;border-radius:28px;display:flex;flex-direction:column;justify-content:center}
.nvR{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0;font-size:14px}
.nvR+.nvR{border-top:1px solid rgba(var(--oriel-ink),.08)}
.nvR>.ic{opacity:.75}
.nvR .tx span,.nvR .tx small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvR .tx small{font-size:12.5px;color:rgba(var(--oriel-ink),var(--oriel-soft,.62));margin-top:2px}
#nvCtl{left:736px;top:684px;width:520px;height:92px;padding:14px;border-radius:28px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#nvCtl .nvB{height:64px;border-radius:20px;flex-direction:column;gap:3px;font-size:13px;padding:0 8px}
#nvCtl .nvB span,#nvCtl .nvB small{max-width:100%;overflow:hidden;text-overflow:ellipsis}
#nvCtl .nvB small{font-size:12px;opacity:.75}
#nvCtl .nvB.act{background:rgba(var(--oriel-warn-mark),.28);border-color:rgba(var(--oriel-warn-mark),.6)}
#nvCtl #nvLk{background:rgba(var(--oriel-ink-fill),.85);color:rgb(var(--oriel-on-dark));border:0}
#nvCtl #nvLk.on{background:rgb(var(--oriel-bad-bg));color:rgb(var(--oriel-bad-ink));box-shadow:0 0 0 2px rgb(var(--oriel-bad-strong)),0 0 22px 3px rgba(var(--oriel-bad-strong),.55)}
#nvOff{left:100px;top:84px;width:1156px;height:692px;border-radius:28px;display:none;align-items:center;justify-content:center;z-index:5;background:rgba(var(--oriel-scrim),.35);color:rgb(var(--oriel-on-dark));font-size:22px;font-weight:300;pointer-events:none}
#nvWrap.offline #nvOff{display:flex}
#nvNo{left:100px;top:84px;width:1156px;height:692px;border-radius:28px;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:6;text-align:center;padding:40px}
#nvWrap.nodetect #nvNo{display:flex}
#nvWrap.nodetect>*:not(#nvNo):not(#nvToast){display:none!important}
#nvNo b{font-size:30px;font-weight:200}
#nvNo p{margin:0;max-width:560px;font-size:14.5px;line-height:1.45;color:rgba(var(--oriel-ink),.75)}
#nvNo a{color:rgb(var(--oriel-accent-ink));font-weight:500}
#nvToast{left:966px;top:26px;transform:translateX(-50%);z-index:13;height:40px;padding:0 18px;border-radius:20px;display:none;align-items:center;font-size:13.5px;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));box-shadow:0 12px 26px rgba(var(--oriel-shadow-deep),.35);max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nvToast.show{display:flex}
#nvToast.err{background:rgb(var(--oriel-bad-ink))}
#nvPill{top:22px;height:40px;border-radius:20px;padding:0 14px 0 12px;display:flex;align-items:center;gap:8px;font-size:14px;color:rgb(var(--oriel-ink));cursor:pointer;white-space:nowrap;z-index:4;visibility:hidden}
#nvPill .ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
#nvPill i{width:8px;height:8px;border-radius:50%;flex:none;background:rgba(var(--oriel-ink),.35)}
#nvPill i.ok{background:rgb(var(--oriel-good-mark))} #nvPill i.amb{background:rgb(var(--oriel-warn-mark))} #nvPill i.red{background:rgb(var(--oriel-bad-dot))}
#nvPill b{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;border-radius:10px;padding:0 5px;background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark));font-size:12px;font-weight:600;display:none;align-items:center;justify-content:center}
#nvPill b.on{display:flex}
:is(#nvConf,#nvSheet){left:calc(0px - var(--dx,0px));top:0;width:calc(1280px + 2 * var(--dx,0px));height:800px;z-index:12;background:rgba(var(--oriel-scrim),.5);display:none;align-items:center;justify-content:center}
:is(#nvConf,#nvSheet).show{display:flex}
:is(#nvConf,#nvSheet) .pn{width:380px;padding:24px;border-radius:28px;background:linear-gradient(150deg,rgba(var(--oriel-sheet-a),.97),rgba(var(--oriel-sheet-b),.97));box-shadow:0 30px 70px rgba(var(--oriel-shadow-deep),.5);color:rgb(var(--oriel-ink));display:flex;flex-direction:column;gap:18px}
:is(#nvConf,#nvSheet) b{font-size:22px;font-weight:400}
#nvConf .r{display:grid;grid-template-columns:1fr 1fr;gap:10px}
:is(#nvConf,#nvSheet) .nvB{height:48px;font-size:14px;background:rgb(var(--oriel-raised));border-color:rgba(var(--oriel-ink),.12)}
#nvShB{max-height:440px;overflow-y:auto;font-size:14px;line-height:1.45} #nvShB.brief{white-space:pre-wrap;word-wrap:break-word} :is(#nvShB.nap,#nvShB.shush){display:grid;gap:10px}
#nvShB .nvRr{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid rgba(var(--oriel-ink),.1)} #nvShB .nvRr:first-child{border:0} #nvShB .nvRr small{color:rgba(var(--oriel-ink),var(--oriel-soft,.62));white-space:nowrap}
#nvBrR .tx[role]{cursor:pointer} #nvBrR .tx{min-height:44px;display:flex;flex-direction:column;justify-content:center}
#nvConf .nvB.go{background:rgb(var(--oriel-ink-fill));color:rgb(var(--oriel-on-dark))}
`;
const HTML = () => `<div id="nvWrap">
  <div id="nvChat" class="nova">
    <div class="nvHd"><i>${ic('spark')}</i><b>Nova</b><span id="nvSt"><i></i><span>–</span></span><button type="button" class="nvB" id="nvNew">${ic('new')}${esc(S.new_chat)}</button></div>
    <div id="nvIdle">${ORB}<h1>${esc(S.ask_anything)}</h1><p>${esc(S.talk_or_type)}</p><button type="button" id="nvMicBig" aria-label="${esc(S.talk_to_nova)}">${ic('mic')}</button></div>
    <div id="nvLog" aria-live="polite"></div>
    <form id="nvForm" autocomplete="off"><input id="nvIn" class="nvIn" placeholder="${esc(S.chat_placeholder)}" aria-label="${esc(S.chat_placeholder)}" enterkeyhint="send" maxlength="2000"><button type="submit" class="round" id="nvSend" aria-label="${esc(S.send)}">${ic('send')}</button><button type="button" class="round mic" id="nvMic" aria-label="${esc(S.talk_to_nova)}">${ic('mic')}</button></form>
  </div>
  <div id="nvSug" class="glass"><div class="nvHd"><span>${esc(S.suggestions)}</span><b id="nvSn"></b><small id="nvSc"></small></div><div id="nvSl"></div><div id="nvEn">${ic('bolt')}<span></span></div></div>
  <div id="nvNext" class="glass">
    <div class="nvR" id="nvRemR">${ic('bell')}<div class="tx"><span></span><small></small></div><button type="button" class="nvB" id="nvRall">${esc(S.all)}</button></div>
    <div class="nvR" id="nvBrR">${ic('play')}<div class="tx"><span></span><small></small></div><button type="button" class="nvB" id="nvBp">${ic('play')}${esc(S.play)}</button></div>
  </div>
  <div id="nvCtl" class="glass">
    <button type="button" class="nvB" id="nvNap">${ic('moon')}<span></span><small></small></button>
    <button type="button" class="nvB" id="nvShh">${ic('mute')}<span></span><small></small></button>
    <button type="button" class="nvB" id="nvLk" aria-label="${esc(S.lockdown)}">${ic('lock')}<span>${esc(S.lockdown)}</span><small id="nvLkT">–</small></button>
  </div>
  <div id="nvOff" class="abs">${esc(S.nova_offline)}</div>
  <div id="nvNo" class="abs glass mid"><b>${esc(S.nova_not_detected)}</b><p>${esc(S.nova_not_detected_text)}</p><p id="nvDocs"></p></div>
  <div id="nvToast" class="abs" role="status"></div>
  <div id="nvConf" class="abs"><div class="pn" role="dialog" aria-modal="true"><b id="nvCq">–</b><div class="r"><button type="button" class="nvB" id="nvCx">${esc(S.cancel)}</button><button type="button" class="nvB go" id="nvCok">${esc(S.confirm)}</button></div></div></div>
  <div id="nvSheet" class="abs"><div class="pn" role="dialog" aria-modal="true" aria-labelledby="nvShT"><b id="nvShT">–</b><div id="nvShB"></div><button type="button" class="nvB" id="nvShX">${esc(S.close)}</button></div></div>
</div>`;

const NovaExt = {
  _nvDetected() { const h = this._h; return !!(h && h.services && h.services.nova); },
  _nvInitPage() {
    const pg = document.createElement('div');
    pg.id = 'pgNova'; pg.innerHTML = HTML();
    const $ = (id) => pg.querySelector('#' + id) || this.shadowRoot.getElementById(id); /* the phone layout moves the confirm sheet out of the page */
    this._nvc = this._c.nova;
    this._nv = { pg, $, log: [], busy: false, sig: {}, err: {}, toastT: null, conf: null, off: null, det: null };
    // header pill, its own element in the screen, placed in the gap between the header chips and the buttons
    if (this._nvc.header_pill !== false) {
      const pill = document.createElement('div'); pill.id = 'nvPill'; pill.className = 'abs glass mid';
      pill.innerHTML = ic('spark') + '<i></i><span>Nova</span><b></b>'; pill.setAttribute('role', 'button'); pill.setAttribute('tabindex', '0');
      this.tap(pill, () => this._setPage('nova'));
      this.$('screen').appendChild(pill); this._nv.pill = pill;
      // the pill is placed by measuring the header, so measure again once the font is in and every 15 s
      this._nv.clk = setInterval(() => { try { this._nvPill(); } catch (e) { /* next tick */ } }, 15000);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { try { this._nvPill(); } catch (e) { /* not built */ } });
    }
    const url = this._nvc.docs_url || NOVA_DOCS_URL, docs = $('nvDocs');
    if (url) { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = S.nova_docs_link; docs.appendChild(a); }
    else docs.textContent = S.nova_docs_soon;
    this._nvBuild();
    return pg;
  },

  _nvBuild() {
    const $ = this._nv.$, c = this._nvc, N = this._nv, E = c.entities;
    $('nvForm').addEventListener('submit', (e) => { e.preventDefault(); this._nvSend(); });
    $('nvMic').addEventListener('click', () => this._nvAssist());
    $('nvMicBig').addEventListener('click', () => this._nvAssist());
    $('nvNew').addEventListener('click', () => this._nvNewChat());
    $('nvLk').addEventListener('click', () => this._nvConfirm(this.sv(E.lockdown) !== 'on'));
    $('nvCx').addEventListener('click', () => this._nvConfirmClose());
    $('nvCok').addEventListener('click', () => {
      if (this._phone && Date.now() < (N.guard || 0)) return; /* a tap meant for the page cannot confirm */
      const on = N.conf; this._nvConfirmClose(); if (on === null) return;
      this._nvCall('lockdown', { state: on ? 'on' : 'off' }, on ? S.lockdown_on : S.lockdown_off);
    });
    $('nvConf').addEventListener('click', (e) => { if (e.target === $('nvConf')) this._nvConfirmClose(); });
    $('nvNap').addEventListener('click', () => this._nvSheet('nap', $('nvNap')));
    $('nvShh').addEventListener('click', () => { if (this._nv.quiet) this._nvCall('unshush', {}, S.can_talk_again); else this._nvSheet('shush', $('nvShh')); });
    $('nvBp').addEventListener('click', () => this._nvCall('briefing', {}, S.briefing_started));
    this.tap($('nvEn'), () => this.moreInfo(E.energy_note));
    $('nvRall').addEventListener('click', () => this._nvSheet('rem', $('nvRall')));
    this.tap($('nvBrR').querySelector('.tx'), () => this._nvSheet('brief', $('nvBrR').querySelector('.tx')));
    $('nvShX').addEventListener('click', () => this._nvSheetClose());
    $('nvSheet').addEventListener('click', (e) => { if (e.target === $('nvSheet')) this._nvSheetClose(); });
  },

  /* ---------- helpers ---------- */
  _nvWhen(v) {
    if (!v) return ''; const d = new Date(v); if (isNaN(d)) return '';
    const now = new Date(); if (sameDay(d, now)) return hm(d);
    if (sameDay(d, new Date(now.getTime() + 86400000))) return t('when_tomorrow', { t: hm(d) });
    let wd = '', dm = '';
    try { wd = d.toLocaleDateString(this.lang(), { weekday: 'short' }); dm = d.toLocaleDateString(this.lang(), { day: 'numeric', month: 'short' }); } catch (e) { /* plain */ }
    if (Math.abs(d - now) < 6 * 86400000) return wd + ' ' + hm(d);
    return dm + ' ' + hm(d);
  },
  _nvToast(text, err) {
    const N = this._nv, tt = N.$('nvToast'); if (!tt) return;
    tt.textContent = text; tt.classList.toggle('err', !!err); tt.classList.add('show');
    clearTimeout(N.toastT); N.toastT = setTimeout(() => tt.classList.remove('show'), 3000);
  },
  async _nvCall(svc, data, ok) {
    if (!this._h || this._nv.off || !this._nvDetected()) return false;
    try { await this._h.callService('nova', svc, data || {}); if (ok) this._nvToast(ok); return true; }
    catch (e) { console.warn('[oriel] nova ' + svc, e); this._nvToast(errText(e), true); return e; }
  },
  _nvAssist() {
    const pipe = this._nvc.assist_pipeline;
    const tap = { action: 'assist', start_listening: true }; if (pipe) tap.pipeline_id = pipe;
    this.dispatchEvent(new CustomEvent('hass-action', { bubbles: true, composed: true, detail: { action: 'tap', config: { tap_action: tap } } }));
  },

  /* ---------- chat (page) ---------- */
  _nvSay(text, who) {
    const N = this._nv, item = { text: String(text), who };
    N.log.push(item); while (N.log.length > 50) N.log.shift();
    this._nvDrawLog(); return item;
  },
  _nvDrawLog() {
    const box = this._nv.$('nvLog'); if (!box) return; box.innerHTML = '';
    this._nv.log.forEach((m) => { const d = document.createElement('div'); d.className = 'm' + (m.who === 'me' ? ' me' : m.who === 'err' ? ' err' : ''); d.textContent = m.text; box.appendChild(d); });
    box.scrollTop = box.scrollHeight;
  },
  async _nvSend() {
    const N = this._nv, inp = N.$('nvIn'), text = inp.value.trim();
    if (!text || N.busy || N.off || !this._h || !this._nvDetected()) return;
    inp.value = ''; N.busy = true; this._nvBusy(); this._nvIdle(true);
    this._nvSay(text, 'me'); const pend = this._nvSay('…', 'nova');
    try {
      const r = await this._h.callWS({ type: 'nova/chat', text });
      if (r && r.ok) pend.text = String(r.reply || S.done);
      else { pend.text = String((r && r.error) || S.nova_could_not_answer); pend.who = 'err'; }
    } catch (e) { console.warn('[oriel] nova chat', e); pend.text = errText(e); pend.who = 'err'; }
    N.busy = false; this._nvBusy(); this._nvDrawLog();
  },
  async _nvNewChat() {
    const N = this._nv; if (N.busy || N.off || !this._h || !this._nvDetected()) return;
    N.busy = true; this._nvBusy();
    try {
      const r = await this._h.callWS({ type: 'nova/chat_new' });
      if (r && r.ok === false) this._nvToast(String(r.error || S.new_chat_failed), true);
      else { N.log = []; this._nvDrawLog(); this._nvIdle(false); this._nvToast(S.new_chat_started); }
    } catch (e) { console.warn('[oriel] nova chat_new', e); this._nvToast(errText(e), true); }
    N.busy = false; this._nvBusy();
  },
  _nvIdle(chatting) { this._nv.chatting = chatting; this._nv.$('nvWrap').classList.toggle('chatting', chatting); },
  _nvBusy() { const N = this._nv; N.$('nvSend').disabled = N.busy || !!N.off; N.$('nvNew').disabled = N.busy || !!N.off; },

  /* ---------- lockdown confirm ---------- */
  _nvConfirm(on) {
    if (this._nv.off) return;
    this._nv.conf = on; this._nv.guard = Date.now() + 400; this._nv.$('nvCq').textContent = on ? S.lockdown_on_q : S.lockdown_off_q;
    this._nv.$('nvConf').classList.add('show');
    setTimeout(() => { try { this._nv.$('nvCx').focus({ preventScroll: true }); } catch (e) { /* not shown */ } }, 30);
  },
  _nvConfirmClose() { this._nv.conf = null; this._nv.$('nvConf').classList.remove('show'); },

  /* ---------- suggestions ---------- */
  _nvCanAccept() { const n = this._h && this._h.services && this._h.services.nova; return !!(n && n.suggestion_accept); },
  async _nvSuggest(id, yes) {
    const N = this._nv; if (!this._h || N.off) return;
    if (yes && !this._nvCanAccept()) {
      if (!this._h.user || this._h.user.is_admin !== false) { this.navigate('/nova/needs-you'); return; }
      N.err[id] = S.ask_admin; this._nvToast(S.ask_admin, true); this._nvSug(); return;
    }
    try {
      await this._h.callService('nova', yes ? 'suggestion_accept' : 'suggestion_dismiss', { suggestion_id: id });
      delete N.err[id]; this._nvToast(yes ? S.suggestion_approved : S.suggestion_dismissed);
    } catch (e) {
      console.warn('[oriel] nova suggestion', e);
      if (isAuth(e)) { N.err[id] = S.ask_admin; this._nvToast(S.ask_admin, true); }
      else { N.err[id] = errText(e); this._nvToast(errText(e), true); }
      N.sig.sug = null; this._nvSug();
    }
  },

  /* ---------- update ---------- */
  _updateNova() {
    if (!this._nv) return;
    const det = this._nvDetected();
    this._nv.$('nvWrap').classList.toggle('nodetect', !det);
    if (!det) return;
    const run = (name, fn) => { try { fn.call(this); } catch (e) { console.warn('[oriel] nova ' + name, e); } };
    run('status', this._nvStatus); run('controls', this._nvCtl); run('lockdown', this._nvLock); run('briefing', this._nvBrief);
    run('reminders', this._nvRem); run('suggestions', this._nvSug); run('energy', this._nvEnergy);
  },
  _nvAlways() {
    if (!this._nv) return;
    this._nvPill();
  },
  _nvStatus() {
    const E = this._nvc.entities, N = this._nv, $ = N.$, s = this.sv(E.status), off = bad(s);
    if (off !== N.off) {
      N.off = off; $('nvWrap').classList.toggle('offline', off);
      $('nvWrap').querySelectorAll('button,input,select').forEach((b) => { if (b.id !== 'nvCx') b.disabled = off; });
      if (off) { this._nvConfirmClose(); this._nvSheetClose(); }
      this._nvBusy();
    }
    const st = this._nvState();
    $('nvSt').lastChild.textContent = st.txt; $('nvSt').firstChild.className = st.dot;
  },
  _nvState() {
    if (!this._nvDetected()) return { txt: S.not_detected, dot: '' };
    const E = this._nvc.entities, s = this.sv(E.status), q = this.st(E.quiet), qa = (q && q.attributes) || {}, nap = this.sv(E.nap_ends);
    if (bad(s)) return { txt: S.offline, dot: '' };
    if (s === 'lockdown') return { txt: S.lockdown, dot: 'red' };
    if (s === 'napping') return { txt: bad(nap) ? S.napping : t('napping_until', { t: this._nvWhen(nap) }), dot: 'amb' };
    if (s === 'quiet' || (q && q.state === 'on')) return { txt: qa.until ? t('quiet_until', { t: this._nvWhen(qa.until) }) : S.quiet, dot: 'amb' };
    if (s === 'observer_off') return { txt: S.not_watching, dot: '' };
    return { txt: S.ready, dot: 'ok' };
  },
  _nvPill() {
    const p = this._nv.pill, hc = this.$('hchips'), hr = this.$('hdr-r'); if (!p || !hc || !hr) return;
    const st = this._nvState(), n = parseInt(this.sv(this._nvc.entities.suggestions), 10) || 0, b = p.querySelector('b');
    p.querySelector('span').textContent = 'Nova · ' + st.txt; p.querySelector('i').className = st.dot;
    b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('on', n > 0 && this._nvDetected());
    p.setAttribute('aria-label', 'Nova · ' + st.txt);
    // just left of the header buttons, same 10px gap as between them; hidden rather than overlapping the chips
    const L = hc.offsetLeft + hc.offsetWidth, R = hr.offsetLeft, w = p.offsetWidth, fit = R - L - w >= 24;
    if (fit) p.style.left = (R - 10 - w) + 'px';
    p.style.visibility = fit ? 'visible' : 'hidden';
  },
  _nvEnergy() {
    const id = this._nvc.entities.energy_note, v = this.sv(id), box = this._nv.$('nvEn'), on = isEnt(id) && !bad(v) && String(v).trim() !== '';
    box.classList.toggle('on', on); box.lastChild.textContent = on ? String(v) : '';
  },
  _nvLock() {
    const v = this.sv(this._nvc.entities.lockdown), on = v === 'on', $ = this._nv.$;
    $('nvLk').classList.toggle('on', on);
    $('nvLkT').textContent = bad(v) ? '–' : on ? S.on : S.off;
  },
  _nvBrief() {
    const s = this.st(this._nvc.entities.briefing), $ = this._nv.$, a = (s && s.attributes) || {}, text = a.text ? String(a.text) : '';
    const sig = s ? s.state + '|' + text : ''; if (this._nv.sig.brief === sig) return; this._nv.sig.brief = sig;
    const row = $('nvBrR');
    row.querySelector('span').textContent = text ? (s && !bad(s.state) ? t('briefing_at', { t: this._nvWhen(s.state) }) : S.briefing) : S.no_briefing_yet;
    row.querySelector('small').textContent = text ? (text.split('\n').map((l) => l.trim()).find((l) => l) || '') : S.tap_play;
    this._nv.brief = text;
    const tx = row.querySelector('.tx'); if (text) { tx.setAttribute('role', 'button'); tx.setAttribute('tabindex', '0'); } else { tx.removeAttribute('role'); tx.removeAttribute('tabindex'); }
    if (this._nv.sheet === 'brief') { if (text) this._nvSheet('brief'); else this._nvSheetClose(); }
  },
  /* the reminders sensor's list: [{ label, time, repeat }]. Shared with the Family page. */
  _nvRemList() { const s = this.st(this._c.nova.entities.reminders); return s && Array.isArray(s.attributes.reminders) ? s.attributes.reminders : []; },
  _nvRemRows(box, list, empty, when) {
    box.innerHTML = '';
    if (!list.length) { box.innerHTML = `<div class="nvEmpty">${esc(empty)}</div>`; return; }
    list.forEach((r) => {
      const d = document.createElement('div'); d.className = 'nvRr'; d.innerHTML = '<span></span><small></small>';
      d.firstChild.textContent = String(r.label || '');
      d.lastChild.textContent = (when ? when(r.time) : this._nvWhen(r.time)) + (r.repeat ? ' · ' + repText(r.repeat) : '');
      box.appendChild(d);
    });
  },
  _nvRem() {
    const $ = this._nv.$, list = this._nvRemList(), row = $('nvRemR');
    const sig = JSON.stringify(list); if (this._nv.sig.rem === sig) return; this._nv.sig.rem = sig;
    const r = list[0];
    row.querySelector('span').textContent = r ? String(r.label || '') : S.nothing_due_now;
    row.querySelector('small').textContent = r ? [this._nvWhen(r.time), r.repeat ? repText(r.repeat) : '', list.length > 1 ? t('n_more_24h', { n: list.length - 1 }) : ''].filter(Boolean).join(' · ') : S.ask_to_remind;
    $('nvRall').style.display = r ? '' : 'none';
    if (this._nv.sheet === 'rem') this._nvSheet('rem');
  },
  /* ---------- the sheet: all reminders, the briefing's text (and, in the controls, the Nap and Shush choices) ---------- */
  _nvSheet(kind, from) {
    const N = this._nv, $ = N.$, body = $('nvShB');
    if (N.off) return;
    if (kind === 'brief' && !N.brief) return;
    body.className = kind; body.innerHTML = '';
    if (kind === 'rem') { $('nvShT').textContent = S.reminders; this._nvRemRows(body, this._nvRemList(), S.nothing_due); }
    else if (kind === 'brief') { if (!N.brief) return; $('nvShT').textContent = S.briefing; body.textContent = N.brief; }
    else {
      const opts = kind === 'nap'
        ? [[S.min_30, 'nap', { duration_minutes: 30 }, S.napping_30], [S.min_60, 'nap', { duration_minutes: 60 }, S.napping_60]]
        : [[S.hour_1, 'shush', { all: true, minutes: 60 }, S.quiet_1h], [S.until_i_say, 'shush', { all: true }, S.quiet_until_unshush]];
      $('nvShT').textContent = kind === 'nap' ? S.nap_q : S.shush_q;
      opts.forEach(([tx, svc, data, ok]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'nvB'; b.textContent = tx;
        b.addEventListener('click', () => { this._nvSheetClose(); this._nvCall(svc, data, ok); }); body.appendChild(b);
      });
    }
    const opening = !N.sheet; N.sheet = kind; $('nvSheet').classList.add('show');
    if (opening) { N.from = from || null; setTimeout(() => { try { $('nvShX').focus({ preventScroll: true }); } catch (e) { /* not shown */ } }, 30); }
  },
  /* Nap, Shush and Lockdown. Nova has no service to end a nap, so while napping Nap offers a fresh nap from now. */
  _nvCtl() {
    const E = this._nvc.entities, $ = this._nv.$, s = this.sv(E.status), q = this.st(E.quiet), qa = (q && q.attributes) || {};
    const set = (id, a, b, act) => { const el = $(id); el.querySelector('span').textContent = a; el.querySelector('small').textContent = b; el.classList.toggle('act', act); };
    const napping = s === 'napping', nap = this._nvWhen(this.sv(E.nap_ends)), quiet = s === 'quiet' || (q && q.state === 'on');
    set('nvNap', napping ? S.napping : S.nap, napping ? (nap ? t('until_t', { t: nap }) : '') : S.nap_choices, napping);
    set('nvShh', quiet ? S.unshush : S.shush, quiet ? (qa.until ? t('quiet_until_t', { t: this._nvWhen(qa.until) }) : S.quiet_until_unshush) : S.shush_choices, !!quiet);
    this._nv.quiet = !!quiet;
  },
  _nvSheetClose() {
    const N = this._nv, was = N.sheet, from = N.from; N.sheet = null; N.from = null; N.$('nvSheet').classList.remove('show');
    if (was && from && from.isConnected) { try { from.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
  },
  _nvSug() {
    const N = this._nv, s = this.st(this._nvc.entities.suggestions), $ = N.$, list = (s && Array.isArray(s.attributes.suggestions)) ? s.attributes.suggestions : [];
    const sig = JSON.stringify(list) + JSON.stringify(N.err) + N.off + this._nvCanAccept() + (s ? s.state : ""); if (N.sig.sug === sig) return; N.sig.sug = sig;
    const count = Math.max(list.length, parseInt(s && s.state, 10) || 0); /* Nova lists at most ten; its state is how many are waiting */
    $('nvSn').textContent = count > 99 ? '99+' : String(count); $('nvSn').classList.toggle('on', count > 0);
    $('nvSc').textContent = count ? S.waiting_for_you : '';
    const box = $('nvSl'); box.innerHTML = '';
    if (!list.length) { box.innerHTML = `<div class="nvEmpty"><b>${esc(S.nothing_waiting)}</b>${esc(S.nothing_waiting_text)}</div>`; return; }
    list.forEach((x) => {
      const d = document.createElement('div'); d.className = 'nvSr';
      d.innerHTML = `<div class="tx"><span></span><small></small></div><button type="button" class="nvB yes">${esc(this._nvCanAccept() ? S.yes : S.review)}</button><button type="button" class="nvB">${esc(S.no)}</button>`;
      d.querySelector('.tx span').textContent = String(x.text || '');
      const note = d.querySelector('.tx small'); if (N.err[x.id]) note.textContent = N.err[x.id]; else note.remove();
      const [yes, no] = d.querySelectorAll('button');
      yes.disabled = no.disabled = !!N.off;
      yes.addEventListener('click', () => this._nvSuggest(x.id, true)); no.addEventListener('click', () => this._nvSuggest(x.id, false));
      box.appendChild(d);
    });
  },
  _nvStop() {
    if (!this._nv) return;
    clearTimeout(this._nv.toastT); clearInterval(this._nv.clk);
    if (this._nv.pill) this._nv.pill.remove();
  },
};

registerPage({
  key: 'nova', icon: 'spark',
  label() { return S.page_nova; },
  css: CSS,
  enabled(c) { return c.nova && c.nova.enabled === true; },
  init() { return this._nvInitPage(); },
  update() { this._updateNova(); },
  always() { this._nvAlways(); },
  stop() { this._nvStop(); },
  methods: NovaExt,
});
