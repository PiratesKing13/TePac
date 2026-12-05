import { DOWN, LEFT, RIGHT, UP, type Dir } from "./dirs";

export interface InputHandlers {
  dir(d: Dir): void;
  pause(): void;
  mute(): void;
  confirm(): void;
}

const KEYS: Record<string, Dir> = {
  ArrowUp: UP, KeyW: UP,
  ArrowLeft: LEFT, KeyA: LEFT,
  ArrowDown: DOWN, KeyS: DOWN,
  ArrowRight: RIGHT, KeyD: RIGHT,
};

/** Pixels a finger must travel before it counts as a swipe. */
const SWIPE_THRESHOLD = 18;

/**
 * Keyboard (arrows / WASD) plus swipes on `surface`. Swipes register while the
 * finger is still moving, and you can chain turns without lifting it.
 * Pointer events also make mouse-drag work on desktop.
 */
export function setupInput(surface: HTMLElement, h: InputHandlers): void {
  window.addEventListener("keydown", (e) => {
    const d = KEYS[e.code];
    if (d !== undefined) {
      e.preventDefault();
      h.dir(d);
    } else if (e.code === "KeyP" || e.code === "Escape") {
      h.pause();
    } else if (e.code === "KeyM") {
      h.mute();
    } else if (e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      h.confirm();
    }
  });

  let pointer = -1;
  let sx = 0;
  let sy = 0;

  surface.addEventListener("pointerdown", (e) => {
    pointer = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
  });

  surface.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
    h.dir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? RIGHT : LEFT) : dy > 0 ? DOWN : UP);
    sx = e.clientX;
    sy = e.clientY;
  });

  const end = (e: PointerEvent) => {
    if (e.pointerId === pointer) pointer = -1;
  };
  surface.addEventListener("pointerup", end);
  surface.addEventListener("pointercancel", end);
}
