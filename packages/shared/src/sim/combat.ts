import { KILL_REWARD, MONSTER_RADIUS, PLAYER_RADIUS, RESPAWN_TICKS, WEAPON_RANGE } from "../constants";
import { castRay, createRayHit } from "../map/raycast";
import { addMoney, dropMoney } from "./economy";
import { DropKind, EventKind, findPlayer, isMonsterId, MonsterKind, type MatchState, type MonsterState, type PlayerState } from "./state";
import { cancelReload } from "./weapon";
import { gunOf, PELLET_SPREAD } from "./weapons";

export interface TargetPosition {
  x: number;
  y: number;
  alive: boolean;
}

/** Where each player was at the tick the shooter saw (lag compensation), by player id. */
export type TargetPositions = ReadonlyMap<number, TargetPosition>;

type Target = PlayerState | MonsterState;

const wallHit = createRayHit();
const hitTargets: Target[] = [];
const hitDamage: number[] = [];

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

/** The closest living player or monster hit by a ray from `shooter` before the first wall. */
function traceShot(state: MatchState, shooter: PlayerState, yaw: number, rewound?: TargetPositions): Target | null {
  const dx = Math.cos(yaw);
  const dy = Math.sin(yaw);
  let bestT = castRay(state.map, shooter.x, shooter.y, dx, dy, WEAPON_RANGE, wallHit) ? wallHit.t : WEAPON_RANGE;
  let best: Target | null = null;
  for (const target of state.players) {
    if (target === shooter || target.life !== "alive") continue;
    const past = rewound?.get(target.id);
    if (past && !past.alive) continue;
    const pos = past ?? target;
    const t = rayCircle(shooter.x, shooter.y, dx, dy, pos.x, pos.y, PLAYER_RADIUS);
    if (t < bestT) [bestT, best] = [t, target];
  }
  for (const monster of state.monsters) {
    const t = rayCircle(shooter.x, shooter.y, dx, dy, monster.x, monster.y, MONSTER_RADIUS);
    if (t < bestT) [bestT, best] = [t, monster];
  }
  return best;
}

/**
 * Damages a player; armor absorbs up to half. At 0 health they die: a player attacker scores a
 * kill and takes the victim's wallet plus the kill reward; a monster attacker
 * (`attackerId` ≥ MONSTER_ID_BASE), the victim themself (own grenade), or a player who has
 * left scores and takes nothing.
 */
export function damagePlayer(state: MatchState, victim: PlayerState, attackerId: number, damage: number): void {
  const absorbed = Math.min(victim.armor, Math.floor(damage / 2));
  victim.armor -= absorbed;
  victim.health = Math.max(0, victim.health - (damage - absorbed));
  victim.lastDamageTick = state.tick;
  state.events.push({ kind: EventKind.Hit, a: attackerId, b: victim.id, value: damage });
  if (victim.health > 0) return;

  victim.life = "dead";
  victim.respawnAtTick = state.tick + RESPAWN_TICKS;
  cancelReload(victim);
  victim.deaths++;
  const killer = isMonsterId(attackerId) || attackerId === victim.id ? undefined : findPlayer(state, attackerId);
  if (killer) {
    killer.kills++;
    addMoney(killer, victim.money + KILL_REWARD);
    victim.money = 0;
  }
  state.events.push({ kind: EventKind.Kill, a: attackerId, b: victim.id, value: 0 });
}

export function damageMonster(state: MatchState, monster: MonsterState, attackerId: number, damage: number): void {
  monster.health = Math.max(0, monster.health - damage);
  state.events.push({ kind: EventKind.Hit, a: attackerId, b: monster.id, value: damage });
  if (monster.health > 0) return;

  state.monsters.splice(state.monsters.indexOf(monster), 1);
  dropMoney(state, monster.x, monster.y, monster.kind === MonsterKind.Vinted ? DropKind.Gift : DropKind.Money);
  state.events.push({ kind: EventKind.Kill, a: attackerId, b: monster.id, value: 0 });
}

/**
 * Hitscan from `shooter` with its current gun. Each pellet hits the closest living player or
 * monster before the first wall; pellet damage is summed per target into one hit. Players are
 * taken from `rewound` when present there; monsters are always tested where they are now.
 */
export function resolveShot(state: MatchState, shooter: PlayerState, rewound?: TargetPositions): void {
  state.events.push({ kind: EventKind.Shot, a: shooter.id, b: 0, value: 0 });

  const gun = gunOf(shooter.weapon);
  hitTargets.length = 0;
  hitDamage.length = 0;
  for (let i = 0; i < gun.pellets; i++) {
    const target = traceShot(state, shooter, shooter.yaw + (i - (gun.pellets - 1) / 2) * PELLET_SPREAD, rewound);
    if (!target) continue;
    const at = hitTargets.indexOf(target);
    if (at === -1) {
      hitTargets.push(target);
      hitDamage.push(gun.damage);
    } else hitDamage[at] = (hitDamage[at] as number) + gun.damage;
  }

  for (let i = 0; i < hitTargets.length; i++) {
    const target = hitTargets[i] as Target;
    const damage = hitDamage[i] as number;
    if ("life" in target) damagePlayer(state, target, shooter.id, damage);
    else damageMonster(state, target, shooter.id, damage);
  }
}
