# Configuration

Every key is optional. The visual editor writes all of this for you, so you only need this page if you prefer YAML or want to know what a field does. Entity fields take an entity ID, and the expected domain is in brackets. A full example with made-up entities is in [`example.yaml`](example.yaml).

```yaml
type: custom:oriel-shell
general: { ... }
home: { ... }
living: { ... }
energy: { ... }
climate: { ... }
family: { ... }     # the Household page
security: { ... }
vacuum: { ... }
system: { ... }
nova: { ... }
```

A page appears in the side rail once at least one of its entities is set. System is always there.

## general

| Key | Type | Default | What it does |
|---|---|---|---|
| `weather` | entity (weather) | none | Weather chip in the header. |
| `weather_label` | text | "Outside" | Text before the temperature. |
| `people` | list of entities (person) | `[]` | One chip per person. Hidden when empty. |
| `people_display` | `initial`, `name` or `hidden` | `initial` | How people chips are labelled. |
| `alarm` | entity (alarm_control_panel) | none | Header button. Also the Security page's panel unless `security.alarm` is set. |
| `front_door` | entity (binary_sensor) | none | Header door button. It turns red when the door is open. |
| `windows` | list of entities (binary_sensor) | `[]` | Header window button. It turns red when any window is open, and a tap opens the first open window (or the first in the list). Hidden when empty. |
| `clock` | true or false | `true` | The time and date at the start of the header, on every page. When off, Home shows the date above the greeting and on Coming up. |
| `currency` | text | `auto` | `auto` uses Home Assistant's currency. Or a code such as `GBP`. |
| `settings_path` | text | `/config` | Where the System page's settings button goes. |
| `theme` | theme id | `classic` | Colour theme, see [Themes](features.md#themes). An unknown id falls back to Classic. |
| `accent` | hex colour | none | Your own accent colour instead of the theme's, such as `"#2457ff"`. |
| `layout` | `auto`, `tablet` or `phone` | `auto` | `auto` uses the phone layout when the card is narrower than 700 px (the card's own width, not the screen's). `tablet` or `phone` forces one. See [Phone layout](features.md#phone-layout). |
| `idle_clock` | object | off | `presence` (the sensor; empty means no idle clock) and `minutes` (how long the sensor must be off first, default 5, from 1 to 60). See [Idle clock](features.md#idle-clock). |
| `auto_rotate` | object | off | `enabled` (default `false`), `idle_seconds` (default 60) and `after_touch_seconds` (default 300). See [Auto rotation](features.md#auto-rotation). |
| `live_card` | object | empty | The card that shows live camera video in the camera pop-ups and on the Security page: any card config, in YAML. Oriel fills in the camera (`entity`). Empty: the WebRTC card, muted, if installed, else Home Assistant's picture card. See [Live camera video](features.md#live-camera-video). |
| `pages_order` | list | home, living, energy, climate, family, security, vacuum, nova | Order of pages in the rail (YAML only). System always comes last. |

## home

| Key | Type | What it does |
|---|---|---|
| `energy_card.solar_power` | entity (sensor, W or kW) | Solar now. |
| `energy_card.house_power` | entity (sensor, W or kW) | House use now. Its history also feeds the "kWh used today" chart. |
| `energy_card.battery_soc` | entity (sensor, %) | Battery charge. |
| `price` | entity (sensor or input_number) | Price chip on the Today card. |
| `today` | list, up to 9 | Tiles: `label`, `icon`, `entity`, `tone` (`neutral`, `good` or `bad`). |
| `quick_actions` | list, up to 4 | `type` (`script`, `shopping` or `more_info`), `label`, `icon`, `entity`, `subtitle`, `primary` (green). |
| `shopping` | entity (todo) | The shopping list a `shopping` quick action opens. |
| `calendar` | true or false | Default `true`. Shows the "Coming up" card under the room panel. See below. |
| `room_panel.title` | text | Title of the right-hand panel, for example your kitchen. |
| `room_panel.motion` | entity (binary_sensor) | Motion chip. |
| `room_panel.lights` | list | `name`, `entity` (light or switch), `icon`, `all_off` (include in "All lights off", default true). |
| `room_panel.heating` | list | `name`, `entity` (climate), `step` (default 0.5). |
| `room_panel.boost` | object | Heating boost button: `start` and `cancel` (scripts), `timer` (timer), `switch`, `label`. |
| `room_panel.appliances` | list | `name`, `icon`, `colour`, `kind` (`machine` or `cooktop`), `state`, `finish` (timestamp sensor), `run_states`, `pause_states`, `door`, `temperature`, `setpoint`, `burners` (cooktop), `tap_script`. An appliance glows in its colour while it runs. |
| `room_panel.fridge` | object | `door`, `fridge_temp`, `freezer_temp`. |
| `camera_popups` | list | `flag` (input_boolean or binary_sensor), `camera`, `title`, `live_card` (this pop-up's own card, else `general.live_card`). When the flag turns on, a live view pops up; it closes when the flag turns off or on Dismiss. |
| `house` | object | The house drawing, see [The house](#the-house). |

The Coming up card lists the next three events from `family.calendars`, soonest first, leaving out the ones that have finished. Each row has a coloured bar for its calendar, the title, the day (Today, Tomorrow or the weekday) and the time. If nothing is planned in the next 7 days it says "Nothing coming up" and gives the date of the next event within 14 days, if there is one. Tapping it opens the Household page. The card is hidden when there are no calendars, or when the room panel is so tall that not even one row fits. Rows are never cut in half; fewer rows are shown instead.

## living

| Key | Type | What it does |
|---|---|---|
| `title` | text | Page title (default "Living room"). |
| `presence`, `temperature`, `humidity`, `illuminance` | entities | Room status chips. |
| `room_render` | true or false | The small room drawing (default true). |
| `openings` | list | `name`, `entity` (binary_sensor), `icon` (`window` or `door`). |
| `blinds` | object | `cover`, `my_position` (button), `subtitle`. |
| `speaker` | object | `media_player`, `label`, `night_sound` (switch), `audio_format` (sensor). |
| `tv` | object | `media_player`, `inputs` (list of `label`, `script`, `source`), `source_labels` (a map from the TV's source value to a friendly name). |
| `streamers` | object | `selector` (input_select, needed to choose between devices) and `devices` (list of `name`, `option`, `icon`, `media_player`, `remote`, `launch`: `script` or `android`). With two or more devices a switch shows in the Watch header and in the player. When the chosen device starts playing while the page is showing, the player opens by itself, once per playback. |
| `movie_mode` | object | `start` and `stop` (scripts), `flag`, `on_text`. The Movie Mode button runs `start` when off and `stop` when on. |
| `lights` | list | `name`, `entity`, `icon`, `colour` (adds a tune button that opens brightness, white and colour) and optionally `render`: `uplighter`, `floor_lamp`, `ceiling`, `wall` or `none`, which is where the light glows in the drawing. The lights show as one row in the room band. |
| `scenes` | list | `name`, `icon`, `colour`, and either `helper` (input_boolean, toggled) or `scene`. A `scene` shows as on while at least one of its lights or switches is on and none of them has changed more than 15 seconds after the scene ran. |
| `scene_off_lights` | list of entities | The lights a scene turns off on a second tap (default: all lights above). |
| `apps` | list | `name`, `icon`, `colour` (the badge colour; the badge shows the first letter of the name, or `icon` when set), `picture` (the app's logo, shown instead of the letter or icon: upload one in the editor, or give a path such as `/local/netflix.png`, a URL or a media ID; square works best; Oriel comes with no logos), `script` (for `script` streamers), `package` (Android app, for `android` streamers), `app_id` (what the media player reports for it, to spot it running), `close_all`, `send_home`. The open app's tile glows and says Playing or Paused when the player reports that for this app (matched by `package`, `app_id` or `name`), otherwise Open. A paused title left over from another app is ignored. |

## energy

| Key | Type | What it does |
|---|---|---|
| `solar_power`, `house_power` | entity (sensor, W or kW) | Live flow. Falls back to the Home energy card's entities. |
| `battery_power` | entity (sensor) | Battery flow. `battery_power_positive` says what a positive value means: `charging` (default) or `discharging`. |
| `grid.mode` | `entity` or `derived` | `entity`: one grid sensor (`grid.entity`, with `grid.positive`: `import` or `export`). `derived`: grid = house power + `grid.inverter_ac`. |
| `pv_strings` | list | `name`, `entity`, `panels` (how many panels are on this string). |
| `panels` | object | `rows` (default 3) and `columns` (default 5) of the drawn array. |
| `battery` | object | `soc` (list, averaged), `capacity` (sensor) or `capacity_kwh`, `reserve_pct` (default 10), `warranty_cycles`, `packs` (list of `name`, `soc`, `health`, `cycles`, `temperature`). |
| `today` | object | `solar_yield`, `house_use`, `grid_import`, `grid_export`, `battery_charged`, `battery_discharged`, `net_cost`, `standing_charge` (a number). Battery charged and discharged today show on the battery card. |
| `price` | entity | Price per kWh. |
| `forecast` | object | `days` (list, today first, up to 8), `remaining_today`, `peak_today`, `peak_tomorrow`, `bands` (default `[10, 20]` kWh). |
| `consumers` | object | `heat_pump` (`power`, `today`, `month`) and `appliances` (names from `home.room_panel.appliances`). Used only when Home Assistant's Energy settings list no devices: Big consumers otherwise shows the three devices there that used the most today, leaving out a device counted inside another and a home battery. With more than three devices there, an All button opens the full list. There, `month` is added to the device whose power or energy sensor is the heat pump's `power` or `today`. |
| `health` | object | `inverter_online_from` (list), `fault_count`, `operating_mode`, `grid_mode`, `feed_in_mode`, `frequency`, `voltage`, `inverter_temperature`, `fossil_share`. Each chip shows only when it is set. |

## climate

The page appears once any entity here is set, and each card hides when nothing in it is set.

| Key | Type | What it does |
|---|---|---|
| `weather` | entity (weather) | The band across the top: current temperature, condition and its icon, feels like (`apparent_temperature`), wind, rain chance and humidity. Forecasts come from `weather.get_forecasts`: the 5-day list needs daily forecasts, and the next-12-hours chart needs hourly ones. Parts the entity cannot provide are hidden. The weather's own history draws the grey outside line under each dial. |
| `thermostats` | list | One round dial each (up to 4; with more, the first 4 show and the card says so). Item keys: `entity` (climate), `name`, `step`, `next_time`, `next_temperature`. `step` is how far − and + move the target. If it is empty, Oriel uses the thermostat's `target_temp_step`, or 0.5. |
| `thermostats[].next_time` | entity (sensor or schedule) | When the next scheduled change happens: a timestamp sensor, or a Schedule helper (its `next_event`). Optional. |
| `thermostats[].next_temperature` | entity (sensor) | The temperature of that change. Optional. The card's bottom line then reads "Next: 21° at 03:00" (with the weekday when it is not today). It is hidden when the time is missing or past, or when the next temperature is the target already. With several thermostats, the soonest change shows, with its name. Some thermostat integrations provide these two sensors, for example as a profile's next time and next temperature. |
| `dial_min`, `dial_max` | number (°) | The dial's range. Each can be set on its own; empty means 12 (min) or 28 (max). A reversed range, or one more than 60° wide, uses 12 to 28. A target outside the range pins the knob to the end, and the number still shows the real value. |
| `boost` | object | `start`, `cancel`, `timer`, `switch`, `label`, as in `home.room_panel.boost`. Leave it empty to use the Home room panel's boost. The button sits at the bottom right of the heating card. |
| `rooms` | list | `name`, `temperature` (sensor), `humidity` (sensor, optional). If it is empty, Oriel uses the rooms on the Home house plan that have a temperature sensor, with their `humidity` if set. A missing sensor shows a dash. |

**The dials.** Each dial shows the target ("Set to"), the current temperature ("Now") and the status. The status comes only from the thermostat's own `hvac_action` (Heating, Idle, Off), never from comparing the target with the room, because thermostats switch with a margin. A thermostat that is unavailable shows "Not reporting", a dash, and its controls are disabled.

**Setting the target.** Drag the knob round the ring. Only the knob moves it, so on a phone a swipe over the dial still scrolls the page. The number follows in steps of `step`, and one `climate.set_temperature` is sent when you let go, kept within the thermostat's `min_temp` and `max_temp`. − and + move one step and send once you stop tapping. The dial is a slider for keyboards and screen readers too: the arrow keys move it one step.

**Under each dial** is that thermostat's last 12 hours: its `current_temperature` as hourly averages, the outside temperature in grey (when `weather` is set), and shading for the hours it was heating. Oriel asks Home Assistant for this history with attributes, once every 5 minutes. Unavailable readings leave a gap rather than a zero.

**Rooms.** Each row has the humidity (when set), the temperature and an arrow for the last hour: up or down for a change of 0.3° or more, level otherwise, none without history. The coldest and warmest rooms are tagged when at least two rooms have a reading, and the pill shows the average. When a window in `general.windows` is open while any thermostat is heating, an alert sits at the top of the card ("Kitchen window open, 12 min · heating is on", or "2 windows open"). Tapping it opens the first open window.

## family (the Household page)

The page is called Household on screen. Its config key stays `family`, so existing configs keep working. The page appears once any entity here is set.

| Key | Type | What it does |
|---|---|---|
| `shopping` | entity (todo) | Shopping list card: tick items, add one, "Clear done" and a count. It is the same list, and the same code, as the Home shopping pop-up. |
| `todo` | entity (todo) | A second to-do list. You can tick items, but there is no add box. It shares the bottom-right card with Nova's reminders: with both, the card has two tabs, To do and Reminders; with one, that list fills the card. |
| `calendars` | list, up to 8 | `entity` (calendar), `name`. The Today card shows the date, a key with each calendar's colour (from two calendars), a countdown to the next timed event today, and today's events as a timeline: finished ones faded, and a "now" line after everything that has started. Coming up lists the next seven days, grouped by day; days with nothing are left out and an event spanning several days shows once, on its first day. Each event has its calendar's colour (the same colours as Coming up on Home) and its calendar's name. If one calendar cannot be read, a note names it and the others still show. Oriel reads them with the calendar REST API. |
| `bins` | list | `entity` (calendar), `label`, `colour` (`black`, `brown`, `green` or a hex such as `#3366cc`; with none, the label's colour word is used, else grey). Each bin is drawn as a wheelie bin in its colour, soonest first, with its next collection as "Today", "Tomorrow" or a date such as "Thu 6". A bin collected today or tomorrow is lifted with a bell, and the card's banner says "… out tonight" (collection tomorrow) or "… out today". Up to six are drawn; more show as small tiles. |
| `reminders` | true or false | Default `true`. Shows Nova's reminders (from `nova.entities.reminders`) when `nova.enabled` is on. |

## security

| Key | Type | What it does |
|---|---|---|
| `alarm` | entity (alarm_control_panel) | The main panel (default: `general.alarm`). |
| `linked_panels` | list | Small chips for other panels: `name`, `entities`, `suffix`, `compare` (turns amber if it disagrees with the alarm for over a minute). |
| `hubs` | list | Status chips under the batteries: `name`, `entity`, `ok_state`, `ok_label`. |
| `openings` | list | Areas: `area` and `sensors` (list of `name`, `label` for use in sentences, `entity`). Each area is a tile with one icon per sensor. |
| `presence` | list | Floors: `floor` and `rooms` (list of `name`, `entities`, `wording`: `presence` or `motion`). A room with the same name as an area shares its tile and shows a green dot when someone is there; other rooms get a tile of their own. |
| `cameras` | list, up to 6 | `name`, `camera`, `motion`, `person`, `pet`, `live_card` (this camera's own card, else `general.live_card`). The camera whose person sensor (else motion sensor) changed most recently is shown large; tap a small one to show it large for two minutes. |
| `doorbell` | entity (binary_sensor) | Shown on the event strip. |
| `batteries` | list | `name`, `entity`. The four lowest are shown as bars, then "and N more". |
| `low_battery_pct` | number | Default 30. |
| `snapshot_seconds`, `live_seconds` | numbers | How often snapshots refresh (30) and how long a live view lasts (120). `live_seconds` applies to the default card only: a card you choose with `live_card` runs its own timer. |
| `events_hours` | number | How far back the event strip goes (24). Shaded where the alarm was armed. |

## vacuum

| Key | Type | What it does |
|---|---|---|
| `night_from`, `night_to` | hours | Between these hours (22 and 8) the confirm step warns that it is night. |
| `vacuums` | list, up to 4 | The first vacuum gets the full page and the others a small card each. |

Each vacuum takes: `name`, `entity` (vacuum), `integration` (`generic` or `dreame`), `battery`, `state_sensor`, `map_camera`, `map_title`, `error`, `problem`, `progress`, `current_room`, `last_run`, `last_area`, `last_time`, `drying_left`, `drying_progress`, `settings` (list of `label`, `entity`, `kind`: `mode`, `opt`, `wet` or `raw`), `clean_script` (`entity`, `label`, `confirm_title`, `description`, `toast`), `schedule` (list of `automation`, `label`, `at`, `weekdays`, `detail`), `consumables` (list of `name`, `percent`, `hours_left`), `station` (list of `name`, `entity`, `part`, `ok_state`, `ok_label`), `station_status`, `base_clean` (`days`, `date`, `reset_script`, `limit_days`) and `thresholds` (`warn_pct`, `low_pct`, `low_battery`).

The first vacuum's page is built around a drawing of the robot on its base station. On the left: its state, battery, last clean, the next scheduled run, the three parts that need care soonest (time left in each sensor's own unit: hours, days or months) and when the base station was last cleaned. Under the drawing are the rooms and a bar to start, pause, stop or send it home. Other vacuums get a small card on the right.

- **Rooms.** `integration: dreame` with a `map_camera` shows a button for each room on the map camera's `rooms` attribute. Tap the rooms you want, choose **Sweep** or **Sweep + mop**, then Clean. The robot cleans the rooms in its own room order, and the numbers on the buttons follow that order. If the chosen mode differs from the robot's, Oriel sets the `settings` entry with `kind: mode` first, then calls `dreame_vacuum.vacuum_clean_segment`. With no room picked, the button runs `clean_script` (or `vacuum.start`).
- **While it cleans.** The ramp shows "Out cleaning", and next to the station the room it is in, "Room 1 of 2" and the next room (for runs started from Oriel), and the progress. Drying, washing and emptying after a run are not a run: rooms can be picked again.
- **Base station parts.** Each `station` entry gets a label on the drawing. `part` says which one: `clean_water`, `dirty_water`, `dust_bag`, `detergent`, `mop_pad` or `other`. Leave it empty and Oriel works it out from the entity ID. `other` parts are not drawn; they show on the Base station line only when something is wrong. A sensor that is unavailable shows "–", not a warning.
- **Mop drying.** While the robot dries its mop, the mop label says Drying, and with `drying_left` set it says how long is left.
- **Next run.** The soonest next run of the `schedule` automations that are on. An administrator's tablet reads each automation's own time trigger; otherwise Oriel uses `at` and `weekdays`. When every automation is off it says "Schedule off". `schedule[].detail` is no longer shown.
- **⋯** opens the other `settings` (suction, route and so on).

Starting, resuming and room cleaning always ask first.

## system

| Key | Type | What it does |
|---|---|---|
| `host` | object | `uptime`, `cpu`, `memory`, `disk`, `cpu_temperature`. |
| `updates` | object | `core`, `os`, `supervisor` (update entities, for the version numbers). Pending updates are counted automatically. While any are waiting, the Update chip opens Home Assistant's updates page (`/config/updates`). Nothing is installed from the card. |
| `backups` | object | `last`, `next`, `stale`. |
| `connections` | list | `name`, `entity`, `ok_state`, `ok_label`, `other_label`, `kind`. `kind` sets how the connection is drawn on the System page: `zigbee`, `zwave`, `remote`, `other`, or `auto` (the default, which guesses from the entity ID). |
| `low_battery_pct` | number | Default 20. |
| `debug_panel` | true or false | Lists every configured entity that is missing, unavailable or unknown. |
| `watch` | list | Sensors to keep an eye on, each with an optional limit. See below. |
| `proxmox` | object | Optional card for a Proxmox host. See below. |

### system.watch

Empty by default. Use it for anything that runs down or can go wrong slowly: softener salt, a water filter, boiler pressure.

| Key | Type | What it does |
|---|---|---|
| `name` | text | Name in the list. Empty: the entity's own name. |
| `entity` | sensor, number or input_number | The value to show. |
| `below` | number | Needs you when the value is under this. |
| `above` | number | Needs you when the value is over this. |

With no limit, the value is only shown. A sensor that is not reporting says so and does not count as a problem.

### system.proxmox

Off by default. It works with [Proxmox Extended Sensors](https://github.com/Javisen/proxmox_sensors) and with Home Assistant's own Proxmox VE integration, or with any entities of the right kind. Turn it on in the editor, then use Auto-detect to fill in `updates` and `restart`.

| Key | Type | What it does |
|---|---|---|
| `enabled` | true or false | Default false. Shows the Proxmox card on System and the notice in the header. |
| `updates` | sensor or update entity | A sensor that counts the host's updates, or an update entity (which gives no count). |
| `install_script` | script | Your own script, run when you confirm Install. |
| `install_text` | text | Replaces the text in the Install question, for example to say what your script does. |
| `restart_needed` | binary sensor | Your own sensor, on when the host needs a restart. |
| `restart` | button or script | Pressed or run when you confirm Restart. |
| `restart_text` | text | Replaces the text in the Restart question. |

- **Neither integration can install host updates.** Install runs the script you choose, so without `install_script` there is no Install button. Oriel says the script has started; it does not know whether it worked. The count changes when your updates sensor does.
- **Neither integration says when a restart is needed.** With no `restart_needed` sensor, the Restart button always shows.
- **Restarting needs permission.** The Proxmox login that the integration uses must be allowed to restart the host (`Sys.PowerMgmt`).
- One host is supported.

## nova

| Key | Type | What it does |
|---|---|---|
| `enabled` | true or false | Default `false`. When it is off there is no Nova page, no header pill and no call to Nova. |
| `header_pill` | true or false | Default `true` (only when Nova is enabled and found). |
| `assist_pipeline` | Assist pipeline | Used by the microphone button. |
| `docs_url` | text | Link shown when Nova is not found. |
| `entities` | object | `status`, `quiet`, `nap_ends`, `lockdown`, `reminders`, `briefing`, `suggestions`, `energy_note`, `camera_summary`. |

Nova is a separate Home Assistant integration, a general AI assistant that answers anything, not only questions about the house. It lives in its own repository and is not part of Oriel; its documentation is at [github.com/abz2much/NOVA](https://github.com/abz2much/NOVA).

Oriel only uses Nova when `nova.enabled` is `true` and Nova is found in Home Assistant (its `nova` services exist). Then it adds the Nova page and a status pill in the header. If Nova is turned on but not installed, the Nova page says "Nova not detected" and nothing is sent.

![Nova page when Nova is turned on but not installed](https://raw.githubusercontent.com/abz2much/oriel/main/docs/screenshots/nova-not-installed-nova.jpg)

From Nova, Oriel uses the websocket commands `nova/chat` and `nova/chat_new`; the services `nova.nap`, `nova.shush`, `nova.unshush`, `nova.lockdown`, `nova.briefing`, `nova.suggestion_dismiss` and, before Nova 10, `nova.suggestion_accept`; and the sensors you list under `nova.entities`.

## The house

The house on Home is drawn from `home.house`: a cut-away house with its floors pulled apart, the roof lifted above with its solar panels, the gardens and driveway around it, and the inverter and batteries on an outside wall. Rooms are rectangles on a grid you choose, `rect: [x, y, width, depth]`, where x runs from left to right and y from the back of the house to the front, as seen from the front. Up to five floors are drawn, listed from the bottom up; a floor with no rooms is left out. The plan is scaled to fit, so any unit works (metres, feet, squares on paper).

```yaml
home:
  house:
    view: front            # front or back: which side you look from
    walls: { left: wall, right: wall }   # party: joined to a neighbour, no windows
    solar_panels: auto     # auto, back, front or none
    plot: { back_garden: 5, front_garden: 1.8, driveway: right }   # driveway: none, left or right
    kit: { side: back }    # wall for the inverter and batteries: back, front, left or right; at: where they start
    openings:
      - { floor: 0, side: front, from: 7, to: 8, type: door }
    floors:
      - name: Ground floor
        rooms:
          - name: Living room
            type: living
            rect: [0, 0, 5, 6]
            temperature: sensor.living_room_temperature
            presence: binary_sensor.living_room_presence
          - name: Kitchen
            type: kitchen
            rect: [5, 0, 5, 3.5]
            temperature: sensor.kitchen_temperature
            presence: binary_sensor.kitchen_presence
          - { name: Hall, type: hall, rect: [5, 3.5, 5, 2.5] }
      - name: First floor
        rooms:
          - { name: Bedroom 1, type: bedroom, rect: [0, 0, 5, 6] }
          - { name: Bedroom 2, type: bedroom, rect: [5, 0, 5, 3.2] }
          - { name: Bathroom, type: bathroom, rect: [5, 3.2, 5, 2.8] }
```

- **Room type** picks the furniture and the floor: `kitchen`, `living`, `dining`, `bedroom`, `bathroom`, `toilet`, `hall`, `landing`, `stairs`, `utility`, `office`, `storage` or `other` (the default). Furniture is left out of a room too small for it. Stairs downstairs are drawn as steps; upstairs as the stairwell with a rail.
- **Doors and windows are automatic.** An inside wall gets a door where one side is a hall, landing or stairs; where stairs meet a hall or landing the wall is left open. Outside walls get windows, except a wall marked `party`. `openings` sets your own outside doors and windows instead, `from` and `to` in plan units along that wall (x for front and back, y for left and right, the same numbers as the rooms' `rect`); a front door also gets a path to the garden edge.
- **More floors and a basement.** List up to five floors, bottom first. Tick `below_ground: true` on the first floor in the list to make it the basement: it is drawn below the ground floor, and the next floor becomes the ground floor (the inverter sits on it). A house with a basement is drawn without its garden, driveway and trees, which would otherwise overlap the basement. A basement room's label sits on its own floor. `below_ground` is ignored on any other floor, and on a lone floor. `show_basement: false` leaves the basement out of the drawing only; the Climate page still lists its rooms. The floors sit closer together as you add more, so a tall house draws a little smaller.

  ```yaml
  home:
    house:
      show_basement: true
      floors:
        - name: Basement
          below_ground: true
          rooms:
            - { name: Store, type: storage, rect: [0, 0, 6, 6] }
        - name: Ground floor
          rooms:
            - { name: Hall, type: hall, rect: [0, 0, 6, 6] }
        - name: Attic
          rooms:
            - { name: Loft, type: storage, rect: [0, 0, 6, 6] }
  ```

- **Humidity.** A room's `humidity` sensor is shown on the Climate page's room list, next to its temperature. It is not drawn on the house.
- **Labels.** A room with a presence sensor gets a soft glow on its floor and a label with its name and temperature, both only while someone is there; with nobody home the house has no labels. The label sits above the room's back wall. Rooms without a presence sensor have no label (their temperature is on the Climate page). `pill: false` hides a room's label and `pill_offset: [x, y]` nudges it.
- Two rooms can share a presence sensor (a kitchen and a dining area, say) so they light up together.
- **Solar panels** sit on the roof when a solar power entity is set (`solar_panels: auto`), or on the slope you choose; they light up while the panels produce. **The inverter and batteries** appear on the `kit` wall, starting at `kit.at` (measured like `openings`; empty: the middle of the ground floor's wall), when the matching energy entities are set, one cabinet per battery charge sensor (up to three), each filling with its charge and coloured by charging or powering the house (`energy_kit: false` hides them). Tap the panels for solar power and the batteries for their charge.
- `view: back` turns the house round. `mirror: true` flips the plan left to right, sides and driveway included. `roof: false` hides the roof. `colour` sets a room's floor shade (a colour such as `#e8dccb` or `rgb(232, 220, 203)`; anything else is ignored).
- `furniture` still takes extra boxes, `{ rect: [...], floor: 0, height: 10 }`, or stairs, `{ type: stairs, rect: [...], steps: 7 }`.
- The `floor` of an opening or a furniture box is its level: `-1` the basement, `0` the ground floor, `1` the first floor, up to `4`. A level the plan doesn't have is not drawn.
- Power is no longer drawn on Home: the grid pole, the cables, the moving dots and the kW tags are gone. The Energy page shows where power is flowing.
- Older configs keep working: rooms without a type are `other`, and with no garden, kit or view set you get a house with a plain lawn edge, seen from the front.
- With no plan at all you get a plain two-storey outline. The editor's Start from example button begins from the layout above.
