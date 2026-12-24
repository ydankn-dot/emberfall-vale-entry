// WebAudio sound, all synthesized: wind, birdsong, chimes and a soft vale theme.
// Starts only after the player's first input, as browsers require; N mutes it.

let ctx = null, master = null, muted = false, themeTimer = 0, noteIndex = 0;
const THEME = [262, 330, 392, 494, 392, 330, 294, 392]; // C major wander, original

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startWind();
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.05);
}
function startWind() {
  const len = ctx.sampleRate * 2, buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  src.connect(filter); filter.connect(g); g.connect(master); src.start();
}
export function updateAudio(dt, night) {
  if (!ctx || muted) return;
  themeTimer -= dt;
  if (themeTimer <= 0) {
    themeTimer = night ? 3.4 : 2.6;
    tone(THEME[noteIndex % THEME.length] / (night ? 2 : 1), 1.8, 'triangle', 0.045);
    tone(THEME[noteIndex % THEME.length] * 2, 1.2, 'sine', 0.018, null, 0.4);
    noteIndex++;
    if (!night && Math.random() < 0.4) tone(1800 + Math.random() * 900, 0.16, 'sine', 0.02, 2400, 0.9);
  }
}
export const sfx = {
  pickup: () => { tone(880, 0.25, 'sine', 0.1); tone(1320, 0.35, 'sine', 0.08, null, 0.07); },
  coin: () => tone(1560, 0.18, 'square', 0.035),
  talk: () => tone(520, 0.12, 'triangle', 0.07, 660),
  swing: () => tone(320, 0.16, 'sawtooth', 0.03, 90),
  hit: () => tone(140, 0.2, 'square', 0.07, 70),
  hurt: () => tone(220, 0.3, 'sawtooth', 0.08, 110),
  quest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, null, i * 0.13)),
  beacon: () => { tone(392, 1.2, 'sine', 0.1); tone(587, 1.4, 'sine', 0.08, null, 0.15); },
  chest: () => [659, 880, 1174].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, null, i * 0.09)),
  mount: () => tone(196, 0.25, 'triangle', 0.09, 262),
  splash: () => tone(300, 0.3, 'sine', 0.05, 140),
};
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;
