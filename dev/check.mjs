/* npm test: the checks CI runs. Fails (exit 1) on the first problem.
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
import { execFileSync } from 'node:child_process';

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
let out;
try { out = execFileSync(process.execPath, ['dev/shots.mjs', ...configs], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('card harness reported page errors'); }
out.trim().split('\n').forEach((l) => { if (/service calls [1-9]|Nova websocket calls [1-9]|PAGEERROR/.test(l)) fail('card harness: ' + l.trim()); });
ok('card renders in ' + configs.length + ' configs: ' + configs.join(', '));

try { execFileSync(process.execPath, ['dev/editor.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('editor checks'); }
ok('editor checks pass');
try { execFileSync(process.execPath, ['dev/climate-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Climate logic checks (dev/climate-data.mjs)'); }
ok('Climate logic checks pass');
try { execFileSync(process.execPath, ['dev/live-card.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('live card checks (dev/live-card.mjs)'); }
ok('live card checks pass');

try { execFileSync(process.execPath, ['dev/pages.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Climate and Family page checks'); }
ok('Climate and Family page checks pass');
try { execFileSync(process.execPath, ['dev/family.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Household page checks (dev/family.mjs)'); }
ok('Household page checks pass (dev/family.mjs)');
try { execFileSync(process.execPath, ['dev/climate.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Climate page checks (dev/climate.mjs)'); }
try { execFileSync(process.execPath, ['dev/living-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Living room logic checks (dev/living-data.mjs)'); }
ok('Living room logic checks pass (dev/living-data.mjs)');
try { execFileSync(process.execPath, ['dev/living.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Living room page checks (dev/living.mjs)'); }
ok('Living room page checks pass (dev/living.mjs)');
try { execFileSync(process.execPath, ['dev/security-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Security logic checks (dev/security-data.mjs)'); }
try { execFileSync(process.execPath, ['dev/security.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Security page checks (dev/security.mjs)'); }
try { execFileSync(process.execPath, ['dev/family-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('Household logic checks (dev/family-data.mjs)'); }
ok('Household logic checks pass (dev/family-data.mjs)');
try { execFileSync(process.execPath, ['dev/system-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('System logic checks (dev/system-data.mjs)'); }
ok('System logic checks pass (dev/system-data.mjs): hub kinds, connection state, host limits, batteries, unavailable counts, what needs you, the headline, places round the tower');
try { execFileSync(process.execPath, ['dev/system.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('System page checks (dev/system.mjs)'); }
ok('System page checks pass (dev/system.mjs): headline, drawing, pills, taps, Nova off and missing, more than six, nothing configured, unavailable as plain information, layout');
try { execFileSync(process.execPath, ['dev/nova.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Nova page checks (dev/nova.mjs)'); }
ok('Nova page checks pass (dev/nova.mjs)');
ok('Climate page checks pass');

try { execFileSync(process.execPath, ['dev/phone.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('phone layout checks'); }
ok('phone layout checks pass');

try { execFileSync(process.execPath, ['dev/phone-sheets.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('phone pop-up checks'); }
ok('phone pop-up checks pass (every sheet at 360x740: fits, 44 px controls, back button, swipe, keyboard, confirm steps)');
try { execFileSync(process.execPath, ['dev/live-popup.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('live camera pop-up checks (dev/live-popup.mjs)'); }
ok('live camera pop-up checks pass');

try { execFileSync(process.execPath, ['dev/phone-taps.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('phone tap-area checks'); }
ok('phone tap areas: no two controls overlap on any page at 360, 390 and 412 wide (invisible tap areas included)');

try { execFileSync(process.execPath, ['dev/rail.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('rail and tab bar checks'); }
ok('rail and tab bar are on top on every page and state, and every tap switches the page; the pop-ups still cover the rail');

try { execFileSync(process.execPath, ['dev/nav-motion.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('navigation motion checks (dev/nav-motion.mjs)'); }
ok('sliding indicator is behind the links, measured, and in place at every page, resize and rebuild; the card fade ends clean; reduced motion turns both off');

try { execFileSync(process.execPath, ['dev/auto-rotate.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('auto rotation checks (dev/auto-rotate.mjs)'); }
ok('auto rotation: off by default; rotates, wraps, waits after a touch, pauses for pop-ups, focus, idle clock and a hidden tab; one timer; config changes apply');

try { execFileSync(process.execPath, ['dev/fullscreen.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('full screen button checks (dev/fullscreen.mjs)'); }
ok('full screen button: hides and shows Home Assistant\'s header and sidebar, kept per device, tablet only, never in the editor preview, cleaned up when the card leaves, fine when the browser refuses');

try { execFileSync(process.execPath, ['dev/contrast.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('contrast (dev/contrast.mjs): a pair is under target'); }
ok('contrast: every theme passes on every surface, the rail and the phone bar (over any card) included');

try { execFileSync(process.execPath, ['dev/overflow.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('text overflow checks (dev/overflow.mjs)'); }
ok('no text outside its box or clipped on Energy, Vacuum, System, Living room and Household at 1024x768, 1180x820, 1280x800, 1366x1024 and 1920x1200, at normal and 25% larger text');

try { execFileSync(process.execPath, ['dev/energy-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Energy logic checks (dev/energy-data.mjs)'); }
ok('Energy logic: flow split and ring shares, Big consumers ranking (sub-devices and batteries left out), the discharged-today setting');
try { execFileSync(process.execPath, ['dev/vacuum-data.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Vacuum logic checks (dev/vacuum-data.mjs)'); }
ok('Vacuum logic checks pass (dev/vacuum-data.mjs): time left in each unit, phases, care order, station states and parts, next run, modes, rooms');

try { execFileSync(process.execPath, ['dev/house-geom.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('house geometry checks (dev/house-geom.mjs)'); }
ok('house geometry checks pass (dev/house-geom.mjs): plan from settings, doors, windows, party walls, openings, view and mirror, kit, panels, garden, furniture by room type');
try { execFileSync(process.execPath, ['dev/house-golden.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('house drawing golden copies (dev/house-golden.mjs)'); }
ok('house drawing unchanged for one- and two-floor plans (dev/house-golden.mjs)');

try { execFileSync(process.execPath, ['dev/house.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Home house checks (dev/house.mjs)'); }
ok('Home house checks pass (dev/house.mjs): new drawing, labels and taps, presence glow, panels, battery level and colour, older configs, outline, party wall, back view, speed, phone');

try { execFileSync(process.execPath, ['dev/energy.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Energy page checks (dev/energy.mjs)'); }
ok('Energy page: ring, lines and labels, surplus banner, battery today lines, Big consumers from Energy settings and its fallback, no battery, phone, reduced motion');
try { execFileSync(process.execPath, ['dev/vacuum.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('Vacuum page checks (dev/vacuum.mjs)'); }
ok('Vacuum page: drawing and labels, drying is not a run, care units, rooms in the robot\'s order, mode set before the rooms, NOW IN, runs started elsewhere, no map, non-Dreame, Next line, text fits, reduced motion');

try { execFileSync(process.execPath, ['dev/no-scene.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('old scene configs (dev/no-scene.mjs)'); }
ok('a config that still says page_style: scene (or anything else) loads the classic pages, tablet and phone, with no errors');

try { execFileSync(process.execPath, ['dev/ux.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || '', e.stderr || ''); fail('UX review checks (dev/ux.mjs)'); }
ok('UX review: Home and Living room text reads on pixels, small controls take taps across 44 x 44, hourly figures, shopping focus, battery labels');

try { execFileSync(process.execPath, ['dev/tablet-geometry.mjs'], { encoding: 'utf8' }); } catch (e) { console.error(e.stdout || ''); fail('the tablet layout changed (dev/tablet-geometry.mjs)'); }
ok('tablet layout matches the 0.6.4 bundle (rendered in the same run)');
