// tracks.js — the four Velvet Comet cup circuits and the segment builder that turns
// each circuit's section list into the pseudo-3D road the renderer walks.
// A section is [segments, curve, hill]: curve bends the road sideways, hill lifts it.

export const SEG_LEN = 200;          // world units per road segment
export const ROAD_W = 2100;          // half-width of the tarmac in world units
export const RUMBLE = 3;             // segments per red/white rumble stripe

export const TRACKS = [
  {
    id: 'velvet-harbor', name: 'Velvet Harbor', laps: 3,
    tagline: 'Sunset quay, lighthouse hairpin, golden shortcut ramp',
    sky: ['#2a1454', '#7b2d6e', '#e2603f', '#ffb347'], sea: '#274b8f', sun: '#ffd76e',
    grassA: '#2e7d5b', grassB: '#278052', roadA: '#4a4a58', roadB: '#43434f',
    rumbleA: '#e33f4e', rumbleB: '#f6f0e6', lane: '#ffe9c9', fog: '#e88a5a',
    decor: 'harbor', shortcutAt: 0.62,
    sections: [
      [25, 0, 0], [30, 1.2, 6], [26, -2.0, 10], [22, 0, -8], [34, 3.4, 14],
      [24, -1.4, 4], [28, 0, 18], [30, -3.8, -6], [22, 1.6, 0], [36, 4.6, 10],
      [26, -2.6, -14], [24, 0, 6], [30, 2.2, 12], [28, -4.4, 0], [24, 0.8, -10],
      [32, 0, 0],
    ],
  },
  {
    id: 'lantern-alley', name: 'Lantern Alley', laps: 3,
    tagline: 'Neon night market, lantern gates, tight S-bends',
    sky: ['#070b2e', '#1b1f5e', '#4a2a7a', '#8a3d7a'], sea: '#101d4a', sun: '#f4f1ff',
    grassA: '#1d3a4a', grassB: '#1a3342', roadA: '#33333f', roadB: '#2c2c37',
    rumbleA: '#ffb347', rumbleB: '#2a2a3a', lane: '#9be7ff', fog: '#4a3a7a',
    decor: 'lantern', shortcutAt: 0.45,
    sections: [
      [22, 0, 0], [26, -3.0, 4], [26, 3.0, 4], [20, 0, 10], [34, -4.8, 0],
      [22, 1.8, -6], [30, 4.2, 8], [24, -1.2, 14], [30, -4.0, -10], [22, 0, 0],
      [28, 3.6, 6], [28, -3.6, 6], [24, 0.6, -8], [32, 0, 0],
    ],
  },
  {
    id: 'dune-comet', name: 'Dune Comet', laps: 3,
    tagline: 'Golden dunes and oasis sweepers',
    sky: ['#3a6ea8', '#7ab5d8', '#f2c879', '#ffe3a3'], sea: '#3a8ea8', sun: '#fff3c4',
    grassA: '#d8a85a', grassB: '#cf9c4e', roadA: '#5a5148', roadB: '#524a41',
    rumbleA: '#c94f30', rumbleB: '#f6e8d0', lane: '#fff3d0', fog: '#f2c879',
    decor: 'dune', shortcutAt: 0.55,
    sections: [
      [30, 0, 4], [36, 2.4, 16], [28, -1.8, -12], [24, 0, 0], [38, 3.8, 20],
      [26, -3.2, -16], [30, 1.4, 8], [34, -4.4, 12], [24, 0, -6], [30, 2.8, 14],
      [28, -2.2, -10], [34, 0, 0],
    ],
  },
  {
    id: 'frostbite-falls', name: 'Frostbite Falls', laps: 3,
    tagline: 'Aurora ice and frozen falls',
    sky: ['#06182e', '#0e3a5e', '#1e7a6e', '#7ae8c9'], sea: '#0e2a4a', sun: '#e8fff6',
    grassA: '#cfe8f2', grassB: '#bcdcee', roadA: '#5a6a7a', roadB: '#526273',
    rumbleA: '#2a9db8', rumbleB: '#ffffff', lane: '#e8fbff', fog: '#7ab8c9',
    decor: 'frost', shortcutAt: 0.7,
    sections: [
      [24, 0, 0], [30, 3.2, 12], [24, -3.2, 12], [26, 0, -14], [36, -4.6, 6],
      [24, 2.0, 16], [30, 4.4, -8], [26, -1.6, 0], [32, -3.8, 14], [24, 0.8, -12],
      [28, 2.6, 4], [30, 0, 0],
    ],
  },
];

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

// Deterministic decoration scatter so every visit to a track looks the same.
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack(def, seed = 7) {
  const segments = [];
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.world.y : 0);
  const addSegment = (curve, yy) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y: yy, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], karts: [], itemRow: false, boostPad: false, shortcut: false,
      fog: 0, clip: 0, looped: false, color: Math.floor(n / RUMBLE) % 2,
    });
  };
  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = lastY(), endY = startY + hill * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };
  for (const [rawLen, curve, hill] of def.sections) {
    const len = rawLen * 3; // section lists are authored compact; a lap runs ~35s
    const third = Math.floor(len / 3);
    addRoad(third, len - third * 2, third, curve, hill);
    y = lastY();
  }
  // Hills are authored as deltas, so remove the net climb as a gentle ramp and
  // soften the whole profile: the loop then joins at segment 0 with no cliff.
  const totalSegs = segments.length;
  const netClimb = segments[totalSegs - 1].p2.world.y;
  for (let n = 0; n < totalSegs; n++) {
    const seg = segments[n];
    seg.p1.world.y = (seg.p1.world.y - netClimb * (n / totalSegs)) * 0.32;
    seg.p2.world.y = (seg.p2.world.y - netClimb * ((n + 1) / totalSegs)) * 0.32;
  }
  segments[0].p1.world.y = 0;
  segments[totalSegs - 1].p2.world.y = 0;
  decorate(def, segments, seededRand(seed * 977 + def.id.length * 131));
  const trackLength = segments.length * SEG_LEN;
  return { def, segments, trackLength, outline: buildOutline(segments) };
}

function decorate(def, segments, rnd) {
  const total = segments.length;
  const kinds = {
    harbor: ['palm', 'lamp', 'crate', 'palm', 'banner', 'lamp', 'rock'],
    lantern: ['lantern', 'stall', 'lantern', 'banner', 'lamp', 'stall'],
    dune: ['cactus', 'rock', 'palm', 'banner', 'cactus', 'lamp'],
    frost: ['pine', 'snowman', 'lamp', 'pine', 'banner', 'rock'],
  }[def.decor];
  for (let n = 8; n < total; n++) {
    const seg = segments[n];
    if (n % 4 === 0) seg.sprites.push({ kind: kinds[Math.floor(rnd() * kinds.length)], offset: -1.9 - rnd() * 2.4, scale: 0.9 + rnd() * 0.7 });
    if (n % 4 === 2) seg.sprites.push({ kind: kinds[Math.floor(rnd() * kinds.length)], offset: 1.9 + rnd() * 2.4, scale: 0.9 + rnd() * 0.7 });
    if (n % 37 === 0) seg.sprites.push({ kind: 'grandstand', offset: -3.4, scale: 1.05 });
    if (n % 53 === 0) seg.sprites.push({ kind: 'billboard', offset: 3.1, scale: 0.95 });
  }
  // Item-box rows: five glowing boxes across the tarmac, eight rows a lap.
  for (let r = 0; r < 8; r++) {
    const n = Math.floor(total * (0.08 + r * 0.115)) % total;
    segments[n].itemRow = true;
  }
  // Comet boost pads on straights, and the golden shortcut ramp.
  for (let r = 0; r < 5; r++) segments[Math.floor(total * (0.16 + r * 0.19)) % total].boostPad = true;
  const sc = Math.floor(total * def.shortcutAt);
  for (let n = 0; n < 6; n++) segments[(sc + n) % total].shortcut = true;
  segments[sc].sprites.push({ kind: 'shortcutSign', offset: 1.55, scale: 0.9 });
  segments[(sc + 2) % total].sprites.push({ kind: 'ramp', offset: 0.62, scale: 1.1 });
  // Start gantry + checkered finish strip live on segment 2.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, scale: 1.6 });
  segments[3].finish = true;
  segments[4].finish = true;
}

// Minimap outline: a closed loop whose radius swells and pinches with the
// circuit's smoothed curvature, so each track's map has its own silhouette
// and a kart's progress fraction lands on the right part of the loop.
export function buildOutline(segments) {
  const pts = [];
  const total = segments.length;
  const smoothCurve = (i) => {
    let sum = 0;
    for (let k = -18; k <= 18; k += 6) sum += segments[(i + k + total) % total].curve;
    return sum / 7;
  };
  for (let n = 0; n < total; n += 4) {
    const f = n / total;
    const angle = f * Math.PI * 2 - Math.PI / 2;
    const radius = 0.36 + smoothCurve(n) * 0.028 + Math.sin(f * Math.PI * 6) * 0.045;
    pts.push({ x: 0.5 + Math.cos(angle) * radius * 1.18, y: 0.5 + Math.sin(angle) * radius });
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  return pts.map(p => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

export function percentRemaining(z) { return (z % SEG_LEN) / SEG_LEN; }
