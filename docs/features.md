# Features in detail

This page covers how each part of Oriel behaves. For the list of options, see [Configuration](configuration.md).

- [Climate dials](#climate-dials)
- [Security](#security)
- [System](#system)
- [Nova](#nova)
- [Themes](#themes)
- [Idle clock](#idle-clock)
- [Auto rotation](#auto-rotation)
- [Phone layout](#phone-layout)
- [Wall tablet setup](#wall-tablet-setup)
- [Troubleshooting](#troubleshooting)
- [Accessibility](#accessibility)

## Climate dials

The Climate page puts the heating in the middle: one round dial per thermostat, with the weather across the top and the rooms on the right.

- **The ring** runs from 12° to 28° (change it with `dial_min` and `dial_max`). The coloured arc runs up to the current temperature, a small dot marks it, and the large knob is the target. While a thermostat heats, its arc is orange with a soft glow and the gap up to the target is dotted.
- **Change the target** by dragging the knob, or tapping − and +. One call is sent when you let go. The dial keeps the new value while Home Assistant catches up.
- **The status** is what the thermostat reports (`hvac_action`). A room a little under its target can say Idle: thermostats switch on only once the room drops past their margin.
- **Next change.** With `next_time` (and optionally `next_temperature`) set, the card's bottom line shows the next scheduled change, such as "Next: 21° at 03:00".
- **Window alert.** An open window while the heating is on shows at the top of the Rooms card, with how long it has been open.
- On a phone, the page is one column: the weather (now, 5 days, the next 12 hours), one large dial per row, then the rooms.

## Security

The Security page puts the cameras first, with the house status on the right. It is read-only: it never arms, disarms or unlocks anything.

- **The featured camera** is the one whose person sensor changed most recently in the last day, else the one with the newest motion. Tap a small camera to show it large for two minutes. While live video plays, the large camera does not switch on its own.
- **The status card** shows the alarm state with a shield (its rings pulse gently, and stay still with reduced motion), what is open, whether the last change was automatic, and three numbers: doors and windows closed, rooms in use and low batteries. **Change mode** opens the alarm's own dialog, which asks for the code.
- **Doors and windows** are tiles, one per area, with an icon per sensor. A presence room with the same name shares the tile and shows a green dot when someone is there. Open things are amber on every theme.
- **The 24-hour strip** shows a dot per event (doors, the doorbell, people seen, alarm changes), shaded where the alarm was on. Close events merge into one dot with a count. Tap a dot to read it underneath; tap that line for the details.
- **Batteries** show the four lowest as bars, the alarm hubs and any sensors not reporting as chips, and a tamper chip.
- On a phone, the page is one column: status, the featured camera, the others two across, the strip, the tiles, then the batteries.

## Live camera video

Oriel shows live video in the camera pop-ups and on the Security page. By default it uses the WebRTC card if it is installed, started muted, otherwise Home Assistant's picture card.

To use another card, set `general.live_card` to its config. Oriel fills in the camera. A pop-up or a Security camera can have its own `live_card`.

```yaml
general:
  live_card:
    type: custom:example-camera-card   # any card that takes `entity`
    # turn off the card's own name or header if it has that option: the pop-up already shows the title
```

- The pop-up takes the card's own shape: a portrait camera makes a taller, narrower pop-up, capped to the screen. A card that just fills its box gets 16:9.
- On the Security page the card fits inside the large camera without cropping. Oriel's Stop button moves to the top right, so the card's own controls along the bottom stay clear.
- A card you choose runs its own timer; `security.live_seconds` is for the default card.
- If a custom card is not loaded within 5 seconds (not installed, or its resource is missing), the pop-up shows "Camera unavailable" and the Security page "Live view unavailable". A config Home Assistant cannot build shows Home Assistant's own error card.

## System

The System page answers one question: is everything OK? A headline at the top says "All good" (with the time it last checked) or how many things need you, with the first three listed underneath.

- **What counts as "needs you":** updates waiting, stale backups, a connection that is not OK or not reporting, the host running high (processor at 85% or more, memory or disk at 90% or more), low batteries, a watched sensor past its limit, Nova offline when Nova is on, and, with Proxmox on, host updates, a restart or a failed update check. Unavailable entities are not counted; the Home Assistant card lists them in grey as information.
- **The drawing** in the middle shows your Home Assistant server as a tower on a ring, with lines out to each connection, the backups and Nova. Everything OK is green with a slow flowing line; a problem turns its line and the ring amber, with a cross on the line. With reduced motion on, nothing moves.
- **Each connection is drawn by kind:** Zigbee and Z-Wave as upright USB sticks, remote access as a cloud, anything else as a small hub. Set `kind` on a connection to choose, or leave it on `auto` to guess from the entity ID. Up to six things are drawn; past that, the last place says "See all" and opens a list.
- **Tap a thing** to open its entity. Nova opens the Nova page.
- **Auto-detect.** In the editor, Connections offers what it finds: the Zigbee2MQTT bridge, a Z-Wave controller status sensor that reads "ready", and Home Assistant Cloud remote access. Entities already in the list are skipped.
- **The side cards** keep the Home Assistant version and updates (the Update chip opens Home Assistant's updates page), the host bars, the tablet controls, low batteries and the optional debug panel.
- **Watching (optional).** A list of sensors you choose, such as softener salt or a water filter, under the batteries. Give one a lower or upper limit and it turns amber and joins the headline when it passes it. The tablet shows up to four, or fewer when the column is full, and the rest open in a list. See [Configuration](configuration.md#systemwatch).
- **Proxmox (optional).** A card shows how many updates your Proxmox host has and whether it needs a restart, with an Install button while updates wait and a Restart button while a restart is needed (always, if you have no sensor for that). Both ask first, and after a press the button rests for a minute. A small amber notice in the header of every page says what is waiting; tap it to open System. Install runs your own script, because neither Proxmox integration can install host updates. See [Configuration](configuration.md#systemproxmox).
- On a phone, the headline comes first, then Proxmox if it is on, then the drawing, then the cards.

## Nova

The Nova page is for the two things people come to it for: talking to Nova and answering its suggestions. It only shows when `nova.enabled` is on and Nova is installed.

- **The conversation** fills the left. Before you say anything it shows the Nova orb, "Ask me anything" and a large mic button, which opens Home Assistant's voice assistant (the pipeline in `nova.assist_pipeline`, if set). Type below it to chat; New chat clears the conversation and brings the orb back. Nova's status sits next to its name: Ready, quiet, napping, lockdown or offline.
- **Suggestions** sit top right, with a count and two buttons on each. On Nova 10 and later they are Review, which opens Nova's own Needs you page where you add the automation, and No. On older versions they are Yes and No, and Yes adds it straight away. Only admin users can add one; anyone else sees "Ask an admin to approve this" under the suggestion. Nova's energy note, when it has one, is at the bottom of this card.
- **Up next** shows the next reminder (All lists every reminder in the next 24 hours) and the latest briefing. Tap the briefing to read all of it, or Play to have Nova give one now. To add a reminder, ask Nova.
- **Nap, Shush and Lockdown** sit along the bottom. Nap asks for 30 or 60 minutes; while Nova naps it shows when the nap ends, and choosing again starts a fresh nap from now (Nova has no way to end a nap early). Shush asks for 1 hour or until you say; while Nova is quiet the button turns into Unshush. Lockdown asks you to confirm first.

## Themes

Oriel has thirteen colour themes. Classic is the default and is Oriel's original look. Pick one in the editor under General › Theme, or in YAML:

```yaml
general:
  theme: ember        # a theme id from the table
  accent: "#2457ff"   # optional: your own accent colour
```

| Theme | `theme` | Style | Colours |
|---|---|---|---|
| Classic | `classic` | Light | taupe glass, sage accent (default) |
| Midnight Signal | `midnight-signal` | Dark | navy, neon green |
| Plum Dusk | `plum-dusk` | Dark | inkberry, peach |
| Cocoa Bark | `cocoa-bark` | Dark, warm | deep cocoa, soft tan |
| Forest Mint | `forest-mint` | Dark | forest graphite, acid mint |
| Deep Teal | `deep-teal` | Dark | cyber teal, aqua foam |
| Slate Harbour | `slate-harbour` | Dark | charcoal blue-grey, soft slate |
| Violet Mist | `violet-mist` | Light | mist grey, signal violet |
| Berry Sky | `berry-sky` | Light | pale sky, raspberry |
| Quantum Ice | `quantum-ice` | Light | ice glass, quantum blue |
| Pine Mist | `pine-mist` | Light | pale mint, deep pine |
| Ember | `ember` | Light | porcelain, neon orange |
| Dusk | `dusk` | Dark, warm | warm umber, candlelight |

<table>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/classic.jpg" alt="Classic theme"><br>Classic</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/midnight-signal.jpg" alt="Midnight Signal theme"><br>Midnight Signal</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/plum-dusk.jpg" alt="Plum Dusk theme"><br>Plum Dusk</td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/cocoa-bark.jpg" alt="Cocoa Bark theme"><br>Cocoa Bark</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/forest-mint.jpg" alt="Forest Mint theme"><br>Forest Mint</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/deep-teal.jpg" alt="Deep Teal theme"><br>Deep Teal</td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/slate-harbour.jpg" alt="Slate Harbour theme"><br>Slate Harbour</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/violet-mist.jpg" alt="Violet Mist theme"><br>Violet Mist</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/berry-sky.jpg" alt="Berry Sky theme"><br>Berry Sky</td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/quantum-ice.jpg" alt="Quantum Ice theme"><br>Quantum Ice</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/pine-mist.jpg" alt="Pine Mist theme"><br>Pine Mist</td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/themes/ember.jpg" alt="Ember theme"><br>Ember</td></tr>
</table>

`general.accent` takes any hex colour. Oriel rebuilds the whole accent family from it (fills, toggles, accent text and the text that sits on accent fills) so it stays readable.

Some colours are the same in every theme because they mean something or belong to a picture: alarm and vacuum states, the energy sources (solar is yellow, grid is blue and so on), light colour swatches, camera overlays, the Living room drawing and the idle clock, which is dark in every theme.

A script checks every theme, Classic included, for 4.5:1 contrast on body text and 3:1 on large text and icons (`node dev/contrast.mjs`, 77 checks per theme). Classic keeps its look, with slightly stronger soft text and darker green, amber and red text than the original so that it passes too.

If the theme id is unknown, the tablet shows Classic and the editor warns you. An accent that is not a hex colour is ignored, with a warning.

An idea for later is a dim mode for night, since the neon accents (Midnight Signal, Forest Mint) can glare on a wall tablet in a dark room.

## Idle clock

The idle clock is a dark screen that covers the card when nobody has been in the room for a while, and goes away when someone comes back. It is not a page in the rail. It stays off until you set `general.idle_clock.presence` to a presence sensor, which can be any `binary_sensor` or `input_boolean` that is `on` while someone is there.

It appears once the sensor has been `off` for `minutes` (default 5, from 1 to 60). A touch anywhere on the dashboard restarts the count.

It goes away when the sensor turns `on`, or when anyone taps the screen. You land back on the page that was open, and the tap that wakes the screen does not press anything underneath.

Bad data counts as someone being there. A sensor that is `unavailable`, `unknown` or missing never starts the clock, and it removes the clock if it is showing. After a tablet reload with the sensor already off, the count starts from the sensor's own `last_changed`.

It never covers anything urgent. It is not shown, and is removed, while a camera pop-up is open, while the doorbell (`security.doorbell`) is on, or while the alarm (`security.alarm`, else `general.alarm`) is pending or triggered.

It shows the time in your locale's format, the date, and up to three chips, each hidden when it has no data: the weather (`general.weather`), the next event from `family.calendars` with its colour bar and time (the same events as the Home Coming up card), and "Bin today" or "Bin tomorrow" with the bin names from `family.bins`.

The screen is dark and warm in every theme on purpose. Its content drifts a few pixels in a slow loop every minute so nothing stays lit in one place; with reduced motion on, it does not move.

It is not shown in the card editor's preview. It only covers the card, so if the Home Assistant header and sidebar are visible, they stay visible.

## Auto rotation

Auto rotation moves through the pages by itself, in rail order, then starts again from the first. It is off unless you turn it on.

```yaml
general:
  auto_rotate:
    enabled: true             # default false
    idle_seconds: 60          # seconds on each page (5 to 3600, default 60)
    after_touch_seconds: 300  # wait after a touch or a page change (5 to 86400, default 300)
```

It follows the rail's order, with System last. On the phone it also steps through the pages under More. Pages that do not show are skipped, and with only one page nothing happens.

When a person changes the page (a tap on the rail or tab bar, or any other change that is not automatic), the next automatic move waits `after_touch_seconds` from that moment and then carries on every `idle_seconds`. A touch anywhere on the card restarts that wait.

It holds off, and tries again later, while the idle clock is showing, while a pop-up, sheet, More menu or dialog is open, while a text field has focus (typing to Nova, for example), or while the browser tab is hidden. Once nothing is in the way, the next move comes after one full `idle_seconds`.

It changes pages the same way a tap does, so the slide and the fade run as usual. Home Assistant updates never reset its timer. There is only one timer: it stops when the card is removed and restarts on a config change without a reload. It does not run in the card editor's preview.

The System page has an Auto rotate switch (on the phone too) with the timings shown underneath, for example "Every 60 s, 5 min after a touch". The switch is per device: once someone flips it, that browser remembers the choice and it wins over `enabled` on that device. Until then `enabled` decides. Flipping it takes effect at once and counts as a touch, so the first move waits `after_touch_seconds`. If the browser blocks storage, the page still works and uses `enabled`, and a flip only lasts until the card reloads. The timings themselves stay in the config.

## Phone layout

The same card, pages, themes and config work on a phone. Nothing in your config changes, only the layout.

The phone layout turns on when the card is narrower than 700 px, measured on the card itself, so the card editor's preview and a card in a narrow column get it too. A landscape phone wider than 700 px keeps the tablet layout. Force either one with `general.layout: phone` or `tablet`.

Every page has a phone version: one column of full-width cards that scrolls, with two columns of tiles where they fit. There is no canvas scaling, and the layout respects the notch and the home bar.

The header starts with the time and date. The weather and people chips scroll sideways beside them, and the weather shortens to the icon and temperature when there is no room for its label, while the alarm, door and window buttons stay fixed on the right. People chips follow `people_display`, so nothing shows a name or picture you did not ask for.

A floating tab bar replaces the side rail. It shows the first four pages in rail order, then More, which opens a sheet with the rest; with five pages or fewer there is no More, and System is always reachable. The bar is frosted glass, tinted more or less strongly per theme so the labels stay readable over whatever scrolls underneath, and a bubble slides to the selected tab, which also gets a heavier label. Without `backdrop-filter` support the bar is solid. With reduced motion on, the bubble jumps instead of sliding.

The shopping list, camera, light tune panel, the list of all devices, vacuum settings and confirm steps open as bottom sheets. The page behind does not scroll, the back button or gesture closes the sheet, and each sheet has a close button and closes with a swipe down. Sheets stay above the on-screen keyboard.

Confirm steps (starting the vacuum, cleaning rooms, Nova lockdown) put Cancel first and a large Confirm button well apart from it. A tap meant for the page cannot press Confirm in the first moments after the sheet opens. Read-only pages stay read-only on the phone too: the alarm and locks cannot be controlled from Oriel on any layout.

On Home, the whole house is drawn at the card's width. Room and power labels keep their size (12 px or more), and only the labels that fit without overlapping are shown, power labels first.

A few things work differently from the tablet. There is no idle clock. The Energy charts and the Climate graph are drawn at the card's width. Household is one column (Today, Bins, Coming up, Shopping, then To do and Reminders), lists show every item, and Coming up's "+ N more" expands.

The phone does not poll more often than the tablet. Camera snapshots refresh no faster than on the tablet and stop when the page is not showing.

<table>
<tr>
<td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/phone-home.jpg" alt="Phone: Home" width="190"><br>Home</td>
<td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/phone-living.jpg" alt="Phone: Living room" width="190"><br>Living room</td>
<td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/phone-climate.jpg" alt="Phone: Climate" width="190"><br>Climate</td>
<td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/phone-family.jpg" alt="Phone: Household" width="190"><br>Household</td>
<td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/phone-more.jpg" alt="Phone: the More sheet" width="190"><br>More</td>
</tr>
</table>

## Wall tablet setup

Oriel is meant to be the only card on a panel view, so it can fill the screen. It is designed for landscape tablets from about 1280 × 800 up to 1700 wide. Larger screens scale up, and very tall or narrow screens get bands at the edges. Keep the screen awake with your tablet's kiosk browser or its own settings.

The round full screen button at the right of Oriel's header (tablet layout only) hides Home Assistant's header and sidebar and asks the browser for full screen, which also hides the browser's bars where the app allows it. Tap it again to bring everything back. You do not need an add-on for this.

- Each device remembers the choice. After a reload the header and sidebar stay hidden until you tap the button again. The browser's own full screen needs a tap, so its bars come back after a reload.
- It works by adding a small style to Home Assistant's page, using the rules from the [kiosk-mode](https://github.com/NemesisRE/kiosk-mode) project. A future Home Assistant update could change that page; if the header stops hiding, update Oriel.
- The button is not shown in the phone layout or in the card editor's preview, and the header and sidebar come back when you leave the dashboard.
- If you already use kiosk-mode, it still works alongside. Add `?disable_km` to the dashboard URL to get out of it.

## Troubleshooting

| Problem | What to try |
|---|---|
| A value shows a dash | The entity is missing, unavailable or not a number. Turn on `system.debug_panel` to list every configured entity with a problem. |
| A page is missing from the rail | It has no entities set yet. Set at least one in its section. |
| The card is not in the card picker | The resource is not loaded. Check Settings › Dashboards › Resources, then hard-refresh. |
| An update does not show | Reset the frontend cache in the Companion app, or hard-refresh the browser. With a manual install, also raise the `?v=` number on the resource. |
| The visual editor says its form components did not load | Use Show code editor. Every option is listed in [Configuration](configuration.md). |
| The Nova page says "Nova not detected" | Install the Nova integration, or turn `nova.enabled` off. |
| The live camera view does not start | Oriel uses the card in `live_card` if set, else `webrtc-camera` if it is installed, otherwise Home Assistant's own live view. Check the camera works in Home Assistant first. |
| The house pills overlap | Nudge them with `pill_offset`. |
| A phone shows the tablet layout, or the other way round | `auto` goes by the card's own width: under 700 px is the phone layout. Set `general.layout` to `phone` or `tablet` to force one. |

For more detail, open the browser console and look for lines starting with `[oriel]`.

## Accessibility

All controls are real buttons with labels, and keyboard users get a visible focus ring. List items in the editor can be reordered with buttons as well as by dragging. Animations stop when the system asks for reduced motion.
