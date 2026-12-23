// DUSTLINE KARTS — shared constants: physics, palette, racers, items.
// The whole game is tuned from here so every module reads the same numbers.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_SCALE = 1; // world units are pixels at zoom 1

export const RACE = {
  racers: 12,
  laps: 3,
  countdown: 3.2,
  gridRows: 6,
  gridCols: 2,
};

export const KART = {
  radius: 17,
  accel: 340,
  brake: 520,
  reverseMax: 120,
  topSpeed: 392,
  grip: 7.5, // lateral velocity kill rate, per second
  driftGrip: 2.1,
  steer: 2.55, // radians per second at full lock
  steerSpeedRef: 300,
  offroadDrag: 0.55, // top-speed multiplier on sand
  wallBounce: 0.35,
};

export const SLIPSTREAM = {
  range: 150, // px behind a rival that still counts as drafting
  cone: 0.42, // radians either side of straight-ahead
  chainTime: 1.15, // seconds of clean draft to add one chain link
  maxChain: 3,
  boostPerChain: [0, 0.9, 1.5, 2.6], // seconds of boost granted at chain 1..3
  boostPower: [0, 1.16, 1.3, 1.52], // top-speed multiplier while boosting
  decay: 2.6, // seconds without draft before the chain drops a link
};

export const ITEMS = [
  { id: 'turbo', name: 'Turbo Cactus', glyph: '🌵', color: '#39d98a', blurb: 'instant boost' },
  { id: 'devil', name: 'Dust Devil', glyph: '🌪', color: '#ffb454', blurb: 'spin the kart ahead' },
  { id: 'mirage', name: 'Mirage Shield', glyph: '🫧', color: '#54d8ff', blurb: 'block one hit' },
  { id: 'tumble', name: 'Tumbleweed Bomb', glyph: '💣', color: '#ff6b5e', blurb: 'drop a trap' },
  { id: 'flare', name: 'Sun Flare', glyph: '☀', color: '#ffe45e', blurb: 'blind rivals nearby' },
  { id: 'oasis', name: 'Oasis Surge', glyph: '💧', color: '#3ee6c4', blurb: 'boost + clean chain' },
];

// Twelve desert racers. The player is always index 0 (you, teal scarf).
export const RACERS = [
  { name: 'YOU', color: '#12b5a5', trim: '#e8fff9', skill: 1.0 },
  { name: 'SAHARA SUE', color: '#ff7a2f', trim: '#fff1e0', skill: 0.985 },
  { name: 'COYOTE KAI', color: '#e23b3b', trim: '#ffe9e9', skill: 0.978 },
  { name: 'MIRAGE MIA', color: '#9b5de5', trim: '#f3e8ff', skill: 0.972 },
  { name: 'DUNE DUKE', color: '#f2b705', trim: '#fff7d6', skill: 0.966 },
  { name: 'CACTUS CAL', color: '#2fbf71', trim: '#e4fff0', skill: 0.96 },
  { name: 'VIPER VERA', color: '#00a8e8', trim: '#e0f6ff', skill: 0.954 },
  { name: 'EMBER ELI', color: '#ff4d8d', trim: '#ffe6f1', skill: 0.948 },
  { name: 'GRAVEL GUS', color: '#8d99ae', trim: '#eef2f7', skill: 0.942 },
  { name: 'OASIS ONA', color: '#06d6a0', trim: '#e2fff5', skill: 0.936 },
  { name: 'RUSTY RUE', color: '#b5651d', trim: '#f7e8d8', skill: 0.93 },
  { name: 'ZEPHYR ZED', color: '#4361ee', trim: '#e6ebff', skill: 0.924 },
];

export const PALETTE = {
  ink: '#2a1408',
  sand: '#e8a558',
  sandDark: '#c97e35',
  rock: '#8a4b2a',
  rockDark: '#5e2f18',
  teal: '#0e7c86',
  tealBright: '#17c3b2',
  cream: '#fff3dd',
  gold: '#f6c453',
  goldDark: '#b97f1e',
  sky: '#ffd9a0',
};

// Small deterministic RNG so ?seed= screenshots render identically every time.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
