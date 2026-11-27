// Every tuning number, colour and mission in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Distances are metres, altitudes feet, speeds knots.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

export const PLANE = {
  minSpeed: 55,
  maxSpeed: 230,
  cruiseSpeed: 140,
  throttleRate: 55, // knots per second while W or S is held
  bankRate: 120, // degrees per second toward the held bank
  maxBank: 55,
  turnRate: 0.55, // heading degrees per second per degree of bank
  climbRate: 26, // feet per second per degree of pitch at cruise
  maxPitch: 22,
  latRate: 1.15, // metres per second of sideways drift per degree of bank
  startAlt: 1400,
  maxAlt: 4200,
};

export const FUEL = {
  capacity: 100,
  burnIdle: 0.3, // per second at minimum throttle
  burnFull: 1.15, // per second at full throttle
  canAmount: 34,
};

export const HULL = { capacity: 100, hazardDamage: 16, scrapeDamage: 10 };

export const RING = {
  points: 100,
  comboStep: 25, // extra points per consecutive ring, capped by comboCap
  comboCap: 8,
  fuelBonus: 2.5, // fuel returned for a clean ring
};

export const MISSIONS = [
  {
    name: 'Sortie 1 — Ring Run',
    brief: 'Fly through 8 golden rings.',
    rings: 8,
    ringRadius: 150,
    spacing: 900,
    hazards: 3,
    cans: 2,
    landing: false,
  },
  {
    name: 'Sortie 2 — Canyon Dash',
    brief: '10 tighter rings. Mind the storm cells.',
    rings: 10,
    ringRadius: 118,
    spacing: 760,
    hazards: 6,
    cans: 3,
    landing: false,
  },
  {
    name: 'Sortie 3 — Home Landing',
    brief: '6 rings, then land on the runway: slow, low, centred.',
    rings: 6,
    ringRadius: 128,
    spacing: 820,
    hazards: 4,
    cans: 2,
    landing: true,
  },
];

export const RUNWAY = {
  length: 1400, // metres of runway after the last ring
  halfWidth: 55, // metres either side of centreline that still counts
  maxTouchSpeed: 118,
  maxTouchAlt: 130,
};

export const PALETTE = {
  skyTop: '#2f6fb4',
  skyMid: '#7db8e8',
  skyLow: '#cfe8f7',
  sun: '#fff3b0',
  mountainFar: '#7d9bbd',
  mountainNear: '#4f7a5e',
  fieldA: '#58a34c',
  fieldB: '#6db75c',
  fieldC: '#c9b458',
  river: '#4aa3d8',
  runway: '#3c4148',
  runwayLine: '#f5f5f0',
  ring: '#ffb703',
  ringInner: '#ffe08a',
  can: '#e63946',
  storm: '#5a6577',
  planeBody: '#e8edf2',
  planeTrim: '#d1495b',
  planeDark: '#2b3440',
  canopy: '#8fd0e8',
  hudText: '#ffffff',
  hudDim: '#cfe3f5',
  hudPanel: 'rgba(8, 24, 44, 0.55)',
  good: '#7be495',
  warn: '#ffd166',
  bad: '#ff6b6b',
  panel: 'rgba(8, 24, 44, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sky-courier-ring-run.best';
