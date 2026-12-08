/* The house on Home: the user's own plan (home.house) drawn as a cut-away house with its floors pulled apart, the roof
   lifted above with its solar panels, the garden and driveway, and the inverter and batteries on an outside wall.
   The geometry is in house-geom.js and the markup in house-art.js; this file builds it once per config, adds the room
   labels, and on each update only changes the presence glow, the panels, the battery levels and the inverter light. */
import { addMethods } from './core.js';
import { S } from './strings.js';
import { el, paint, isEnt, bad } from './util.js';
import { ENERGY } from './theme/fixed.js';
import { normalisePlan } from './house-geom.js';
import { houseSvg } from './house-art.js';

const BOX = { x: -300, y: -280, w: 760, h: 800 }; /* where the drawing fits inside the stage's viewBox (-320 -300 800 840) */
const TH = 30; /* W: under this counts as nothing */

function solarId(c) { return c.home.energy_card.solar_power || c.energy.solar_power; }
function houseId(c) { return c.home.energy_card.house_power || c.energy.house_power; }
function socId(c) { return c.home.energy_card.battery_soc || (c.energy.battery.soc || [])[0] || ''; }

addMethods({
  _buildHouse() {
    const svg = this.$('stage'), c = this._c, H = c.home.house || {};
    const socs = (c.energy.battery.soc || []).filter(isEnt), P = c.energy.panels || {};
    const plan = normalisePlan(H, { hasSolar: isEnt(solarId(c)), hasBatt: isEnt(c.energy.battery_power) || isEnt(socId(c)), packs: socs.length || 1, grid: { columns: P.columns, rows: P.rows } });
    const art = houseSvg(plan, BOX);
    svg.innerHTML = art.svg;
    const q = (id) => (id ? svg.querySelector('#' + id) : null);
    this._house = {
      plan, art, socs,
      glows: art.rooms.filter((x) => isEnt(x.room.presence)).map((x) => ({ el: q(x.glowId), presence: x.room.presence, on: null })),
      pv: art.panels ? art.panels.ids.map(q) : [], pvOn: null,
      bars: art.kit ? art.kit.cabinets.map((cb) => ({ el: q(cb.barId), cb, key: '' })) : [],
      led: art.kit ? q(art.kit.ledId) : null,
    };
    this._houseBox = art.bounds;
    const bh = q('hsBatHit'); if (bh) { bh.setAttribute('aria-label', S.battery); this.tap(bh, () => this.moreInfo(isEnt(socId(c)) ? socId(c) : c.energy.battery_power)); }
    const ph = q('hsPvHit'); if (ph) { ph.setAttribute('aria-label', S.solar); this.tap(ph, () => this.moreInfo(solarId(c))); }
    // room labels: name and temperature, only on rooms with a presence sensor and only while someone is there; raised above the room's back wall
    this._pk = 1.16;
    this._pills = [];
    art.rooms.forEach((x) => {
      const r = x.room;
      if (r.pill === false || !r.name || !isEnt(r.presence)) return;
      const off = Array.isArray(r.pill_offset) ? r.pill_offset : [0, 0];
      const g0 = el('g', { class: 'pill', role: 'button', tabindex: 0 }, svg);
      const hit = el('rect', { y: -10, height: 50, fill: 'transparent' }, g0); // invisible, makes the tap area at least 44px tall on screen
      const rect = el('rect', { height: 30, rx: 15, fill: 'rgba(var(--oriel-glass),.78)', stroke: 'rgba(var(--oriel-glass),.9)' }, g0);
      const dot = el('circle', { cx: 16, cy: 15, r: 4, fill: 'rgb(var(--oriel-off-2))' }, g0);
      const tx = el('text', { x: 28, y: 19.5, 'font-size': 12.5, 'font-family': 'Outfit,sans-serif', 'font-weight': 500, fill: 'rgb(var(--oriel-ink))' }, g0);
      const sx = el('text', { y: 19.5, 'font-size': 12.5, 'font-family': 'Outfit,sans-serif', 'font-weight': 300, fill: 'rgb(var(--oriel-house-label))' }, g0);
      tx.textContent = r.name;
      const obj = { r, g: g0, rect, hit, s: sx, dot, p: [x.lx + (+off[0] || 0), x.ly + (+off[1] || 0)], on: null };
      g0.setAttribute('visibility', 'hidden'); g0.setAttribute('aria-hidden', 'true');
      this.tap(g0, () => this.moreInfo(isEnt(r.temperature) ? r.temperature : r.presence));
      this._layoutPill(obj, '');
      this._pills.push(obj);
    });
    if (this._phone && this._phoneHouse) this._phoneHouse();
  },

  _layoutPill(o, sub) {
    const n = o.r.name, w = n.length * 7.4 + (sub ? sub.length * 7 + 14 : 0) + 38, k = this._pk || 1;
    o.g.setAttribute('transform', `translate(${(o.p[0] + (o.nx || 0)).toFixed(1)},${(o.p[1] + (o.ny || 0)).toFixed(1)}) scale(${k}) translate(${(-w / 2).toFixed(1)},-15)`);
    o.rect.setAttribute('width', w.toFixed(1)); o.hit.setAttribute('width', w.toFixed(1));
    o.s.setAttribute('x', (28 + n.length * 7.4 + 8).toFixed(1));
    o.s.textContent = sub; o.sub = sub;
  },

  _updateHouse() {
    const c = this._c, Hs = this._house;
    (this._pills || []).forEach((o) => {
      const tt = this.st(o.r.temperature);
      const sub = tt && !bad(tt.state) && Number.isFinite(parseFloat(tt.state)) ? parseFloat(tt.state).toFixed(0) + '°' : '';
      const on = this.sv(o.r.presence) === 'on';
      paint(o.dot, 'fill', on ? 'rgb(var(--oriel-accent-strong))' : 'rgb(var(--oriel-off-2))');
      if (on !== o.on) { o.on = on; o.g.setAttribute('visibility', on ? 'visible' : 'hidden'); if (on) o.g.removeAttribute('aria-hidden'); else o.g.setAttribute('aria-hidden', 'true'); o.g.tabIndex = on ? 0 : -1; }
      o.g.setAttribute('aria-label', o.r.name + (sub ? ' ' + sub : ''));
      if (sub !== o.sub) this._layoutPill(o, sub);
    });
    if (Hs) {
      Hs.glows.forEach((g) => { const on = this.sv(g.presence) === 'on'; if (on !== g.on && g.el) { g.on = on; g.el.setAttribute('opacity', on ? '1' : '0'); } });
      if (Hs.pv.length) { const v = this.num(solarId(c)), on = v != null && v > 50; if (on !== Hs.pvOn) { Hs.pvOn = on; Hs.pv.forEach((p) => p && p.setAttribute('fill', on ? ENERGY.pvOn : ENERGY.pvOff)); } }
      if (Hs.bars.length) {
        let batt = this.num(c.energy.battery_power); if (batt != null && c.energy.battery_power_positive === 'discharging') batt = -batt;
        const fill = batt > TH ? ENERGY.battCharge : batt < -TH ? ENERGY.battDischarge : ENERGY.battIdle;
        Hs.bars.forEach((b, i) => {
          let soc = this.num(Hs.socs[i]); if (soc == null) soc = this.num(socId(c));
          const f = soc == null ? 0 : Math.max(0, Math.min(100, soc)) / 100, key = f.toFixed(3) + fill;
          if (key === b.key || !b.el) return; b.key = key;
          const [p0, p1] = b.cb.base, h = b.cb.hpx * f, P = [p0, p1, [p1[0], p1[1] - h], [p0[0], p0[1] - h]];
          b.el.setAttribute('points', P.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
          b.el.setAttribute('fill', fill);
        });
      }
      if (Hs.led) { const s = this.num(solarId(c)), h = this.num(houseId(c)); paint(Hs.led, 'fill', (s > TH || h > TH) ? 'rgb(var(--oriel-accent-strong))' : 'rgb(var(--oriel-off))'); }
    }
    if (this._phone) this._phoneFitLabels(); /* labels change width with their values; the phone layout re-fits them */
  },
});
