// Keyboard and mouse input: held keys, one-shot presses, clicks and wheel zoom.

export function createInput(canvas, onFirstInput) {
  const held = new Set(), pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, wheel: 0 };
  let started = false;
  const first = () => { if (!started) { started = true; onFirstInput(); } };

  window.addEventListener('keydown', (e) => {
    first();
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!held.has(k)) pressed.add(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('pointerdown', (e) => { first(); mouse.x = e.clientX; mouse.y = e.clientY; mouse.down = true; mouse.clicked = true; });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); mouse.wheel += Math.sign(e.deltaY); }, { passive: false });

  return {
    mouse,
    axis() {
      const x = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
      const y = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0);
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, moving: x !== 0 || y !== 0 };
    },
    running: () => held.has('shift'),
    wasPressed: (k) => pressed.has(k),
    endFrame() { pressed.clear(); mouse.clicked = false; mouse.wheel = 0; },
  };
}
