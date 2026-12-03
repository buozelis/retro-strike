import { DAMAGE_PER_HIT, PLAYER_RADIUS, RESPAWN_TICKS, WEAPON_RANGE } from "../constants";
import { castRay, createRayHit } from "../map/raycast";
import { EventKind, type MatchState, type PlayerState } from "./state";
import { cancelReload } from "./weapon";

export interface TargetPosition {
  x: number;
  y: number;
  alive: boolean;
}

/** Where each target was at the tick the shooter saw (lag compensation), by player id. */
export type TargetPositions = ReadonlyMap<number, TargetPosition>;

const wallHit = createRayHit();

/** Distance along the unit ray (ox,oy)+(dx,dy)·t to a circle, or Infinity if it misses. */
function rayCircle(ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number): number {
  const fx = cx - ox;
  const fy = cy - oy;
  const along = fx * dx + fy * dy;
  if (along < 0) return Infinity;
  const perp2 = fx * fx + fy * fy - along * along;
  const r2 = r * r;
  if (perp2 > r2) return Infinity;
  return Math.max(0, along - Math.sqrt(r2 - perp2));
}

/**
 * Hitscan from `shooter` along its yaw. The closest living target before the first wall takes
 * `DAMAGE_PER_HIT`; at 0 health it dies and the shooter scores a kill. Targets are taken from
 * `rewound` when present there, otherwise from their current position.
 */
export function resolveShot(state: MatchState, shooter: PlayerState, rewound?: TargetPositions): void {
  state.events.push({ kind: EventKind.Shot, a: shooter.id, b: 0, value: 0 });

  const dx = Math.cos(shooter.yaw);
  const dy = Math.sin(shooter.yaw);
  const wallT = castRay(state.map, shooter.x, shooter.y, dx, dy, WEAPON_RANGE, wallHit) ? wallHit.t : WEAPON_RANGE;

  let victim: PlayerState | null = null;
  let bestT = wallT;
  for (const target of state.players) {
    if (target === shooter || target.life !== "alive") continue;
    const past = rewound?.get(target.id);
    if (past && !past.alive) continue;
    const pos = past ?? target;
    const t = rayCircle(shooter.x, shooter.y, dx, dy, pos.x, pos.y, PLAYER_RADIUS);
    if (t < bestT) {
      bestT = t;
      victim = target;
    }
  }
  if (!victim) return;

  victim.health = Math.max(0, victim.health - DAMAGE_PER_HIT);
  state.events.push({ kind: EventKind.Hit, a: shooter.id, b: victim.id, value: DAMAGE_PER_HIT });
  if (victim.health > 0) return;

  victim.life = "dead";
  victim.respawnAtTick = state.tick + RESPAWN_TICKS;
  cancelReload(victim);
  shooter.kills++;
  victim.deaths++;
  state.events.push({ kind: EventKind.Kill, a: shooter.id, b: victim.id, value: 0 });
}
