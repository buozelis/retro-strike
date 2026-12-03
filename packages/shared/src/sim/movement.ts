import { normalizeYaw } from "../angle";
import { MOVE_SPEED, PLAYER_RADIUS, TICK_SECONDS } from "../constants";
import { slideMove } from "../map/collide";
import type { MapDef } from "../map/map";
import type { PlayerInput, PlayerState } from "./state";

type MovingBody = Pick<PlayerState, "x" | "y" | "yaw">;
type MoveInput = Pick<PlayerInput, "moveForward" | "moveRight" | "yaw">;

/**
 * Applies one tick of movement, `speed` times normal speed (SPEED_BOOST_MULTIPLIER while boosted).
 * Shared by the server and client-side prediction.
 */
export function applyMovement(map: MapDef, body: MovingBody, input: MoveInput, speed = 1): void {
  body.yaw = normalizeYaw(input.yaw);
  const forward = input.moveForward;
  const right = input.moveRight;
  if (forward === 0 && right === 0) return;

  const scale = forward !== 0 && right !== 0 ? Math.SQRT1_2 : 1;
  const distance = MOVE_SPEED * TICK_SECONDS * scale * speed;
  const cos = Math.cos(body.yaw);
  const sin = Math.sin(body.yaw);
  // Right vector is (-sin, cos) in y-down map coordinates.
  const dx = (cos * forward - sin * right) * distance;
  const dy = (sin * forward + cos * right) * distance;
  slideMove(map, body, dx, dy, PLAYER_RADIUS);
}
