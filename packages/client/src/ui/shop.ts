import {
  ARMOR_REFILL_PRICE,
  GRENADE_PRICE,
  GUNS,
  MAX_ARMOR,
  MAX_GRENADES_CARRIED,
  MAX_HEALTH,
  POTION_PRICE,
  ShopItem,
  type SnapshotPlayer,
} from "@rs/shared";
import { CHAR_H, drawText, fillRect, textWidth } from "../render/font";
import { pal, PALETTE32, Ramp } from "../render/palette";
import { SCREEN_W, type Renderer } from "../render/raycaster";

const W = 160;
const ROW = CHAR_H + 3;
const ROWS = GUNS.length + 3;
const LIST_TOP = 22;
const H = LIST_TOP + ROWS * ROW + CHAR_H + 6;
const LEFT = Math.round((SCREEN_W - W) / 2);
const TOP = 30;

const PANEL = PALETTE32[pal(Ramp.Gray, 1)] as number;
const FRAME = PALETTE32[pal(Ramp.Brown, 8)] as number;
const TITLE = pal(Ramp.Yellow, 14);
const TEXT = pal(Ramp.Gray, 15);
const DIM = pal(Ramp.Gray, 6);
const OWNED = pal(Ramp.Green, 12);

function row(r: Renderer, i: number, label: string, price: string, color: number): void {
  const y = TOP + LIST_TOP + i * ROW;
  drawText(r, label, LEFT + 6, y, color);
  drawText(r, price, LEFT + W - textWidth(price) - 6, y, color);
}

function consumable(r: Renderer, i: number, item: number, name: string, price: number, usable: boolean, money: number): void {
  row(r, i, `${item} ${name}`, `$${price}`, usable && money >= price ? TEXT : DIM);
}

/**
 * Buy menu: keys 1–4 buy guns by id (the rifle is the free starter), 5–7 buy a health potion,
 * an armor refill, and a grenade. Rows the server would refuse are greyed out.
 */
export function drawShop(r: Renderer, self: SnapshotPlayer): void {
  fillRect(r, LEFT - 1, TOP - 1, W + 2, H + 2, FRAME);
  fillRect(r, LEFT, TOP, W, H, PANEL);
  drawText(r, "SHOP", LEFT + 6, TOP + 5, TITLE, 2);
  const wallet = `$${self.money}`;
  drawText(r, wallet, LEFT + W - textWidth(wallet, 2) - 6, TOP + 5, TITLE, 2);

  GUNS.forEach((gun, i) => {
    const owned = self.weapon === gun.id;
    const color = owned ? OWNED : gun.price === 0 || self.money < gun.price ? DIM : TEXT;
    const key = gun.price === 0 ? " " : `${gun.id}`;
    row(r, i, `${key} ${gun.name}`, owned ? "EQUIPPED" : gun.price === 0 ? "STARTER" : `$${gun.price}`, color);
  });
  const n = GUNS.length;
  consumable(r, n, ShopItem.Potion, "HEALTH POTION", POTION_PRICE, self.health < MAX_HEALTH, self.money);
  consumable(r, n + 1, ShopItem.Armor, "ARMOR REFILL", ARMOR_REFILL_PRICE, self.armor < MAX_ARMOR, self.money);
  const carried = self.grenades > 0 ? ` X${self.grenades}` : "";
  consumable(r, n + 2, ShopItem.Grenade, `GRENADE${carried}`, GRENADE_PRICE, self.grenades < MAX_GRENADES_CARRIED, self.money);

  drawText(r, "G THROW", LEFT + 6, TOP + H - CHAR_H - 3, DIM);
  const hint = "B CLOSE";
  drawText(r, hint, LEFT + W - textWidth(hint) - 6, TOP + H - CHAR_H - 3, DIM);
}
