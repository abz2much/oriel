/* Living Room page: pure logic, tested in dev/living-data.mjs. */

const GRACE = 15e3; /* a member changed within 15 s of the scene running was changed by the scene */

/* A plain scene (no helper) counts as on while at least one of its lights or switches is on and none of its members
   changed more than 15 s after the scene ran. HA keeps only the time it last ran (the state) and the member list. */
export function sceneActive(scene, states, now) {
  if (!scene || !scene.attributes) return false;
  const at = Date.parse(scene.state), ids = scene.attributes.entity_id;
  if (!Number.isFinite(at) || !Array.isArray(ids) || !ids.length) return false;
  let anyOn = false;
  for (const id of ids) {
    const s = states && states[id]; if (!s) continue;
    const lc = Date.parse(s.last_changed);
    if (Number.isFinite(lc) && lc > at + GRACE) return false;
    if (/^(light|switch)\./.test(id) && s.state === 'on') anyOn = true;
  }
  return anyOn && now >= at;
}

const parse = (c) => {
  if (typeof c !== 'string') return null;
  let m = c.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) { const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  m = c.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return m ? [m[1], m[2], m[3]].map(Number) : null;
};
const lum = (rgb) => rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const WHITE = '#ffffff', DARK = '#1b1b1b', LD = lum([0x1b, 0x1b, 0x1b]);

/* the badge text colour with the better contrast on the app's colour; null when the colour is not a plain one */
export function badgeInk(colour) {
  const rgb = parse(colour); if (!rgb) return null;
  const l = lum(rgb);
  return ratio(l, 1) >= ratio(l, LD) ? WHITE : DARK;
}

export function badgeText(name) {
  const s = String(name || '').trim(); if (!s) return '';
  return [...s][0].toUpperCase();
}

/* where an app picture loads from: an uploaded image has its own address, any other media ID stays for Home Assistant to resolve */
export function pictureSrc(p) {
  const v = p && typeof p === 'object' ? p.media_content_id : p;
  return typeof v === 'string' ? v.trim().replace(/^media-source:\/\/image_upload\/(.+)$/, '/api/image/serve/$1/original') : '';
}

/* whether the media the player reports belongs to the open app: `app` is the set-up app that is open (or null), `pkg` the
   package the remote reports. A streamer can hold another app's paused song for days. Unknown on either side: trusted. */
export function ownMedia(app, pkg, st) {
  const a = (st && st.attributes) || {}, name = (s) => String(s || '').trim().toLowerCase();
  if ((!app && !pkg) || (!a.app_id && !a.app_name)) return true;
  return (!!a.app_id && [pkg, app && app.package, app && app.app_id].includes(a.app_id)) || (!!app && !!a.app_name && name(a.app_name) === name(app.name));
}

const PKG = /^[a-z]+(\.[a-z0-9_]+){2,}$/i;
export function nowInfo(st, now) {
  const a = (st && st.attributes) || {};
  const title = typeof a.media_title === 'string' && !PKG.test(a.media_title) ? a.media_title : '';
  const dur = Number.isFinite(a.media_duration) && a.media_duration > 0 ? a.media_duration : null;
  let pos = Number.isFinite(a.media_position) ? a.media_position : null;
  if (pos != null && st.state === 'playing') { const u = Date.parse(a.media_position_updated_at); if (Number.isFinite(u)) pos += Math.max(0, (now - u) / 1000); }
  if (pos != null && dur != null) pos = Math.min(pos, dur);
  return { title, artist: a.media_artist || a.media_series_title || '', art: a.entity_picture || '', pos: pos == null ? null : Math.round(pos), dur };
}

const REST = ['off', 'idle', 'standby', 'on']; /* some players say on, not idle, once playback stops */
/* opens once per playback; closing keeps it shut until the player stops (not pauses, not a brief unavailable or unknown) and starts again */
export function autoPop(prev, cur, armed) {
  if (cur === 'playing' && prev !== 'playing' && armed) return { open: true, armed: false };
  if (cur === undefined || REST.includes(cur)) return { open: false, armed: true };
  return { open: false, armed: !!armed };
}
