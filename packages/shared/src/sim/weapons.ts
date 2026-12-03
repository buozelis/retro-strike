export interface Gun {
  id: number;
  name: string;
  price: number;
  damage: number;
  fireIntervalTicks: number;
  magazine: number;
  pellets: number;
}

export const GunId = { Rifle: 0, Smg: 1, Shotgun: 2, HeavyRifle: 3, Sniper: 4 } as const;

/** Values of the input `buy` byte (and shop keys): guns 1–4 by gun id, then consumables. */
export const ShopItem = { None: 0, Smg: 1, Shotgun: 2, HeavyRifle: 3, Sniper: 4, Potion: 5, Armor: 6, Grenade: 7 } as const;
export const MAX_SHOP_ITEM = ShopItem.Grenade;

/** Indexed by gun id. Tuning defaults from 002 research.md R5; sniper from 004; heavy rifle rebalanced in 008. */
export const GUNS: readonly Gun[] = [
  { id: GunId.Rifle, name: "RIFLE", price: 0, damage: 25, fireIntervalTicks: 3, magazine: 30, pellets: 1 },
  { id: GunId.Smg, name: "SMG", price: 200, damage: 18, fireIntervalTicks: 2, magazine: 40, pellets: 1 },
  { id: GunId.Shotgun, name: "SHOTGUN", price: 350, damage: 12, fireIntervalTicks: 20, magazine: 8, pellets: 7 },
  { id: GunId.HeavyRifle, name: "HEAVY RIFLE", price: 650, damage: 34, fireIntervalTicks: 3, magazine: 30, pellets: 1 },
  { id: GunId.Sniper, name: "SNIPER", price: 900, damage: 100, fireIntervalTicks: 36, magazine: 5, pellets: 1 },
];

/** Yaw offset between neighbouring shotgun pellets; the pattern is fixed, not random. */
export const PELLET_SPREAD = 0.035;

export function gunOf(weapon: number): Gun {
  return GUNS[weapon] ?? (GUNS[GunId.Rifle] as Gun);
}

const CONSUMABLE_NAMES: Record<number, string> = {
  [ShopItem.Potion]: "HEALTH POTION",
  [ShopItem.Armor]: "ARMOR",
  [ShopItem.Grenade]: "GRENADE",
};

export function shopItemName(item: number): string {
  return CONSUMABLE_NAMES[item] ?? GUNS[item]?.name ?? `ITEM ${item}`;
}
