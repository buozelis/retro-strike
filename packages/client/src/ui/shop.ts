import { GUNS, MAX_HEALTH, POTION_PRICE, ShopItem, type SnapshotPlayer } from "@rs/shared";
import { CHAR_H, drawText, fillRect, textWidth } from "../render/font";
import { pal, PALETTE32, Ramp } from "../render/palette";
import { SCREEN_W, type Renderer } from "../render/raycaster";

const W = 150;
const ROW = CHAR_H + 4;
const H = 30 + (GUNS.length + 1) * ROW;
const LEFT = Math.round((SCREEN_W - W) / 2);
const TOP = 40;

const PANEL = PALETTE32[pal(Ramp.Gray, 1)] as number;
const FRAME = PALETTE32[pal(Ramp.Brown, 8)] as number;
const TITLE = pal(Ramp.Yellow, 14);
const TEXT = pal(Ramp.Gray, 15);
const DIM = pal(Ramp.Gray, 6);
const OWNED = pal(Ramp.Green, 12);

/**
 * Buy menu: number keys 1–3 buy the SMG, shotgun, and heavy rifle (the rifle is the free
 * starter), 4 buys a health potion.
 */
export function drawShop(r: Renderer, self: SnapshotPlayer): void {
  fillRect(r, LEFT - 1, TOP - 1, W + 2, H + 2, FRAME);
  fillRect(r, LEFT, TOP, W, H, PANEL);
  drawText(r, "SHOP", LEFT + 6, TOP + 6, TITLE, 2);
  const wallet = `$${self.money}`;
  drawText(r, wallet, LEFT + W - textWidth(wallet, 2) - 6, TOP + 6, TITLE, 2);

  GUNS.forEach((gun, i) => {
    const y = TOP + 24 + i * ROW;
    const owned = self.weapon === gun.id;
    const affordable = self.money >= gun.price;
    const color = owned ? OWNED : gun.price === 0 || !affordable ? DIM : TEXT;
    const key = gun.price === 0 ? " " : `${gun.id}`;
    const price = owned ? "EQUIPPED" : gun.price === 0 ? "STARTER" : `$${gun.price}`;
    drawText(r, `${key} ${gun.name}`, LEFT + 6, y, color);
    drawText(r, price, LEFT + W - textWidth(price) - 6, y, color);
  });
  const y = TOP + 24 + GUNS.length * ROW;
  const canHeal = self.health < MAX_HEALTH && self.money >= POTION_PRICE;
  drawText(r, `${ShopItem.Potion} HEALTH POTION`, LEFT + 6, y, canHeal ? TEXT : DIM);
  const price = `$${POTION_PRICE}`;
  drawText(r, price, LEFT + W - textWidth(price) - 6, y, canHeal ? TEXT : DIM);
  const hint = "B CLOSE";
  drawText(r, hint, LEFT + W - textWidth(hint) - 6, TOP + H - CHAR_H - 2, DIM);
}
