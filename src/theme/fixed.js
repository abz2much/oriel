/* Fixed colours: the same in every theme because they carry meaning (states, energy sources, real light
   colours, camera overlays) or are part of a picture (the Living Room illustration). Themes never change these. */

/* State hues shared by the alarm and the vacuum: [fill or ring, text]. */
export const STATE = {
  green: ['#b9dc8a', '#4a6b24'], teal: ['#4fa8b8', '#1d6672'], away: ['#b5503a', '#8a3322'],
  amber: ['#ffc247', '#8a5f00'], red: ['#c0392b', '#8a1f12'], grey: ['#9a9088', '#5f5750'],
};

/* The same state hues as text on dark themes (the dark text shades above don't read on dark glass). */
/* The same state hues a little darker for Classic, whose mid-tone glass needs it to reach 3:1 for large text. */
export const STATE_ON_CLASSIC = { '#4a6b24': '#3f5b1f', '#1d6672': '#1a5b65', '#8a5f00': '#6c4a00', '#5f5750': '#59524b' };

export const STATE_ON_DARK = { '#4a6b24': '#b9dc8a', '#1d6672': '#86d3df', '#8a3322': '#f2a08c', '#8a5f00': '#ffc247', '#8a1f12': '#ff8a7a', '#5f5750': '#c4bcb4' };

/* Energy sources and flows. */
export const ENERGY = {
  solar: '#e8a21f', solarDot: '#ffc247', solarHouse: '#f2cc2f',
  grid: '#4f8fd6', gridDot: '#8b6fd6', gridHouse: '#7fb2e6',
  house: '#6fb3ff', houseFlow: '#ffffff',
  batt: '#7da24a', battHouse: '#b9dc8a', battCharge: '#8fcf5a', battDischarge: '#e8b64a', battIdle: '#a8cf86',
  heat: '#ffb26b', heatOn: '#a8461f', running: '#ff8a4a',
  bandHigh: '#7da24a', bandMid: '#e0a02e', bandLow: '#c8573a', /* solar forecast: high, medium, low */
  trendDown: '#b9dc8a', trendUp: '#f0b36b',
  pvOn: '#6f98c8', pvOff: '#34465c',
  pillSolar: 'rgba(255,194,71,.34)', pillGrid: 'rgba(79,143,214,.26)', pillExport: 'rgba(185,220,138,.5)', /* status pills on the source cards */
  surplusBg: 'linear-gradient(90deg,rgba(255,194,71,.32),rgba(255,194,71,.16))', surplusEdge: 'rgba(232,162,31,.45)',
};
/* The Home house drawing (src/house-art.js): plot, walls, floors, furniture, roof and kit. Kept in every theme, like the Energy drawings.
   Live parts (panels, battery level) take their colours from ENERGY. */
export const HOUSE_ART = {
  grass: '#a9c08a', grassL: '#93ad72', grassR: '#7f9a61', soil: '#8a7660', soilL: '#7b6852', soilR: '#6c5b47', path: '#ece4d4', patio: '#ddd2bf', patioLine: 'rgba(120,105,85,.18)',
  drive: '#b9b2a8', driveLine: 'rgba(90,80,70,.12)', bed: '#7d6550', bedL: '#6d5845', bedR: '#5f4c3b', flowerA: '#e7a3b4', flowerB: '#f3d27a', flowerC: '#c9a7e0',
  slabT: '#efe8dc', slabL: '#cfc3b2', slabR: '#bcae9b',
  wallT: '#fbf8f2', wallL: '#e7dfd2', wallR: '#d8cdbd', glass: 'rgba(150,190,225,.55)', glassT: '#cfe2f2', frame: '#f6f2ea',
  wood: '#d9bf98', woodLine: 'rgba(120,90,60,.14)', tile: '#ece7de', tileLine: 'rgba(120,110,95,.13)', bath: '#e3ecee', hall: '#e6dccb', voidT: '#8f8274', water: '#cfe6ee',
  sofa: '#8fa775', sofaL: '#7a9162', sofaR: '#6b8255', rug: '#e8d8c2', wood2: '#b89470', wood2L: '#a0805e', wood2R: '#8c6e50',
  white: '#fbfaf7', whiteL: '#e9e5dd', whiteR: '#d9d3c8', blanket: '#b9dc8a', blanketL: '#a6c879', blanketR: '#94b56a',
  dark: '#4a4440', darkL: '#3c3733', darkR: '#322e2b', leaf: '#7da24a', leafLight: '#9bc06a', trunk: '#8a6a4a', trunkR: '#6f5438',
  fence: '#c9b08c', fenceL: '#b39a77', fenceR: '#a08864',
  pvA: '#5a8fcf', pvB: '#2f5a8e', pvLine: '#9cc0e6', glow: '#ffc95e', shadow: '#5a4a3c',
  kitT: '#f4f1ec', kitL: '#e2ddd5', kitR: '#d0c9bf', cable: '#4a4440', led: '#8fbf5a',
  roofFill: 'rgba(255,255,255,.12)', roofFill2: 'rgba(255,255,255,.16)', roofEdge: 'rgba(255,255,255,.85)', guide: 'rgba(90,75,60,.28)',
};

/* PV strings: [generating, idle]. */
export const STRING_COL = [['#6f98c8', '#34465c'], ['#d9a441', '#5a4a2c'], ['#5fb3a2', '#2c4f48'], ['#b58ad6', '#4a3a5a']];

/* Lights and user-coloured items. */
export const LIGHT = { default: '#ffc247', wall: '#ffc98a', scene: '#e0a02e', appliance: '#4aa3ff', swatchEdge: 'rgba(0,0,0,.15)' };
export const WHITES = [['white_candle', 2200, '#ffb347'], ['white_warm', 2700, '#ffc98a'], ['white_neutral', 4000, '#fff0d8'], ['white_day', 6000, '#eaf3ff']];
export const COLOURS = [['col_red', '#e5483d'], ['col_orange', '#f08a2c'], ['col_yellow', '#f2cc2f'], ['col_green', '#6fbf4a'], ['col_teal', '#2fb5a8'], ['col_blue', '#3f7fe0'], ['col_violet', '#7a5ce0'], ['col_pink', '#e65fa6']];

/* Camera tiles, the doorbell feed and their overlays. */
/* Security page: amber means a person or something open on every theme (the owner's choice), deeper on light glass;
   battery levels; the strip's dots ([fill, icon]) and the alarm shading. */
export const SEC = {
  dark: { amber: '#f0a24a', amberInk: '#f6b766', closed: '#6fd39a', here: '#a8e57f', crit: '#ff8a7a', low: '#f6b766', warn: '#e8d36a', ok: '#7fd9a3',
    track: 'rgba(255,255,255,.12)', band: 'rgba(91,214,196,.2)', bandEdge: '#5bd6c4', door: ['#c9d1c6', '#1b241e'], shield: ['#5bd6c4', '#0d2a26'], cam: ['#f0a24a', '#2a1704'], bell: ['#e8d36a', '#2a2204'], hi: ['#ff6b5e', '#2a0704'], ring: '#1b241e' },
  /* on light glass the words use the theme's ink; the colour stays in the bars, icons and dots */
  light: { amber: '#d27a12', amberInk: 'rgb(var(--oriel-ink))', textInk: true, closed: '#2f6b3f', here: '#3d7a1f', crit: '#c0392b', low: '#d27a12', warn: '#c9a227', ok: '#3f8a55',
    track: 'rgba(40,30,20,.12)', band: 'rgba(29,102,114,.16)', bandEdge: '#1d6672', door: ['#7d7368', '#fff'], shield: ['#1d6672', '#fff'], cam: ['#d27a12', '#2a1704'], bell: ['#9a7a00', '#fff'], hi: ['#b3261e', '#fff'], ring: '#fff' },
};

export const CAM = {
  tileA: '#4a423b', tileB: '#2a2420', video: '#0c0b0a', feed: '#1b1816', live: '#c0392b',
  text: '#fff', soft: 'rgba(255,255,255,.75)', chip: 'rgba(255,255,255,.18)', btn: 'rgba(255,255,255,.2)', btnLine: 'rgba(255,255,255,.35)',
  btnLive: 'rgba(0,0,0,.55)', shadow: 'rgba(0,0,0,.6)',
};

/* Bin collection colours: they say which bin it is, so every theme keeps them. */
export const BIN = { black: '#2b2724', brown: '#7a5a3c', green: '#3f7a3a' }; /* the mockup's colours; green darker (mockup #4f8a45) so 12 px light text reaches 4.5:1 in every theme */

/* The two thermostat lines on the Climate graph: blue and orange, a pair people with red-green colour blindness can tell apart.
   [first line, second line] for light and mid-tone glass, for Classic (its glass is darker, so it needs deeper shades to reach 3:1), and for dark glass. They are fixed in every theme (like the bin colours). */
export const LINE = { light: ['#1f5fa6', '#a85500'], classic: ['#174a85', '#8c4500'], dark: ['#6db3f2', '#f0a53a'] };

/* Vacuum extras that are not state hues. */
export const VAC = { worn: '#e0604a', activeRoom: 'rgba(79,168,184,.55)' };

/* The Living Room illustration: a picture, so it keeps its own palette in every theme. */
export const SCENE = {
  panelGlow: 'rgba(110,95,120,.55)', panelA: '#463d4c', panelB: '#221d24',
  shadow: '#14101a', floor: '#cdbd9f', rug: '#8f89a3', edge: 'rgba(255,255,255,.5)', wallEdge: 'rgba(255,255,255,.7)',
  white: '#fff', window: 'rgba(175,210,240,.4)', blind: 'rgba(255,255,255,.55)',
  wallGlow: '#ffc98a', lampOff: '#ffb26b', mood: '#7a5ce0', tvGlow: '#ff8a2a',
  sofa: ['#f1e8d8', '#d6c8b2', '#c3b49d'], back: ['#f4ecdd', '#d9ccb8', '#c7b8a2'], screen: ['#4b4242', '#3a3333', '#332d2d'],
  seam: 'rgba(120,100,80,.45)', seam2: 'rgba(120,100,80,.4)',
  tableShadow: 'rgba(0,0,0,.18)', tableTop: 'rgba(255,255,255,.4)', tableRim: '#c9a06a',
  stem: '#6b4f3a', pot: '#4a4545', leaves: ['#4f7d4a', '#5d8e55', '#3f6a3d'],
  lamp: '#2a2420', unit: ['#2a2420', '#1d1917', '#171412'], tv: ['#1a1614', '#0f0d0c', '#0a0908'],
};

/* Fallbacks for Home Assistant's own theme variables, used only by the card editor (it follows HA's theme). */
export const HA = {
  primary: '#03a9f4', primaryTint: 'rgba(3,169,244,.12)', text: '#212121', secondary: '#5f6368', disabled: '#9e9e9e',
  divider: '#e0e0e0', divider2: '#eee', divider3: '#f0f0f0', divider4: '#bdbdbd', bg2: '#eee', card: '#fff', onPrimary: '#fff',
  noteBg: 'rgba(240,180,41,.16)', noteBg2: 'rgba(240,180,41,.14)', noteText: '#8a5a00', badLine: '#f0b429',
  ok: 'rgba(67,160,71,.14)', no: 'rgba(219,68,55,.12)', overlay: 'rgba(0,0,0,.35)',
};

/* Browser console banner. */
export const BANNER = ['background:#b9dc8a;color:#1f1a17;font-weight:600', 'background:#2a2420;color:#fff'];

/* The idle clock screen is dark in every theme on purpose (a calm screen for an empty room), so its colours are fixed.
   bgA..bgC: dark warm page with a faint glow in the middle; chip: a faint lighter pill; bars: calendar colours that read on dark. */
export const IDLE = {
  bgA: '#2a231f', bgB: '#1d1815', bgC: '#14100e', time: '#efe9e2', date: '#cfc6bc', chipText: '#ece4dc', chip: 'rgba(255,255,255,.07)', chipLine: 'rgba(255,255,255,.13)',
  bars: [LINE.dark[0], STATE.green[0], '#ece4dc', LINE.dark[1]],
};

/* The Energy page's drawings (src/pages/energy-art.js): house, solar array, grid cabinet and battery, plus shared shades.
   Like the Living room drawing they keep this palette in every theme. */
export const ENERGY_ART = {
  shared1: '#ffc247', shared2: '#7da24a', shared3: '#4f8fd6', shared4: 'rgba(40,30,20,.18)', shared5: '#6b4f3a', shared6: '#4f7d4a', shared7: '#5d8e55', shared8: '#6a9c5f',
  shared9: 'rgba(255,255,255,.18)',
  house1: '#fffaf2', house2: '#e9dccb', house3: '#5a4d48', house4: '#3f3532', house5: '#3d6694', house6: '#263f63', house7: '#ffe3a8', house8: '#f3b45c',
  house9: '#ffcf87', house10: 'rgba(60,40,28,.16)', house11: 'rgba(255,255,255,.7)', house12: 'rgba(31,26,23,.08)', house13: 'rgba(255,255,255,.55)', house14: 'rgba(160,140,120,.28)',
  house15: '#f7eddd', house16: '#e3d4bf', house17: '#cdbca6', house18: '#b9a890', house19: '#fffdf8', house20: '#7a5a43', house21: '#e8c27a', house22: '#f4ead9',
  house23: 'rgba(255,255,255,.07)', house24: 'rgba(20,16,14,.35)', house25: '#8fb0d8', house26: 'rgba(143,176,216,.45)', house27: '#2b2421', house28: '#3a312d',
  house29: '#302824', house30: '#6b5d57', house31: '#8a7d76', house32: '#a2938a', house33: '#7d706a', house34: '#9c8e86', house35: '#b5a69c', house36: '#8c7f78',
  house37: '#6fa564',
  solar1: '#4a79ad', solar2: '#2d4c75', solar3: '#22395a', solar4: '#ffe7a8', solar5: '#fff', solar6: 'rgba(40,30,20,.16)', solar7: '#6f6863', solar8: '#9aa3ad',
  solar9: '#7e8790', solar10: '#d9dee3', solar11: '#9cc0e6', solar12: '#5d5752', solar13: '#4a4440', solar14: '#b9dc8a',
  grid1: '#857d74', grid2: '#6a635b', grid3: '#3d3833', grid4: '#5a544e', grid5: '#4c4742', grid6: '#403b37', grid7: '#958c82', grid8: '#5c554e', grid9: '#a39a90',
  grid10: '#7d756d', grid11: 'rgba(0,0,0,.22)', grid12: 'rgba(0,0,0,.18)', grid13: '#c9c2b8', grid14: '#f1ece4', grid15: '#22302a', grid16: '#ff8a4a', grid17: '#f2c230',
  grid18: '#2a2420', grid19: 'rgba(0,0,0,.28)',
  batt1: '#f4efe7', batt2: '#ddd4c8', batt3: '#5a534d', batt4: '#4a443f', batt5: '#3e3935', batt6: '#f7f2ea', batt7: '#c9beb1', batt8: 'rgba(0,0,0,.12)',
  batt9: '#ece5db', batt10: '#d6ccbf', batt11: '#bfb3a5', batt12: '#2a2421',
};

/* The Vacuum page's drawing (src/pages/vacuum-art.js): base station tower, ramp and robot. Unlike the Energy drawings it
   follows the theme: light themes get this white station; dark themes get a graphite one tinted by the theme's own
   colour (vacPalette in vacuum-art.js mixes it from VAC_DARK), a little lighter than the page so it stands out. */
export const VAC_LIGHT = {
  shadow: 'rgba(0,0,0,.16)', rampTop: '#efebe5', rampL: '#d6d0c7', rampR: '#c4bdb3', tray: '#e2ddd5', edge: 'rgba(0,0,0,.06)',
  towerTop: '#faf8f5', towerL: '#e2ddd6', towerR: '#c4bcb2', clean: '#8cc0df', dirty: '#b3ab97', glass: 'rgba(255,255,255,.5)',
  hatch: 'rgba(0,0,0,.04)', hatchEdge: 'rgba(0,0,0,.16)', robotFoot: '#8e877e', robotSide: '#d4cec6', robotTop: '#f6f3ef',
  robotEdge: '#b4ada3', lidarSide: '#c9c2b9', lidarTop: '#e6e1da', led: '#e39a2f', steam: 'rgba(255,255,255,.8)', outline: 'rgba(0,0,0,.22)', text: '#3a322c',
};
/* dark themes: the colours that do not follow the theme, and how each tinted surface is mixed (grey toward the theme's
   base, then lighter + or darker - by the amount) */
export const VAC_DARK = {
  grey: '#8c8c8c', toBase: 0.65,
  fixed: { shadow: 'rgba(0,0,0,.32)', edge: 'rgba(255,255,255,.1)', clean: '#7fb4d6', dirty: '#8f8a7a', glass: 'rgba(255,255,255,.3)',
    hatch: 'rgba(255,255,255,.08)', hatchEdge: 'rgba(255,255,255,.24)', led: '#e9b35c', steam: 'rgba(255,255,255,.65)', outline: 'rgba(255,255,255,.4)', text: '#f3eee8' },
  tint: { rampTop: 0.12, rampL: -0.12, rampR: -0.28, tray: 0.04, towerTop: 0.16, towerL: -0.22, towerR: -0.08,
    robotFoot: -0.7, robotSide: -0.35, robotTop: 0.08, robotEdge: 0.38, lidarSide: -0.4, lidarTop: -0.15 },
};

/* The System page (src/pages/system-art.js): the tower, the antennas, the cloud, the drives. Light themes get a warm
   white tower; dark ones a graphite one tinted by the theme (sysPalette mixes it from SYS_DARK). The glass side, the
   antenna bases and the Nova orb stay dark in every theme. Status colours are not here: they come from the theme. */
export const SYS_LIGHT = {
  shadow: 'rgba(60,45,30,.18)', top0: '#fbf8f4', top1: '#ebe4da', left0: '#cdc2b5', left1: '#b3a698', right0: '#e4dcd2', right1: '#cfc4b7',
  side0: '#d9d0c5', side1: '#f7f3ee', side2: '#cfc5b9', cap: '#fbf8f4', cloud0: '#ffffff', cloud1: '#e3dbd1', cloudEdge: '#d6ccc0', vent: '#d8cfc4',
  base0: '#3b3530', base1: '#5a524b', base2: '#342f2a', baseTop: '#5e5650', glass: '#1d1a17', glassEdge: '#2a2521', fan: '#1f1b18', blade: '#4a433d', strip: '#3a332e',
  orb0: '#5b544d', orb1: '#2b2622', orb2: '#1c1815', star: '#f4efe9', button: '#cfc4b7', buttonEdge: '#b3a698',
};
export const SYS_DARK = {
  grey: '#8c8c8c', toBase: 0.6,
  fixed: { shadow: 'rgba(0,0,0,.34)', base0: '#2a2622', base1: '#4a443e', base2: '#24201d', baseTop: '#55504a', glass: '#141210', glassEdge: '#1e1b18', fan: '#121010', blade: '#3d3833', strip: '#2c2723',
    orb0: '#5b544d', orb1: '#2b2622', orb2: '#1c1815', star: '#f4efe9' },
  tint: { top0: 0.16, top1: 0.06, left0: -0.18, left1: -0.32, right0: -0.02, right1: -0.12, side0: -0.05, side1: 0.24, side2: -0.12, cap: 0.3,
    cloud0: 0.32, cloud1: 0.1, cloudEdge: 0.4, vent: 0.28, button: 0.1, buttonEdge: -0.05 },
};

/* The Climate page (src/pages/climate-art.js): the thermostat dials, the small charts under them and the weather icons.
   Heating orange and the cold blue mean the same in every theme; the idle ring uses the theme's accent. */
export const CLIMATE = {
  dark: {
    track: 'rgba(255,255,255,.12)', heat: '#ffb35c', idle: 'rgb(var(--oriel-accent))', off: 'rgba(var(--oriel-ink),.35)', cold: '#6db3f2',
    tick: 'rgba(var(--oriel-ink),.5)', tickSoft: 'rgba(var(--oriel-ink),.25)', ink: 'rgba(var(--oriel-ink),.62)',
    knob: '#f6f3ee', dot: '#14110f', face: 'rgba(0,0,0,.18)', outside: 'rgba(var(--oriel-ink),.55)', band: 'rgba(255,179,92,.16)', glow: 'rgba(255,150,60,.28)',
    ringHeat: '#ffb35c', ringIdle: 'rgb(var(--oriel-accent))', ringOff: 'rgba(var(--oriel-ink),.6)',
    heatInk: '#ffc98a', coldInk: '#a9d3fb', heatTag: 'rgba(255,179,92,.2)', coldTag: 'rgba(109,179,242,.22)', rainBar: 'rgba(109,179,242,.8)',
  },
  light: {
    track: 'rgba(0,0,0,.1)', heat: '#c8641c', idle: 'rgb(var(--oriel-accent-strong))', off: 'rgba(var(--oriel-ink),.35)', cold: '#1f5fa6',
    tick: 'rgba(var(--oriel-ink),.5)', tickSoft: 'rgba(var(--oriel-ink),.25)', ink: 'rgba(var(--oriel-ink),.62)',
    knob: '#ffffff', dot: '#ffffff', face: 'rgba(255,255,255,.35)', outside: 'rgba(var(--oriel-ink),.5)', band: 'rgba(200,100,28,.14)', glow: 'rgba(200,100,28,.22)',
    ringHeat: '#8a3d0c', ringIdle: 'rgb(var(--oriel-accent-ink))', ringOff: 'rgba(var(--oriel-ink),.7)', /* the knob's ring: darker on light glass so it stands out from the track */
    heatInk: '#5c2805', coldInk: '#0b2f58', heatTag: 'rgba(200,100,28,.16)', coldTag: 'rgba(31,95,166,.14)', rainBar: 'rgba(31,95,166,.55)',
  },
  wx: { sun: '#ffc247', cloud: '#dfe5dc', cloudDark: '#9aa3a0', rain: '#6db3f2', snow: '#eaf3ff', bolt: '#ffc247', moon: '#e8e2c8', fog: '#b9c0bc' },
  wxLight: { sun: '#e8a21f', cloud: '#8f979b', cloudDark: '#5f676b', rain: '#2f7fc8', snow: '#6f8fb8', bolt: '#d48a00', moon: '#a8955a', fog: '#7d8589' }, /* on light glass: pale clouds would vanish */
};
