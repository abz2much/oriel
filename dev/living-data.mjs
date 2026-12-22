/* Checks the Living room page's pure logic (src/pages/living-data.js): whether a plain scene is still on, the app
   badge's letter and ink, the now playing details, and when the player pop-up opens by itself.
   Usage: node dev/living-data.mjs. Exits 1 on a failure. */
import { sceneActive, badgeInk, badgeText, pictureSrc, ownMedia, nowInfo, autoPop } from '../src/pages/living-data.js';

const results = []; const check = (n, ok, x) => results.push([ok ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NOW = Date.UTC(2026, 11, 9, 21, 0), iso = (ms) => new Date(ms).toISOString();

// ---- scenes: on while a member is on and nothing changed more than 15 s after the scene ran
{
  const AT = NOW - 60e3;
  const scene = (state, ids) => ({ state, attributes: ids === undefined ? {} : { entity_id: ids } });
  const ids = ['light.a', 'light.b', 'switch.c'];
  const st = (state, t) => ({ state, last_changed: iso(t) });
  const S = (a, b, c) => ({ 'light.a': a, 'light.b': b, 'switch.c': c });
  check('scene: on just after it ran', sceneActive(scene(iso(AT), ids), S(st('on', AT + 1e3), st('off', AT - 9e5), st('on', AT + 2e3)), NOW) === true);
  check('scene: a member changed 20 s after turns it off', sceneActive(scene(iso(AT), ids), S(st('on', AT + 20e3), st('off', AT), st('on', AT)), NOW) === false);
  check('scene: a member changed 10 s after keeps it on', sceneActive(scene(iso(AT), ids), S(st('on', AT + 10e3), st('off', AT), st('on', AT)), NOW) === true);
  check('scene: all members off is off', sceneActive(scene(iso(AT), ids), S(st('off', AT), st('off', AT), st('off', AT)), NOW) === false);
  check('scene: never activated (unknown) is off', sceneActive(scene('unknown', ids), S(st('on', AT), st('on', AT), st('on', AT)), NOW) === false);
  check('scene: no entity_id is off', sceneActive(scene(iso(AT)), S(st('on', AT), st('on', AT), st('on', AT)), NOW) === false);
  check('scene: missing scene is off', sceneActive(undefined, {}, NOW) === false);
  check('scene: members missing from states are ignored', sceneActive(scene(iso(AT), ['light.a', 'light.gone']), { 'light.a': st('on', AT) }, NOW) === true);
  check('scene: a non light/switch member being on does not count', sceneActive(scene(iso(AT), ['media_player.x']), { 'media_player.x': st('on', AT) }, NOW) === false);
}

// ---- app badges
{
  check('ink: purple gets white', badgeInk('#7b3fe4') === '#ffffff', badgeInk('#7b3fe4'));
  check('ink: yellow gets dark', badgeInk('#ffd400') === '#1b1b1b', badgeInk('#ffd400'));
  check('ink: short hex works', badgeInk('#fff') === '#1b1b1b', badgeInk('#fff'));
  check('ink: rgb() works', ['#ffffff', '#1b1b1b'].includes(badgeInk('rgb(29,185,84)')), badgeInk('rgb(29,185,84)'));
  check('ink: a CSS variable gives null', badgeInk('rgb(var(--oriel-accent-strong))') === null);
  check('ink: nothing gives null', badgeInk(undefined) === null && badgeInk('') === null);
  check('letter: Stremio', badgeText('Stremio') === 'S');
  check('letter: trims and upper-cases', badgeText('  disney+') === 'D');
  check('letter: empty', badgeText('') === '' && badgeText(undefined) === '');
  check('letter: emoji stays whole', badgeText('😀 Fun') === '😀', badgeText('😀 Fun'));
}

// ---- app pictures
{
  check('picture: a path stays', pictureSrc(' /local/a.png ') === '/local/a.png', pictureSrc(' /local/a.png '));
  check('picture: an uploaded image is served from its own address', pictureSrc('media-source://image_upload/abc123') === '/api/image/serve/abc123/original', pictureSrc('media-source://image_upload/abc123'));
  check('picture: other media IDs stay, to be resolved', pictureSrc('media-source://media_source/local/a.png') === 'media-source://media_source/local/a.png');
  check('picture: the media field value works in YAML too', pictureSrc({ media_content_id: '/local/a.png' }) === '/local/a.png');
  check('picture: nothing is empty', pictureSrc(undefined) === '' && pictureSrc('') === '' && pictureSrc({}) === '' && pictureSrc(5) === '');
}

// ---- whose media the player reports: the open app's, or another app's left over
{
  const film = { name: 'Films', package: 'com.example.films' }, tube = { name: 'Tube', package: 'com.example.tube', app_id: 'ABC123' };
  const m = (app_id, app_name) => ({ attributes: { app_id, app_name } });
  check('media: another app is not the open one', ownMedia(film, 'com.example.films', m('CC1', 'Music')) === false);
  check('media: matches by package, by app_id and by name', ownMedia(film, 'com.example.films', m('com.example.films')) && ownMedia(tube, 'com.example.tube', m('ABC123', 'x')) && ownMedia(film, 'com.example.films', m('CC9', 'films')));
  check('media: with no set-up app open, the home screen does not own it', ownMedia(null, 'com.example.launcher', m('CC1', 'Music')) === false);
  check('media: an open app that is not set up owns its own', ownMedia(null, 'com.example.other', m('com.example.other')) === true);
  check('media: no open app known, or no app reported: the player is trusted', ownMedia(null, undefined, m('CC1', 'Music')) === true && ownMedia(film, 'com.example.films', m()) === true && ownMedia(film, 'com.example.films', undefined) === true);
}

// ---- now playing
{
  const a = { media_title: 'Song', media_artist: 'Band', entity_picture: '/api/x.jpg', media_duration: 240, media_position: 100, media_position_updated_at: iso(NOW - 30e3) };
  const p = nowInfo({ state: 'playing', attributes: a }, NOW);
  check('now: title, artist, art', p.title === 'Song' && p.artist === 'Band' && p.art === '/api/x.jpg', p);
  check('now: position moves on while playing', p.pos === 130 && p.dur === 240, p);
  check('now: paused position stays', nowInfo({ state: 'paused', attributes: a }, NOW).pos === 100);
  check('now: position never passes the duration', nowInfo({ state: 'playing', attributes: Object.assign({}, a, { media_position_updated_at: iso(NOW - 900e3) }) }, NOW).pos === 240);
  check('now: a package name is not a title', nowInfo({ state: 'playing', attributes: { media_title: 'com.stremio.one' } }, NOW).title === '');
  check('now: series title stands in for the artist', nowInfo({ state: 'playing', attributes: { media_title: 'Ep 1', media_series_title: 'Show' } }, NOW).artist === 'Show');
  check('now: nothing gives blanks', eq(nowInfo(undefined, NOW), { title: '', artist: '', art: '', pos: null, dur: null }), nowInfo(undefined, NOW));
}

// ---- auto pop-up
{
  check('auto: idle to playing opens and disarms', eq(autoPop('idle', 'playing', true), { open: true, armed: false }));
  check('auto: paused to playing after a close stays shut', eq(autoPop('paused', 'playing', false), { open: false, armed: false }));
  check('auto: playing to paused does not re-arm', eq(autoPop('playing', 'paused', false), { open: false, armed: false }));
  check('auto: playing to off re-arms', eq(autoPop('playing', 'off', false), { open: false, armed: true }));
  check('auto: a drop-out (unavailable, unknown) does not re-arm', autoPop('playing', 'unavailable', false).armed === false && autoPop('unavailable', 'unknown', false).armed === false);
  check('auto: unavailable back to playing does not open when disarmed', autoPop('unavailable', 'playing', false).open === false);
  check('auto: a player that says on (not idle) after stopping re-arms', autoPop('playing', 'on', false).armed === true);
  check('auto: no state at all re-arms', autoPop('x', undefined, false).armed === true);
  check('auto: not armed stays shut', autoPop('idle', 'playing', false).open === false);
  check('auto: playing to playing does not open', autoPop('playing', 'playing', true).open === false);
}

const fails = results.filter((r) => r[0] === 'FAIL');
results.forEach((r) => (r[0] === 'FAIL' ? console.log(r.join('  ')) : null));
console.log(`${results.length - fails.length}/${results.length} passed`);
process.exit(fails.length ? 1 : 0);
