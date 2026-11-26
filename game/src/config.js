/* Ridge Runner Rescue — tuning constants.
   One job: every number the game balances on, in one place. */

var RR = window.RR || (window.RR = {});

RR.Config = {
  // Deterministic world seed: the same seed always builds the same valley.
  SEED: 20261126,
  WORLD_LENGTH: 12000,
  VALLEY_HALF_WIDTH: 260,

  // The airstrip: a flat shelf of valley floor the terrain blends down to.
  RUNWAY: { x0: 900, x1: 1500, alt: 60, z: 0 },

  // Flight envelope (metres, seconds, degrees).
  MIN_SPEED: 16,
  MAX_SPEED: 72,
  CRUISE_SPEED: 55,
  STALL_SPEED: 22,
  TAKEOFF_SPEED: 30,
  PITCH_MAX: 24,
  PITCH_RATE: 30,
  BANK_MAX: 38,
  BANK_RATE: 60,
  LATERAL_MAX: 26,
  THROTTLE_RATE: 0.55,
  AIRBRAKE_DRAG: 26,

  // Fuel and damage.
  FUEL_MAX: 100,
  FUEL_BURN_BASE: 0.3,
  FUEL_BURN_THROTTLE: 0.8,
  DAMAGE_MAX: 100,
  CRASH_SINK: 7,
  HARD_LANDING_SINK: 4.5,
  LANDING_MAX_SPEED: 42,

  // Rings: x along the valley, z across it, r radius, agl height above ground.
  RINGS: [
    { x: 1800, z: -60, r: 32, agl: 130 },
    { x: 3400, z: 70, r: 34, agl: 150 },
    { x: 5200, z: -90, r: 32, agl: 140 },
    { x: 6900, z: 40, r: 36, agl: 160 },
    { x: 8700, z: -50, r: 32, agl: 140 },
    { x: 10400, z: 80, r: 34, agl: 150 }
  ],

  // Mountain outposts waiting on supply crates.
  OUTPOSTS: [
    { x: 3500, z: -70, name: 'Pine Hut' },
    { x: 6200, z: 80, name: 'Ridge Cabin' },
    { x: 9100, z: -30, name: 'Old Mine' }
  ],

  // Timed-landing mission: fly past this point, then land before the clock ends.
  BEACON_X: 6000,
  LANDING_TIME_LIMIT: 150,

  MISSIONS: {
    rings: {
      name: 'Ring Course',
      blurb: 'Thread all six glowing rings.'
    },
    supply: {
      name: 'Supply Drop',
      blurb: 'Drop a crate on each outpost (press F).'
    },
    landing: {
      name: 'Timed Landing',
      blurb: 'Pass Beacon Ridge, land in time.'
    }
  },

  // One palette for sky, rock, snow and pine so the valley reads as one place.
  COLORS: {
    skyTop: '#6ea3d8',
    skyMid: '#a9cbe8',
    skyLow: '#e6eef4',
    sun: '#fff3c4',
    farRidge: '#93aec9',
    nearRidge: '#6d8aa5',
    ground: '#5d7a4a',
    groundHigh: '#7a7f72',
    snow: '#f2f7fb',
    river: '#4f8fc4',
    pine: '#2e5d33',
    pineSnow: '#dcead9',
    runway: '#565b63',
    runwayLine: '#f2f2e8',
    windsock: '#ff7a2f',
    ring: '#ffd94a',
    ringDone: '#7dff9a',
    hudPanel: 'rgba(8, 22, 34, 0.72)',
    hudAmber: '#ffd27a',
    hudGreen: '#7dff9a',
    hudRed: '#ff6b5e',
    hudText: '#eaf6ff',
    planeRed: '#c0392b',
    planeWhite: '#f2ede2',
    planeDark: '#2b2f36'
  }
};
