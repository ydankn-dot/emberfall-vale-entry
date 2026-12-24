// Emberfall Vale tuning: world size, biomes, landmarks, palette and controls text.
// One clear job: every number and name the rest of the game agrees on lives here.

export const WORLD = { width: 4800, height: 3600 };
export const VIEW = { width: 1280, height: 720 };
export const DAY_SECONDS = 360; // one full day/night cycle in six minutes of play

export const PLAYER = {
  radius: 20, walkSpeed: 235, runSpeed: 360, horseSpeed: 540, boatSpeed: 330, swimSpeed: 120,
  maxHealth: 100, maxStamina: 100, swingRange: 96, swingDamage: 34,
};

export const BIOMES = {
  meadow:  { name: 'Lantern Meadow', ground: '#79b657', ground2: '#6cab4e', speck: '#8fc96f' },
  forest:  { name: 'Whisperpine Forest', ground: '#4d8a4c', ground2: '#437c42', speck: '#5d9c57' },
  desert:  { name: 'Suncracked Dunes', ground: '#e3c078', ground2: '#d9b468', speck: '#efcf8d' },
  snow:    { name: 'Frostveil Peaks', ground: '#e8f1f4', ground2: '#d9e7ee', speck: '#ffffff' },
  rock:    { name: 'Greywatch Highlands', ground: '#9aa08e', ground2: '#8d9280', speck: '#aeb39e' },
  marsh:   { name: 'Firefly Marsh', ground: '#5f9a6a', ground2: '#548c5f', speck: '#74b07c' },
  beach:   { name: 'Mirror Lake Shore', ground: '#ecd9a0', ground2: '#e2cb8c', speck: '#f6e7b8' },
  water:   { name: 'Mirror Lake', ground: '#3f8fb8', ground2: '#357fa8', speck: '#6db8d8' },
  village: { name: 'Lantern Village', ground: '#84ba5e', ground2: '#78ad54', speck: '#97cb72' },
};

// Landmarks pull the player across the vale; each one is labelled on the big map.
export const LANDMARKS = [
  { id: 'village',   name: 'Lantern Village',  x: 1500, y: 1950, icon: '⌂' },
  { id: 'windmill',  name: 'Windmill Hill',    x: 2380, y: 1180, icon: '✦' },
  { id: 'stones',    name: 'Stone Circle',     x: 3180, y: 1750, icon: '◉' },
  { id: 'lighthouse',name: 'Lake Lighthouse',  x: 620,  y: 2080, icon: '☀' },
  { id: 'dock',      name: 'Mirror Dock',      x: 1180, y: 2520, icon: '⚓' },
  { id: 'tower',     name: 'Greywatch Tower',  x: 3520, y: 980,  icon: '♜' },
  { id: 'oasis',     name: 'Oasis of Bells',   x: 4050, y: 2720, icon: '♫' },
  { id: 'cave',      name: 'Crystal Cave',     x: 2780, y: 2620, icon: '◆' },
  { id: 'shrine',    name: 'Great Lantern Shrine', x: 3980, y: 560, icon: '✺' },
  { id: 'arch',      name: 'Ruined Arch',      x: 2050, y: 2980, icon: '∩' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads are the route network: village to every landmark a quest sends you to.
export const ROADS = [
  [[620, 2080], [1050, 2050], [1500, 1950], [1950, 1650], [2380, 1180], [2950, 1020], [3520, 980], [3980, 560]],
  [[1500, 1950], [2250, 1880], [3180, 1750], [3600, 2200], [4050, 2720]],
  [[1500, 1950], [1350, 2250], [1180, 2520], [1600, 2850], [2050, 2980], [2780, 2620], [3400, 2650], [4050, 2720]],
  [[2380, 1180], [2750, 1450], [3180, 1750]],
  [[3180, 1750], [3520, 980]],
];

export const PALETTE = {
  ink: '#20301f', paper: '#fff7e0', panel: 'rgba(24,38,28,0.82)', panelEdge: '#d9b96a',
  gold: '#f2c14e', ember: '#ff9a3c', heart: '#e5534b', stamina: '#7ed957', text: '#fff7e0',
  muted: '#d8e6c8', route: '#ffe27a', danger: '#ff6b5e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", serif';

export const CONTROLS = [
  ['W A S D / Arrows', 'walk the vale'],
  ['Shift', 'run (stamina)'],
  ['E', 'talk · mount horse · board boat · light beacon · open chest'],
  ['Space / Click', 'swing your lantern staff'],
  ['M', 'big map with route'],
  ['Mouse wheel', 'camera zoom'],
  ['H', 'help'], ['P / Esc', 'pause'], ['N', 'sound on/off'],
];
