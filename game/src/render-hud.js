// HUD and menus: quest tracker, minimap, big route map, dialogue and title screens.
// Drawn in screen coordinates after the world; text is sized to stay readable shrunk.
import { WORLD, ROADS, LANDMARKS, BIOMES, PALETTE, FONT, TITLE_FONT, CONTROLS } from './config.js';
import { biomeAt } from './worldgen.js';
import { questAt, objectiveLine } from './quests.js';
import { clockLabel, darknessAt } from './render-world.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size = 17, color = PALETTE.text, align = 'left', bold = false, font = FONT) {
  ctx.fillStyle = color; ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align; ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, h / 2); ctx.fill(); }
  text(ctx, label, x + 10, y + h - 4, 13, '#ffffff', 'left', true);
}

function drawMapCanvas(ctx, state, x, y, w, h, labels) {
  const sx = w / WORLD.width, sy = h / WORLD.height;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  const cellsX = 72, cellsY = 54;
  for (let cy = 0; cy < cellsY; cy++) for (let cx = 0; cx < cellsX; cx++) {
    const wx = (cx + 0.5) / cellsX * WORLD.width, wy = (cy + 0.5) / cellsY * WORLD.height;
    ctx.fillStyle = BIOMES[biomeAt(wx, wy)].ground;
    ctx.fillRect(x + cx * w / cellsX, y + cy * h / cellsY, w / cellsX + 1, h / cellsY + 1);
  }
  ctx.strokeStyle = '#e9cd92'; ctx.lineWidth = labels ? 5 : 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath(); ctx.moveTo(x + road[0][0] * sx, y + road[0][1] * sy);
    for (let i = 1; i < road.length; i++) ctx.lineTo(x + road[i][0] * sx, y + road[i][1] * sy);
    ctx.stroke();
  }
  // dotted route from the player to the current quest target
  if (state.questStage < 6) {
    const t = questAt(state.questStage).target;
    ctx.strokeStyle = PALETTE.route; ctx.lineWidth = labels ? 4 : 3;
    ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + state.player.x * sx, y + state.player.y * sy);
    ctx.quadraticCurveTo(
      x + (state.player.x + t.x) / 2 * sx, y + (Math.min(state.player.y, t.y) - 260) * sy,
      x + t.x * sx, y + t.y * sy);
    ctx.stroke(); ctx.setLineDash([]);
    const pulse = 7 + Math.sin(state.time * 5) * 2.5;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(x + t.x * sx, y + t.y * sy, pulse + 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5d3d00'; ctx.font = `bold ${labels ? 17 : 13}px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('!', x + t.x * sx, y + t.y * sy + (labels ? 6 : 5));
  }
  for (const b of state.world.beacons) {
    ctx.fillStyle = b.lit ? '#ff9a3c' : '#5a6068';
    ctx.beginPath(); ctx.arc(x + b.x * sx, y + b.y * sy, labels ? 6 : 4, 0, 6.29); ctx.fill();
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = '#20301f';
    ctx.beginPath(); ctx.arc(x + l.x * sx, y + l.y * sy, labels ? 5 : 3, 0, 6.29); ctx.fill();
    if (labels) {
      ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,247,224,0.88)';
      const wText = ctx.measureText(l.name).width + 12;
      ctx.beginPath(); ctx.roundRect(x + l.x * sx - wText / 2, y + l.y * sy - 30, wText, 20, 7); ctx.fill();
      ctx.fillStyle = '#20301f'; ctx.fillText(l.name, x + l.x * sx, y + l.y * sy - 15);
    }
  }
  // player arrow
  const px = x + state.player.x * sx, py = y + state.player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(state.player.vy, state.player.vx) || 0);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#20301f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
}

export function drawHud(ctx, state, view) {
  const { w, h } = view;
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,14,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  if (state.screen === 'title') { drawTitle(ctx, state, view); return; }

  // top-left: vitals and purse
  panel(ctx, 16, 14, 296, 104);
  text(ctx, `Lv ${state.level}  Lantern-bearer`, 32, 40, 18, PALETTE.text, 'left', true);
  bar(ctx, 32, 50, 264, 17, state.health / 100, PALETTE.heart, `♥ ${Math.ceil(state.health)}`);
  bar(ctx, 32, 73, 264, 14, state.stamina / 100, PALETTE.stamina, 'stamina');
  text(ctx, `✦ ${state.shards} shards    ● ${state.coins} coins    ❀ ${state.herbs} herbs`, 32, 108, 15, PALETTE.muted, 'left', true);

  // top-centre: quest tracker
  const q = questAt(state.questStage);
  panel(ctx, w / 2 - 300, 14, 600, 76);
  text(ctx, state.questStage >= 6 ? '✺ THE VALE IS LIT' : `QUEST ${state.questStage + 1}/6 — ${q.title.toUpperCase()}`, w / 2, 42, 16, PALETTE.gold, 'center', true);
  text(ctx, objectiveLine(state.questStage, state.progress), w / 2, 68, 19, PALETTE.text, 'center', true);
  if (state.questStage < 6) {
    const dist = Math.round(Math.hypot(q.target.x - state.player.x, q.target.y - state.player.y) / 10);
    text(ctx, `${dist} m`, w / 2 + 268, 68, 16, PALETTE.route, 'center', true);
  }

  // top-right: minimap + clock
  panel(ctx, w - 244, 14, 228, 196);
  drawMapCanvas(ctx, state, w - 232, 26, 204, 153, false);
  const night = darknessAt(state.dayT) > 0.25;
  text(ctx, `${night ? '☾' : '☀'} ${clockLabel(state.dayT)}   ${state.weather === 'rain' ? '☂ rain' : BIOMES[state.biome].name}`, w - 130, 200, 15, PALETTE.muted, 'center', true);

  // quest direction arrow at screen edge of the tracker
  if (state.questStage < 6) {
    const dx = q.target.x - state.player.x, dy = q.target.y - state.player.y;
    if (Math.hypot(dx, dy) > 420) {
      const a = Math.atan2(dy, dx);
      const ax = w / 2 + Math.cos(a) * 250, ay = 150 + Math.sin(a) * 46;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
      ctx.fillStyle = PALETTE.route;
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-5, 0); ctx.lineTo(-12, 11); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // bottom-left: controls hint; bottom-right: mount / mode
  panel(ctx, 16, h - 58, 528, 42);
  text(ctx, 'WASD move · Shift run · E interact · Space swing · M map · H help', 32, h - 31, 15.5, PALETTE.muted, 'left', true);
  const modeLabel = state.player.mode === 'horse' ? '🐎 Riding Bramble — E to dismount'
    : state.player.mode === 'boat' ? '⛵ Sailing Mirror Lake — E to step ashore'
    : state.player.swimming ? 'Swimming — slow going' : 'On foot — find Bramble by the village';
  panel(ctx, w - 396, h - 58, 380, 42);
  text(ctx, modeLabel, w - 206, h - 31, 15.5, PALETTE.text, 'center', true);

  if (state.banner.t > 0) {
    ctx.globalAlpha = Math.min(1, state.banner.t);
    text(ctx, state.banner.text, w / 2, 168, 44, '#ffffff', 'center', true, TITLE_FONT);
    text(ctx, state.banner.sub, w / 2, 198, 19, PALETTE.paper, 'center', true);
    ctx.globalAlpha = 1;
  }
  if (state.toast.t > 0) {
    ctx.globalAlpha = Math.min(1, state.toast.t);
    panel(ctx, w / 2 - 330, h - 150, 660, 48);
    text(ctx, state.toast.text, w / 2, h - 119, 18, PALETTE.paper, 'center', true);
    ctx.globalAlpha = 1;
  }
  if (state.interactLabel && !state.dialogue) {
    panel(ctx, w / 2 - 230, h - 112, 460, 44);
    text(ctx, state.interactLabel, w / 2, h - 83, 18, PALETTE.route, 'center', true);
  }
  if (state.dialogue) {
    panel(ctx, w / 2 - 430, h - 196, 860, 132, 16);
    text(ctx, state.dialogue.name, w / 2 - 398, h - 156, 20, PALETTE.gold, 'left', true);
    wrapText(ctx, state.dialogue.text, w / 2 - 398, h - 124, 796, 22, 19);
    text(ctx, 'E / click — continue', w / 2 + 398, h - 82, 14, PALETTE.muted, 'right', true);
  }
  if (state.mapOpen) drawBigMap(ctx, state, view);
  if (state.screen === 'pause') drawPause(ctx, view);
  if (state.screen === 'help') drawHelp(ctx, view);
  if (state.screen === 'victory') drawVictory(ctx, state, view);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size) {
  ctx.font = `${size}px ${FONT}`; ctx.fillStyle = PALETTE.text; ctx.textAlign = 'left';
  const words = str.split(' '); let line = '', cy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) { ctx.fillText(line, x, cy); cy += lineHeight; line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawBigMap(ctx, state, view) {
  const { w, h } = view;
  ctx.fillStyle = 'rgba(10,20,14,0.62)'; ctx.fillRect(0, 0, w, h);
  panel(ctx, 70, 36, w - 140, h - 72, 18);
  text(ctx, 'EMBERFALL VALE — MAP & ROUTE', w / 2, 78, 27, PALETTE.gold, 'center', true, TITLE_FONT);
  drawMapCanvas(ctx, state, 110, 96, w - 220, h - 214, true);
  const q = questAt(state.questStage);
  text(ctx, state.questStage >= 6 ? 'The Great Lantern burns. Every road is yours.'
    : `Route: ${objectiveLine(state.questStage, state.progress)}  ·  follow the dotted line`, w / 2, h - 80, 18, PALETTE.paper, 'center', true);
  text(ctx, 'M / Esc — close map      ● landmark   ● beacon   ! quest', w / 2, h - 52, 15, PALETTE.muted, 'center', true);
}

function drawTitle(ctx, state, view) {
  const { w, h } = view;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(14,28,20,0.88)'); grad.addColorStop(0.55, 'rgba(14,28,20,0.55)'); grad.addColorStop(1, 'rgba(14,28,20,0.05)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  text(ctx, '✺', 92, 118, 44, PALETTE.gold, 'left', true);
  text(ctx, 'EMBERFALL', 88, 188, 76, '#ffffff', 'left', true, TITLE_FONT);
  text(ctx, 'VALE', 88, 258, 76, PALETTE.gold, 'left', true, TITLE_FONT);
  wrapText(ctx, 'An open world of meadow, pine forest, dunes and snow. Ride Bramble, sail Mirror Lake, light the three beacons and wake the Great Lantern above the vale.', 92, 302, 520, 27, 20);
  let y = 408;
  for (const [key, what] of CONTROLS.slice(0, 6)) {
    text(ctx, key, 92, y, 16, PALETTE.route, 'left', true);
    text(ctx, what, 300, y, 16, PALETTE.paper);
    y += 26;
  }
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  panel(ctx, 88, h - 108, 430, 58);
  text(ctx, '▶  PRESS ENTER OR CLICK TO PLAY', 303, h - 71, 21, PALETTE.gold, 'center', true);
  ctx.globalAlpha = 1;
}

function drawPause(ctx, view) {
  ctx.fillStyle = 'rgba(10,20,14,0.55)'; ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 240, view.h / 2 - 110, 480, 220);
  text(ctx, 'PAUSED', view.w / 2, view.h / 2 - 48, 40, '#ffffff', 'center', true, TITLE_FONT);
  text(ctx, 'The vale waits for you.', view.w / 2, view.h / 2 - 8, 18, PALETTE.paper, 'center');
  text(ctx, 'P / Esc — resume      H — help      M — map', view.w / 2, view.h / 2 + 42, 16, PALETTE.muted, 'center', true);
}
function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(10,20,14,0.6)'; ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 360, view.h / 2 - 230, 720, 460);
  text(ctx, 'HOW TO ROAM THE VALE', view.w / 2, view.h / 2 - 178, 30, PALETTE.gold, 'center', true, TITLE_FONT);
  let y = view.h / 2 - 128;
  for (const [key, what] of CONTROLS) {
    text(ctx, key, view.w / 2 - 320, y, 17, PALETTE.route, 'left', true);
    text(ctx, what, view.w / 2 - 40, y, 17, PALETTE.paper);
    y += 32;
  }
  wrapText(ctx, 'Follow the quest tracker and the dotted map route. Roads are fastest. Wolves hunt at night; herbs heal, chests pay coin, and every landmark hides something worth the walk.', view.w / 2 - 320, y + 12, 640, 24, 16);
  text(ctx, 'H / Esc — back to the vale', view.w / 2, view.h / 2 + 202, 15, PALETTE.muted, 'center', true);
}
function drawVictory(ctx, state, view) {
  ctx.fillStyle = 'rgba(20,26,10,0.45)'; ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 400, view.h / 2 - 190, 800, 380, 18);
  text(ctx, '✺', view.w / 2, view.h / 2 - 104, 54, PALETTE.gold, 'center', true);
  text(ctx, 'THE GREAT LANTERN BURNS', view.w / 2, view.h / 2 - 44, 40, '#ffffff', 'center', true, TITLE_FONT);
  wrapText(ctx, `You crossed the whole vale — meadow, forest, lake, dunes and snow — and lit the light above it. Level ${state.level} · ${state.shards} shards · ${state.coins} coins · ${state.beaconsLit}/3 beacons.`, view.w / 2 - 340, view.h / 2 + 8, 680, 27, 19);
  text(ctx, 'Enter — keep roaming the open world', view.w / 2, view.h / 2 + 128, 19, PALETTE.route, 'center', true);
}
