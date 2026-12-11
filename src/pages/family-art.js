/* Household page: the bin drawing. One wheelie bin (lid, body, handle, two wheels) in the bin's colour, as in the
   approved mockup B. A colour that is not a hex is drawn grey from the theme ink; on dark themes a thin light outline
   keeps a black bin visible. */
import { isHex, hex, mix, toHex, WHITE, BLACK } from '../theme/colour.js';

const WHEEL = '#1d1916';

export function binSvg({ colour, w, dark = false }) {
  const h = Math.round(w * 96 / 74), ok = isHex(colour);
  const c = ok ? hex(colour.trim()) : null;
  const body = ok ? toHex(c) : 'rgba(var(--oriel-ink),.35)';
  const lid = ok ? toHex(mix(c, BLACK, 0.22)) : 'rgba(var(--oriel-ink),.5)';
  const grip = ok ? toHex(mix(c, WHITE, 0.25)) : 'rgba(var(--oriel-ink),.2)';
  const line = dark ? ' stroke="rgba(255,255,255,.35)" stroke-width="1"' : ok ? '' : ' stroke="rgba(var(--oriel-ink),.55)" stroke-width="1"';
  return `<svg width="${w}" height="${h}" viewBox="0 0 74 96" aria-hidden="true">`
    + `<path d="M10 18h54l-5 66H15z" fill="${body}"${line}/>`
    + `<rect x="4" y="6" width="66" height="12" rx="4" fill="${lid}"${line}/>`
    + `<rect x="26" y="9" width="22" height="4" rx="2" fill="${grip}"/>`
    + `<circle cx="18" cy="88" r="7" fill="${WHEEL}"${line}/><circle cx="56" cy="88" r="7" fill="${WHEEL}"${line}/>`
    + '</svg>';
}
