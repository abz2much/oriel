# Oriel

Oriel is a wall-tablet dashboard for Home Assistant, packed into one custom card. It has a frosted-glass look, thirteen colour themes, and a cut-away drawing of your own house on the home screen that shows who is in which room, the solar panels at work and the battery's charge.

Every page and every section is optional. You set it up with a visual editor, and YAML still works if you prefer it.

<a href="https://buymeacoffee.com/abz2much"><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/bmc-button.png" alt="Buy me a coffee" height="44"></a>

![Oriel home screen with example data](https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-home.jpg)

## Pages

A page shows up in the side rail as soon as one of its entities is set.

| Page | What it shows |
|---|---|
| Every page | The time and date first in the header. |
| Home | Greeting, weather and people; an energy card comparing today with yesterday; Today tiles and quick actions; a room panel for lights, heating, appliances and the fridge; a shopping list; the next three calendar events; camera pop-ups; and a drawing of your house (rooms with furniture, garden and driveway, solar panels and batteries) with room temperatures and presence. |
| Living room | A room band (drawing, status, doors and windows, blinds, scenes and a row of lights), then Watch (now playing, apps, TV inputs, movie mode) and Control (remote and speaker). Now playing opens a player pop-up, and opens it by itself when playback starts. |
| Energy | A drawn house with a ring showing where its power comes from, source cards for solar, grid and battery with moving lines between them; the battery and its packs; today's totals; a house-use chart; the solar forecast; the biggest consumers from Home Assistant's Energy settings, with a list of every device; inverter health. Read-only. |
| Climate | Weather with a 5-day row and a next-12-hours chart; thermostats with − and + and a heating boost; a 12-hour temperature graph; room temperatures with the coldest and warmest named. |
| Household | Today first: the date, a countdown to the next event and today as a timeline with a "now" line, in each calendar's colour; your bins drawn as wheelie bins, the next one out lifted; the next seven days; a shopping list you can tick, add to and clear; an optional second to-do list and Nova's reminders, as tabs when you have both. |
| Security | Cameras first (the latest one large, live view on tap), alarm status with a pulsing shield, doors and windows as room tiles with presence, batteries, and a 24-hour event strip. Read-only: it never arms, disarms or unlocks anything. |
| Vacuum | The robot on its base station, drawn. Pick rooms, choose Sweep or Sweep + mop and start, with a confirm step. Shows where a run is, what needs care soonest, the base station's parts and the next scheduled run. Other robot vacuums get a small card. |
| Nova | Talk to the separate Nova assistant by voice or text, answer its suggestions, see the next reminder and the latest briefing, and nap, shush or lock down. Off unless you turn it on. |
| System | A headline that says whether anything needs you, and a drawing of your server with its connections, backups and Nova, each green or amber. Around it: Home Assistant and host status, unavailable entities, tablet controls, low batteries, sensors you choose to watch, auto rotation, an optional Proxmox card (host updates and restart) and an optional debug panel. Always shown. |

<table>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-living.jpg" alt="Living room page in the Midnight Signal theme"><br><sub>Living room · Midnight Signal</sub></td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-energy.jpg" alt="Energy page in the Ember theme"><br><sub>Energy · Ember</sub></td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-climate.jpg" alt="Climate page in the Deep Teal theme"><br><sub>Climate · Deep Teal</sub></td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-family.jpg" alt="Household page in the Berry Sky theme"><br><sub>Household · Berry Sky</sub></td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-security.jpg" alt="Security page in the Slate Harbour theme"><br><sub>Security · Slate Harbour</sub></td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-vacuum.jpg" alt="Vacuum page in the Pine Mist theme"><br><sub>Vacuum · Pine Mist</sub></td></tr>
<tr><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/full-system.jpg" alt="System page with the debug panel in the Plum Dusk theme"><br><sub>System · Plum Dusk</sub></td><td><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/empty-home.jpg" alt="Home with nothing configured in the Quantum Ice theme"><br><sub>Home with nothing set · Quantum Ice</sub></td></tr>
</table>

All screenshots use made-up example data. The pages above each show a different colour theme; the picture at the top is the default, Classic.

## Install

You need Home Assistant 2024.1 or newer, and a tablet or phone to show it on.

### With HACS

1. In Home Assistant, open HACS and search for Oriel.
2. Download it, and reload your browser when asked. HACS adds the resource for you.

If Oriel does not show up in the search, add it as a custom repository: in HACS open the three-dot menu, then Custom repositories, add `https://github.com/abz2much/oriel` with the type Dashboard, then search again.

### By hand

1. Download `oriel.js` from the latest release.
2. Copy it to `/config/www/oriel/oriel.js`.
3. In Settings › Dashboards › ⋮ › Resources, add `/local/oriel/oriel.js?v=0.19.1` as a JavaScript module. Raise the `?v=` number each time you update the file, then hard-refresh the tablet.

## Quick start

1. Create a dashboard (Settings › Dashboards › Add dashboard), open it, choose Edit dashboard, and set the view type to Panel (single card).
2. Add a card and choose Oriel, or use `type: custom:oriel-shell` in a manual card.
3. Open a section in the editor and press Auto-detect. Tick the suggestions you want, fill in the rest, and save.

With nothing set you get the greeting, the clock, a plain house outline, a short "Set up Oriel" card that links back here, and the System page. The card goes away as soon as anything is set. Add things one section at a time.

The editor groups everything into sections (General, Home, Living room and so on). Auto-detect looks at your entities and suggests matches, but nothing changes until you press Apply, and it never touches a field you have already filled. If an entity does not exist or is the wrong type, the editor warns you as you type; you can still save, and the tablet shows a dash for it. Show code editor switches to YAML at any time.

## Looks

Pick one of thirteen themes under General › Theme, or set your own accent colour. Every theme is checked for readable contrast. See [Themes](docs/features.md#themes) for the full list.

## Also included

- On a narrow screen the same card turns into a scrolling single column with a tab bar ([phone layout](docs/features.md#phone-layout)).
- A dark clock screen can cover the tablet when nobody is in the room and go away when someone comes back ([idle clock](docs/features.md#idle-clock)).
- The tablet can step through the pages by itself, pausing after a touch ([auto rotation](docs/features.md#auto-rotation)).
- A button in the header hides Home Assistant's header and sidebar, with no add-on needed ([wall tablet setup](docs/features.md#wall-tablet-setup)).

## Privacy and safety

Oriel loads nothing from the internet: the font is bundled and the icons are built in. Security and Energy are read-only, so Oriel never arms, disarms, unlocks or opens anything. Starting the vacuum, cleaning rooms and resets always ask first, with an extra warning at night. On Climate and Household, Oriel only changes what you ask for, such as a thermostat target or an item on your list. It does not show who changed the alarm, only whether the change was automatic.

## Documentation

- [Configuration](docs/configuration.md): every option, the house plan and Nova.
- [Features in detail](docs/features.md): themes, idle clock, auto rotation, the phone layout, wall tablet setup, troubleshooting and accessibility.
- [Development](docs/development.md): building, testing and releasing.
- [Changelog](CHANGELOG.md)

## Support

Oriel is free and stays free. If you would like to say thanks:

<a href="https://buymeacoffee.com/abz2much"><img src="https://raw.githubusercontent.com/abz2much/oriel/main/docs/bmc-button.png" alt="Buy me a coffee" height="44"></a>

## Licence

MIT, see [LICENSE](LICENSE). The bundled Outfit font is © The Outfit Project Authors under the SIL Open Font License 1.1 ([src/fonts/OFL.txt](src/fonts/OFL.txt)).
