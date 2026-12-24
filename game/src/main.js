// Boot: canvas, resize, the frame loop and ?shot= screenshot staging.
// Emberfall Vale — explore on foot, horseback and by boat; light the Great Lantern.
import { VIEW } from './config.js';
import { createGame, updateGame } from './game.js';
import { createInput } from './input.js';
import { drawWorld } from './render-world.js';
import { drawHud } from './render-hud.js';
import { stageShot } from './shots.js';
import { initAudio, updateAudio } from './audio.js';
import { darknessAt } from './render-world.js';
import { objectiveLine } from './quests.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261224;
const state = createGame(seed);
const shot = params.get('shot');
if (shot) stageShot(shot, state);

const input = createInput(canvas, initAudio);

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let statusT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (!state.frozen) {
    updateGame(state, dt, input);
    updateAudio(dt, darknessAt(state.dayT) > 0.25);
  }
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height) * state.zoom;
  const view = {
    w: canvas.width, h: canvas.height, scale,
    camX: state.camX, camY: state.camY,
    halfW: canvas.width / scale / 2, halfH: canvas.height / scale / 2,
    time: state.time,
  };
  drawWorld(ctx, state, view);
  drawHud(ctx, state, view);
  input.endFrame();
  statusT -= dt;
  if (statusT <= 0) {
    statusT = 2;
    status.textContent = `Emberfall Vale. ${objectiveLine(state.questStage, state.progress)}. Health ${Math.ceil(state.health)}.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
