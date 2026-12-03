import {
  GRENADE_BLAST_RADIUS,
  GRENADE_BOUNCE,
  GRENADE_FRICTION,
  GRENADE_FUSE_TICKS,
  GRENADE_MAX_DAMAGE,
  GRENADE_RADIUS,
  GRENADE_THROW_COOLDOWN_TICKS,
  GRENADE_THROW_SPEED,
  MAX_GRENADES,
  TICK_SECONDS,
} from "../constants";
import { boxHitsWall } from "../map/collide";
import { hasLineOfSight } from "../map/raycast";
import { attackMultiplier, damageMonster, damagePlayer, endProtection } from "./combat";
import { EventKind, type GrenadeState, type MatchState, type PlayerState } from "./state";

/**
 * Throws one grenade along the player's yaw if they carry one, the cooldown is over, and fewer
 * than MAX_GRENADES are live. Throwing ends spawn protection.
 */
export function throwGrenade(state: MatchState, player: PlayerState): boolean {
  if (player.life !== "alive" || player.grenades === 0 || state.tick < player.nextThrowTick) return false;
  if (state.grenades.length >= MAX_GRENADES) return false;
  const speed = GRENADE_THROW_SPEED * TICK_SECONDS;
  state.grenades.push({
    id: state.nextGrenadeId,
    ownerId: player.id,
    x: player.x,
    y: player.y,
    vx: Math.cos(player.yaw) * speed,
    vy: Math.sin(player.yaw) * speed,
    explodeAtTick: state.tick + GRENADE_FUSE_TICKS,
  });
  state.nextGrenadeId = (state.nextGrenadeId % 0xffff) + 1;
  player.grenades--;
  player.nextThrowTick = state.tick + GRENADE_THROW_COOLDOWN_TICKS;
  endProtection(state, player);
  return true;
}

/** One tick of flight: per-axis movement that bounces off walls (reversed, halved), then friction. */
function fly(state: MatchState, g: GrenadeState): void {
  if (boxHitsWall(state.map, g.x + g.vx, g.y, GRENADE_RADIUS)) g.vx = -g.vx * GRENADE_BOUNCE;
  else g.x += g.vx;
  if (boxHitsWall(state.map, g.x, g.y + g.vy, GRENADE_RADIUS)) g.vy = -g.vy * GRENADE_BOUNCE;
  else g.y += g.vy;
  g.vx *= GRENADE_FRICTION;
  g.vy *= GRENADE_FRICTION;
}

/** Damage at distance `d` from the blast, 0 outside the radius. */
export function blastDamage(d: number): number {
  return d >= GRENADE_BLAST_RADIUS ? 0 : Math.round(GRENADE_MAX_DAMAGE * (1 - d / GRENADE_BLAST_RADIUS));
}

/**
 * Damages every living player (thrower included) and monster in range and in line of sight of the
 * blast, doubled while the thrower has double damage at the moment of the explosion.
 */
function explode(state: MatchState, g: GrenadeState): void {
  state.events.push({ kind: EventKind.Explode, a: g.ownerId, b: g.id, value: 0 });
  const boost = attackMultiplier(state, g.ownerId);
  for (const p of state.players) {
    if (p.life !== "alive") continue;
    const damage = blastDamage(Math.hypot(p.x - g.x, p.y - g.y));
    if (damage > 0 && hasLineOfSight(state.map, g.x, g.y, p.x, p.y)) damagePlayer(state, p, g.ownerId, damage * boost);
  }
  for (const m of state.monsters.slice()) {
    const damage = blastDamage(Math.hypot(m.x - g.x, m.y - g.y));
    if (damage > 0 && hasLineOfSight(state.map, g.x, g.y, m.x, m.y)) damageMonster(state, m, g.ownerId, damage * boost);
  }
}

/** Moves live grenades and explodes those whose fuse ran out, oldest first. */
export function updateGrenades(state: MatchState): void {
  let kept = 0;
  for (const g of state.grenades) {
    if (state.tick >= g.explodeAtTick) {
      explode(state, g);
      continue;
    }
    fly(state, g);
    state.grenades[kept++] = g;
  }
  state.grenades.length = kept;
}
