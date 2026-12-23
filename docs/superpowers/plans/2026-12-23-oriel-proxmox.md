# Proxmox card and Nova Review button: build plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show Proxmox host updates in Oriel, install them and restart the host, and make Nova's Yes button work on Nova 10.

**Architecture:** Pure logic goes in `src/pages/system-data.js`. The card, the question and the header notice go in `src/pages/system.js`, using the page's existing `init`, `update` and `always` hooks. The editor gets seven fields and one auto-detect rule. The Nova fix is confined to `src/pages/nova.js`.

**Tech Stack:** vanilla JS, esbuild, Playwright checks in `dev/`.

**Spec:** `docs/superpowers/specs/2026-12-23-oriel-proxmox-design.md`, with mockups beside it.

## Global Constraints

- Branch `feature/proxmox-card` from a clean, current `main`. Stage named files only. No AI attribution in commits.
- No personal data or real entity IDs. Examples use `sensor.example_host_updates`, `script.example_install_host_updates`, `binary_sensor.example_host_restart_needed`, `button.example_host_restart`.
- `system.proxmox.enabled` defaults to `false`. While it is off: no card, no notice, nothing counted, page unchanged.
- Colours only through `--oriel-*` variables. All text through `S` / `t` in `src/strings.js`. Tap areas at least 44 px.
- No check calls a real Home Assistant. Every check uses the fake `hass` in `dev/`.
- Run `npm run build` before any `dev/*.mjs` page check: they read `dist/oriel.js`. That file is tracked; commit it once, in Task 7.
- The spec, its mockup picture and this plan are the first commit on the branch, as earlier ones were.

## Review Focus

1. Home Assistant runs on the host being restarted, so the connection drops before the call answers: say the restart started, not that it failed (Task 3).
2. The sensor changes to "no updates" while the Install question is open: Confirm must not run the script (Task 3).
3. A double tap on Confirm: one call only (Task 3).
4. The updates entity gives `"9.0"`, `""`, `"-1"` or text: 9 waiting, or "Can't check"; never `NaN` (Task 1).
5. Nova is upgraded or restarted while the page is open: the button changes between Yes and Review by itself (Task 6).

---

### Task 1: Reading the Proxmox state

**Files:** Modify `src/config.js` (`system` defaults), `src/pages/system-data.js`, `src/strings.js`. Test: `dev/system-data.mjs`.

**Interfaces, produced:**
- Config default `system.proxmox: { enabled: false, updates: '', install_script: '', install_text: '', restart_needed: '', restart: '', restart_text: '' }`
- `pxState(c, get) -> null | { updates, restart, canInstall, canRestart }`. `c` is `system.proxmox`; `get(id)` returns the state string or `undefined`. `null` when not enabled.
  - `updates`: `null` (not set) or `{ kind: 'none' | 'waiting' | 'bad', n: number | null }`
  - `restart`: `null` (not set), `'yes'`, `'no'` or `'unknown'`
- `pxNotice(px) -> null | { full: string, short: string }`
- `needs({ ..., px })`: up to two more lines, straight after Home Assistant's updates line

- [ ] **Step 1: Write the failing checks**

```js
const C = { enabled: true, updates: 'sensor.u', install_script: 'script.i', restart_needed: 'binary_sensor.r', restart: 'button.r' };
const px = (o, c = C) => pxState(c, (id) => o[id]);
check('px: off is null', pxState({ ...C, enabled: false }, () => '9') === null);
[['9', 'waiting', 9], ['9.0', 'waiting', 9], ['0', 'none', 0], ['-1', 'bad', null], ['', 'bad', null], ['lots', 'bad', null],
 ['unknown', 'bad', null], ['unavailable', 'bad', null], [undefined, 'bad', null]].forEach(([s, kind, n]) =>
  check('px: sensor ' + s, eq(px({ 'sensor.u': s }).updates, { kind, n })));
const U = { ...C, updates: 'update.u' };
check('px: update on, no count', eq(px({ 'update.u': 'on' }, U).updates, { kind: 'waiting', n: null }));
check('px: update off', eq(px({ 'update.u': 'off' }, U).updates, { kind: 'none', n: 0 }));
check('px: update unavailable', px({ 'update.u': 'unavailable' }, U).updates.kind === 'bad');
check('px: install only while waiting, with a script', px({ 'sensor.u': '2' }).canInstall && !px({ 'sensor.u': '0' }).canInstall
  && !px({}).canInstall && !px({ 'sensor.u': '2' }, { ...C, install_script: '' }).canInstall);
check('px: restart follows its sensor', px({ 'binary_sensor.r': 'on' }).canRestart && !px({ 'binary_sensor.r': 'off' }).canRestart
  && px({ 'binary_sensor.r': 'unavailable' }).restart === 'unknown' && !px({ 'binary_sensor.r': 'unavailable' }).canRestart);
const noSensor = px({}, { ...C, restart_needed: '' });
check('px: no restart sensor means the button is always there', noSensor.restart === null && noSensor.canRestart);
check('px: headline lines', eq(needs({ px: px({ 'sensor.u': '9', 'binary_sensor.r': 'on' }) }), ['9 Proxmox updates waiting', 'Proxmox needs a restart']));
check('px: one, uncounted and failing', eq(['1', 'x'].map((v) => needs({ px: px({ 'sensor.u': v, 'binary_sensor.r': 'off' }) })[0]), ['1 Proxmox update waiting', "Can't check Proxmox for updates"])
  && needs({ px: px({ 'update.u': 'on', 'binary_sensor.r': 'off' }, U) })[0] === 'Proxmox updates waiting');
check('px: notice', eq(pxNotice(px({ 'sensor.u': '9', 'binary_sensor.r': 'on' })), { full: 'Proxmox · 9 updates', short: '9' })
  && eq(pxNotice(px({ 'sensor.u': '1' })), { full: 'Proxmox · 1 update', short: '1' })
  && eq(pxNotice(px({ 'sensor.u': '0', 'binary_sensor.r': 'on' })), { full: 'Proxmox · restart needed', short: '' })
  && eq(pxNotice(px({ 'update.u': 'on' }, U)), { full: 'Proxmox · updates', short: '' })
  && pxNotice(px({})) === null && pxNotice(null) === null);
```

- [ ] **Step 2:** Run `node dev/system-data.mjs`. Expected: it fails because `pxState` is not exported.
- [ ] **Step 3:** Add the config defaults, the strings and the functions above.
- [ ] **Step 4:** Run `node dev/system-data.mjs`. Expected: every line PASS.
- [ ] **Step 5:** Commit `feat: read Proxmox updates and restart state`.

### Task 2: The card on the System page

**Files:** Modify `src/pages/system.js` (`HTML`, `CSS`, `_syPack`, `_updateSystem`, `_syDebug`), `src/phone.js` (System block), `src/strings.js`. Test: `dev/system.mjs`, `dev/overflow.mjs`.

**Interfaces:** Consumes Task 1. Produces `#syPx` (the card), `#syPxI` (Install), `#syPxR` (Restart), and `this._sy.px` (the latest `pxState`).

- [ ] **Step 1: Write the failing checks** in `dev/system.mjs`, with a `PX(c)` config helper using the example IDs. One check per row of the spec's state table:
  - off: `#syPx` is hidden, and `#syHost` has the same box as before (its bottom at 776)
  - nothing to do: rows read `Host updates` / `None` and `Restart needed` / `No`, no buttons
  - `9`: `9 waiting` with class `pill warn`, `#syPxI` shown, headline `1 thing needs you`
  - restart on: `Yes` with class `pill warn`, `#syPxR` shown
  - both: headline `2 things need you`, both buttons inside the card, the card's bottom at 776
  - `unavailable`: `Can't check`, the permission line, no `#syPxI`
  - an empty setting: its row is absent
  - an `update.*` entity that is on: Home Assistant's "Updates waiting" row does not count it
  - 390 px wide: order is headline, Proxmox, drawing, Home Assistant, Host, Tablet
  - the debug panel does not list Proxmox entities while it is off
- [ ] **Step 2:** Run `npm run build && node dev/system.mjs`. Expected: the new checks FAIL and the old ones PASS.
- [ ] **Step 3: Implement.** Put `#syPx` straight after `#syHead` in the HTML, so `order: 1` places it after the headline on a phone. Add `syPx` to the left column in `_syPack`. If that column ends below 776, add class `tight` to `#syPx`, which hides the small line under each button. Rebuild the card only when its content changes, so focus stays.
- [ ] **Step 4:** Add the fullest left column to `dev/overflow.mjs`: Proxmox with both buttons, four Host rows, Core and OS versions, and unavailable entities on two lines, at its five tablet sizes and with 25% larger text.
- [ ] **Step 5:** Run `npm run build && node dev/system.mjs` and `node dev/overflow.mjs`. Expected: every line PASS.
- [ ] **Step 6:** Take screenshots at 1280 x 800 and 390 x 844 and compare them with the mockups.
- [ ] **Step 7:** Commit `feat: Proxmox card on the System page`.

### Task 3: Install and Restart, with the question

**Files:** Modify `src/pages/system.js`, `src/phone.js` (`OVERLAYS`, `SHEETS`, sheet CSS), `src/nav.js` (`OVERLAYS`, so auto rotation waits), `src/strings.js`. Test: `dev/system.mjs`, `dev/phone-sheets.mjs`.

**Interfaces:** Consumes Task 2. Produces `_pxAsk(kind)`, `_pxClose()` and `_pxGo()`, where `kind` is `'install'` or `'restart'`; elements `#syConf`, `#syConfX` (Cancel), `#syConfOk`.

- [ ] **Step 1: Write the failing checks:**
  - Install opens the question and sends nothing; its title is `Install Proxmox updates?` and its text is the spec's default, or `install_text` when set (shown as text, not HTML)
  - Cancel, the backdrop and Escape close it and send nothing; Cancel has focus when it opens
  - Confirm within 400 ms does nothing; after that it sends exactly `['script', 'turn_on', { entity_id: 'script.example_install_host_updates' }]`
  - two quick taps on Confirm send one call
  - Restart sends `['button', 'press', { entity_id }]` for a button, and `script.turn_on` for a script
  - if the state changes so the button would be gone, the question closes and nothing is sent
  - after a press that button is disabled for 60 s, and longer while its script is `on`; the other button is not
  - a rejected call shows the reason and enables the button again; `Unauthorized` shows `Ask an admin to do this`
  - `restart` rejected with `{ error: { code: 3, message: 'Connection lost' } }` shows `Restart started`
  - `dev/phone-sheets.mjs`: `#syConf` passes the same checks as `#nvConf`
- [ ] **Step 2:** Run `npm run build && node dev/system.mjs`, and `node dev/phone-sheets.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement**, copying the look and the guard of `#nvConf`. Messages: `Install started`, `Restart started`. Code 3 is Home Assistant's "connection lost"; it counts as started for `restart` only.
- [ ] **Step 4:** Run the same commands. Expected: every line PASS.
- [ ] **Step 5:** Commit `feat: install Proxmox updates and restart the host, asking first`.

### Task 4: The header notice

**Files:** Modify `src/pages/system.js` (an `always()` hook calling `_pxChip()`), `src/core.js` (chip CSS), `src/phone.js`. Test: `dev/system.mjs`, `dev/phone.mjs`.

**Interfaces:** Consumes `pxNotice`. Produces `#pxChip` inside `#hchips`.

- [ ] **Step 1: Write the failing checks:**
  - on Home, with 9 waiting: `Proxmox · 9 updates`, and a tap or Enter opens System
  - hidden when nothing waits, when the check fails, and when Proxmox is off
  - after the last person chip on a tablet; first in the row, and fully in view, at 390 and 360 px
  - long header at 1024 px with Nova on: if the full text would hide the Nova pill, the notice shows its icon and number and the pill stays visible; `aria-label` keeps the full text
  - Nova off, long header: the notice never overlaps the header buttons
- [ ] **Step 2:** Run `npm run build && node dev/system.mjs`, and `node dev/phone.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement.** Set the full text, call `_nvPill()` if Nova's pill exists, and use the short form only if the pill became hidden or the chips reach the header buttons; then place the pill again. Compare the pill with how it was before the notice, so a pill that was already hidden does not shorten it.
- [ ] **Step 4:** Run the same commands. Expected: every line PASS.
- [ ] **Step 5:** Commit `feat: header notice while Proxmox needs something`.

### Task 5: Editor and auto-detect

**Files:** Modify `src/editor/schema.js`, `src/editor/detect.js`, `src/strings.js`. Test: `dev/editor.mjs`.

**Interfaces:** Consumes the config keys from Task 1. Produces fields `proxmox.*` in the System section; all but `proxmox.enabled` carry `when: 'proxmox.enabled'`. Fields to detect carry `d: { px: 'updates' }` or `d: { px: 'restart' }`.

- [ ] **Step 1: Write the failing checks**, calling `detect('system', config, hass)` with `hass.entities` entries of the form `{ platform, translation_key, device_id }`:
  - `proxmox_sensors` + `node_updates` is offered for `proxmox.updates`, and `proxmox_sensors` + `node_reboot` for `proxmox.restart`, whatever the entity IDs are
  - `proxmoxve`: its `update.*` entity, and the button with `device_class: restart` on the same device; a virtual machine's restart button on another device is not offered
  - two hosts: offered with `strong: false`, the other as an alternative
  - neither installed, no `hass.entities`, or Proxmox off: nothing offered
  - `install_script` and `restart_needed` are never offered
  - the six other fields are hidden until `enabled` is ticked, and a wrong-type entity gives the usual warning
- [ ] **Step 2:** Run `npm run build && node dev/editor.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement** a small branch for `f.d.px` in `detect`, before the scoring. Field names and help text say Install needs your own script.
- [ ] **Step 4:** Run the same command. Expected: every line PASS.
- [ ] **Step 5:** Commit `feat: Proxmox settings and auto-detect in the editor`.

### Task 6: The Nova Review button

**Files:** Modify `src/pages/nova.js` (`_nvSuggest`, `_nvSug`, the header comment), `src/strings.js`. Test: `dev/nova.mjs`.

- [ ] **Step 1: Write the failing checks:**
  - `services: { nova: { suggestion_dismiss: {} } }`, admin: the button reads `Review`; a tap sends no call, shows no "approved" message, and the address becomes `/nova/needs-you`
  - the same with `user: { is_admin: false }`: `Ask an admin to approve this`, and the address does not change
  - `services: { nova: { suggestion_accept: {}, suggestion_dismiss: {} } }`: `Yes`, and it calls `suggestion_accept` as today
  - No calls `suggestion_dismiss` in both
  - when the services change while the page is open, the label changes
- [ ] **Step 2:** Run `npm run build && node dev/nova.mjs`. Expected: the new checks FAIL.
- [ ] **Step 3: Implement.** Include whether `suggestion_accept` exists in the signature that decides when `_nvSug` redraws.
- [ ] **Step 4: Change one existing check's setup.** `dev/nova.mjs` fakes Nova as `{ nova: {} }`, with no services listed. The existing "Yes with `suggestion_accept`" check needs that service listed. What it asserts stays the same.
- [ ] **Step 5:** Run the same command. Expected: every line PASS.
- [ ] **Step 6:** Commit `fix: suggestions open Nova's own page when Nova no longer has suggestion_accept`.

### Task 7: Docs, version and the full check

**Files:** Modify `docs/configuration.md` (system and nova sections), `docs/features.md`, `docs/example.yaml`, `CHANGELOG.md`, `package.json`, `src/version.js`, `README.md` (the `?v=` line), and the lock file if it holds the version.

- [ ] **Step 1:** Document the seven settings. Say plainly that neither integration can install host updates, that Install runs the user's own script, and that a restart needs power permission on the Proxmox login.
- [ ] **Step 2:** Set the version to 0.19.0 everywhere `dev/check.mjs` compares it.
- [ ] **Step 3:** Run `npm run build && npm test`. Expected: every check `ok`, exit 0 (about 4 minutes).
- [ ] **Step 4:** Run `zsh private/personal-scan.sh`. Expected: nothing found.
- [ ] **Step 5:** Commit `docs: Proxmox settings and 0.19.0`.
- [ ] **Step 6:** One review of the whole branch, then report to the owner. Stop. Pushing, the pull request, the merge and the release each follow the oriel-release skill, only after the owner's yes.

## Not provable before release

The checks use a fake Home Assistant. A real install, a real restart, and how each integration reports a refused restart need the live system, and the owner's yes each time.
