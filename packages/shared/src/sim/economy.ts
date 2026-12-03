import {
  ARMOR_REFILL_PRICE,
  DROP_LIFETIME_TICKS,
  GRENADE_PRICE,
  MAX_ARMOR,
  MAX_DROPS,
  MAX_GRENADES_CARRIED,
  MAX_HEALTH,
  MAX_MONEY,
  MONEY_DROP_VALUE,
  PICKUP_RADIUS,
  POTION_PRICE,
} from "../constants";
import { nextInt } from "../rng";
import { DropKind, EventKind, type MatchState, type PlayerState } from "./state";
import { cancelReload } from "./weapon";
import { GUNS, MAX_SHOP_ITEM, ShopItem } from "./weapons";

export function addMoney(player: PlayerState, amount: number): void {
  player.money = Math.min(MAX_MONEY, player.money + amount);
}

/**
 * Leaves a drop (money by default); when MAX_DROPS are already on the ground the oldest money
 * drop goes, or the oldest drop when all are gifts.
 */
export function dropMoney(state: MatchState, x: number, y: number, kind: DropKind = DropKind.Money): void {
  if (state.drops.length >= MAX_DROPS) state.drops.splice(Math.max(0, state.drops.findIndex((d) => d.kind === DropKind.Money)), 1);
  state.drops.push({ id: state.nextDropId, kind, x, y, expiresAtTick: state.tick + DROP_LIFETIME_TICKS });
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
      state.drops.splice(i, 1);
      if (drop.kind === DropKind.Gift) {
        grantGift(state, player);
        continue;
      }
      addMoney(player, MONEY_DROP_VALUE);
      state.events.push({ kind: EventKind.Pickup, a: player.id, b: drop.id, value: MONEY_DROP_VALUE / 10 });
    }
  }
  for (let i = state.drops.length - 1; i >= 0; i--) if (state.tick >= state.drops[i]!.expiresAtTick) state.drops.splice(i, 1);
}

/** Gives a random shop item (1..MAX_SHOP_ITEM) for free, even one that would be refused in the shop. */
export function grantGift(state: MatchState, player: PlayerState): void {
  const item = 1 + nextInt(state, MAX_SHOP_ITEM);
  if (item === ShopItem.Potion) player.health = MAX_HEALTH;
  else if (item === ShopItem.Armor) player.armor = MAX_ARMOR;
  else if (item === ShopItem.Grenade) player.grenades = Math.min(MAX_GRENADES_CARRIED, player.grenades + 1);
  else {
    const gun = GUNS[item]!;
    player.weapon = gun.id;
    player.ammo = gun.magazine;
    cancelReload(player);
  }
  state.events.push({ kind: EventKind.Gift, a: player.id, b: item, value: 0 });
}

/** Price of a consumable, and whether the player can use one right now. */
function consumable(player: PlayerState, item: number): { price: number; usable: boolean } | null {
  if (item === ShopItem.Potion) return { price: POTION_PRICE, usable: player.health < MAX_HEALTH };
  if (item === ShopItem.Armor) return { price: ARMOR_REFILL_PRICE, usable: player.armor < MAX_ARMOR };
  if (item === ShopItem.Grenade) return { price: GRENADE_PRICE, usable: player.grenades < MAX_GRENADES_CARRIED };
  return null;
}

/**
 * Buys shop item `item` (gun ids 1–4, or a potion, armor refill, or grenade) when the player is
 * alive and can pay. Consumables are refused when they would do nothing (full health, full
 * armor, MAX_GRENADES_CARRIED grenades). Returns true on success.
 */
export function applyBuy(state: MatchState, player: PlayerState, item: number): boolean {
  if (player.life !== "alive") return false;
  const extra = consumable(player, item);
  if (extra) {
    if (!extra.usable || player.money < extra.price) return false;
    player.money -= extra.price;
    if (item === ShopItem.Potion) player.health = MAX_HEALTH;
    else if (item === ShopItem.Armor) player.armor = MAX_ARMOR;
    else player.grenades++;
    state.events.push({ kind: EventKind.Buy, a: player.id, b: item, value: 0 });
    return true;
  }
  const gun = item >= ShopItem.Smg && item <= ShopItem.Sniper ? GUNS[item] : undefined;
  if (!gun || player.money < gun.price) return false;
  player.money -= gun.price;
  player.weapon = gun.id;
  player.ammo = gun.magazine;
  cancelReload(player);
  state.events.push({ kind: EventKind.Buy, a: player.id, b: gun.id, value: 0 });
  return true;
}
