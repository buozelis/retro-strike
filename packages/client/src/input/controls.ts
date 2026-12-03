import { normalizeYaw, type PlayerInput } from "@rs/shared";

/** Radians per mouse pixel at sensitivity 1. */
const MOUSE_RADIANS_PER_PIXEL = 0.0022;

export interface Controls {
  yaw: number;
  sensitivity: number;
  locked: boolean;
  keys: Set<string>;
  firing: boolean;
}

export function createControls(canvas: HTMLCanvasElement, onLockChange: (locked: boolean) => void): Controls {
  const c: Controls = { yaw: 0, sensitivity: 1, locked: false, keys: new Set(), firing: false };

  document.addEventListener("pointerlockchange", () => {
    c.locked = document.pointerLockElement === canvas;
    if (!c.locked) {
      c.keys.clear();
      c.firing = false;
    }
    onLockChange(c.locked);
  });
  document.addEventListener("mousemove", (e) => {
    if (c.locked) c.yaw = normalizeYaw(c.yaw + e.movementX * MOUSE_RADIANS_PER_PIXEL * c.sensitivity);
  });
  document.addEventListener("mousedown", (e) => {
    if (c.locked && e.button === 0) c.firing = true;
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) c.firing = false;
  });
  window.addEventListener("keydown", (e) => {
    if (!c.locked) return;
    c.keys.add(e.code);
    if (e.code === "Tab") e.preventDefault();
  });
  window.addEventListener("keyup", (e) => c.keys.delete(e.code));
  window.addEventListener("blur", () => {
    c.keys.clear();
    c.firing = false;
  });
  return c;
}

export function requestLock(canvas: HTMLCanvasElement): void {
  const result = canvas.requestPointerLock() as unknown;
  if (result instanceof Promise) result.catch(() => {});
}

function axis(keys: Set<string>, positive: string[], negative: string[]): -1 | 0 | 1 {
  const pos = positive.some((k) => keys.has(k));
  const neg = negative.some((k) => keys.has(k));
  return pos === neg ? 0 : pos ? 1 : -1;
}

export function sampleInput(c: Controls, seq: number): PlayerInput {
  return {
    seq,
    moveForward: axis(c.keys, ["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]),
    moveRight: axis(c.keys, ["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]),
    yaw: c.yaw,
    fire: c.firing,
    reload: c.keys.has("KeyR"),
  };
}
