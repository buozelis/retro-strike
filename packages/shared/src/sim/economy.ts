import { DROP_LIFETIME_TICKS, MAX_DROPS, MAX_HEALTH, MAX_MONEY, MONEY_DROP_VALUE, PICKUP_RADIUS, POTION_PRICE } from "../constants";
import { EventKind, type MatchState, type PlayerState } from "./state";
import { cancelReload } from "./weapon";
import { GUNS, ShopItem } from "./weapons";

export function addMoney(player: PlayerState, amount: number): void {
  player.money = Math.min(MAX_MONEY, player.money + amount);
}

/** Leaves a money drop; when MAX_DROPS are already on the ground the oldest one goes. */
export function dropMoney(state: MatchState, x: number, y: number): void {
  if (state.drops.length >= MAX_DROPS) state.drops.shift();
  state.drops.push({ id: state.nextDropId, x, y, expiresAtTick: state.tick + DROP_LIFETIME_TICKS });
  state.nextDropId = (state.nextDropId % 0xffff) + 1;
}

/** Living players collect drops they touch, in id order, so ties go to the lowest id. Expired drops vanish. */
export function updateDrops(state: MatchState): void {
  const r2 = PICKUP_RADIUS * PICKUP_RADIUS;
  for (const player of state.players) {
    if (player.life !== "alive") continue;
    for (let i = state.drops.length - 1; i >= 0; i--) {
      const drop = state.drops[i]!;
      if ((drop.x - player.x) ** 2 + (drop.y - player.y) ** 2 > r2) continue;
      addMoney(player, MONEY_DROP_VALUE);
      state.drops.splice(i, 1);
      state.events.push({ kind: EventKind.Pickup, a: player.id, b: drop.id, value: MONEY_DROP_VALUE / 10 });
    }
  }
  while (state.drops.length > 0 && state.tick >= state.drops[0]!.expiresAtTick) state.drops.shift();
}

/**
 * Buys shop item `item` (a gun id 1–3, or the health potion) when the player is alive and can
 * pay. A potion is refused at full health. Returns true on success.
 */
export function applyBuy(state: MatchState, player: PlayerState, item: number): boolean {
  if (player.life !== "alive") return false;
  if (item === ShopItem.Potion) {
    if (player.health >= MAX_HEALTH || player.money < POTION_PRICE) return false;
    player.money -= POTION_PRICE;
    player.health = MAX_HEALTH;
    state.events.push({ kind: EventKind.Buy, a: player.id, b: item, value: 0 });
    return true;
  }
  const gun = GUNS[item];
  if (!gun || item === 0 || player.money < gun.price) return false;
  player.money -= gun.price;
  player.weapon = gun.id;
  player.ammo = gun.magazine;
  cancelReload(player);
  state.events.push({ kind: EventKind.Buy, a: player.id, b: gun.id, value: 0 });
  return true;
}
