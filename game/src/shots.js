// Staged screenshot scenes behind ?shot=cover|map|quest|night.
// Each one sets the real game state to a moment a player reaches — riding the north
// road, reading the route map, lighting a beacon at dusk, sailing by lighthouse —
// then freezes it, so the same seed always renders the same frame.

export function stageShot(name, state) {
  const pl = state.player;
  state.screen = 'play';
  state.frozen = true;
  state.time = 14.25;
  state.banner = { text: '', sub: '', t: 0 };
  state.toast = { text: '', t: 0 };
  state.level = 3; state.coins = 64; state.herbs = 2; state.health = 92; state.stamina = 84;

  if (name === 'map') {
    pl.x = 2380; pl.y = 1300; pl.mode = 'foot'; pl.facing = 1;
    state.camX = pl.x; state.camY = pl.y;
    state.dayT = 0.42; state.questStage = 3; state.progress = 1; state.beaconsLit = 1;
    state.world.beacons[0].lit = true; state.shards = 9;
    state.mapOpen = true; state.biome = 'meadow';
    return;
  }
  if (name === 'quest') {
    pl.x = 3010; pl.y = 1920; pl.mode = 'foot'; pl.facing = 1; pl.moving = false;
    state.camX = 3140; state.camY = 1760; state.zoom = 0.92;
    state.dayT = 0.735; state.questStage = 3; state.progress = 2; state.beaconsLit = 2;
    state.world.beacons[0].lit = true; state.world.beacons[1].lit = true;
    state.shards = 11; state.biome = 'meadow';
    const sella = state.world.npcs.find((n) => n.id === 'sella');
    sella.x = 3310; sella.y = 1930; sella.facing = -1;
    state.dialogue = { name: 'Warden Sella', text: 'Beacon lit — two of three burning! One more at Greywatch Tower, north-east. Then the snow road to the shrine opens.' };
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: 3180 + Math.sin(i * 2.4) * 60, y: 1660 - (i % 7) * 22,
        vx: 0, vy: -30, life: 1, maxLife: 1.2, size: 3.4, color: i % 2 ? '#ff9a3c' : '#ffd94d',
      });
    }
    return;
  }
  if (name === 'night') {
    pl.x = 900; pl.y = 2520; pl.mode = 'boat'; pl.facing = -1; pl.vx = -120;
    state.world.boat.x = pl.x; state.world.boat.y = pl.y - 30;
    state.camX = 1050; state.camY = 2250; state.zoom = 0.72;
    state.dayT = 0.015; state.questStage = 3; state.progress = 1; state.beaconsLit = 1;
    state.world.beacons[0].lit = true; state.shards = 10; state.biome = 'water';
    state.banner = { text: 'Mirror Lake', sub: 'The lighthouse keeps the road home', t: 3 };
    return;
  }
  // cover: riding Bramble up the north road, village behind, windmill ahead
  pl.x = 1880; pl.y = 1660; pl.mode = 'horse'; pl.facing = 1; pl.vx = 320; pl.walkPhase = 2.2;
  state.world.horse.x = pl.x; state.world.horse.y = pl.y; state.world.horse.facing = 1;
  state.camX = 2100; state.camY = 1380; state.zoom = 0.72;
  state.dayT = 0.39; state.questStage = 2; state.progress = 0; state.shards = 8;
  state.biome = 'meadow';
  state.banner = { text: 'Emberfall Vale', sub: 'Lantern Meadow — ride the north road to Windmill Hill', t: 3 };
  const maren = state.world.npcs.find((n) => n.id === 'maren');
  maren.x = 1700; maren.y = 1780;
  const pip = state.world.npcs.find((n) => n.id === 'pip');
  pip.x = 1790; pip.y = 1730; pip.facing = 1;
  const deer = state.world.creatures.filter((c) => c.kind === 'deer');
  if (deer[0]) { deer[0].x = 2150; deer[0].y = 1500; deer[0].facing = -1; }
  if (deer[1]) { deer[1].x = 2260; deer[1].y = 1580; deer[1].facing = -1; }
}
