// Keyboard, mouse and touch input. Held keys give bank, pitch and throttle;
// one-shot presses (start or restart, pause, mute) are queued as bit flags and
// taken once by the loop, so a press between frames is never lost or doubled.
// The pointer steers by its offset from the canvas centre while held or moved.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp']);
const DOWN = new Set(['ArrowDown']);
const THROTTLE_UP = new Set(['KeyW', 'Equal']);
const THROTTLE_DOWN = new Set(['KeyS', 'Minus']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, throttleUp: false, throttleDown: false };
  let actions = 0;
  let pointerActive = false;
  let pointerBank = 0;
  let pointerPitch = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (THROTTLE_UP.has(event.code)) held.throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) held.throttleDown = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (THROTTLE_UP.has(event.code)) held.throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) held.throttleDown = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.throttleUp = held.throttleDown = false;
    pointerActive = false;
  });

  function pointerToControls(event) {
    const rect = target.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    pointerBank = clamp(x * 2.4, -1, 1);
    pointerPitch = clamp(-y * 2.4, -1, 1);
  }
  target.addEventListener('pointerdown', (event) => {
    pointerActive = true;
    pointerToControls(event);
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (pointerActive) pointerToControls(event);
  });
  target.addEventListener('pointerup', () => {
    pointerActive = false;
    pointerBank = 0;
    pointerPitch = 0;
  });
  target.addEventListener('pointercancel', () => {
    pointerActive = false;
    pointerBank = 0;
    pointerPitch = 0;
  });

  return {
    /** Current flight controls, each in -1..1. Keys win over the pointer. */
    controls() {
      const bank = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const pitch = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      const throttle = (held.throttleUp ? 1 : 0) - (held.throttleDown ? 1 : 0);
      return {
        bank: bank !== 0 ? bank : pointerBank,
        pitch: pitch !== 0 ? pitch : pointerPitch,
        throttle,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
