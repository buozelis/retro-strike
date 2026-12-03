import { MONSTER_HEALTH } from "../src/constants";
import type { MatchState, MonsterState, PlayerState } from "../src/sim/state";

/** Puts a grunt at (x, y) that is ready to think and bite. */
export function addMonster(state: MatchState, x: number, y: number): MonsterState {
  const m: MonsterState = {
    id: state.nextMonsterId++,
    kind: 0,
    x,
    y,
    heading: 0,
    health: MONSTER_HEALTH,
    targetId: 0,
    nextThinkTick: state.tick,
    nextBiteTick: state.tick,
  };
  state.monsters.push(m);
  return m;
}

/** A grenade from `ownerId` that explodes at (x, y) on the next `updateGrenades`. */
export function primeGrenade(state: MatchState, ownerId: number, x: number, y: number): void {
  state.grenades.push({ id: state.nextGrenadeId++, ownerId, x, y, vx: 0, vy: 0, explodeAtTick: state.tick });
}

/** Strips armor so damage numbers in combat tests stay simple. */
export function unarmored(p: PlayerState | null): PlayerState {
  if (!p) throw new Error("player not added");
  p.armor = 0;
  return p;
}

/** Ends spawn protection so a just-added player can be damaged at once. */
export function unprotected(p: PlayerState | null): PlayerState {
  if (!p) throw new Error("player not added");
  p.protectedUntilTick = 0;
  return p;
}

/** Strips armor and spawn protection: a plain target for combat tests. */
export function exposed(p: PlayerState | null): PlayerState {
  return unprotected(unarmored(p));
}
