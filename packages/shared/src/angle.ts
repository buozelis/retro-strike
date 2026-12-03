// Map coordinates: x grows right, y grows down. Yaw 0 faces +x; positive yaw turns clockwise
// on a top-down view (towards +y).

const TWO_PI = Math.PI * 2;

/** Normalizes an angle to [-π, π). */
export function normalizeYaw(angle: number): number {
  let a = angle % TWO_PI;
  if (a < -Math.PI) a += TWO_PI;
  else if (a >= Math.PI) a -= TWO_PI;
  return a;
}

/** Shortest signed difference `to - from`, in [-π, π). */
export function yawDelta(from: number, to: number): number {
  return normalizeYaw(to - from);
}
