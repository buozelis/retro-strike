import {
  MAX_MONSTERS,
  MONSTER_BITE_DAMAGE,
  MONSTER_BITE_TICKS,
  MONSTER_HEALTH,
  MONSTER_ID_BASE,
  MONSTER_RADIUS,
  MONSTER_REACH,
  MONSTER_SIGHT,
  MONSTER_SPAWN_MIN_DISTANCE,
  MONSTER_SPAWN_TICKS,
  MONSTER_SPEED,
  MONSTER_TARGET_COUNT,
  MONSTER_THINK_TICKS,
  MONSTER_WANDER_TICKS,
  TICK_SECONDS,
  VINTED_HEALTH,
  VINTED_SPAWN_ODDS,
} from "../constants";
import { slideMove } from "../map/collide";
import { hasLineOfSight } from "../map/raycast";
import { nextInt } from "../rng";
import { damagePlayer } from "./combat";
import { findPlayer, MonsterKind, type MatchState, type MonsterState } from "./state";

const STEP = MONSTER_SPEED * TICK_SECONDS;
const candidates: { x: number; y: number }[] = [];

function randomHeading(state: MatchState): number {
  return (nextInt(state, 360) - 180) * (Math.PI / 180);
}

/**
 * Every MONSTER_SPAWN_TICKS, while players are present and fewer than MONSTER_TARGET_COUNT
 * monsters live, spawns one at a random monster spawn point that is far from and hidden from
 * every living player. Skips the turn when no point qualifies. While no Vinted monster lives,
 * the new monster is one with probability 1/VINTED_SPAWN_ODDS.
 */
export function spawnMonsters(state: MatchState): void {
  if (state.players.length === 0 || state.tick < state.nextMonsterSpawnTick) return;
  state.nextMonsterSpawnTick = state.tick + MONSTER_SPAWN_TICKS;
  if (state.monsters.length >= Math.min(MONSTER_TARGET_COUNT, MAX_MONSTERS)) return;

  const min2 = MONSTER_SPAWN_MIN_DISTANCE * MONSTER_SPAWN_MIN_DISTANCE;
  candidates.length = 0;
  for (const point of state.map.monsterSpawns) {
    const ok = state.players.every(
      (p) =>
        p.life !== "alive" ||
        ((p.x - point.x) ** 2 + (p.y - point.y) ** 2 >= min2 && !hasLineOfSight(state.map, p.x, p.y, point.x, point.y)),
    );
    if (ok) candidates.push(point);
  }
  if (candidates.length === 0) return;

  const point = candidates[nextInt(state, candidates.length)]!;
  const vinted = !state.monsters.some((m) => m.kind === MonsterKind.Vinted) && nextInt(state, VINTED_SPAWN_ODDS) === 0;
  state.monsters.push({
    id: state.nextMonsterId,
    kind: vinted ? MonsterKind.Vinted : MonsterKind.Grunt,
    x: point.x,
    y: point.y,
    heading: randomHeading(state),
    health: vinted ? VINTED_HEALTH : MONSTER_HEALTH,
    targetId: 0,
    nextThinkTick: state.tick,
    nextBiteTick: state.tick,
  });
  state.nextMonsterId = state.nextMonsterId >= 0xffff ? MONSTER_ID_BASE : state.nextMonsterId + 1;
}

/** Nearest living player within sight range that the monster can see, or 0. */
function chooseTarget(state: MatchState, monster: MonsterState): number {
  let best = MONSTER_SIGHT * MONSTER_SIGHT;
  let id = 0;
  for (const p of state.players) {
    if (p.life !== "alive") continue;
    const d2 = (p.x - monster.x) ** 2 + (p.y - monster.y) ** 2;
    if (d2 < best && hasLineOfSight(state.map, monster.x, monster.y, p.x, p.y)) [best, id] = [d2, p.id];
  }
  return id;
}

function updateMonster(state: MatchState, monster: MonsterState): void {
  if (state.tick >= monster.nextThinkTick) {
    monster.nextThinkTick = state.tick + MONSTER_THINK_TICKS;
    monster.targetId = chooseTarget(state, monster);
  }

  const target = monster.targetId === 0 ? undefined : findPlayer(state, monster.targetId);
  if (target && target.life === "alive") {
    const dx = target.x - monster.x;
    const dy = target.y - monster.y;
    const dist = Math.hypot(dx, dy);
    monster.heading = Math.atan2(dy, dx);
    if (dist <= MONSTER_REACH) {
      if (state.tick >= monster.nextBiteTick) {
        monster.nextBiteTick = state.tick + MONSTER_BITE_TICKS;
        damagePlayer(state, target, monster.id, MONSTER_BITE_DAMAGE);
      }
      return;
    }
    slideMove(state.map, monster, (dx / dist) * STEP, (dy / dist) * STEP, MONSTER_RADIUS);
    return;
  }

  monster.targetId = 0;
  if ((state.tick + monster.id) % MONSTER_WANDER_TICKS === 0) monster.heading = randomHeading(state);
  const x = monster.x;
  const y = monster.y;
  slideMove(state.map, monster, Math.cos(monster.heading) * STEP, Math.sin(monster.heading) * STEP, MONSTER_RADIUS);
  if ((monster.x - x) ** 2 + (monster.y - y) ** 2 < (STEP * STEP) / 4) monster.heading = randomHeading(state);
}

/** Spawns, thinks, moves, and bites for every monster, in spawn order. */
export function updateMonsters(state: MatchState): void {
  spawnMonsters(state);
  for (const monster of state.monsters) updateMonster(state, monster);
}
