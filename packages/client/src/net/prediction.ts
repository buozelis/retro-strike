import { applyMovement, SPEED_BOOST_MULTIPLIER, type MapDef, type PlayerInput } from "@rs/shared";

/** Visual correction decays with this time constant (≈95% gone after 100 ms). */
const CORRECTION_TAU_MS = 33;
/** Corrections larger than this are teleports (respawn) and snap instead of smoothing. */
const SNAP_DISTANCE = 2;
const MAX_PENDING = 90;

export interface Prediction {
  map: MapDef;
  /** Inputs sent but not yet acknowledged by the server, oldest first. */
  pending: PlayerInput[];
  body: { x: number; y: number; yaw: number };
  alive: boolean;
  /** Movement speed multiplier from the latest snapshot (SPEED_BOOST_MULTIPLIER while boosted). */
  speed: number;
  offsetX: number;
  offsetY: number;
  initialized: boolean;
}

export function createPrediction(map: MapDef): Prediction {
  return { map, pending: [], body: { x: 0, y: 0, yaw: 0 }, alive: false, speed: 1, offsetX: 0, offsetY: 0, initialized: false };
}

/** Applies a locally generated input immediately and remembers it for reconciliation. */
export function predictInput(pred: Prediction, input: PlayerInput): void {
  pred.pending.push(input);
  if (pred.pending.length > MAX_PENDING) pred.pending.shift();
  if (pred.initialized && pred.alive) applyMovement(pred.map, pred.body, input, pred.speed);
  else pred.body.yaw = input.yaw;
}

export interface ServerSelf {
  x: number;
  y: number;
  alive: boolean;
  speedBoost?: boolean;
}

/**
 * Rewinds to the authoritative state at `ackInputSeq` and replays unacknowledged inputs at the
 * server's current speed. Returns the size of the correction that had to be absorbed (0 when
 * prediction was exact).
 */
export function reconcile(pred: Prediction, server: ServerSelf, ackInputSeq: number): number {
  let drop = 0;
  while (drop < pred.pending.length && (pred.pending[drop] as PlayerInput).seq <= ackInputSeq) drop++;
  if (drop > 0) pred.pending.splice(0, drop);

  const oldX = pred.body.x;
  const oldY = pred.body.y;
  pred.body.x = server.x;
  pred.body.y = server.y;
  pred.alive = server.alive;
  pred.speed = server.speedBoost ? SPEED_BOOST_MULTIPLIER : 1;
  if (server.alive) {
    for (const input of pred.pending) applyMovement(pred.map, pred.body, input, pred.speed);
  }

  if (!pred.initialized || !server.alive) {
    pred.initialized = true;
    pred.offsetX = 0;
    pred.offsetY = 0;
    return 0;
  }

  const errX = oldX - pred.body.x;
  const errY = oldY - pred.body.y;
  const error = Math.hypot(errX, errY);
  if (error > SNAP_DISTANCE) {
    pred.offsetX = 0;
    pred.offsetY = 0;
  } else {
    pred.offsetX += errX;
    pred.offsetY += errY;
  }
  return error;
}

export function decayCorrection(pred: Prediction, dtMs: number): void {
  const k = Math.exp(-dtMs / CORRECTION_TAU_MS);
  pred.offsetX *= k;
  pred.offsetY *= k;
}

/** Position to draw the local camera at. */
export function viewX(pred: Prediction): number {
  return pred.body.x + pred.offsetX;
}

export function viewY(pred: Prediction): number {
  return pred.body.y + pred.offsetY;
}
