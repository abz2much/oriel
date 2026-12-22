/* npm test: the checks CI runs. The scripts run side by side, one per processor (CHECK_JOBS=1 runs them one at a time;
   CHECK_SHARD=1/2 runs the first of two halves, as CI does on two machines);
   every one runs, then any failure is listed with its output (exit 1).
   1. version in package.json, src/version.js and CHANGELOG.md agree, README's manual install uses it, README images are absolute raw GitHub URLs (HACS strips relative ones) to files that exist
   2. dist/oriel.js parses
   3. the card renders every page in every dev config with no page errors and no service calls
   4. the editor checks pass
   4b. the Climate page's pure logic (dev/climate-data.mjs), the live camera card choice (dev/live-card.mjs), the Living room's (dev/living-data.mjs) and its page checks (dev/living.mjs)
   5. the Climate and Family page checks pass, then the Climate dials page (dev/climate.mjs)
   6. the phone layout checks pass (every page at three phone sizes), the phone pop-up checks pass, the live camera pop-up checks pass (dev/live-popup.mjs), and the tablet layout still matches the 0.6.4 bundle
   7. no two tap areas overlap on any phone page (dev/phone-taps.mjs)
   8. the rail and the phone's tab bar are the topmost element over every item, on every page and state
   9. the sliding indicator and the card fade (dev/nav-motion.mjs), and auto rotation (dev/auto-rotate.mjs)
   9b. the full screen button hides and shows Home Assistant's header and sidebar in a fake Home Assistant page (dev/fullscreen.mjs)
   10. every theme passes contrast (dev/contrast.mjs), the navigation glass included
   11. no text outside its box or clipped on Energy, Vacuum, System, Living room and Household at five tablet sizes, at normal and 25% larger text (dev/overflow.mjs)
   12. a config that still says page_style: scene (retired in 0.8.0) loads the classic pages (dev/no-scene.mjs)
   13. the UX review checks (dev/ux.mjs)
   14. the Home house drawing's geometry (dev/house-geom.mjs), its golden copies (dev/house-golden.mjs) and the drawing on the card (dev/house.mjs) */
import fs from 'node:fs';
import os from 'node:os';
import { execFile, execFileSync } from 'node:child_process';

const fail = (m) => { console.error('FAIL ' + m); process.exit(1); };
const ok = (m) => console.log('ok   ' + m);

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const src = (fs.readFileSync('src/version.js', 'utf8').match(/VERSION = '([^']+)'/) || [])[1];
const log = (fs.readFileSync('CHANGELOG.md', 'utf8').match(/^## \[?(\d+\.\d+\.\d+)/m) || [])[1];
if (pkg !== src || pkg !== log) fail(`versions differ: package.json ${pkg}, src/version.js ${src}, CHANGELOG.md ${log}`);
ok('version ' + pkg + ' matches in package.json, src/version.js and CHANGELOG.md');

const readme = fs.readFileSync('README.md', 'utf8');
const rv = (readme.match(/oriel\.js\?v=(\d+\.\d+\.\d+)/) || [])[1];
if (rv !== pkg) fail(`README manual install says ?v=${rv}, the version is ${pkg}`);
ok('README manual install uses ?v=' + pkg);
const RAW = 'https://raw.githubusercontent.com/abz2much/oriel/main/'; /* HACS strips relative image paths, so README images are absolute raw URLs */
const imgs = [...readme.matchAll(/(?:src="|\]\()([^")\s]+\.(?:jpg|jpeg|png|gif|svg))/g)].map((m) => m[1]);
const badImg = imgs.filter((u) => !u.startsWith(RAW) || !fs.existsSync(u.slice(RAW.length)));
if (badImg.length) fail('README images must be ' + RAW + '<file that exists in the repo>: ' + badImg.join(', '));
ok('README has ' + imgs.length + ' images, all absolute raw.githubusercontent.com URLs to files that exist');

try { execFileSync(process.execPath, ['--check', 'dist/oriel.js'], { stdio: 'pipe' }); } catch (e) { fail('dist/oriel.js does not parse'); }
ok('dist/oriel.js parses');

const configs = fs.readdirSync('dev/configs').filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
const BAD_SHOT = /service calls [1-9]|Nova websocket calls [1-9]|PAGEERROR/;
/* [script, what failed, what passed]: the slowest first, so none is left running alone at the end */
const CHECKS = [
  ['ux', 'UX review checks (dev/ux.mjs)', 'UX review: Home and Living room text reads on pixels, small controls take taps across 44 x 44, hourly figures, shopping focus, battery labels'],
  ['climate', 'Climate page checks (dev/climate.mjs)', 'Climate page checks pass'],
  ['security', 'Security page checks (dev/security.mjs)', 'Security page checks pass (dev/security.mjs)'],
  ['living', 'Living room page checks (dev/living.mjs)', 'Living room page checks pass (dev/living.mjs)'],
  ['pages', 'Climate and Family page checks', 'Climate and Family page checks pass'],
  ['phone-sheets', 'phone pop-up checks', 'phone pop-up checks pass (every sheet at 360x740: fits, 44 px controls, back button, swipe, keyboard, confirm steps)'],
  ['family', 'Household page checks (dev/family.mjs)', 'Household page checks pass (dev/family.mjs)'],
  ['nav-motion', 'navigation motion checks (dev/nav-motion.mjs)', 'sliding indicator is behind the links, measured, and in place at every page, resize and rebuild; the card fade ends clean; reduced motion turns both off'],
  ['phone', 'phone layout checks', 'phone layout checks pass'],
  ['rail', 'rail and tab bar checks', 'rail and tab bar are on top on every page and state, and every tap switches the page; the pop-ups still cover the rail'],
  ['tablet-geometry', 'the tablet layout changed (dev/tablet-geometry.mjs)', 'tablet layout matches the 0.6.4 bundle (rendered in the same run)'],
  ['shots', 'card harness', 'card renders in ' + configs.length + ' configs: ' + configs.join(', ')],
  ['editor', 'editor checks', 'editor checks pass'],
  ['climate-data', 'Climate logic checks (dev/climate-data.mjs)', 'Climate logic checks pass'],
  ['live-card', 'live card checks (dev/live-card.mjs)', 'live card checks pass'],
  ['living-data', 'Living room logic checks (dev/living-data.mjs)', 'Living room logic checks pass (dev/living-data.mjs)'],
  ['security-data', 'Security logic checks (dev/security-data.mjs)', 'Security logic checks pass (dev/security-data.mjs)'],
  ['family-data', 'Household logic checks (dev/family-data.mjs)', 'Household logic checks pass (dev/family-data.mjs)'],
  ['system-data', 'System logic checks (dev/system-data.mjs)', 'System logic checks pass (dev/system-data.mjs): hub kinds, connection state, host limits, batteries, unavailable counts, what needs you, the headline, places round the tower'],
  ['system', 'System page checks (dev/system.mjs)', 'System page checks pass (dev/system.mjs): headline, drawing, pills, taps, Nova off and missing, more than six, nothing configured, unavailable as plain information, layout'],
  ['nova', 'Nova page checks (dev/nova.mjs)', 'Nova page checks pass (dev/nova.mjs)'],
  ['live-popup', 'live camera pop-up checks (dev/live-popup.mjs)', 'live camera pop-up checks pass'],
  ['phone-taps', 'phone tap-area checks', 'phone tap areas: no two controls overlap on any page at 360, 390 and 412 wide (invisible tap areas included)'],
  ['auto-rotate', 'auto rotation checks (dev/auto-rotate.mjs)', 'auto rotation: off by default; rotates, wraps, waits after a touch, pauses for pop-ups, focus, idle clock and a hidden tab; one timer; config changes apply'],
  ['fullscreen', 'full screen button checks (dev/fullscreen.mjs)', 'full screen button: hides and shows Home Assistant\'s header and sidebar, kept per device, tablet only, never in the editor preview, cleaned up when the card leaves, fine when the browser refuses'],
  ['contrast', 'contrast (dev/contrast.mjs): a pair is under target', 'contrast: every theme passes on every surface, the rail and the phone bar (over any card) included'],
  ['overflow', 'text overflow checks (dev/overflow.mjs)', 'no text outside its box or clipped on Energy, Vacuum, System, Living room and Household at 1024x768, 1180x820, 1280x800, 1366x1024 and 1920x1200, at normal and 25% larger text'],
  ['energy-data', 'Energy logic checks (dev/energy-data.mjs)', 'Energy logic: flow split and ring shares, Big consumers ranking (sub-devices and batteries left out), the discharged-today setting'],
  ['vacuum-data', 'Vacuum logic checks (dev/vacuum-data.mjs)', 'Vacuum logic checks pass (dev/vacuum-data.mjs): time left in each unit, phases, care order, station states and parts, next run, modes, rooms'],
  ['house-geom', 'house geometry checks (dev/house-geom.mjs)', 'house geometry checks pass (dev/house-geom.mjs): plan from settings, doors, windows, party walls, openings, view and mirror, kit, panels, garden, furniture by room type'],
  ['house-golden', 'house drawing golden copies (dev/house-golden.mjs)', 'house drawing unchanged for one- and two-floor plans (dev/house-golden.mjs)'],
  ['house', 'Home house checks (dev/house.mjs)', 'Home house checks pass (dev/house.mjs): new drawing, labels and taps, presence glow, panels, battery level and colour, older configs, outline, party wall, back view, speed, phone'],
  ['energy', 'Energy page checks (dev/energy.mjs)', 'Energy page: ring, lines and labels, surplus banner, battery today lines, Big consumers from Energy settings and its fallback, no battery, phone, reduced motion'],
  ['vacuum', 'Vacuum page checks (dev/vacuum.mjs)', 'Vacuum page: drawing and labels, drying is not a run, care units, rooms in the robot\'s order, mode set before the rooms, NOW IN, runs started elsewhere, no map, non-Dreame, Next line, text fits, reduced motion'],
  ['no-scene', 'old scene configs (dev/no-scene.mjs)', 'a config that still says page_style: scene (or anything else) loads the classic pages, tablet and phone, with no errors'],
];

const run = ([name, bad, good]) => new Promise((done) => {
  const t = Date.now();
  execFile(process.execPath, [`dev/${name}.mjs`, ...(name === 'shots' ? configs : [])], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, (e, out, err) => {
    const failed = !!e || (name === 'shots' && BAD_SHOT.test(out)), s = ` [${Math.round((Date.now() - t) / 1000)} s]`;
    if (failed) console.error('FAIL ' + bad + s + '\n' + out + err); else ok(good + s);
    done(failed ? bad : null);
  });
});
const [, part, parts] = (process.env.CHECK_SHARD || '1/1').match(/^([1-9]\d*)\/([1-9]\d*)$/) || [];
if (!part || +part > +parts) fail(`CHECK_SHARD must look like 1/2, not ${process.env.CHECK_SHARD}`);
const mine = CHECKS.filter((_, i) => i % parts === part - 1), queue = [...mine], failures = [];
await Promise.all(Array.from({ length: Math.max(1, Number(process.env.CHECK_JOBS) || os.availableParallelism()) }, async () => {
  while (queue.length) { const f = await run(queue.shift()); if (f) failures.push(f); }
}));
if (failures.length) fail(failures.length + ' of ' + mine.length + ' checks: ' + failures.join('; '));
ok('all ' + mine.length + ' checks pass' + (parts > 1 ? ` (part ${part} of ${parts}, ${CHECKS.length} in total)` : ''));
