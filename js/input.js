// input.js — reads mouse, touch and keyboard, and remembers what the player wants.

export const input = {
  screenX: 0,
  screenY: 0,
  pointerActive: false, // true while the mouse is over the game or a finger is down
  steerId: null,        // which finger is steering (touch screens)
  keys: new Set(),
  strikeQueued: false,
  shapeQueued: -1,
};

const SHAPE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
const NUMPAD_KEYS = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5'];
const BLOCKED_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function initInput(canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      input.screenX = e.clientX;
      input.screenY = e.clientY;
      input.pointerActive = true;
      if (e.button === 0) input.strikeQueued = true;
    } else if (input.steerId === null) {
      input.steerId = e.pointerId;
      input.screenX = e.clientX;
      input.screenY = e.clientY;
      input.pointerActive = true;
      canvas.setPointerCapture(e.pointerId);
    }
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.pointerId === input.steerId) {
      input.screenX = e.clientX;
      input.screenY = e.clientY;
      input.pointerActive = true;
    }
  });

  const endTouch = (e) => {
    if (e.pointerId === input.steerId) {
      input.steerId = null;
      input.pointerActive = false;
    }
  };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') input.pointerActive = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    input.keys.add(e.code);
    let idx = SHAPE_KEYS.indexOf(e.code);
    if (idx < 0) idx = NUMPAD_KEYS.indexOf(e.code);
    if (idx >= 0) input.shapeQueued = idx;
    if (e.code === 'Space') input.strikeQueued = true;
    if (BLOCKED_KEYS.includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointerActive = false;
    input.steerId = null;
  });
}

export function getKeyMove() {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  return { x, y };
}
