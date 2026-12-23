// DUSTLINE KARTS — the five desert circuits.
// Each track is a closed Catmull-Rom spline through hand-placed control
// points. We sample it once into a centerline with tangents/normals, then
// every other system (AI line, off-road test, minimap, progress) reads the
// samples. Themes repaint the same geometry five different ways.

import { makeRng } from './config.js';

const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCenterline(points) {
  const n = points.length;
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n;
    const i1 = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const p = catmull(points[(i1 + n - 1) % n], points[i1], points[(i1 + 1) % n], points[(i1 + 2) % n], t);
    pts.push(p);
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    a.seg = d; a.dist = length; length += d;
    a.tx = d ? dx / d : 1; a.ty = d ? dy / d : 0;
    a.nx = -a.ty; a.ny = a.tx;
    a.curve = 0;
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i + SAMPLES - 6) % SAMPLES], b = pts[(i + 6) % SAMPLES];
    pts[i].curve = Math.abs(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    if (pts[i].curve > Math.PI) pts[i].curve = Math.PI * 2 - pts[i].curve;
  }
  return { pts, length };
}

const P = (arr) => arr.map(([x, y]) => ({ x, y }));

export const TRACK_DEFS = [
  {
    id: 'canyon', name: 'COYOTE CANYON', sub: 'Track 1 · red rock switchbacks',
    width: 196, shortcut: 'dry riverbed cut',
    theme: { ground: '#d98a45', ground2: '#c4742f', road: '#7a4a2b', roadEdge: '#f3d9ae', kerbA: '#e23b3b', kerbB: '#fff3dd', rock: '#9c4a24', rockDark: '#6e3013', accent: '#17c3b2', sky: '#ffd9a0', deco: 'cactus' },
    points: P([[0,-820],[520,-760],[880,-420],[760,-40],[980,320],[640,640],[180,560],[-160,860],[-620,720],[-900,300],[-700,-120],[-940,-520],[-520,-840]]),
  },
  {
    id: 'oasis', name: 'MIRAGE OASIS', sub: 'Track 2 · palms and teal water',
    width: 208, shortcut: 'palm grove slalom',
    theme: { ground: '#e5b264', ground2: '#d29a45', road: '#6e5136', roadEdge: '#ffe9bd', kerbA: '#0e7c86', kerbB: '#fff3dd', rock: '#a9743f', rockDark: '#7c4f24', accent: '#06d6a0', sky: '#ffe3ae', deco: 'palm' },
    points: P([[0,-780],[460,-860],[860,-560],[900,-120],[560,140],[820,520],[420,820],[-80,640],[-420,880],[-860,560],[-760,60],[-980,-380],[-560,-720]]),
  },
  {
    id: 'salt', name: 'SALT FLAT SPRINT', sub: 'Track 3 · white pan, long straights',
    width: 224, shortcut: 'brine channel jump line',
    theme: { ground: '#efe3cc', ground2: '#e0cda6', road: '#8a6a4a', roadEdge: '#ffffff', kerbA: '#4361ee', kerbB: '#fff3dd', rock: '#c9a876', rockDark: '#9a7a4c', accent: '#ff7a2f', sky: '#fff0d0', deco: 'salt' },
    points: P([[0,-900],[700,-820],[1050,-300],[820,180],[1080,640],[520,900],[-60,720],[-560,940],[-1020,520],[-860,-60],[-1120,-560],[-620,-900]]),
  },
  {
    id: 'ruins', name: 'SUNKEN RUINS', sub: 'Track 4 · broken temples, tight gates',
    width: 184, shortcut: 'collapsed arch alley',
    theme: { ground: '#cf9450', ground2: '#b57a38', road: '#5f4630', roadEdge: '#f0d7a8', kerbA: '#9b5de5', kerbB: '#fff3dd', rock: '#8a6238', rockDark: '#5d3f1e', accent: '#f6c453', sky: '#ffdfae', deco: 'ruin' },
    points: P([[0,-760],[420,-680],[700,-900],[1020,-520],[780,-160],[1020,240],[660,420],[860,780],[320,880],[-140,620],[-520,860],[-920,480],[-720,40],[-980,-420],[-540,-780]]),
  },
  {
    id: 'storm', name: 'DUST STORM FINAL', sub: 'Track 5 · the wall of sand',
    width: 200, shortcut: 'storm eye center cut',
    theme: { ground: '#c97e35', ground2: '#a86424', road: '#63402a', roadEdge: '#ffd9a0', kerbA: '#ff4d8d', kerbB: '#fff3dd', rock: '#7c3f1c', rockDark: '#52260e', accent: '#54d8ff', sky: '#ffc98a', deco: 'storm' },
    points: P([[0,-860],[560,-780],[940,-460],[700,-60],[1000,300],[620,620],[220,480],[-80,880],[-560,760],[-940,360],[-720,-80],[-1000,-500],[-560,-860]]),
  },
];

export function buildTrack(def, seed) {
  const { pts, length } = buildCenterline(def.points);
  const rng = makeRng(seed * 7919 + def.id.length * 131);
  // Item boxes in rows across the road, boost pads on corner exits.
  const itemRows = [];
  for (let f = 0.06; f < 1; f += 0.11) itemRows.push(f);
  const boxes = [];
  for (const f of itemRows) {
    const c = pts[Math.floor(f * SAMPLES) % SAMPLES];
    for (const off of [-0.55, 0, 0.55]) {
      boxes.push({ x: c.x + c.nx * off * def.width * 0.5, y: c.y + c.ny * off * def.width * 0.5, taken: 0, phase: rng() * 6.28 });
    }
  }
  const pads = [];
  for (let i = 40; i < SAMPLES; i += 90) {
    if (pts[i].curve > 0.22) {
      const c = pts[(i + 26) % SAMPLES];
      pads.push({ x: c.x, y: c.y, angle: Math.atan2(c.ty, c.tx), cool: 0 });
    }
  }
  // Scenery anchors scattered off-road, deterministic per track.
  const deco = [];
  for (let i = 0; i < 260; i++) {
    const c = pts[Math.floor(rng() * SAMPLES)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = def.width * (0.75 + rng() * 2.6);
    deco.push({
      x: c.x + c.nx * side * off + (rng() - 0.5) * 160,
      y: c.y + c.ny * side * off + (rng() - 0.5) * 160,
      kind: Math.floor(rng() * 4), size: 0.7 + rng() * 1.1, rot: rng() * 6.28, seed: rng(),
    });
  }
  return { def, pts, length, boxes, pads, deco, samples: SAMPLES };
}

// Nearest centerline sample to (x,y), searching around a hint index first.
export function nearestSample(track, x, y, hint) {
  const pts = track.pts, n = track.samples;
  let best = hint || 0, bestD = Infinity;
  const search = (from, to) => {
    for (let i = from; i <= to; i++) {
      const p = pts[((i % n) + n) % n];
      const dx = p.x - x, dy = p.y - y, d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = ((i % n) + n) % n; }
    }
  };
  if (hint != null) search(hint - 40, hint + 40);
  if (bestD > 420 * 420) { bestD = Infinity; search(0, n - 1); }
  const p = pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, point: p, lateral, dist: Math.sqrt(bestD) };
}

export function sampleAt(track, frac) {
  const i = ((Math.floor(frac * track.samples) % track.samples) + track.samples) % track.samples;
  return track.pts[i];
}
