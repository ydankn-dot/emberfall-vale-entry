// World generation: seeded terrain, biomes, roads, props, people and creatures.
// The same seed always builds the same vale, so screenshots and saves agree.
import { WORLD, ROADS, LANDMARKS } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = ((h ^ (h >> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const LAKE = { x: 880, y: 2820, rx: 760, ry: 540 };
export function lakeDistance(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function biomeAt(x, y) {
  // Sine wobble keeps biome borders organic instead of ruler-straight rectangles.
  const wobble = Math.sin(x * 0.0016 + y * 0.0011) * 190 + Math.sin(y * 0.0023 - x * 0.0007) * 130;
  const lake = lakeDistance(x + wobble * 0.12, y);
  if (lake < 0.92) return 'water';
  if (lake < 1.08) return 'beach';
  const village = Math.hypot(x - 1500, y - 1950);
  if (village < 330 + wobble * 0.25) return 'village';
  if (y < 820 + wobble && x > 2550 + wobble * 0.6) return 'snow';
  if (y < 1080 + wobble && x > 3200 + wobble * 0.5) return 'rock';
  if (x > 3350 + wobble && y > 2050 + wobble * 0.7) return 'desert';
  if (x < 1650 + wobble && y < 1450 + wobble * 0.8) return 'forest';
  if (x < 900 + wobble * 0.6 && y > 1500 && y < 2300 + wobble * 0.5) return 'marsh';
  if (x > 2700 + wobble * 0.7 && y < 1500 + wobble) return 'rock';
  return 'meadow';
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) for (let i = 0; i + 1 < road.length; i++) {
    const d = segmentDistance(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}
export const isWater = (x, y) => biomeAt(x, y) === 'water';

function scatter(rng, count, accept) {
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = 80 + rng() * (WORLD.width - 160), y = 80 + rng() * (WORLD.height - 160);
    const kind = accept(x, y, rng);
    if (kind) out.push({ kind, x, y, s: 0.75 + rng() * 0.7, v: rng(), phase: rng() * 6.28 });
  }
  return out;
}

export function buildWorld(seed = 20261224) {
  const rng = makeRng(seed);
  const clearOfRoads = (x, y, pad = 70) => roadDistance(x, y) > pad
    && LANDMARKS.every((l) => Math.hypot(x - l.x, y - l.y) > 150);

  const trees = scatter(rng, 620, (x, y, r) => {
    const b = biomeAt(x, y);
    if (!clearOfRoads(x, y)) return null;
    if (b === 'forest') return r() < 0.85 ? 'pine' : 'oak';
    if (b === 'meadow' || b === 'village') return r() < 0.16 ? (r() < 0.5 ? 'oak' : 'blossom') : null;
    if (b === 'marsh') return r() < 0.3 ? 'willow' : null;
    if (b === 'snow') return r() < 0.22 ? 'snowpine' : null;
    if (b === 'desert') return r() < 0.1 ? 'cactus' : null;
    return null;
  });
  const rocks = scatter(rng, 300, (x, y, r) => {
    const b = biomeAt(x, y);
    if (b === 'water' || !clearOfRoads(x, y, 46)) return null;
    if (b === 'rock' || b === 'snow') return r() < 0.75 ? (r() < 0.4 ? 'peak' : 'boulder') : null;
    if (b === 'desert') return r() < 0.35 ? 'dune' : null;
    return r() < 0.1 ? 'boulder' : null;
  });
  const flora = scatter(rng, 900, (x, y, r) => {
    const b = biomeAt(x, y);
    if (b === 'water') return null;
    if (b === 'meadow' || b === 'village') return r() < 0.7 ? 'flowers' : 'grass';
    if (b === 'forest' || b === 'marsh') return r() < 0.5 ? 'fern' : 'grass';
    if (b === 'desert') return r() < 0.4 ? 'tuft' : null;
    if (b === 'snow') return r() < 0.25 ? 'tuft' : null;
    return 'grass';
  });
  const crystals = scatter(rng, 60, (x, y, r) => {
    const b = biomeAt(x, y);
    const nearCave = Math.hypot(x - 2780, y - 2620) < 520;
    return (nearCave || b === 'rock') && clearOfRoads(x, y, 40) && r() < 0.8 ? 'crystal' : null;
  });

  // Fixed set dressing: houses, landmark structures, fences and lamps.
  const structures = [];
  const house = (x, y, roof, s = 1) => structures.push({ kind: 'house', x, y, roof, s, v: rng(), phase: 0 });
  house(1330, 1830, '#b5533c'); house(1660, 1840, '#7a5aa0'); house(1420, 2100, '#3f7f8c');
  house(1640, 2090, '#c98a2e'); house(1240, 1980, '#8c4a6b', 0.9); house(1780, 1970, '#4f7d4a', 0.9);
  house(2280, 1300, '#b5533c', 0.9); house(3980, 2850, '#c98a2e', 0.9); house(1080, 2400, '#3f7f8c', 0.85);
  structures.push(
    { kind: 'windmill', x: 2380, y: 1180, s: 1, v: 0, phase: 0 },
    { kind: 'lighthouse', x: 620, y: 2080, s: 1, v: 0, phase: 0 },
    { kind: 'tower', x: 3520, y: 980, s: 1, v: 0, phase: 0 },
    { kind: 'shrine', x: 3980, y: 560, s: 1, v: 0, phase: 0 },
    { kind: 'cave', x: 2780, y: 2620, s: 1, v: 0, phase: 0 },
    { kind: 'arch', x: 2050, y: 2980, s: 1, v: 0, phase: 0 },
    { kind: 'dock', x: 1180, y: 2520, s: 1, v: 0, phase: 0 },
    { kind: 'oasis', x: 4050, y: 2720, s: 1, v: 0, phase: 0 },
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    structures.push({ kind: 'standingStone', x: 3180 + Math.cos(a) * 150, y: 1750 + Math.sin(a) * 118, s: 0.9 + rng() * 0.4, v: rng(), phase: a });
  }
  for (const road of ROADS) for (let i = 0; i + 1 < road.length; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 420);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      structures.push({ kind: 'lamp', x: ax + (bx - ax) * t + 44, y: ay + (by - ay) * t + 30, s: 1, v: rng(), phase: 0 });
    }
  }

  const beacons = [
    { id: 'beacon-lake', name: 'Lighthouse Beacon', x: 700, y: 1990, lit: false },
    { id: 'beacon-stones', name: 'Stone Circle Beacon', x: 3180, y: 1750, lit: false },
    { id: 'beacon-tower', name: 'Greywatch Beacon', x: 3600, y: 1080, lit: false },
  ];
  const chests = [
    { x: 4120, y: 2620, opened: false, coins: 40 }, { x: 2700, y: 2520, opened: false, coins: 35 },
    { x: 2050, y: 2880, opened: false, coins: 30 }, { x: 760, y: 900, opened: false, coins: 30 },
    { x: 4400, y: 1500, opened: false, coins: 45 }, { x: 3900, y: 700, opened: false, coins: 50 },
  ];
  const signs = [
    { x: 1620, y: 1880, text: 'North road: Windmill Hill, Greywatch Tower, the Shrine.' },
    { x: 1800, y: 1960, text: 'East road: Stone Circle, then the Oasis of Bells.' },
    { x: 1400, y: 2180, text: 'South road: Mirror Dock, Ruined Arch, Crystal Cave.' },
    { x: 980, y: 2020, text: 'West road: Lake Lighthouse. Mind the marsh fireflies.' },
  ];

  const npcs = [
    { id: 'maren', name: 'Elder Maren', role: 'quest', x: 1500, y: 1900, homeX: 1500, homeY: 1900, coat: '#7a5aa0', phase: 0 },
    { id: 'tobin', name: 'Miller Tobin', role: 'quest', x: 2330, y: 1260, homeX: 2330, homeY: 1260, coat: '#c98a2e', phase: 1 },
    { id: 'sella', name: 'Warden Sella', role: 'quest', x: 3560, y: 1060, homeX: 3560, homeY: 1060, coat: '#3f7f8c', phase: 2 },
    { id: 'pip', name: 'Pip the baker', role: 'villager', x: 1410, y: 1990, homeX: 1410, homeY: 1990, coat: '#e0e6da', phase: 3 },
    { id: 'fen', name: 'Old Fen', role: 'villager', x: 1210, y: 2460, homeX: 1210, homeY: 2460, coat: '#5a7d4a', phase: 4 },
    { id: 'runa', name: 'Runa the smith', role: 'villager', x: 1610, y: 2010, homeX: 1610, homeY: 2010, coat: '#8c4a3c', phase: 5 },
    { id: 'ash', name: 'Little Ash', role: 'villager', x: 1560, y: 1830, homeX: 1560, homeY: 1830, coat: '#e0a13c', phase: 6 },
  ].map((n) => ({ ...n, vx: 0, vy: 0, wanderT: rng() * 4, facing: 1 }));

  const creatures = [];
  const creature = (kind, x, y) => creatures.push({
    kind, x, y, homeX: x, homeY: y, vx: 0, vy: 0, hp: kind === 'wolf' ? 70 : 40,
    phase: rng() * 6.28, wanderT: rng() * 3, facing: 1, hurtT: 0, dead: false,
  });
  for (let i = 0; i < 14; i++) creature('deer', 500 + rng() * 2600, 500 + rng() * 1800);
  for (let i = 0; i < 8; i++) creature('fox', 400 + rng() * 2200, 600 + rng() * 2000);
  for (let i = 0; i < 10; i++) creature('rabbit', 900 + rng() * 2600, 1200 + rng() * 1800);
  for (let i = 0; i < 7; i++) creature('wolf', 3000 + rng() * 1500, 500 + rng() * 1400);
  for (let i = 0; i < 16; i++) creature('bird', rng() * WORLD.width, rng() * WORLD.height);

  // Pickups: quest shards near the meadow first, then a vale-wide treasure trail.
  const pickups = [];
  const shardSpots = [[1750, 1800], [1950, 1620], [1650, 1550], [2100, 1850], [1850, 2050], [2250, 1550], [1450, 1650]];
  for (const [x, y] of shardSpots) pickups.push({ kind: 'shard', x, y, taken: false, phase: rng() * 6.28 });
  for (let i = 0; i < 33; i++) {
    let x = 0, y = 0, tries = 0;
    do { x = 150 + rng() * (WORLD.width - 300); y = 150 + rng() * (WORLD.height - 300); tries++; }
    while (isWater(x, y) && tries < 30);
    pickups.push({ kind: i % 3 === 0 ? 'coin' : 'shard', x, y, taken: false, phase: rng() * 6.28 });
  }
  const herbSpots = [[3720, 820], [3880, 700], [4050, 860], [3650, 640], [4200, 700]];
  for (const [x, y] of herbSpots) pickups.push({ kind: 'moonherb', x, y, taken: false, phase: rng() * 6.28 });
  for (let i = 0; i < 18; i++) {
    const x = 300 + rng() * (WORLD.width - 600), y = 300 + rng() * (WORLD.height - 600);
    if (!isWater(x, y)) pickups.push({ kind: 'herb', x, y, taken: false, phase: rng() * 6.28 });
  }

  return {
    props: [...flora, ...crystals, ...trees, ...rocks],
    structures, beacons, chests, signs, npcs, creatures, pickups,
    horse: { name: 'Bramble', x: 1690, y: 2160, facing: -1, phase: 0 },
    boat: { x: 1240, y: 2600, facing: 1, phase: 0 },
  };
}
