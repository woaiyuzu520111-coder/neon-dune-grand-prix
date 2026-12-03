// Keyboard and pointer input. Held keys give the driving controls (steer, throttle,
// brake); one-shot presses (confirm, pause) are queued as bit flags and taken once by
// the loop, so a press between frames is never lost and never counted twice.
// Touch: left/right halves steer, top half accelerates, bottom half brakes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  const touches = new Map();

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    }
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  target.addEventListener('pointerup', (event) => touches.delete(event.pointerId));
  target.addEventListener('pointercancel', (event) => touches.delete(event.pointerId));

  function keyOn(...codes) {
    return codes.some((code) => held.has(code));
  }

  return {
    /** The driving controls right now: steer -1..1, throttle 0..1, brake 0..1. */
    controls() {
      let steer = (keyOn('ArrowRight', 'KeyD') ? 1 : 0) - (keyOn('ArrowLeft', 'KeyA') ? 1 : 0);
      let throttle = keyOn('ArrowUp', 'KeyW') ? 1 : 0;
      let brake = keyOn('ArrowDown', 'KeyS') ? 1 : 0;
      if (touches.size > 0) {
        for (const t of touches.values()) {
          const x = t.x / Math.max(1, window.innerWidth);
          const y = t.y / Math.max(1, window.innerHeight);
          if (y < 0.45) throttle = 1;
          else if (y > 0.7) brake = 1;
          steer += x < 0.5 ? -1 : 1;
        }
        steer = Math.max(-1, Math.min(1, steer));
      }
      return { steer, throttle, brake };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
