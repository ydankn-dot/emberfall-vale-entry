// Game state and rules: movement, mounts, combat, quests, weather and discovery.
// Rendering lives in render-world.js / render-hud.js; this file only simulates.
import { WORLD, PLAYER, DAY_SECONDS, BIOMES } from './config.js';
import { buildWorld, biomeAt, isWater, roadDistance } from './worldgen.js';
import { DIALOGUE } from './quests.js';
import { sfx, toggleMute } from './audio.js';

export function createGame(seed = 20261224) {
  return {
    screen: 'title', frozen: false, time: 0, dayT: 0.36, weather: 'clear', weatherT: 140,
    world: buildWorld(seed),
    player: {
      x: 1500, y: 2050, vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
      mode: 'foot', swimming: false, swingT: 0, swingCooldown: 0, hurtT: 0,
    },
    camX: 1500, camY: 1980, zoom: 1,
    health: 100, stamina: 100, level: 1, xp: 0, coins: 12, shards: 0, herbs: 0,
    questStage: 0, progress: 0, beaconsLit: 0, questMarkerNpcId: 'maren',
    biome: 'village', banner: { text: '', sub: '', t: 0 }, toast: { text: '', t: 0 },
    dialogue: null, dialogueQueue: [], pendingAdvance: false,
    interactLabel: '', interactTarget: null, mapOpen: false,
    particles: [], floaters: [], villagerLine: 0, hurtCooldown: 0, regenT: 0,
  };
}

function toast(state, text) { state.toast = { text, t: 3.6 }; }
function banner(state, text, sub) { state.banner = { text, sub, t: 3.2 }; }
function floater(state, x, y, text, color = '#ffe27a') {
  state.floaters.push({ x, y, text, color, life: 1.4 });
}
function burst(state, x, y, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.28, v = speed * (0.35 + Math.random() * 0.8);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 55,
      life: 0.7 + Math.random() * 0.6, maxLife: 1.2, size: 2.5 + Math.random() * 3.5, color,
    });
  }
}
function gainXp(state, amount) {
  state.xp += amount;
  const need = state.level * 60;
  if (state.xp >= need) {
    state.xp -= need; state.level++; state.health = 100; state.stamina = 100;
    banner(state, `Level ${state.level}`, 'The lantern burns brighter');
    burst(state, state.player.x, state.player.y - 50, '#ffd94d', 34, 190);
    sfx.quest();
  }
}
function advanceQuest(state, nextStage, message) {
  state.questStage = nextStage; state.progress = 0;
  toast(state, message); sfx.quest();
  burst(state, state.player.x, state.player.y - 60, '#ffd94d', 26, 170);
  gainXp(state, 35);
}

const COLLIDERS = { house: 58, windmill: 46, lighthouse: 40, tower: 48, shrine: 62, cave: 72, standingStone: 22 };
function blocked(state, x, y) {
  if (x < 50 || y < 50 || x > WORLD.width - 50 || y > WORLD.height - 50) return true;
  for (const st of state.world.structures) {
    const r = COLLIDERS[st.kind];
    if (r && Math.hypot(x - st.x, y - (st.y - 6)) < r) return true;
  }
  return false;
}

function startDialogue(state, lines, advanceAfter = false) {
  state.dialogueQueue = lines.map(([name, text]) => ({ name, text }));
  state.dialogue = state.dialogueQueue.shift() || null;
  state.pendingAdvance = advanceAfter;
  sfx.talk();
}
function advanceDialogue(state) {
  if (state.dialogueQueue.length) { state.dialogue = state.dialogueQueue.shift(); sfx.talk(); return; }
  state.dialogue = null;
  if (!state.pendingAdvance) return;
  state.pendingAdvance = false;
  if (state.questStage === 0) advanceQuest(state, 1, 'Quest updated: gather 5 ember shards in the meadow');
  else if (state.questStage === 2) advanceQuest(state, 3, 'Quest updated: light the 3 road beacons');
}

function talkTo(state, npc) {
  if (npc.id === 'maren' && state.questStage === 0) startDialogue(state, DIALOGUE.maren, true);
  else if (npc.id === 'tobin' && state.questStage === 2) startDialogue(state, DIALOGUE.tobin, true);
  else if (npc.id === 'sella' && state.questStage >= 3) startDialogue(state, DIALOGUE.sella, false);
  else if (npc.id === 'maren') startDialogue(state, [['Elder Maren', 'The roads remember your lantern. Follow the dotted line on your map, bearer.']]);
  else if (npc.id === 'tobin') startDialogue(state, [['Miller Tobin', 'Wind is fair today. Beacons, bearer — lighthouse, stones, tower.']]);
  else {
    const line = DIALOGUE.villager[state.villagerLine % DIALOGUE.villager.length];
    state.villagerLine++;
    startDialogue(state, [[npc.name, line[1]]]);
  }
}

function findInteract(state) {
  const pl = state.player;
  if (pl.mode === 'horse') return { kind: 'dismount', label: 'E — dismount Bramble' };
  if (pl.mode === 'boat') return { kind: 'ashore', label: 'E — step ashore' };
  // Nearest candidate wins, so a bystander never blocks a beacon, horse or chest.
  const candidates = [];
  const offer = (x, y, r, target) => {
    const d = Math.hypot(pl.x - x, pl.y - y);
    if (d < r) candidates.push({ ...target, d });
  };
  for (const npc of state.world.npcs) offer(npc.x, npc.y, 100, { kind: 'npc', npc, label: `E — talk to ${npc.name}` });
  for (const b of state.world.beacons) if (!b.lit) offer(b.x, b.y, 105, { kind: 'beacon', beacon: b, label: `E — light the ${b.name}` });
  offer(3980, 600, 150, { kind: 'shrine', label: state.questStage === 5 ? 'E — LIGHT THE GREAT LANTERN' : 'The Great Lantern Shrine (finish the quest first)' });
  for (const chest of state.world.chests) if (!chest.opened) offer(chest.x, chest.y, 85, { kind: 'chest', chest, label: 'E — open the chest' });
  offer(state.world.horse.x, state.world.horse.y, 105, { kind: 'horse', label: 'E — ride Bramble the horse' });
  offer(state.world.boat.x, state.world.boat.y, 125, { kind: 'boat', label: 'E — board the boat' });
  for (const sign of state.world.signs) offer(sign.x, sign.y, 85, { kind: 'sign', sign, label: 'E — read the signpost' });
  candidates.sort((a, b) => a.d - b.d);
  return candidates[0] || null;
}

function doInteract(state, target) {
  const pl = state.player;
  if (!target) return;
  switch (target.kind) {
    case 'npc': talkTo(state, target.npc); break;
    case 'horse':
      pl.mode = 'horse'; pl.x = state.world.horse.x; pl.y = state.world.horse.y;
      toast(state, 'Riding Bramble — Shift to gallop, E to dismount'); sfx.mount(); break;
    case 'dismount':
      state.world.horse.x = pl.x; state.world.horse.y = pl.y; state.world.horse.facing = pl.facing;
      pl.mode = 'foot'; pl.x += 46; sfx.mount(); break;
    case 'boat':
      pl.mode = 'boat'; pl.x = state.world.boat.x; pl.y = state.world.boat.y + 30;
      toast(state, 'Sailing Mirror Lake — sail to shore, then E to step off'); sfx.splash(); break;
    case 'ashore': {
      // step toward the nearest shore: away from the lake centre
      const dx = pl.x - 880, dy = pl.y - 2820, len = Math.hypot(dx, dy) || 1;
      const lx = pl.x + dx / len * 150, ly = pl.y + dy / len * 150;
      if (isWater(lx, ly)) { toast(state, 'Too deep here — sail closer to the shore first'); break; }
      state.world.boat.x = pl.x; state.world.boat.y = pl.y - 30;
      pl.mode = 'foot'; pl.x = lx; pl.y = ly; sfx.splash(); break;
    }
    case 'beacon': {
      target.beacon.lit = true; state.beaconsLit++;
      burst(state, target.beacon.x, target.beacon.y - 95, '#ff9a3c', 40, 210);
      sfx.beacon(); gainXp(state, 30);
      if (state.questStage === 3) {
        state.progress = state.beaconsLit;
        if (state.beaconsLit >= 3) advanceQuest(state, 4, 'All beacons lit! Pick 3 moonherbs in the Frostveil snow');
        else toast(state, `Beacon lit! ${state.beaconsLit}/3 — follow the map route to the next`);
      } else toast(state, `Beacon lit! ${state.beaconsLit}/3`);
      break;
    }
    case 'chest':
      target.chest.opened = true; state.coins += target.chest.coins;
      floater(state, target.chest.x, target.chest.y - 60, `+${target.chest.coins} coins`);
      burst(state, target.chest.x, target.chest.y - 30, '#f2c14e', 24, 150);
      sfx.chest(); gainXp(state, 18); break;
    case 'sign': toast(state, target.sign.text); sfx.talk(); break;
    case 'shrine':
      if (state.questStage === 5) {
        state.questStage = 6; state.screen = 'victory';
        for (let i = 0; i < 5; i++) burst(state, 3980 + (i - 2) * 90, 430 - i * 26, ['#ffd94d', '#ff9a3c', '#7ad4e8'][i % 3], 36, 240);
        sfx.quest(); gainXp(state, 80);
      } else toast(state, 'The Great Lantern sleeps. Finish the quest chain first — check the tracker.');
      break;
    default: break;
  }
}

function swing(state) {
  const pl = state.player;
  if (pl.swingCooldown > 0 || pl.mode !== 'foot') return;
  pl.swingT = 0.28; pl.swingCooldown = 0.42; sfx.swing();
  for (const c of state.world.creatures) {
    if (c.dead || c.kind === 'bird') continue;
    const dx = c.x - pl.x, dy = c.y - pl.y;
    if (Math.hypot(dx, dy) < PLAYER.swingRange + 26 && Math.sign(dx || pl.facing) === pl.facing) {
      c.hp -= PLAYER.swingDamage; c.hurtT = 0.35;
      c.vx += pl.facing * 260; c.vy += (dy > 0 ? 90 : -90);
      burst(state, c.x, c.y - 34, '#ffe27a', 10, 140); sfx.hit();
      if (c.hp <= 0) {
        c.dead = true; gainXp(state, c.kind === 'wolf' ? 34 : 12);
        state.world.pickups.push({ kind: 'coin', x: c.x, y: c.y, taken: false, phase: Math.random() * 6 });
        floater(state, c.x, c.y - 70, c.kind === 'wolf' ? 'Wolf driven off!' : 'Sorry, little one', '#ffd94d');
        burst(state, c.x, c.y - 30, '#cfd8dc', 20, 160);
      }
    }
  }
}

function collectPickups(state) {
  const pl = state.player;
  const radius = pl.mode === 'foot' ? 46 : 62;
  for (const p of state.world.pickups) {
    if (p.taken || Math.hypot(pl.x - p.x, pl.y - p.y) > radius) continue;
    p.taken = true;
    if (p.kind === 'shard') {
      state.shards++; floater(state, p.x, p.y - 52, '+1 ember shard', '#ffb35c');
      burst(state, p.x, p.y - 20, '#ff9a3c', 14, 120); sfx.pickup(); gainXp(state, 8);
      if (state.questStage === 1) {
        state.progress = Math.min(5, state.progress + 1);
        if (state.progress >= 5) advanceQuest(state, 2, 'Shards gathered! Carry them north to Miller Tobin');
        else toast(state, `Ember shard ${state.progress}/5`);
      }
    } else if (p.kind === 'coin') {
      state.coins += 5; floater(state, p.x, p.y - 48, '+5 coins'); sfx.coin();
    } else if (p.kind === 'moonherb') {
      state.herbs++; floater(state, p.x, p.y - 56, '+1 moonherb', '#a8d8ff');
      burst(state, p.x, p.y - 24, '#a8d8ff', 16, 120); sfx.pickup(); gainXp(state, 14);
      if (state.questStage === 4) {
        state.progress = Math.min(3, state.progress + 1);
        if (state.progress >= 3) advanceQuest(state, 5, 'Moonherbs ready! Climb to the Great Lantern Shrine');
        else toast(state, `Moonherb ${state.progress}/3`);
      }
    } else {
      state.herbs++; state.health = Math.min(100, state.health + 18);
      floater(state, p.x, p.y - 52, '+18 health ❀', '#7ed957'); sfx.pickup();
    }
  }
}

function updateCreatures(state, dt) {
  const pl = state.player;
  const night = state.dayT < 0.22 || state.dayT > 0.8;
  for (const c of state.world.creatures) {
    if (c.dead) continue;
    c.hurtT = Math.max(0, c.hurtT - dt);
    c.wanderT -= dt;
    const distToPlayer = Math.hypot(pl.x - c.x, pl.y - c.y);
    if (c.kind === 'bird') {
      c.vx = 90 + Math.sin(state.time * 0.4 + c.phase) * 50; c.vy = Math.cos(state.time * 0.3 + c.phase) * 36;
    } else if (c.kind === 'wolf' && (night || c.hp < 70) && distToPlayer < 430 && pl.mode === 'foot') {
      const a = Math.atan2(pl.y - c.y, pl.x - c.x);
      c.vx = Math.cos(a) * 178; c.vy = Math.sin(a) * 178;
      if (distToPlayer < 58 && state.hurtCooldown <= 0) {
        state.hurtCooldown = 1.1; pl.hurtT = 0.4; state.health -= 12; sfx.hurt();
        floater(state, pl.x, pl.y - 96, '-12  wolf bite!', '#ff6b5e');
        if (state.health <= 0) {
          state.health = 100; pl.x = 1500; pl.y = 2050; pl.mode = 'foot';
          banner(state, 'You wake in Lantern Village', 'Maren dragged you home. The quest goes on.');
        }
      }
    } else if (distToPlayer < 150 && c.kind !== 'wolf') {
      const a = Math.atan2(c.y - pl.y, c.x - pl.x);
      c.vx = Math.cos(a) * 190; c.vy = Math.sin(a) * 190;
    } else if (c.wanderT <= 0) {
      c.wanderT = 2 + Math.random() * 3.5;
      const a = Math.random() * 6.28, sp = Math.random() < 0.45 ? 0 : 46 + Math.random() * 40;
      c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp;
      if (Math.hypot(c.x - c.homeX, c.y - c.homeY) > 520) {
        const home = Math.atan2(c.homeY - c.y, c.homeX - c.x);
        c.vx = Math.cos(home) * 80; c.vy = Math.sin(home) * 80;
      }
    }
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.kind === 'bird') {
      if (c.x > WORLD.width + 80) c.x = -80;
      c.y = Math.max(60, Math.min(WORLD.height - 60, c.y));
    } else {
      c.x = Math.max(50, Math.min(WORLD.width - 50, c.x));
      c.y = Math.max(50, Math.min(WORLD.height - 50, c.y));
      if (isWater(c.x, c.y)) { c.x -= c.vx * dt * 2; c.y -= c.vy * dt * 2; c.vx *= -1; c.vy *= -1; }
    }
    if (Math.abs(c.vx) > 6) c.facing = c.vx > 0 ? 1 : -1;
  }
  for (const npc of state.world.npcs) {
    npc.wanderT -= dt;
    const distToPlayer = Math.hypot(pl.x - npc.x, pl.y - npc.y);
    if (distToPlayer < 130) { npc.vx = 0; npc.vy = 0; npc.facing = pl.x >= npc.x ? 1 : -1; }
    else if (npc.wanderT <= 0) {
      npc.wanderT = 2.5 + Math.random() * 4;
      const a = Math.random() * 6.28, sp = Math.random() < 0.55 ? 0 : 38;
      npc.vx = Math.cos(a) * sp; npc.vy = Math.sin(a) * sp;
      if (Math.hypot(npc.x - npc.homeX, npc.y - npc.homeY) > 190) {
        const home = Math.atan2(npc.homeY - npc.y, npc.homeX - npc.x);
        npc.vx = Math.cos(home) * 55; npc.vy = Math.sin(home) * 55;
      }
    }
    npc.x += npc.vx * dt; npc.y += npc.vy * dt;
    if (Math.abs(npc.vx) > 6) npc.facing = npc.vx > 0 ? 1 : -1;
  }
}

export function updateGame(state, dt, input) {
  state.time += dt;
  state.banner.t = Math.max(0, state.banner.t - dt);
  state.toast.t = Math.max(0, state.toast.t - dt);
  state.hurtCooldown = Math.max(0, state.hurtCooldown - dt);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 42 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);

  if (input.wasPressed('n')) toast(state, toggleMute() ? 'Sound off' : 'Sound on');
  if (state.screen === 'title') {
    if (input.wasPressed('enter') || input.mouse.clicked) {
      state.screen = 'play';
      banner(state, 'Emberfall Vale', 'Talk to Elder Maren — follow the gold !');
      toast(state, 'WASD to walk · E to talk · M for the map and route');
    }
    updateCreatures(state, dt);
    return;
  }
  if (state.screen === 'victory') {
    if (input.wasPressed('enter') || input.mouse.clicked) state.screen = 'play';
    updateCreatures(state, dt);
    return;
  }
  if (input.wasPressed('h')) state.screen = state.screen === 'help' ? 'play' : 'help';
  if (input.wasPressed('p') || (input.wasPressed('escape') && !state.mapOpen && state.screen !== 'help')) {
    state.screen = state.screen === 'pause' ? 'play' : 'pause';
  }
  if (state.screen === 'pause' || state.screen === 'help') return;
  if (input.wasPressed('m')) state.mapOpen = !state.mapOpen;
  if (input.wasPressed('escape')) state.mapOpen = false;
  if (state.mapOpen) return;

  if (state.dialogue) {
    if (input.wasPressed('e') || input.wasPressed('enter') || input.mouse.clicked) advanceDialogue(state);
    updateCreatures(state, dt);
    return;
  }

  // clock and weather
  state.dayT = (state.dayT + dt / DAY_SECONDS) % 1;
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weather = state.weather === 'rain' ? 'clear' : (Math.random() < 0.55 ? 'rain' : 'clear');
    state.weatherT = state.weather === 'rain' ? 50 : 130 + Math.random() * 90;
    if (state.weather === 'rain') toast(state, 'Rain sweeps the vale ☂');
  }

  const pl = state.player;
  pl.swingT = Math.max(0, pl.swingT - dt);
  pl.swingCooldown = Math.max(0, pl.swingCooldown - dt);
  pl.hurtT = Math.max(0, pl.hurtT - dt);
  if (input.mouse.wheel) state.zoom = Math.max(0.62, Math.min(1.5, state.zoom - input.mouse.wheel * 0.09));

  const axis = input.axis();
  pl.moving = axis.moving;
  pl.swimming = pl.mode === 'foot' && isWater(pl.x, pl.y);
  const wantRun = input.running() && state.stamina > 1;
  let speed = PLAYER.walkSpeed;
  if (pl.mode === 'horse') speed = wantRun ? PLAYER.horseSpeed * 1.35 : PLAYER.horseSpeed;
  else if (pl.mode === 'boat') speed = wantRun ? PLAYER.boatSpeed * 1.3 : PLAYER.boatSpeed;
  else if (pl.swimming) speed = PLAYER.swimSpeed;
  else if (wantRun) speed = PLAYER.runSpeed;
  if (pl.mode === 'foot' && !pl.swimming && roadDistance(pl.x, pl.y) < 34) speed *= 1.14; // roads are fast
  if (axis.moving && wantRun && pl.mode !== 'boat') state.stamina = Math.max(0, state.stamina - dt * (pl.mode === 'horse' ? 7 : 17));
  else state.stamina = Math.min(100, state.stamina + dt * 13);

  const targetVx = axis.x * speed, targetVy = axis.y * speed;
  const ease = Math.min(1, dt * (pl.mode === 'boat' ? 2.2 : 7)); // weighty acceleration
  pl.vx += (targetVx - pl.vx) * ease;
  pl.vy += (targetVy - pl.vy) * ease;
  if (Math.abs(pl.vx) > 12) pl.facing = pl.vx > 0 ? 1 : -1;
  pl.walkPhase += dt * (Math.hypot(pl.vx, pl.vy) / 26);

  const nx = pl.x + pl.vx * dt, ny = pl.y + pl.vy * dt;
  const terrainOk = (x, y) => {
    if (pl.mode === 'boat') return isWater(x, y) || biomeAt(x, y) === 'beach';
    if (pl.mode === 'horse') return !isWater(x, y);
    return true;
  };
  if (!blocked(state, nx, pl.y) && terrainOk(nx, pl.y)) pl.x = nx; else pl.vx *= 0.4;
  if (!blocked(state, pl.x, ny) && terrainOk(pl.x, ny)) pl.y = ny; else pl.vy *= 0.4;
  if (pl.mode === 'horse') { state.world.horse.x = pl.x; state.world.horse.y = pl.y; state.world.horse.facing = pl.facing; }
  if (pl.mode === 'boat') { state.world.boat.x = pl.x; state.world.boat.y = pl.y - 30; }

  const biome = biomeAt(pl.x, pl.y);
  if (biome !== state.biome) {
    state.biome = biome;
    banner(state, BIOMES[biome].name, biome === 'water' ? 'Mirror Lake — the boat is at the dock' : 'Emberfall Vale');
  }
  state.regenT += dt;
  if (state.regenT > 4 && state.health < 100) { state.health = Math.min(100, state.health + dt * 1.6); }

  collectPickups(state);
  updateCreatures(state, dt);

  const target = findInteract(state);
  state.interactTarget = target;
  state.interactLabel = target ? target.label : '';
  if (input.wasPressed('e') && target) doInteract(state, target);
  if (input.wasPressed(' ') || input.mouse.clicked) swing(state);

  state.questMarkerNpcId = state.questStage === 0 ? 'maren' : state.questStage === 2 ? 'tobin' : null;

  // camera follows with lookahead toward movement
  const lookX = pl.x + pl.vx * 0.32, lookY = pl.y + pl.vy * 0.32 - 30;
  const camEase = Math.min(1, dt * 4.2);
  state.camX += (lookX - state.camX) * camEase;
  state.camY += (lookY - state.camY) * camEase;
}
