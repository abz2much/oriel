# Changelog

All notable changes are listed here. Versions follow [semantic versioning](https://semver.org/).

## [0.19.1] - 2026-12-23

### Fixed
- **System: the right column always fits.** With five low batteries, the Debug card or larger text could run past the bottom of the screen. When room is short, the buttons now get slimmer, then lose their small lines, then Watching folds, then the batteries do. Buttons stay at least 44 px tall.
- **System: every low battery can be seen.** With more than five, "+N more" opens the full list. Before, the rest were left out without a word.
- **Home: today's date shows once.** The header has it, so the line above the greeting and the date on Coming up are gone. Both come back when `general.clock` is off.

## [0.19.0] - 2026-12-23

### Added
- **System: an optional Proxmox card.** It shows how many updates your Proxmox host has and whether it needs a restart, with buttons to install and restart that always ask first. Off by default (`system.proxmox`). It works with Proxmox Extended Sensors and Home Assistant's own Proxmox VE integration, and Auto-detect finds both. Install runs a script you choose, because neither integration can install host updates.
- **A Proxmox notice in the header** while updates or a restart are waiting. Tap it to open System.
- **Energy: a list of every device.** With more than three devices in Home Assistant's Energy settings, Big consumers has an All button that opens them all, most used today first, with what each is using now.
- **System: things to watch.** Choose sensors such as softener salt or boiler pressure, with an optional lower or upper limit (`system.watch`). One past its limit turns amber and joins the headline.

### Changed
- **The time and date are easier to find.** They now come first in the header on every page, much larger. They replace the small clock chip, and `general.clock` still turns them off.
- **On a phone, the weather shortens to the icon and temperature** when its label does not fit beside the time.

### Fixed
- **Energy: the heat pump's month total shows.** `energy.consumers.heat_pump.month` could be set but was never shown. It is now in the list of every device.
- **Energy: sensors in MWh are read correctly.** They used to show 1,000 times too low.
- **Nova suggestions on Nova 10.** Nova 10 removed the action behind Yes, so the button failed. It now reads Review and opens Nova's Needs you page. Older versions of Nova keep Yes.
- **System: messages show on phones.** The short message after an action, such as "Nova is napping", was never shown in the phone layout.

## [0.18.0] - 2026-12-22

### Added
- **Living room: a picture for each app.** A new `picture` setting shows an app's own logo on its tile, in Now playing and in the player pop-up. Upload an image in the editor, or give a path, a URL or a media ID. Without one, or if it fails to load, the tile looks as before. Oriel comes with no logos.

### Changed
- **Living room: the open app's tile says Playing or Paused only when the media player reports it for that app.** Otherwise it says Open. It used to say Playing for any open app.

### Fixed
- **Living room: a paused title left over from another app is ignored.** Some streamers keep an old paused song for days, and Oriel showed it under the name of the app that was open.

## [0.17.0] - 2026-12-20

### Added
- **More floors.** The house on Home draws up to five floors, listed from the bottom up. The floors sit closer together as more are added, so the drawing still fits.
- **Basement.** Tick "Below ground" on the first floor in the list to make it a basement, drawn below the ground floor. A house with a basement is drawn without its garden and driveway. Room labels on the basement sit on its floor.
- **Show basement** (`house.show_basement`, default on) hides the basement from the drawing only; Climate still lists its rooms. The switch shows in the editor only when there is a basement.
- Openings take a floor from -1 (basement) to 4.

### Fixed
- **Editor: switches that default on show as on** (roof, show basement, clock, calendar and others) when they have never been saved. The default is not written into the config.
- **Editor: plan sizes have no top limit.** Room sizes, opening positions and the kit position accept any units, as the drawing always did.
- **Editor: a floor with no rooms** now says it is not drawn until a room is added.

## [0.16.0] - 2026-12-20

### Added
- **Live camera video: choose the card.** A new `live_card` setting (General, each camera pop-up and each Security camera) sets which card plays live video, for example a camera integration's own card. Oriel always fills in the camera. Left empty, nothing changes: WebRTC Camera if installed, otherwise the picture-entity card.
- **WebRTC starts muted.** The automatic WebRTC Camera card now starts with the sound off.
- **Any shape of video.** A chosen card keeps its own shape instead of a 16:9 box; a card taller than the space is narrowed, never cropped.
- **Pop-up close rule.** A chosen card's pop-up closes when its flag turns off, or sooner on Dismiss.
- **Security live view with a chosen card.** The card runs its own controls and timer; Oriel's Stop moves to the top right.
- A custom card that is not loaded within 5 seconds shows "Live view unavailable" instead of an empty box.

## [0.15.2] - 2026-12-12

### Fixed
- **Nova: New chat waits for Nova.** Send and New chat stay off until Nova has cleared the conversation, so a message typed meanwhile is no longer lost.
- **Nova: open sheets keep up.** The reminders list and the briefing update while open; the briefing sheet closes if the briefing goes.
- **Nova: keyboard and screen readers.** The sheet takes focus on Close, is announced by its title and gives focus back to the button that opened it. The briefing row is a button only when there is a briefing.
- `dev/nova.mjs` checks that a long briefing scrolls with a finger on a phone.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): with no briefing, the briefing row is no longer a button, so the layout check no longer measures it. Nothing moved.

## [0.15.1] - 2026-12-12

### Fixed
- **System: two watched things now sit above the drawing.** With exactly two (say Zigbee and Z-Wave), they stood level with the ring and their lines ran flat behind it. They now take the top-left and top-right places, as the top pair does with three.

## [0.15.0] - 2026-12-12

### Changed
- **Nova: a new layout for talking and suggestions.** The conversation fills the left, with the Nova orb, "Ask me anything" and a large mic button until you start. Suggestions sit top right with a count. The next reminder and the latest briefing are two rows; tap the briefing to read it all. Nap, Shush and Lockdown are one row of buttons: Nap and Shush ask how long, Shush becomes Unshush while Nova is quiet. Nova's status shows once, next to its name.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): the Nova page changed, on purpose.
- `npm test` checks the Nova page (`dev/nova.mjs`).

### Removed
- **Nova: the reminder form.** Ask Nova to remind you instead. Oriel no longer calls `nova.add_reminder`.

### Fixed
- **Nova: the mic button's label** for screen readers read "undefined"; it now says "Talk to Nova".

## [0.14.0] - 2026-12-11

A new System page, built to check everything is OK at a glance.

### Changed
- **System: a new layout, built to check at a glance.** A headline says "All good" or how many things need you, and lists them: updates, stale backups, a connection down or not reporting, the host running high, low batteries, Nova offline. In the middle, a drawing of your server on a ring with lines to each connection, the backups and Nova, green when OK and amber with a cross when not; the lines flow gently and stay still with reduced motion. Tap a thing to open it; Nova opens the Nova page.
- **System: Nova's details moved to the Nova page**, low batteries to the Tablet card, and the unavailable count to the Home Assistant card, in grey.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): the System page changed, on purpose.
- `npm test` checks the System page's logic (`dev/system-data.mjs`) and the page as drawn (`dev/system.mjs`).

### Added
- **Connections: `kind`** chooses how a connection is drawn (Zigbee or Z-Wave stick, remote access cloud, or a hub). `auto`, the default, guesses from the entity ID.
- **Connections: auto-detect** in the editor offers the Zigbee2MQTT bridge, a Z-Wave controller's status and Home Assistant Cloud remote access.

## [0.13.0] - 2026-12-11

A new Household page, and the Living room fills wide tablets.

### Changed
- **Household: a new layout, today first.** A Today card with the date, a countdown to the next event ("Football practice in 2 h 15 min") and today's events as a timeline with a "now" line. Under it, your bins drawn as wheelie bins in their colours; the next one out is lifted with a bell, and a banner says "Black bin out tonight". In the middle, Coming up for the next seven days. On the right, the shopping list, then To do and Nova's reminders as two tabs when you have both. The page fits a 1280 × 800 tablet; on a phone it is one column.
- **Household: calendar colours.** Each event has its calendar's colour (the same as Coming up on Home), with a key on the Today card.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): the Household and Living room pages changed, on purpose.
- `npm test` checks the Household page's logic (`dev/family-data.mjs`) and the page as drawn (`dev/family.mjs`), and Household's text at five tablet sizes.

### Fixed
- **Household: finished events** no longer show as still to come. Today keeps them, faded, before the "now" line.
- **Household: calendar names** show under each event, not only on hover (which a tablet cannot do).
- **Household: one calendar failing** now says which one, while the others still show. Before, the page said nothing unless all of them failed.
- **Living room: wide screens.** On screens wider than 1280 × 800 (most 16:10 tablets once Home Assistant's header shows), the cards now fill the page: the room band reaches the right edge and Watch takes the spare width beside Control.
- **Living room: no empty space in the cards.** At every size, the app tiles grow (up to 136 px tall) to fill Watch down to the TV inputs, and the remote buttons grow (the arrows from 64 to 72 px, the side buttons up to 72 px) to fill Control down to the speaker. The phone layout keeps its sizes.
- **Living room and Vacuum: pop-ups on wide screens** now dim the whole screen and sit in the middle. They covered only the left 1280 px.

## [0.12.0] - 2026-12-09

A new Living room layout, and Security fixes.

### Changed
- **Living room: a new layout.** A room band across the top (the drawing, status chips, scenes and one row of lights), then Watch (now playing, apps, TV inputs and Movie Mode) and Control (the remote and the speaker). The page fits a 1280 × 800 tablet without scrolling; with many apps, the apps area scrolls.
- **Living room: apps** show a badge in the app's colour with its first letter (or its own icon). The running app glows and says Playing, and a small equaliser moves while something plays (still with reduced motion).
- **Living room: pop-ups.** Doors and windows, blinds and light tuning open from the band. Now playing opens a player with the title, artist, picture and progress when the device reports them, play and pause, skip, volume, the streamer switch, Remote, Movie Mode and TV power. On a phone each is a sheet.
- **Living room: the player opens by itself** when playback starts while the page is showing: once per playback, never on arrival and never over another pop-up or the idle clock.
- **Living room: Movie Mode** is one button: it starts when off and ends when on.

### Fixed
- **Living room: scenes** without a helper remember being on after a reload, and turn off when one of their lights is changed by hand.
- **Living room: open doors and windows** are amber, as on Security.
- **Living room: Mute** says Muted or On.
- **Phone: sheets.** A tap on a sheet's × closes it (the swipe area took the tap).
- **Security: batteries.** "and N more" now also counts the rows hidden so the card fits.
- **Security: the timeline.** Dots close together on the screen now merge into one dot with a count, so they never overlap. A merged dot sits at its first event.
- **Security: status card.** Linked panel chips shorten with "…" so "Last alarm" always shows in full.

## [0.11.0] - 2026-12-09

A new Climate page built around round thermostat dials, and a camera-first Security page.

### Added
- **Climate: thermostat dials.** One round dial per thermostat (up to 4), with the target, the current temperature and the status. Drag the knob or tap − and +; one call is sent when you let go. The dial works with the arrow keys and screen readers as a slider.
- **Climate: the last 12 hours under each dial**, with the outside temperature in grey and shading where the heating was on.
- **Climate: next scheduled change.** New optional `next_time` (a timestamp sensor or a Schedule helper) and `next_temperature` on each thermostat. The heating card shows the soonest change, hidden when it would not change the target.
- **Climate: rooms** show humidity (new optional `humidity` on `climate.rooms` and on the house plan rooms), a trend arrow for the last hour, Coldest and Warmest tags and the average.
- **Climate: window alert** when a window in `general.windows` is open while the heating is on.
- **Climate: `dial_min` and `dial_max`** set the dial's range (default 12 to 28).
- **Security: a camera-first page.** The latest camera large with the others underneath, a status card with a pulsing shield and Change mode (opens the alarm's own dialog), doors and windows as room tiles merged with presence, battery bars, and a 24-hour event strip shaded where the alarm was on.
- **Editor:** the new keys, and auto-detect suggests next-change sensors from the thermostat's own device and pairs a room's humidity sensor by device or area.

### Changed
- **Climate: the weather is a band across the top**: now, the next 12 hours on a true scale with rain chance, and 5 days as a list. New built-in weather icons.
- **Climate: heating status** comes only from the thermostat's `hvac_action`, so a room just under its target shows Idle when the thermostat is idle.
- **Climate: the last-12-hours graph card and the room bars are gone**; their information is under each dial and in the room rows.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): the Climate page changed, on purpose.
- **Security: `events_hours` now defaults to 24** (was 12). `event_rows` is no longer used and left the editor.
- **Security: the Presence, Cameras, Recent events and Health cards are gone**; the tiles, the strip and the batteries card replace them.
- `npm test` checks the Security page's logic (`dev/security-data.mjs`) and the page as drawn (`dev/security.mjs`).
- `npm test` checks the Climate page's logic (`dev/climate-data.mjs`) and the page as drawn (`dev/climate.mjs`).

## [0.10.0] - 2026-12-08

A new Vacuum page built around a drawing of the robot on its base station, and fixes for text that overlapped on real tablets.

### Added
- **Vacuum: a new page.** The robot on its base station, drawn, with a label for each station part (clean and dirty water, dust bag, detergent, mop pad). On the left: its state, battery, last clean, the next scheduled run, the three parts that need care soonest and when the base station was last cleaned. Other vacuums get a small card on the right.
- **Vacuum: clean the rooms you pick.** With `integration: dreame` and a map camera, tap rooms, choose **Sweep** or **Sweep + mop**, then Clean. The numbers on the buttons follow the robot's own room order. The mode is set first, then the rooms are sent. Starting always asks first, and a failed call says so.
- **Vacuum: while it cleans.** "Out cleaning" on the ramp, and next to the station the room it is in, *Room 1 of 2* and the next room (for runs started from Oriel), and the progress. Drying, washing and emptying after a run show on the drawing, with the time left when `drying_left` is set.
- **Vacuum: the drawing follows the theme.** A white station on light themes, a graphite one tinted by the theme on dark themes.
- **Editor:** each station entry has a **Part** (`part`: `clean_water`, `dirty_water`, `dust_bag`, `detergent`, `mop_pad` or `other`; empty means it is worked out from the entity ID), and each vacuum has `drying_left` and `drying_progress`.

### Changed
- **Oriel keeps its own line spacing.** Home Assistant sets a line spacing of 1.6 on the page around the card, and Oriel used to inherit it, so text took more room on a real tablet than in the checks and could overlap. Text on every page now sits a little tighter.
- **Energy: the Today tiles** are a little tighter inside, so they fit their row with larger system text.
- **Energy: the Battery card** leaves out its least important rows (Warranty cycles, then Discharged today, then Charged today) when they do not fit, rather than cutting them off.
- **Rail labels** never split a word across two lines; a word too wide for the rail gets slightly smaller text.
- **Vacuum: `schedule[].detail` and `station_status` are no longer shown.** Configs that have them still load.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds this bundle): the Vacuum page and the Energy Today tiles moved, on purpose.
- `npm test` checks the Vacuum page's logic (`dev/vacuum-data.mjs`) and the page as drawn (`dev/vacuum.mjs`), and Oriel inside a page with Home Assistant's line spacing.

## [0.9.0] - 2026-12-08

A new Energy page: the house in the middle, a ring around it showing where its power comes from, and detailed drawings for the solar array, the grid meter and the battery. And a new house drawing on Home.

### Added
- **Energy: the house ring.** A drawn house on a disc, with a ring split by where the house's power comes from right now (solar, battery, grid), and a line above it with each share and the house's power.
- **Energy: source cards with drawings.** Solar (a ground-mounted array that dims when there is no sun), Grid (a meter cabinet) and Battery (a battery unit whose window fills with the charge). Moving dotted lines run between each card and the house, in the direction the power flows, with its kW on each line.
- **Energy: spare solar banner.** When solar goes out to the grid, a banner says how much.
- **Big consumers from Home Assistant's Energy settings.** The card now ranks the devices listed in Settings › Dashboards › Energy by what they used today, and shows the top three with their power now. A device that sits inside another one, and a home battery, are left out. With no devices listed there, it shows the heat pump and appliances set in Oriel, as before.
- **Home: a new house drawing.** The house is drawn from your plan as a cut-away: floors pulled apart, walls with automatic doors and windows, furniture by room type (new `type` on each room), the roof lifted above with its solar panels, and the inverter and batteries on an outside wall, filling with their charge. New optional settings: `view`, `walls` (party walls), `openings`, `plot` (back and front garden, driveway), `kit` and `solar_panels: back | front | none`. All in the editor.
- **Battery: charged and discharged today.** The battery card shows *Charged today* (the existing `energy.today.battery_charged`) and *Discharged today* (new, optional: `energy.today.battery_discharged`).

### Changed
- The Today tiles are one row across the page; *Price now* is a tile, and the standing charge sits next to Net cost. Battery charged today moves from the tiles to the battery card.
- The forecast, house use and Big consumers cards are shorter and sit side by side.
- **Home: power leaves the house drawing.** The grid pole, cables, moving dots and kW tags are gone from Home; the Energy page shows the flow. Rooms glow while someone is there, and a room's label (name and temperature, above its back wall) shows only then, on rooms with a presence sensor. Older house configs still draw.
- **Home: `house.scale` is gone.** The new drawing always fits the card. A config that still has it loads with no error, so nothing needs changing.
- The panel colours per PV string are gone from the drawing; the strings' power is still shown on the Solar card.
- **Tablet baseline replaced** (`dev/baseline/oriel-0.6.4.js` now holds the 0.9.0 bundle): only the Energy page moved, on purpose.
- `npm test` checks the Energy page's maths (`dev/energy-data.mjs`) and the page as drawn (`dev/energy.mjs`).

## [0.8.0] - 2026-12-08

The scene page style is retired. Oriel now has one tablet layout, the classic one, so every fix and every new page only has to be built and checked once.

### Removed
- **Scene page style.** Scene page style removed; scene users now get classic. The `general.page_style` setting and its editor field are gone. A config that still has `page_style: scene` (or any other value) loads the classic pages with no error, so nothing needs changing, though you can delete the line.

### Changed
- `npm test` checks that an old `page_style: scene` config loads the classic pages at tablet and phone size with no errors (`dev/no-scene.mjs`), in place of the scene checks.

## [0.7.7] - 2026-12-07

### Fixed
- **Scene style drawings:** a label with a long state no longer runs off the right edge of the screen. When there is no room on the right of the thing it describes, it sits on the left instead. Seen with a robot vacuum's "Charging completed" and Climate's "Outside · Partly cloudy".

### Added
- `dev/ux.mjs` checks every drawing label on the six scene pages stays inside the screen, at two tablet sizes, with a long vacuum state.

## [0.7.6] - 2026-12-07

A usability pass: readable text in the scene style, larger tap areas, clearer labels and a few layout fixes.

### Fixed
- **Scene style: white text on near-white tiles.** On Home, Living room and Nova the tiles kept their classic glass fill, so in the scene look much of their text was white on almost white (the light presets were about 1.4:1). Their tiles now use the scene's warm brown glass; the Living room hero chips are darker; the energy chart hours and the scene's red are slightly brighter.
- **Scene Energy:** the Solar label no longer slides under the Nova pill.
- **Scene Vacuum:** a second vacuum's state is no longer cut off, and a long name takes two lines instead of being cut; a schedule line no longer shows its time twice.
- **Home, every theme:** the Dinner ready subtitle and the Coming up day and time now read on the real tile (the Coming up glass is a little firmer, since it sits where the page is darkest).
- **Living room, every theme:** the hero's presence, temperature and humidity chips sit on firmer glass, so they read over the dark room picture (in seven dark themes the temperature and humidity were about 3:1). The Apps hint is a little darker.
- **Home heating + and −:** 40 px buttons with a full 44 px tap area (they were 34 px, and the rows were too close for the usual invisible tap area).
- **Nova:** the Suggestions card shows how many are waiting, not only the ten Nova lists.

### Changed
- **Climate:** each hour of the forecast shows its temperature, and its chance of rain when there is one. Before, they were only in a tooltip, which a tablet cannot show.
- **Energy:** the forecast legend explains the pale part of Today's bar ("Made so far"). Grid import is plain text, not the alert colour; red stays for problems.
- **Living room:** the close-all app tile is neutral and says "Close all" when it has no name. Each app keeps its own glow colour. The example config names it "Close all".
- **Phone Home:** the room controls come first, then quick actions, Coming up, energy, the house drawing and Today.
- **Household:** bins are shown soonest first, in both the classic card and the scene panel.
- **Security and System:** battery levels say "battery" ("22% battery").
- **Pictures:** the README, the docs and the theme thumbnails show the new look.
- **Shopping pop-up:** on a touch screen it no longer puts the cursor in the text field, so the keyboard does not open every time the list is read.

### Added
- **First run:** with nothing set, Home shows a short "Set up Oriel" card with a link to the README quick start. It goes away as soon as anything is set.
- `dev/ux.mjs` (part of `npm test`): measures text against the real pixels behind it in the scene style, and on Home and Living room in every theme, taps around each small control to check its 44 × 44 area, and checks the items above.
- The tablet layout baseline (`dev/baseline/oriel-0.6.4.js`) is replaced with this bundle: the Kitchen card's heating rows are 4 px taller, the Climate forecast is taller to fit its figures, the Energy legend moves up 4 px and the bins are reordered.

## [0.7.5] - 2026-11-17

No changes to the card itself.

### Changed
- README: the eight page pictures now each show a different colour theme (Midnight Signal, Ember, Deep Teal, Berry Sky, Slate Harbour, Pine Mist, Plum Dusk and Quantum Ice), with the page and theme named under each one. The picture at the top stays in Classic, the default.
- `dev/shots.mjs` takes `THEME=<theme id>` to render every page in one theme.

## [0.7.4] - 2026-11-17

No changes to the card itself.

### Changed
- Oriel is now in the HACS default list. The README's install steps start with searching HACS for Oriel; adding it as a custom repository is kept as a fallback.

## [0.7.3] - 2026-11-13

No changes to the card itself.

### Added
- A Buy Me a Coffee link in the README and a Sponsor button on GitHub (`.github/FUNDING.yml`).
- HACS validation (`.github/workflows/validate.yml`) on every push, pull request and weekly, as HACS requires for its default list.

### Changed
- The README is shorter and reordered (what Oriel is, install, quick start, pages, looks, support). The full option reference, feature details and development notes moved to `docs/configuration.md`, `docs/features.md` and `docs/development.md`. It also corrects two things that were out of date: there are thirteen themes, and the scene style's cards fit without scrolling.
- `LICENSE` is the plain MIT text again so GitHub and HACS recognise it; the note about the bundled Outfit font stays in the README's Licence section and `src/fonts/OFL.txt`.

## [0.7.2] - 2026-11-13

### Fixed
- **Vacuum (scene style): room cleaning was unreachable.** A **Clean a room** card now lists the rooms from the map and opens the map card with its room buttons, for Dreame vacuums with a map camera.
- **Home, Living room and Nova kept the theme's colours** while the scene style was on. The scene look now covers every page; their layouts are unchanged.
- Home in the scene look: the room names on the glass house are dark pills (they were white text on white), and the Boost heating button is dark so its text reads.

### Tests
- `dev/scene.mjs`: the scene look is on for Home, Living room and Energy with the scene style and off with classic; a Dreame vacuum with a room map gets a Clean a room card that opens the map with all its room buttons.

## [0.7.1] - 2026-11-11

### Changed
- **The scene style now matches the approved mockups.** On Energy, Climate, Household, Security, Vacuum and System:
  - **Compact cards** replace the full cards in the bottom row, sized to fit without sideways scrolling. Tapping one opens the page's full card in a pop-up, with every control and confirm step; × , a tap outside or Escape closes it. The full cards stay in place, hidden, so their code is unchanged.
  - **The line above the title and status chips** come from your entities (Energy: live time and price; Climate: the weather; Household: today's events; Security: read-only and the last event; Vacuum: the last clean; System: the version and uptime).
  - **Live labels on the drawings** (solar, house, battery, grid; thermostat, outside, heating; calendar, list, bins; front door, open door or window, camera motion, alarm; vacuum and dock; Home Assistant, connections, backups). A label whose entity is not set is left out.
  - **The scene look** (warm dusk light, frosted glass, white text) is part of the style and no longer depends on the theme. Home, Living room and Nova keep your theme.
- Climate's compact − and + call the same code as the full card.

### Tests
- `dev/scene.mjs` now checks the line, chips, labels and compact cards on every scene page, no sideways scrolling with the full test config, the full cards hidden and not tappable, every compact card opening its full card in a pop-up inside the screen and closing again, and the compact + making one `climate.set_temperature` call.

## [0.7.0] - 2026-11-11

### Added
- **Scene style** (`general.page_style: scene`, tablet only, off by default). Energy, Climate, Household, Security, Vacuum and System get a big title with today's date, a drawing of what the page is about, and their cards in one row along the bottom that scrolls sideways. The cards are the classic ones, moved, not rebuilt: same controls, pop-ups and confirm steps. Home, Living room and Nova keep their layouts; the phone layout ignores the style and gets every card back where it was. The drawings are in `src/scenes/art.js`, decorative only (they read no state).
- **Dusk theme** (`dusk`): warm umber with a candlelight accent, built by the same rules as the other dark themes and checked by the contrast test.
- Editor: **General › Page style on the tablet**.

### Changed
- **The Family page is called Household** on screen (rail, tab, title, editor section). The config key stays `family`, so existing configs keep working.

### Tests
- New `dev/scene.mjs` (part of `npm test`): with the scene style each scene page has a title, a drawing and all its cards in one row, inside the canvas, below the title, none overlapping; Home and Living room keep their layouts; no page errors or service calls; switching back to classic puts every card back; the phone ignores the style; a card that turns from tablet to phone and back puts the cards back on the phone and into the row again on the tablet.
- The editor test counts themes from `src/theme/themes.js` instead of a fixed 12, and looks for the Household section.
- The classic tablet layout still matches the 0.6.4 baseline (unchanged on purpose).

## [0.6.4] - 2026-11-07

### Added
- **Full screen button** at the right of the header (tablet layout only). A tap hides Home Assistant's header and sidebar and asks the browser for full screen (its bars and the system bars, where the app allows it); another tap brings everything back. No add-on is needed.
  - The choice is kept on each device, so after a reload the header and sidebar stay hidden until the button is tapped. The browser's own full screen needs a tap, so its bars come back after a reload.
  - Oriel adds one small style to Home Assistant's page, with the rules the kiosk-mode project uses, and removes it when the button is tapped off, in the phone layout, in the card editor's preview, and when you leave the dashboard.
  - A browser that refuses full screen, or has none, still gets the header and sidebar hidden, with no error.

### Removed
- **System: "Show header and sidebar"**, and the `general.kiosk_path` option that only it used. The full screen button replaces it. With the kiosk-mode add-on, `?disable_km` on the dashboard URL still gets you out.

### Changed
- **Tablet baseline replaced on purpose** (now `dev/baseline/oriel-0.6.4.js`): the header's round buttons and the Nova pill move 54 px left for the new button, and System's Tablet card is one button shorter (its Debug card grows to fill the column). Nothing else moves.

### Tests
- New `dev/fullscreen.mjs` (part of `npm test`), in a fake Home Assistant page with the real nesting: the button hides and shows the header, sidebar and drawer shell; the choice is stored per device and survives a reload without asking the browser for full screen; a refusing or missing browser full screen gives no error; no button and nothing hidden in the phone layout or the card editor's preview; turning between layouts follows the choice; the card leaving the page puts everything back; outside Home Assistant a tap does not throw; System has no kiosk button.
- `dev/phone.mjs`: the 44 px check on header buttons measures only the buttons that show.

## [0.6.3] - 2026-11-07

### Fixed
- **Energy: Big consumers covered the bottom of the Today card** when the tablet shows larger text (Android text scaling, a minimum font size). Since 0.6.1 the Today tiles grow to fit larger text, but Big consumers stayed at a fixed place below, so with six tiles and a standing charge the last row slid under it.
  - The Today tiles no longer keep an empty second line. Rows are 82 px (were 84 px) and the side padding is 9 px (was 11 px), so the card stays 350 px at normal text.
  - The standing charge moved out of the Net cost tile to a line under the tiles: “Net cost includes €0.97 standing charge”. It shows only with a standing charge and the Net cost tile, and wraps when the text is larger.
  - A tile label with no room ends in “…”. “Battery charged” is now “Charged”, so it fits.
  - If Today still grows, Big consumers moves down under it (never higher than before) and keeps its bottom edge. Appliance rows that do not fit are left out instead of spilling past the card. This also fixes three or more appliances spilling past the card at normal text. The phone layout is unchanged.

### Changed
- **Tablet baseline replaced on purpose** (now `dev/baseline/oriel-0.6.3.js`): only the Today tiles change (2 px shorter, 2 px less side padding). The Today card and Big consumers are where they were at normal text.

### Tests
- `dev/overflow.mjs` now uses all six Today tiles, a standing charge and three appliances. On Energy, at five tablet sizes, at normal and 25% larger text: no two cards overlap, every Big consumers row stays inside its card, the standing charge shows in full, and at normal text every Today label shows in full.

## [0.6.2] - 2026-10-28

- The idle clock no longer shows the small “Empty for N minutes · walk in or tap to go back” line at the bottom. Nothing else on it changes.

## [0.6.1] - 2026-10-28

Fixes after 0.6.0, and two new controls on the System page. Each item is its own commit, so any one can be reverted alone.

### Fixed
- **Phone tab bar looked like a solid cream pill.** To keep labels readable over a black card, 0.6.0 tinted the bar 0.6 to 0.7. The glass now flattens what is under it (contrast and brightness in its backdrop filter) before the tint, so the tint drops to 0.28 to 0.64 (Classic 0.46), the page shows through, and there is a soft sheen along the top. It is still worked out per theme, and `dev/contrast.mjs` models the filter. A new check measures label contrast on the real rendered pixels over a black card and a light card (at least 4.5:1 in five themes). Without `backdrop-filter` support the bar is still the solid bar. The built file, the tokens and the ancestors were checked: nothing was lost in the build.
- **The bubble and the rail chip stand out in every theme.** The bubble has an outline in the theme's accent text colour. In the dark themes the rail chip is the accent fill (it was about 2:1 against the rail). New contrast checks: both must be at least 3:1 as shapes. (These two changes were made after the 0.6.0 pull request was checked, but were not in it.)
- **A square flashed round tabs and rail items when tapped.** It was the browser's default tap highlight. Tabs, rail items and the More tiles now have a transparent tap highlight, no selectable label and no focus box after a pointer tap. Keyboard focus rings stay.
- **Text overflowing its box on the tablet** (Energy: the PV line under the Solar box, "incl. … standing" under Net cost; Vacuum: the settings values; System: the Home Assistant, Host and Tablet cards). These boxes had a fixed height and 3 to 10 px to spare, so any larger text (Android text scaling, a minimum font size) pushed lines past the edge. They now have a minimum height and grow; Net cost can wrap to two lines; System stacks each column by the cards' real heights. Text size adjustment is switched off on the card. These problems were already in 0.5.2 and 0.6.0; none is new in 0.6.0. At normal size the Solar box grows 7.6 px, the Today tiles 2 px, and System's Host card 4 px.

### Added
- **System: the Update chip is a button.** While updates are waiting, the chip next to “n updates waiting” opens Home Assistant's updates page (`/config/updates`) without a page reload. Nothing is installed from the card. It has a 44 px tap area, a pressed state and a label, and works with Enter and Space.
- **System: an Auto rotate switch**, per device (also on the phone). The choice is kept in the browser's local storage, wins over `general.auto_rotate.enabled` on that device, and takes effect at once. Flipping it counts as a touch. If storage is blocked the page uses the config. The config and editor fields stay.

### Changed
- **Tablet baseline replaced on purpose** (now `dev/baseline/oriel-0.6.1.js`): the boxes above grow by a few pixels and the Tablet card on System gains a row. The guard itself is unchanged.

### Tests
- `dev/overflow.mjs` (part of `npm test`): on Energy, Vacuum and System, at 1024×768, 1180×820, 1280×800, 1366×1024 and 1920×1200, at normal text and with every text 25% larger, no text outside its box and nothing clipped; the Update chip and the Auto rotate row are there.
- `dev/nav-motion.mjs`: no tap highlight, no focus box and no pressed box on a tap; label contrast on real pixels over a black and a light card.
- `dev/pages.mjs`: the Update chip is hidden with no updates; with updates a tap pushes `/config/updates` and fires `location-changed` once; Enter and Space work; a state update does not rebuild it.
- `dev/auto-rotate.mjs`: default off; the switch turns it on and off with no reload, counts as a touch, survives a re-render, falls back to the config when storage fails, and a stored choice beats the config both ways.

### Rolling back
In HACS use **Redownload** and pick v0.6.0, or revert the commit for the one item that caused a problem (`git revert <sha>`).

## [0.6.0] - 2026-10-28

The navigation looks and moves differently, on the tablet and on the phone. Auto rotation is new and is off by default.

### Changed
- **Phone tab bar:** a frosted glass pill. A bubble slides to the selected tab, and it takes the theme's accent as a tint at its far corner. The solid white chip on the selected tab is gone. The bar keeps its size and position. Without `backdrop-filter` support it stays the solid bar it was.
- **Glass tint, per theme:** the bar is tinted between 0.60 and 0.74 (Classic 0.64), not the 0.26 of the first mockup. At 0.26 a black card scrolling under the bar left the labels at about 1.3:1. Each theme gets the least tint that keeps the labels at 4.5:1 over the lightest and darkest cards it has; the bubble's accent tint is lowered in themes where the selected label would not read on it.
- **Tablet rail:** dark glass with a chip that slides to the active page, in every theme. Classic holds the approved values; the other themes build the rail from their own dark panel colour, and the chip from their own raised colour, so each keeps its character. The rail keeps its size and position.
- **Page change:** the cards of the new page fade in and rise 16 px, 70 ms apart (the last no later than 500 ms). It runs on a tap, from auto rotation and from anything else that changes the page, never on a state update. The animation ends with no transform left behind.
- **Reduced motion:** with it switched on, the bubble and the chip jump, and the cards just appear.
- **Tablet baseline replaced on purpose:** `dev/baseline/oriel-0.4.0.js` is now `dev/baseline/oriel-0.6.0.js`, because this release deliberately changes how the tablet rail looks. The guard compares the position and size of every block, and it found no difference against 0.4.0 (the rail's colours and motion are not geometry), but from now on it holds the 0.6.0 rail as the reference. The guard itself is unchanged.

### Added
- **Auto rotation** (`general.auto_rotate`, off by default): moves through the pages in rail order every `idle_seconds` (default 60), wraps after the last, and waits `after_touch_seconds` (default 300) after a person changed the page or touched the card. It waits while the idle clock shows, a pop-up, sheet, More menu or dialog is open, a text field has focus, or the tab is hidden. On the phone it steps through the pages under More too. In the editor under General › Auto rotation. See the README.

### Tests
- `dev/nav-motion.mjs` (part of `npm test`): the indicator is non-interactive, hidden from assistive tech and behind the links; it lines up with the active item after a page change, a resize, a layout flip and a rebuild; no transition on first paint; the phone bar with four pages and with more than five; reduced motion; the fade ends clean and does not run on a state update; Nova's own classes are untouched.
- `dev/auto-rotate.mjs` (part of `npm test`, fake clock): off by default; rotates, wraps, waits after a tap, a touch restarts the wait; paused for the idle clock, a pop-up, a focused field and a hidden tab; one timer, cleared on disconnect; a config change applies with no reload.
- `dev/contrast.mjs` (now part of `npm test`, so CI guards the per-theme glass tint): the rail labels, and the phone bar's inactive labels and the selected label on the bubble, over every surface a card can have, in all 12 themes.

### Rolling back
This release is one commit. To go back: in HACS use **Redownload** and pick v0.5.2, or revert the single commit (`git revert <sha>`), which undoes the rail, the bar, the fade, auto rotation and the baseline together. There is no setting to switch the new look off.

## [0.5.2] - 2026-10-27

Phone layout only. The tablet is unchanged.

### Changed
- Nova: the chat card is never taller than 60% of the screen (460 px at most), so it fits short phones.
- Energy: an amount that shows as zero (0.00 kW, 0.0 kWh, £0.00) is drawn in the soft text colour, the same colour as its unit, so it doesn't draw the eye. This covers the live flow values, the Today tiles, the heat pump and the house use total. It passes contrast in all 12 themes.

### Fixed
- Some invisible tap areas reached into the control next to them: Home's heating rows and their − and + buttons, the Security "open" and "Tamper" chips, and Nova's status chip. They no longer overlap. Nothing looks different.

### Tests
- `dev/phone-taps.mjs` (part of `npm test`): on every phone page at 360, 390 and 412 wide, no two tappable controls have overlapping tap areas, counting the invisible area round small controls.
- `dev/phone.mjs`: Nova's chat height at four phone sizes; zero amounts on Energy are dimmed on the phone and unchanged on the tablet.
- `dev/contrast.mjs`: the dimmed zero amounts on every surface they sit on (81 pairs per theme).

## [0.5.1] - 2026-10-27

### Fixed
- Fixed: the sidebar stopped responding while on the Living room page on the tablet.

### Tests
- `dev/rail.mjs` (part of `npm test`): the rail (1280×800) and the phone's tab bar (390×844) must be on top at the centre of every item, on every page and in every state (scrolled, light panel open, an app or streamer chosen, after a page switch), and a tap must switch the page. The full-screen pop-ups must still cover the rail, and scrolling on Living must still work, including under the shortest column.

## [0.5.0] - 2026-10-27

### Added
- Phone layout (portrait), inside the same card with the same config. It turns on by itself when the card is narrower than 700 px (the card's own width, so the editor preview is unaffected) or with `general.layout: phone`; `tablet` forces the tablet layout. Landscape phones wider than 700 px keep the tablet layout.
- Every page has a phone layout: Home (energy, the whole house, Coming up, room panel, Today, quick actions), Living room, Energy, Climate, Family, Security, Vacuum, Nova and System. One column of full-width cards that scrolls, no canvas scaling, safe-area insets respected, text 12 px or more and tap targets 44 px or more.
- Header: the chips scroll sideways in one row; a chip either fits whole in the row or is hidden, never cut off (the weather and clock chips fit whole at 360 wide); the alarm, door and window buttons stay fixed on the right.
- Navigation: a floating tab bar (the first four pages in rail order, then More with the rest, System always reachable). The selected tab is a raised pill with a heavier label and `aria-current`, not colour alone.
- Pop-ups are bottom sheets: shopping list, camera, light tune panel, vacuum settings menu, vacuum and Nova confirm steps, and More. The page behind is locked, the back button or gesture closes the sheet instead of leaving the page, each has a visible close button and closes with a swipe down, and they stay above the on-screen keyboard.
- Confirm steps on the phone: Cancel, then a large (64 px) Confirm button set well apart from it; for the first 0.4 s after a confirm opens, a stray tap cannot press Confirm (Vacuum had this already; Nova has it on the phone now).
- Phone details: the whole Home house with labels sized apart from the drawing (only the labels that fit without overlapping are shown, power first); Energy charts and the Climate graph drawn at the card's real width; Family lists show every item and the page scrolls; the Calendar's "+ N more" expands and collapses; the System page's Tablet card is "This device"; Nova "not detected" stays one centred message.
- `general.layout` in the editor (General), strings, `docs/example.yaml` and the README, which now explains phone mode and the 700 px rule. Five phone pictures in the README.

### Changed
- The idle clock is skipped in the phone layout (one check, `_idlePhone()`).
- Contrast report: 77 checks per theme (the phone tab bar and the More tiles).

### Tests
- `dev/phone.mjs`: layout switching by the card's own width, the tab bar and More, and every page at 390×844, 360×740 and 412×915 (no sideways scrolling, nothing past the edge, text 12 px or more, tap targets 44 px or more including their invisible tap areas), the house labels, the header, Family's full lists and the Calendar's expand, Vacuum's compact card, Nova not detected.
- `dev/phone-sheets.mjs`: every pop-up at 360×740 (fits, controls 44 px or more, page locked, back button, close button, swipe down, the keyboard open, confirm steps).
- `dev/tablet-geometry.mjs` and `dev/baseline/oriel-0.4.0.js`: the 0.4.0 bundle and the current one are rendered in the same run, and the tablet layout must match (2,941 blocks and controls across the pages and pop-ups); new elements must take no room on the tablet.
- Dev tools: `npm run shots:phone`, `dev/layout-shots.mjs`, `dev/tablet-diff.mjs`, `dev/freeze-time.mjs`.

## [0.4.0] - 2026-10-27

### Added
- Idle clock: an optional screen that covers the card when a presence sensor has been off for a while (`general.idle_clock: { presence, minutes }`, default 5 minutes, 1 to 60). It shows a large light time, the date and up to three chips (weather, the next calendar event with its colour bar, and "Bin today" or "Bin tomorrow" with the bin names), plus a small hint line. It goes away when the sensor turns on or on any touch, back to the page that was open, and the waking tap presses nothing underneath. A touch anywhere restarts the count.
- It never goes idle on bad data (`unavailable`, `unknown`, a missing entity), never covers a camera pop-up, the doorbell, or an alarm that is pending or triggered, and does not run in the card editor preview. Off, with no element and no timer, unless `presence` is set.
- Always dark and warm, in every theme (the colours are fixed, in `src/theme/fixed.js`). The content drifts a few pixels in a slow loop each minute, and stays still when reduced motion is requested.
- Editor: General has an Idle clock tab (presence sensor, minutes), with a warning if the sensor does not exist.

### Changed
- The calendar events are now fetched once into one store shared by the Home "Coming up" card and the idle clock (the store exists whenever calendars are set, even with `home.calendar: false`).
- Contrast report: 74 checks per theme (the idle clock's time, date, hint, chip text and calendar bars on its dark page).

### Tests
- `dev/pages.mjs` (fake clock): not shown at 4 min 56 s and shown after 5; content; presence on; a tap (returns to the same page, presses nothing underneath); a touch resets the count; camera pop-up, doorbell, alarm pending and alarm triggered each block and remove it; unavailable, unknown and missing never show it; unset does nothing; editor preview; minutes clamped 1 to 60; reduced motion; dark in a light theme. The editor harness checks the new tab and warning. The "Coming up" check now runs at a fixed time of day.
- `dev/idle-shots.mjs` takes screenshots of the clock.

## [0.3.3] - 2026-10-26

### Changed
- Living room: the streamer tiles (Google TV, Shield, or whatever is in `living.streamers.devices`) moved out of the Lights card into the right column, as a row directly under the TV panel and above Apps. They do the same as before (tap to choose the active remote; "Off", "Active" and the selected tick). One device gives one wide tile, three give three across, none hides the row. A single device now shows its tile too (it used to need two or more).
- Living room lights: when the number of lights is odd, the last tile spans both columns, so five lights fill the grid. Four stay as they were.
- The page still fits without clipping at 1280x800, 1024x768, 1366x1024 and 1920x1080. Text stays at 12 px or more and tap targets at 44 px or more.

### Added
- Any light can be a colour light in the Lights card, for example an HDMI sync box (`light.*` with `colour: true`). It uses the same tile, tune panel (brightness, white, colour) and on/off behaviour as the other colour lights. Effect lists are not shown.

### Tests
- `dev/pages.mjs` checks the streamer row with 0, 1, 2 and 3 devices, the odd-count lights grid, and a sync box light without `render` (off with empty attributes, tune panel, brightness and colour calls, on state).

## [0.3.2] - 2026-10-26

### Added
- Home: a "Coming up" card under the room panel, in place of the Nova card. It shows the next three events from `family.calendars`, soonest first, today's first, with events already finished today left out. Each row has a bar in its calendar's colour, the title (one line, ending in "…" if long), Today / Tomorrow / the weekday, and the time ("All day" for all-day events). With nothing in the next 7 days it says "Nothing coming up" and the date of the next event within 14 days. Tap it to open the Family page. It refreshes every 5 minutes and when the day changes. It is hidden when no calendars are set. Rows are never cut: when the room panel is tall the card shows fewer rows, or hides if not even one fits.
- `home.calendar` (default `true`) switches the card off; it is in the card editor under Home.

### Changed
- Living room: the three columns are now flexible, so every card is as tall as its contents. Nothing runs onto a card's edge any more (the Apps card with 13 buttons, and Doors & windows, did), and the page scrolls if the columns are taller than the screen. Text sizes and tap targets are unchanged.
- Climate: the last-12-hours graph has two solid lines in blue and orange (a pair people with red-green colour blindness can tell apart) instead of green and a dashed red. The circle and square end markers and the legend markers stay. All 12 themes pass contrast.
- The streamer tile on the Living room page now has two states: **Selected** (the remote follows it) and **On** (the device is running). Only an "On" streamer gets the green fill, the toggle and "Active". A selected streamer that is off shows "Off" with a neutral outline and a tick.
- The TV power button follows the TV's real state: any state except off, unavailable or unknown counts as on.

### Tests
- `dev/pages.mjs` now checks the Living room off states (app tiles, streamer tile, TV inputs, Now Playing), a 13-app Living room for clipping, solid graph lines, and the Coming up card (order, finished events, empty states, long titles, a tall room panel, no calendars, Nova on).

### Removed
- The Nova chat box on Home. The Nova page, the header pill and everything else Nova stay. The `nova.home_chat` option is gone (an old value in a config is ignored).

### Fixed
- Living room: Stremio (or any app) and the Shield stayed highlighted when everything was off, because a stale package on the remote and a stale `app_id` or `app_name` on the media player were still being read. An app now counts as running only while its remote or media player is on.
- Living room: the TV input buttons no longer stay highlighted from a stale source while the TV is off.

## [0.3.1] - 2026-10-26

### Changed
- Climate and Family now follow the approved mockups: same column positions and widths, card order, card titles and pills, type sizes (17 px titles, 56 px weather number, 34 px thermostat target), row heights and spacing.
- Family: Shopping list on the left; Calendar with Bins under it in the middle; To-do with Reminders under it on the right. Bins are coloured tiles side by side (they wrap to two rows for four bins). Today's and tomorrow's tile also gets a ring and a bell, and says "Today" or "Tomorrow" instead of a date. The Family rail icon is the mockup's list icon.
- Thermostats show the target large with − and + at its sides, and "action · now 20.5°" under the name. The weather card shows the condition in a pill and one line each for feels like, wind, high, low, rain chance and humidity. Rooms bars run 12 to 24 °C.
- Cards are as tall as their contents, so a card with few rows no longer leaves a large empty glass area.
- A list never shows a half row: rows that do not fit are left out and a "+ N more" line says how many (Shopping, To-do, Calendar, Reminders).
- The To-do card ticks items only (no add box or Clear done), as in the mockup.

### Documentation
- All README pictures are regenerated from the dev harness (the rail now shows Climate and Family), with new Climate and Family pictures, and the gallery is four rows of two.
- README fixes: the manual install `?v=` now matches the version, the contrast note says Classic passes, the editor lists Climate and Family, and the Development section lists the new test configs and page checks.
- README images use absolute `raw.githubusercontent.com` URLs, because HACS strips relative image paths. `npm test` now fails if the README `?v=` is not the current version or a README image is not such a URL to a file that exists.
- New dev config `full-nova` (the full config with Nova on) for the Family and Climate pictures.

### Fixed
- A last row cut off above "Clear done" on a long list.
- Contrast: bin tile text, the hour bars and the chart lines are checked in all 12 themes (64 checks each).

## [0.3.0] - 2026-10-26

### Added
- **Climate page** (thermometer in the rail). Weather card with feels like, wind, humidity, high and low, a 5-day row and a next-12-hours chart, read with `weather.get_forecasts` and hidden row by row when the entity does not support daily or hourly forecasts. Thermostats card with − and + in the thermostat's own step, hvac action and target, and the heating boost. A last-12-hours line graph of each thermostat's current temperature (hourly averages, gaps for unavailable readings, a legend, and a different dash and marker per line so colour is never the only cue). A Rooms card with a bar per room and the coldest and warmest named. New `climate` config section.
- **Family page** (people icon in the rail). Shopping list card (tick, add, “Clear done”, count), a merged calendar for today, tomorrow and this week with all-day events marked, bin collections with the next date and a highlighted “Tomorrow” (the word as well as the colour), an optional second to-do list, and Nova's reminders when Nova is on. New `family` config section.
- Visual editor: Climate and Family sections with entity pickers, warnings for missing or wrong-type entities and Auto-detect that applies only when accepted. Both sections feed the debug panel.
- Dev harness: made-up data for both pages, a `partial` config with a card missing, theme screenshots of both pages, and `dev/pages.mjs` (run by `npm test`), which checks the history request, the forecast calls, the thermostat step, boost, the to-do lists, the calendar requests and Nova gating.

### Changed
- Rail order is now Home, Living room, Energy, Climate, Family, Security, Vacuum, Nova, with System last.
- The shopping pop-up, the Family lists, the heating boost, the thermostat step and the Nova reminder rows now share one implementation each. The Home shopping pop-up and room panel work as before. The heating step now falls back to the thermostat's `target_temp_step` before 0.5 when `step` is not set.
- Contrast checks cover the new text, the add boxes and the chart lines in all 12 themes.

## [0.2.9] - 2026-10-26

### Added
- An amber "Offline · since 10:24" chip appears in the header when the connection to Home Assistant drops, and goes away when it is back. It uses Home Assistant's own connection events.

### Changed
- The side rail shows each page's name under its icon. It is a little wider (72 px); long names wrap onto two lines.
- Vacuum page: with no map panel, the right-hand cards move into the middle column and widen, so the page no longer has an empty middle. The cards stack from the top. The state is no longer repeated as its own subtitle ("Docked / Docked").
- Classic soft text is a touch stronger (78%) so it also passes on the lighter glass the rail uses.

## [0.2.8] - 2026-10-26

### Changed
- Easier to read: no text on the tablet is smaller than 12 px (labels, hints, chart axes, chips and house tags were 10 to 11.5 px). The house energy tags are a little wider to fit.
- Classic now passes every contrast check (it failed 20 of 54). Soft grey text is stronger, accent, good, warning and bad text is darker, toggles and green dots are a darker olive, and state words are slightly darker. The other themes are unchanged.
- Alerts no longer rely on red alone: the header alarm, door and window buttons show a "!" badge when they alert, and open doors and windows on the Security page say "open".

## [0.2.7] - 2026-10-26

### Changed
- Easier to tap: small controls get an invisible tap area of at least 44×44 px, without changing how they look. This covers the rail, header chips, heating rows and −/+ buttons, light presets and colours, HDMI buttons, room pills on the house, energy tags and more.
- The Nova chat box, send and mic buttons, and the Nova page reminder boxes are 44 px tall.
- Security lists (doors and windows, presence, device health) spread out to fill their card, up to 44 px a row. With many rows they keep today's spacing.
- A little more space between the heating − and + buttons.
- Battery and progress bars animate smoothly with a transform instead of their width.

### Fixed
- A negative cost (money earned) now shows in green, not red, on the Energy page and in Home "Today" tiles.
- The shopping list and Nova text boxes show the focus ring again.

## [0.2.6] - 2026-10-26

### Changed
- The side rail is centred vertically in the space below the header and stays centred as pages are added. Settings is still last. If there are more pages than fit, the rail starts at the usual top and the page icons scroll inside it.

## [0.2.5] - 2026-10-26

### Changed
- The side rail is only as tall as its icons, instead of a fixed 620 px with an empty middle. The System icon comes straight after the other pages, with a small extra gap. If there are ever more pages than fit, the page icons scroll inside the rail and System stays visible.

### Added
- Window button in the header, after the door button. Set `general.windows` to a list of window sensors. The button turns red when any of them is open, and a tap opens the first open window (or the first in the list). It is hidden when the list is empty. The editor has a "Window sensors" field in General, and auto-detect can suggest window and opening sensors.

## [0.2.4] - 2026-10-26

### Fixed
- Living Room card: the 3D room no longer runs into the bottom chips or the presence chip. It is a little smaller and sits further up and to the left. The title is slightly smaller so a longer name such as "Living Room" clears the back wall.

### Changed
- Presence wording reads "Someone is here" instead of "Someone here", on the Living Room card and the Security page.

## [0.2.3] - 2026-10-26

### Added
- Pine Mist (`pine-mist`), a light theme: pale mint with a deep pine accent. Its page is shaded a little deeper than the other light themes so the white lines on cards and the house stand out more, as far as the contrast checks allow. Twelve themes in total.

## [0.2.2] - 2026-10-26

### Changed
- Slate Harbour (`slate-harbour`) replaces Blueberry Cream, for the same reason Cocoa Bark replaced Hearth: Blueberry Cream's mid-tone blue base made card edges and the house's wall lines hard to see. Slate Harbour is a charcoal blue-grey with a soft slate accent. A config that still says `theme: blueberry-cream` shows Classic, and the editor warns.

## [0.2.1] - 2026-10-26

### Changed
- Cocoa Bark (`cocoa-bark`) replaces Hearth. Hearth's mid-tone base forced its glass so close to the background that card edges and the house's wall lines were hard to see. Cocoa Bark is a deeper brown with a soft tan accent, and its edges stand out. A config that still says `theme: hearth` shows Classic, and the editor warns.

## [0.2.0] - 2026-10-26

### Added
- Eleven colour themes, set with `general.theme`: Classic (the default, unchanged), Midnight Signal, Plum Dusk, Hearth, Forest Mint, Deep Teal, Blueberry Cream, Violet Mist, Berry Sky, Quantum Ice and Ember.
- `general.accent` to use your own accent colour with any theme. The accent family (fills, toggles, accent text and the text on them) is rebuilt from it so it stays readable.
- Theme picker with colour previews and an accent colour in the editor's General section.
- Editor warnings for an unknown theme id or an accent that is not a hex colour. The tablet falls back to Classic, or to the theme's own accent, and never shows an error.
- Contrast check for every theme (4.5:1 body text, 3:1 large text and icons) and theme screenshots in the dev harness.

### Changed
- Every colour is now a CSS variable (`--oriel-*`) set by the theme; colours that carry meaning (alarm and vacuum states, energy sources, light swatches, camera overlays) and the Living room illustration stay fixed. Classic renders pixel for pixel as in 0.1.0.
- `dist/oriel.js` grows by about 30 KB (452,569 to 482,146 bytes).

## [0.1.0] - 2026-10-25

First public version.

### Added
- One card, `custom:oriel-shell`, with seven pages: Home, Living room, Energy, Security, Vacuum, Nova and System.
- Visual editor with sections, add/remove/reorder lists, live warnings for missing or wrong-type entities, and Auto-detect suggestions that apply only when accepted.
- Every page and section is optional; a page with nothing set stays out of the side rail.
- The house on Home is drawn from a floor plan in the config, with a plain outline when there is none.
- Nova support, off by default, with a "Nova not detected" state.
- Debug panel on the System page listing configured entities that are missing or unavailable.
- Outfit font bundled in the file; no remote requests.
- Dev harness with mock states (`npm test`).
