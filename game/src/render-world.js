// World renderer: terrain, roads, landmarks, people, creatures and day/night light.
// Everything is drawn with canvas shapes in world coordinates; the camera transform
// is set here and the HUD (render-hud.js) draws afterwards in screen coordinates.
import { WORLD, ROADS, BIOMES } from './config.js';
import { biomeAt, hash2 } from './worldgen.js';

const TILE = 40; // fine tiles keep lake shores and biome edges smooth
export function darknessAt(dayT) {
  const sun = Math.sin((dayT - 0.25) * Math.PI * 2); // -1 midnight, +1 noon
  return Math.max(0, Math.min(0.62, (0.25 - sun) * 0.62));
}
export function clockLabel(dayT) {
  const h = Math.floor(dayT * 24), m = Math.floor((dayT * 24 - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}
function circle(ctx, x, y, r, color) { ellipse(ctx, x, y, r, r, color); }
function tri(ctx, x1, y1, x2, y2, x3, y3, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
}
function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function shadow(ctx, x, y, rx) { ellipse(ctx, x, y, rx, rx * 0.32, 'rgba(20,40,20,0.28)'); }

function drawTerrain(ctx, view) {
  const x0 = Math.max(0, Math.floor((view.camX - view.halfW) / TILE) * TILE);
  const x1 = Math.min(WORLD.width, view.camX + view.halfW + TILE);
  const y0 = Math.max(0, Math.floor((view.camY - view.halfH) / TILE) * TILE);
  const y1 = Math.min(WORLD.height, view.camY + view.halfH + TILE);
  rect(ctx, view.camX - view.halfW - 4, view.camY - view.halfH - 4, view.halfW * 2 + 8, view.halfH * 2 + 8, '#2c4a2e');
  for (let y = y0; y < y1; y += TILE) for (let x = x0; x < x1; x += TILE) {
    const b = BIOMES[biomeAt(x + TILE / 2, y + TILE / 2)];
    const h = hash2(x / TILE, y / TILE);
    rect(ctx, x, y, TILE + 1, TILE + 1, h < 0.5 ? b.ground : b.ground2);
    // deterministic speckles so ground reads as texture, not flat colour
    ctx.fillStyle = b.speck;
    for (let i = 0; i < 4; i++) {
      const sx = x + hash2(x + i * 7, y) * TILE, sy = y + hash2(x, y + i * 11) * TILE;
      ctx.globalAlpha = 0.35; ctx.fillRect(sx, sy, 5, 3);
    }
    ctx.globalAlpha = 1;
  }
  // water shimmer
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  for (let y = y0; y < y1; y += TILE) for (let x = x0; x < x1; x += TILE) {
    if (biomeAt(x + TILE / 2, y + TILE / 2) !== 'water') continue;
    const off = Math.sin(view.time * 1.4 + hash2(x, y) * 9) * 5;
    ctx.beginPath(); ctx.moveTo(x + 6 + off, y + 16); ctx.lineTo(x + 26 + off, y + 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 14 - off, y + 30); ctx.lineTo(x + 34 - off, y + 30); ctx.stroke();
  }
}

function drawRoads(ctx) {
  for (const pass of [[66, '#c9a86a'], [52, '#e0c084'], [40, '#e9cd92']]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0]; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const road of ROADS) {
      ctx.beginPath(); ctx.moveTo(road[0][0], road[0][1]);
      for (let i = 1; i < road.length; i++) ctx.lineTo(road[i][0], road[i][1]);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(160,125,70,0.5)';
  for (const road of ROADS) for (let i = 0; i + 1 < road.length; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 46);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, j = (hash2(ax + k, ay) - 0.5) * 26;
      ctx.fillRect(ax + (bx - ax) * t + j, ay + (by - ay) * t + j * 0.6, 6, 4);
    }
  }
}

function drawTree(ctx, p, time) {
  const sway = Math.sin(time * 1.1 + p.phase) * 2.5;
  shadow(ctx, p.x + 8, p.y + 6, 34 * p.s);
  if (p.kind === 'pine' || p.kind === 'snowpine') {
    rect(ctx, p.x - 4, p.y - 14, 8, 20, '#6b4a2f');
    const greens = p.kind === 'pine' ? ['#2e6b3e', '#35804a', '#3f9557'] : ['#3d7a5c', '#4a8a68', '#eaf4f6'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * p.s, top = p.y - (52 + i * 26) * p.s;
      tri(ctx, p.x - w / 2 + sway * i * 0.4, p.y - i * 24 * p.s, p.x + w / 2 + sway * i * 0.4, p.y - i * 24 * p.s, p.x + sway * (i + 1) * 0.4, top, greens[i]);
    }
    return;
  }
  if (p.kind === 'cactus') {
    ctx.strokeStyle = '#4a8a5c'; ctx.lineWidth = 13 * p.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 52 * p.s); ctx.stroke();
    ctx.lineWidth = 9 * p.s;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 30 * p.s); ctx.lineTo(p.x - 20 * p.s, p.y - 30 * p.s); ctx.lineTo(p.x - 20 * p.s, p.y - 46 * p.s); ctx.stroke();
    circle(ctx, p.x, p.y - 56 * p.s, 5, '#e57aa0');
    return;
  }
  rect(ctx, p.x - 5, p.y - 22 * p.s, 10, 26 * p.s, '#7a5636');
  const cols = p.kind === 'blossom' ? ['#e8a7bf', '#f2bfd2', '#f7d3e0']
    : p.kind === 'willow' ? ['#6fae5e', '#82c06e', '#97cc82'] : ['#4d9448', '#5da653', '#71ba62'];
  circle(ctx, p.x - 20 * p.s + sway, p.y - 42 * p.s, 27 * p.s, cols[0]);
  circle(ctx, p.x + 20 * p.s + sway, p.y - 44 * p.s, 26 * p.s, cols[1]);
  circle(ctx, p.x + sway, p.y - 66 * p.s, 30 * p.s, cols[2]);
  if (p.kind === 'oak' && p.v > 0.6) { circle(ctx, p.x - 12, p.y - 52 * p.s, 4, '#e5534b'); circle(ctx, p.x + 14, p.y - 62 * p.s, 4, '#e5534b'); }
}

function drawProp(ctx, p, time) {
  const { x, y, s } = p;
  switch (p.kind) {
    case 'pine': case 'snowpine': case 'oak': case 'blossom': case 'willow': case 'cactus':
      drawTree(ctx, p, time); break;
    case 'peak':
      shadow(ctx, x + 14, y + 8, 62 * s);
      tri(ctx, x - 62 * s, y + 10, x + 62 * s, y + 10, x, y - 128 * s, '#8d99a6');
      tri(ctx, x - 62 * s, y + 10, x, y + 10, x, y - 128 * s, '#7b8794');
      tri(ctx, x - 24 * s, y - 78 * s, x + 24 * s, y - 78 * s, x, y - 128 * s, '#ffffff');
      break;
    case 'boulder':
      shadow(ctx, x + 6, y + 5, 26 * s);
      circle(ctx, x, y - 12 * s, 22 * s, '#98a0a8'); circle(ctx, x - 7 * s, y - 20 * s, 13 * s, '#aeb6bd');
      break;
    case 'dune': ellipse(ctx, x, y, 56 * s, 16 * s, 'rgba(255,230,160,0.55)'); break;
    case 'crystal': {
      shadow(ctx, x + 4, y + 4, 18 * s);
      tri(ctx, x - 12 * s, y, x + 2 * s, y, x - 4 * s, y - 44 * s, '#7ad4e8');
      tri(ctx, x, y, x + 15 * s, y, x + 9 * s, y - 32 * s, '#b07ae8');
      tri(ctx, x - 4 * s, y - 44 * s, x + 2 * s, y, x - 4 * s, y, '#c8f2fb');
      break;
    }
    case 'flowers': {
      const cols = ['#ff8fab', '#ffd166', '#ffffff', '#c39bd3'];
      for (let i = 0; i < 6; i++) circle(ctx, x + (hash2(x, i) - 0.5) * 44, y + (hash2(i, y) - 0.5) * 30, 3.6, cols[(i + Math.floor(p.v * 4)) % 4]);
      break;
    }
    case 'fern': case 'grass': case 'tuft': {
      ctx.strokeStyle = p.kind === 'tuft' ? '#c9b06a' : '#4e8a44'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 5, y);
        ctx.quadraticCurveTo(x + i * 8, y - 12 * s, x + i * 11 + Math.sin(time * 2 + p.phase) * 2, y - 18 * s); ctx.stroke();
      }
      break;
    }
    default: break;
  }
}

function drawStructure(ctx, st, time, state) {
  const { x, y, s } = st;
  switch (st.kind) {
    case 'house': {
      shadow(ctx, x + 12, y + 16, 74 * s);
      rect(ctx, x - 58 * s, y - 44 * s, 116 * s, 62 * s, '#f3e5c3');
      rect(ctx, x - 58 * s, y - 44 * s, 116 * s, 8 * s, '#e2cf9f');
      tri(ctx, x - 70 * s, y - 42 * s, x + 70 * s, y - 42 * s, x, y - 104 * s, st.roof);
      tri(ctx, x, y - 104 * s, x + 70 * s, y - 42 * s, x, y - 42 * s, 'rgba(0,0,0,0.14)');
      rect(ctx, x - 13 * s, y - 30 * s, 26 * s, 48 * s, '#7a5636');
      circle(ctx, x + 8 * s, y - 6 * s, 3, '#f2c14e');
      rect(ctx, x - 44 * s, y - 30 * s, 20 * s, 20 * s, '#ffe9a3');
      rect(ctx, x + 26 * s, y - 30 * s, 20 * s, 20 * s, '#ffe9a3');
      rect(ctx, x + 34 * s, y - 96 * s, 14 * s, 30 * s, '#9a8a7a');
      break;
    }
    case 'windmill': {
      shadow(ctx, x + 16, y + 14, 66);
      tri(ctx, x - 44, y + 30, x + 44, y + 30, x + 22, y - 130, '#efe3c8');
      tri(ctx, x - 44, y + 30, x, y + 30, x - 22, y - 130, '#e0d0aa');
      tri(ctx, x - 34, y - 128, x + 34, y - 128, x, y - 172, '#b5533c');
      rect(ctx, x - 14, y - 16, 28, 46, '#7a5636');
      const a = time * 0.55;
      ctx.save(); ctx.translate(x, y - 118); ctx.rotate(a);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        rect(ctx, -4, -104, 8, 104, '#8a6a42');
        rect(ctx, 2, -104, 26, 62, 'rgba(255,248,225,0.92)');
      }
      ctx.restore(); circle(ctx, x, y - 118, 10, '#6b4a2f');
      break;
    }
    case 'lighthouse': {
      shadow(ctx, x + 14, y + 12, 52);
      for (let i = 0; i < 5; i++) rect(ctx, x - 30 + i * 3, y - 30 - i * 34, 60 - i * 6, 34, i % 2 ? '#e5534b' : '#fdf6e3');
      rect(ctx, x - 24, y - 218, 48, 22, '#37474f');
      circle(ctx, x, y - 207, 13, '#ffe27a');
      tri(ctx, x - 30, y - 218, x + 30, y - 218, x, y - 252, '#37474f');
      break;
    }
    case 'tower': {
      shadow(ctx, x + 16, y + 14, 60);
      rect(ctx, x - 40, y - 150, 80, 180, '#a8a29a');
      rect(ctx, x - 40, y - 150, 26, 180, '#948e84');
      for (let i = 0; i < 4; i++) rect(ctx, x - 44 + i * 24, y - 172, 16, 24, '#a8a29a');
      rect(ctx, x - 12, y - 24, 24, 54, '#5d4a33');
      rect(ctx, x - 10, y - 118, 20, 28, '#ffe9a3');
      tri(ctx, x + 6, y - 196, x + 6, y - 168, x + 44, y - 182, '#e5534b');
      rect(ctx, x + 3, y - 198, 5, 34, '#5d4a33');
      break;
    }
    case 'shrine': {
      shadow(ctx, x + 16, y + 16, 84);
      ellipse(ctx, x, y + 18, 104, 34, '#cfd8dc');
      ellipse(ctx, x, y + 10, 88, 28, '#e8f1f4');
      rect(ctx, x - 54, y - 118, 16, 132, '#8d99a6'); rect(ctx, x + 38, y - 118, 16, 132, '#8d99a6');
      rect(ctx, x - 72, y - 140, 144, 20, '#b5533c');
      const lit = state.questStage >= 6;
      circle(ctx, x, y - 74, 34, lit ? '#ffd94d' : '#d8c9a3');
      circle(ctx, x, y - 74, 24, lit ? '#fff3b0' : '#e8dcbc');
      rect(ctx, x - 20, y - 116, 40, 10, '#6b4a2f'); rect(ctx, x - 20, y - 42, 40, 10, '#6b4a2f');
      break;
    }
    case 'cave': {
      shadow(ctx, x + 14, y + 12, 88);
      ellipse(ctx, x, y - 30, 104, 82, '#7b8794');
      ellipse(ctx, x - 30, y - 58, 62, 48, '#8d99a6');
      ellipse(ctx, x, y - 16, 46, 54, '#1c2430');
      tri(ctx, x - 70, y + 24, x - 40, y + 24, x - 56, y - 26, '#7ad4e8');
      tri(ctx, x + 52, y + 24, x + 80, y + 24, x + 66, y - 18, '#b07ae8');
      break;
    }
    case 'arch': {
      shadow(ctx, x + 12, y + 12, 76);
      rect(ctx, x - 72, y - 108, 30, 122, '#b8b0a0'); rect(ctx, x + 42, y - 108, 30, 122, '#a89f8e');
      rect(ctx, x - 84, y - 140, 168, 36, '#c4bca9');
      rect(ctx, x - 84, y - 140, 168, 10, '#8fae6a');
      circle(ctx, x - 40, y - 96, 8, '#8fae6a'); circle(ctx, x + 56, y - 84, 7, '#8fae6a');
      break;
    }
    case 'dock': {
      ctx.fillStyle = '#a67c52';
      for (let i = 0; i < 6; i++) rect(ctx, x - 16, y - 10 + i * 26, 92, 20, i % 2 ? '#9a7148' : '#b0865a');
      circle(ctx, x + 66, y + 8, 7, '#6b4a2f'); circle(ctx, x + 66, y + 96, 7, '#6b4a2f');
      break;
    }
    case 'oasis': {
      ellipse(ctx, x, y + 26, 120, 44, '#4fb3c9'); ellipse(ctx, x, y + 20, 96, 34, '#6fc7da');
      for (const [px, py] of [[-96, 0], [92, -16], [40, 44]]) {
        ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + px, y + py); ctx.quadraticCurveTo(x + px + 12, y + py - 54, x + px + 26, y + py - 92); ctx.stroke();
        ctx.strokeStyle = '#4e9a52'; ctx.lineWidth = 6;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.28;
          ctx.beginPath(); ctx.moveTo(x + px + 26, y + py - 92);
          ctx.quadraticCurveTo(x + px + 26 + Math.cos(a) * 34, y + py - 92 + Math.sin(a) * 18 - 14, x + px + 26 + Math.cos(a) * 56, y + py - 92 + Math.sin(a) * 30 + 12);
          ctx.stroke();
        }
      }
      break;
    }
    case 'standingStone': {
      shadow(ctx, x + 8, y + 8, 30 * s);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(st.phase) * 0.06);
      rect(ctx, -17 * s, -86 * s, 34 * s, 92 * s, '#9aa3ab');
      rect(ctx, -17 * s, -86 * s, 12 * s, 92 * s, '#868f97');
      ellipse(ctx, 0, -86 * s, 17 * s, 8 * s, '#aeb6bd');
      circle(ctx, 4, -52 * s, 5, '#7ad4e8');
      ctx.restore();
      break;
    }
    case 'lamp': {
      rect(ctx, x - 3, y - 54, 6, 56, '#4a3b28');
      circle(ctx, x, y - 62, 10, '#ffe27a'); circle(ctx, x, y - 62, 6, '#fff3b0');
      tri(ctx, x - 13, y - 68, x + 13, y - 68, x, y - 84, '#37474f');
      break;
    }
    default: break;
  }
}

export function drawPerson(ctx, x, y, coat, facing, walkPhase, moving, scale = 1, hood = null) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : Math.sin(walkPhase * 0.4) * 1.2;
  shadow(ctx, x, y + 4, 20 * scale);
  const legSwing = moving ? Math.sin(walkPhase) * 10 : 0;
  ctx.strokeStyle = '#4a3b5c'; ctx.lineWidth = 7 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 6 * scale, y - 14 * scale - bob); ctx.lineTo(x - 6 * scale + legSwing, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6 * scale, y - 14 * scale - bob); ctx.lineTo(x + 6 * scale - legSwing, y); ctx.stroke();
  // cloak
  tri(ctx, x - 17 * scale, y - 8 * scale - bob, x + 17 * scale, y - 8 * scale - bob, x, y - 52 * scale - bob, coat);
  ellipse(ctx, x, y - 30 * scale - bob, 16 * scale, 22 * scale, coat);
  // scarf + head + hood/hat
  circle(ctx, x, y - 56 * scale - bob, 12.5 * scale, '#f2c9a0');
  ctx.fillStyle = hood || coat;
  ctx.beginPath(); ctx.arc(x, y - 58 * scale - bob, 14 * scale, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  tri(ctx, x - 13 * scale, y - 62 * scale - bob, x + 13 * scale, y - 62 * scale - bob, x - facing * 4, y - 82 * scale - bob, hood || coat);
  circle(ctx, x + facing * 5 * scale, y - 55 * scale - bob, 2, '#20301f');
  rect(ctx, x - 12 * scale, y - 46 * scale - bob, 24 * scale, 7 * scale, '#e5534b');
}

function drawHorse(ctx, horse, time, ridden, walkPhase) {
  const { x, y, facing } = horse;
  const trot = ridden ? Math.sin(walkPhase) * 8 : Math.sin(time * 1.6 + horse.phase) * 2;
  shadow(ctx, x, y + 8, 52);
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-30, 0], [-18, 3.14], [26, 3.14], [38, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + lx * facing, y - 22);
    ctx.lineTo(x + lx * facing + Math.sin(walkPhase + ph) * (ridden ? 12 : 2), y + 12); ctx.stroke();
  }
  ellipse(ctx, x, y - 38 + trot * 0.25, 52, 27, '#a06a42');
  ellipse(ctx, x - 6 * facing, y - 44 + trot * 0.25, 40, 22, '#b07a4e');
  // neck, head, mane, tail
  ctx.strokeStyle = '#a06a42'; ctx.lineWidth = 24;
  ctx.beginPath(); ctx.moveTo(x + 38 * facing, y - 48); ctx.lineTo(x + 66 * facing, y - 78 + trot * 0.3); ctx.stroke();
  ellipse(ctx, x + 78 * facing, y - 80 + trot * 0.3, 20, 12, '#b07a4e');
  circle(ctx, x + 72 * facing, y - 86 + trot * 0.3, 3, '#20301f');
  tri(ctx, x + 56 * facing, y - 92, x + 66 * facing, y - 92, x + 60 * facing, y - 108, '#6b4a2f');
  ctx.strokeStyle = '#5d3d24'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(x + 44 * facing, y - 66); ctx.quadraticCurveTo(x + 30 * facing, y - 44, x + 36 * facing, y - 26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 50 * facing, y - 50); ctx.quadraticCurveTo(x - 68 * facing, y - 28, x - 60 * facing, y - 2); ctx.stroke();
  rect(ctx, x - 20, y - 66 + trot * 0.25, 42, 16, '#7a4a8c'); // saddle blanket
  rect(ctx, x - 14, y - 72 + trot * 0.25, 30, 10, '#6b4a2f');
}

function drawBoat(ctx, boat, time) {
  const bob = Math.sin(time * 1.8 + boat.phase) * 3;
  ellipse(ctx, boat.x, boat.y + 18, 62, 16, 'rgba(20,60,90,0.35)');
  ctx.fillStyle = '#8a5a36';
  ctx.beginPath(); ctx.moveTo(boat.x - 58, boat.y - 8 + bob); ctx.lineTo(boat.x + 58, boat.y - 8 + bob);
  ctx.lineTo(boat.x + 38, boat.y + 20 + bob); ctx.lineTo(boat.x - 38, boat.y + 20 + bob); ctx.closePath(); ctx.fill();
  rect(ctx, boat.x - 58, boat.y - 14 + bob, 116, 9, '#a67c52');
  rect(ctx, boat.x - 3, boat.y - 92 + bob, 6, 82, '#6b4a2f');
  tri(ctx, boat.x + 4, boat.y - 90 + bob, boat.x + 4, boat.y - 20 + bob, boat.x + 48, boat.y - 22 + bob, '#fff7e0');
  tri(ctx, boat.x - 4, boat.y - 84 + bob, boat.x - 4, boat.y - 22 + bob, boat.x - 34, boat.y - 22 + bob, '#f2c14e');
}

function drawCreature(ctx, c, time) {
  if (c.dead) return;
  const moving = Math.hypot(c.vx, c.vy) > 8;
  const hop = c.kind === 'rabbit' && moving ? Math.abs(Math.sin(time * 10 + c.phase)) * 9 : 0;
  const flash = c.hurtT > 0;
  if (c.kind === 'bird') {
    const bx = c.x, by = c.y - 120 + Math.sin(time * 2 + c.phase) * 14;
    ellipse(ctx, c.x, c.y, 14, 5, 'rgba(20,40,20,0.2)');
    const flap = Math.sin(time * 11 + c.phase) * 12;
    ctx.strokeStyle = flash ? '#ff6b5e' : '#3c5a78'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 20, by - flap); ctx.quadraticCurveTo(bx, by + 6, bx + 20, by - flap); ctx.stroke();
    ellipse(ctx, bx, by, 10, 6, flash ? '#ff6b5e' : '#5b84a8');
    return;
  }
  shadow(ctx, c.x, c.y + 4, c.kind === 'deer' ? 30 : 20);
  const f = c.facing;
  const body = flash ? '#ff8a7a' : { deer: '#b08954', fox: '#e07b39', rabbit: '#cfd4d8', wolf: '#5a6068' }[c.kind];
  const y = c.y - hop;
  ctx.strokeStyle = body; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const leg = moving ? Math.sin(time * 9 + c.phase) * 8 : 0;
  for (const lx of [-16, 14]) {
    ctx.beginPath(); ctx.moveTo(c.x + lx * f, y - 16); ctx.lineTo(c.x + lx * f + leg, y + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x + lx * f, y - 16); ctx.lineTo(c.x + lx * f - leg, y + 4); ctx.stroke();
  }
  ellipse(ctx, c.x, y - 26, c.kind === 'rabbit' ? 17 : 30, c.kind === 'rabbit' ? 13 : 18, body);
  circle(ctx, c.x + 30 * f, y - 40, c.kind === 'rabbit' ? 10 : 13, body);
  if (c.kind === 'deer') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.4;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(c.x + 28 * f, y - 50);
      ctx.lineTo(c.x + (28 + s * 9) * f, y - 72); ctx.lineTo(c.x + (34 + s * 12) * f, y - 80); ctx.stroke();
    }
    circle(ctx, c.x - 8, y - 32, 4, '#e8dcc0'); circle(ctx, c.x + 8, y - 22, 4, '#e8dcc0');
  }
  if (c.kind === 'fox' || c.kind === 'wolf') {
    tri(ctx, c.x + 22 * f, y - 50, c.x + 30 * f, y - 50, c.x + 25 * f, y - 64, body);
    ctx.strokeStyle = body; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(c.x - 28 * f, y - 30); ctx.quadraticCurveTo(c.x - 52 * f, y - 22, c.x - 56 * f, y - 6); ctx.stroke();
    if (c.kind === 'wolf') { circle(ctx, c.x + 34 * f, y - 42, 3, '#ffd94d'); }
  }
  if (c.kind === 'rabbit') {
    ellipse(ctx, c.x + 26 * f, y - 62, 5, 15, body); ellipse(ctx, c.x + 34 * f, y - 60, 5, 14, '#e8a7bf');
  }
  circle(ctx, c.x + 34 * f, y - 42, 2.4, '#20301f');
  if (c.hp < (c.kind === 'wolf' ? 70 : 40)) {
    rect(ctx, c.x - 24, y - 74, 48, 6, 'rgba(0,0,0,0.45)');
    rect(ctx, c.x - 23, y - 73, 46 * Math.max(0, c.hp / 70), 4, '#e5534b');
  }
}

function drawPickup(ctx, p, time) {
  if (p.taken) return;
  const bob = Math.sin(time * 2.6 + p.phase) * 5;
  if (p.kind === 'shard') {
    circle(ctx, p.x, p.y - 16 + bob, 17, 'rgba(255,154,60,0.3)');
    tri(ctx, p.x, p.y - 34 + bob, p.x + 11, p.y - 10 + bob, p.x - 11, p.y - 10 + bob, '#ff9a3c');
    tri(ctx, p.x, p.y - 34 + bob, p.x + 11, p.y - 10 + bob, p.x, p.y - 10 + bob, '#ffc46b');
  } else if (p.kind === 'coin') {
    circle(ctx, p.x, p.y - 14 + bob, 10, '#f2c14e'); circle(ctx, p.x, p.y - 14 + bob, 6.5, '#ffd94d');
    ctx.fillStyle = '#b8860b'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('c', p.x, p.y - 10 + bob);
  } else {
    const col = p.kind === 'moonherb' ? '#a8d8ff' : '#7ed957';
    if (p.kind === 'moonherb') circle(ctx, p.x, p.y - 16 + bob, 18, 'rgba(140,200,255,0.35)');
    ctx.strokeStyle = '#4e8a44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 22 + bob); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28;
      circle(ctx, p.x + Math.cos(a) * 8, p.y - 26 + bob + Math.sin(a) * 6, 6, col);
    }
    circle(ctx, p.x, p.y - 26 + bob, 4.5, '#fff7e0');
  }
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
}

export function drawWorld(ctx, state, view) {
  const { time } = state;
  ctx.setTransform(view.scale, 0, 0, view.scale, view.w / 2 - view.camX * view.scale, view.h / 2 - view.camY * view.scale);
  drawTerrain(ctx, view);
  drawRoads(ctx);

  const inView = (x, y, pad = 180) => Math.abs(x - view.camX) < view.halfW + pad && Math.abs(y - view.camY) < view.halfH + pad;
  for (const p of state.world.pickups) if (inView(p.x, p.y)) drawPickup(ctx, p, time);
  for (const sign of state.world.signs) if (inView(sign.x, sign.y)) {
    rect(ctx, sign.x - 3, sign.y - 34, 6, 36, '#6b4a2f');
    rect(ctx, sign.x - 26, sign.y - 58, 52, 28, '#a67c52');
    rect(ctx, sign.x - 20, sign.y - 50, 40, 4, '#7a5636'); rect(ctx, sign.x - 20, sign.y - 42, 30, 4, '#7a5636');
  }
  for (const chest of state.world.chests) if (inView(chest.x, chest.y)) {
    shadow(ctx, chest.x, chest.y + 6, 30);
    rect(ctx, chest.x - 26, chest.y - 22, 52, 30, chest.opened ? '#7a5636' : '#8a5a36');
    rect(ctx, chest.x - 26, chest.y - (chest.opened ? 40 : 34), 52, 14, '#a67c52');
    rect(ctx, chest.x - 5, chest.y - 26, 10, 16, '#f2c14e');
    if (!chest.opened) glow(ctx, chest.x, chest.y - 18, 44, 'rgba(242,193,78,0.55)', 0.5 + Math.sin(time * 3) * 0.15);
  }
  for (const b of state.world.beacons) if (inView(b.x, b.y, 260)) {
    shadow(ctx, b.x, b.y + 8, 34);
    rect(ctx, b.x - 16, b.y - 66, 32, 74, '#8d99a6');
    rect(ctx, b.x - 22, b.y - 78, 44, 14, '#6b7a86');
    if (b.lit) {
      const flicker = Math.sin(time * 9 + b.x) * 4;
      tri(ctx, b.x - 15, b.y - 78, b.x + 15, b.y - 78, b.x + flicker, b.y - 128, '#ff9a3c');
      tri(ctx, b.x - 8, b.y - 78, b.x + 8, b.y - 78, b.x + flicker * 0.6, b.y - 108, '#ffd94d');
    } else {
      circle(ctx, b.x, b.y - 88, 9, '#5a6068');
    }
  }

  // Y-sorted cast: props, structures, people, creatures, horse, boat, player.
  const cast = [];
  for (const p of state.world.props) if (inView(p.x, p.y)) cast.push({ y: p.y, draw: () => drawProp(ctx, p, time) });
  for (const st of state.world.structures) if (inView(st.x, st.y, 320)) cast.push({ y: st.y + 10, draw: () => drawStructure(ctx, st, time, state) });
  for (const npc of state.world.npcs) if (inView(npc.x, npc.y)) cast.push({ y: npc.y, draw: () => {
    drawPerson(ctx, npc.x, npc.y, npc.coat, npc.facing, time * 6 + npc.phase, Math.hypot(npc.vx, npc.vy) > 5, 0.96);
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,38,28,0.72)';
    const label = npc.name; const w = ctx.measureText(label).width + 16;
    ctx.beginPath(); ctx.roundRect(npc.x - w / 2, npc.y - 112, w, 22, 8); ctx.fill();
    ctx.fillStyle = '#fff7e0'; ctx.fillText(label, npc.x, npc.y - 96);
    if (state.questMarkerNpcId === npc.id) {
      const bob = Math.sin(time * 4) * 5;
      circle(ctx, npc.x, npc.y - 134 + bob, 14, '#f2c14e');
      ctx.fillStyle = '#5d3d00'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('!', npc.x, npc.y - 127 + bob);
    }
  } });
  for (const c of state.world.creatures) if (inView(c.x, c.y, 260)) cast.push({ y: c.y, draw: () => drawCreature(ctx, c, time) });
  const pl = state.player;
  if (pl.mode !== 'horse') cast.push({ y: state.world.horse.y, draw: () => drawHorse(ctx, state.world.horse, time, false, time * 2) });
  if (pl.mode !== 'boat') cast.push({ y: state.world.boat.y, draw: () => drawBoat(ctx, state.world.boat, time) });
  cast.push({ y: pl.y + 2, draw: () => drawPlayer(ctx, state, time) });
  cast.sort((a, b) => a.y - b.y);
  for (const item of cast) item.draw();

  // Particles and floating reward text.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    circle(ctx, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / 1.4);
    ctx.fillStyle = 'rgba(24,38,28,0.7)'; ctx.fillText(f.text, f.x + 2, f.y + 2);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Day/night grade, then light sources punch through it.
  const dark = darknessAt(state.dayT);
  const dusk = Math.max(0, 1 - Math.abs(state.dayT - 0.75) * 9) + Math.max(0, 1 - Math.abs(state.dayT - 0.25) * 9);
  if (dusk > 0) { ctx.fillStyle = `rgba(255,140,60,${(dusk * 0.16).toFixed(3)})`; ctx.fillRect(view.camX - view.halfW, view.camY - view.halfH, view.halfW * 2, view.halfH * 2); }
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(12,18,54,${dark.toFixed(3)})`;
    ctx.fillRect(view.camX - view.halfW, view.camY - view.halfH, view.halfW * 2, view.halfH * 2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, pl.x, pl.y - 40, 240, 'rgba(255,190,90,0.85)', 0.75);
    for (const st of state.world.structures) if (st.kind === 'lamp' && inView(st.x, st.y)) glow(ctx, st.x, st.y - 62, 120, 'rgba(255,210,110,0.7)', 0.55);
    for (const b of state.world.beacons) if (b.lit && inView(b.x, b.y, 400)) glow(ctx, b.x, b.y - 95, 210, 'rgba(255,160,60,0.8)', 0.55);
    if (inView(620, 2080, 900)) {
      const a = time * 0.45;
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffeeb0';
      ctx.beginPath(); ctx.moveTo(620, 1873);
      ctx.lineTo(620 + Math.cos(a) * 760, 1873 + Math.sin(a) * 760 - 90);
      ctx.lineTo(620 + Math.cos(a) * 760, 1873 + Math.sin(a) * 760 + 90);
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      glow(ctx, 620, 1873, 150, 'rgba(255,230,140,0.9)', 0.8);
    }
    if (state.questStage >= 6 && inView(3980, 560, 700)) glow(ctx, 3980, 486, 460, 'rgba(255,215,90,0.9)', 0.9);
    // fireflies drift over marsh and meadow
    for (let i = 0; i < 42; i++) {
      const fx = view.camX + (hash2(i, 77) - 0.5) * view.halfW * 2 + Math.sin(time * 0.7 + i * 2.1) * 36;
      const fy = view.camY + (hash2(31, i) - 0.5) * view.halfH * 2 + Math.cos(time * 0.9 + i * 1.7) * 26;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + i * 2.4));
      circle(ctx, fx, fy, 2.6, `rgba(255,240,150,${twinkle.toFixed(2)})`);
    }
    ctx.restore();
  }

  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180,215,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = view.camX - view.halfW + ((hash2(i, 5) * view.halfW * 2 + time * 190) % (view.halfW * 2));
      const ry = view.camY - view.halfH + ((hash2(9, i) * view.halfH * 2 + time * 640) % (view.halfH * 2));
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 20);
    }
    ctx.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function drawPlayer(ctx, state, time) {
  const pl = state.player;
  if (pl.mode === 'horse') {
    drawHorse(ctx, { x: pl.x, y: pl.y, facing: pl.facing, phase: 0 }, time, true, pl.walkPhase);
    drawPerson(ctx, pl.x - 2, pl.y - 58, '#2e7d7b', pl.facing, pl.walkPhase, false, 0.94, '#2e7d7b');
  } else if (pl.mode === 'boat') {
    drawBoat(ctx, { x: pl.x, y: pl.y, phase: 0 }, time);
    drawPerson(ctx, pl.x - 16, pl.y - 6, '#2e7d7b', pl.facing, pl.walkPhase, false, 0.94, '#2e7d7b');
  } else {
    if (pl.swimming) {
      ellipse(ctx, pl.x, pl.y + 2, 30, 13, 'rgba(255,255,255,0.4)');
      drawPerson(ctx, pl.x, pl.y + 16, '#2e7d7b', pl.facing, pl.walkPhase, pl.moving, 0.94, '#2e7d7b');
    } else {
      drawPerson(ctx, pl.x, pl.y, '#2e7d7b', pl.facing, pl.walkPhase, pl.moving, 1, '#2e7d7b');
    }
  }
  // lantern staff in the leading hand; swings in an arc when attacking
  const handX = pl.x + pl.facing * 20, handY = pl.y - (pl.mode === 'horse' ? 96 : 40);
  const swing = pl.swingT > 0 ? Math.sin((0.28 - pl.swingT) / 0.28 * Math.PI) : 0;
  const tipX = handX + pl.facing * (16 + swing * 52), tipY = handY - 34 + swing * 44;
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(handX, handY + 16); ctx.lineTo(tipX, tipY); ctx.stroke();
  if (swing > 0.1) {
    ctx.strokeStyle = `rgba(255,220,130,${(swing * 0.65).toFixed(2)})`; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(pl.x, pl.y - 36, 78, pl.facing > 0 ? -1.1 : Math.PI - 0.6, pl.facing > 0 ? 0.7 : Math.PI + 1.1, pl.facing < 0); ctx.stroke();
  }
  glow(ctx, tipX, tipY, 52, 'rgba(255,205,100,0.85)', 0.85);
  rect(ctx, tipX - 8, tipY - 10, 16, 20, '#37474f');
  circle(ctx, tipX, tipY, 6.5, '#ffe27a');
  if (pl.hurtT > 0) { ctx.strokeStyle = 'rgba(255,90,80,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(pl.x, pl.y - 36, 40, 0, 6.29); ctx.stroke(); }
}
