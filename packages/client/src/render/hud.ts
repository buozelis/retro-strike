import { EventKind, gunOf, shopItemName, isMonsterId, KILL_REWARD, RESPAWN_TICKS, TICK_MS, type MatchEvent, type SnapshotPlayer } from "@rs/shared";
import { CHAR_H, drawText, fillRect, textWidth } from "./font";
import { pal, PALETTE32, Ramp, TRANSPARENT } from "./palette";
import { SCREEN_H, SCREEN_W, type Renderer } from "./raycaster";
import { FLASH_SPRITE, GRENADE_ICON_SPRITE, GUN_SPRITES, type Bitmap } from "./weapon-sprite";

const FEED_MS = 4000;
const FEED_MAX = 4;
const HIT_MARKER_MS = 150;
const DAMAGE_MS = 300;
const FLASH_MS = 60;
const MONEY_MS = 800;
const BANNER_MS = 3000;

const RED = pal(Ramp.Red, 12);
const YELLOW = pal(Ramp.Yellow, 14);
const WHITE = pal(Ramp.Gray, 15);
const GRAY = pal(Ramp.Gray, 9);
const MONEY = pal(Ramp.Olive, 14);
const ARMOR = pal(Ramp.Blue, 13);
const CROSSHAIR = PALETTE32[YELLOW] as number;
const HIT_MARKER = PALETTE32[WHITE] as number;
const DAMAGE = PALETTE32[pal(Ramp.Red, 8)] as number;
const BANNER = pal(Ramp.Gray, 15);
const BANNER_BG = PALETTE32[pal(Ramp.Cyan, 5)] as number;

interface FeedEntry {
  text: string;
  untilMs: number;
}

export interface Hud {
  feed: FeedEntry[];
  hitMarkerUntil: number;
  damageUntil: number;
  flashUntil: number;
  killedBy: string | null;
  respawnAtTick: number;
  moneyGain: number;
  moneyUntil: number;
  /** Centre message, e.g. what a Vinted gift gave you. */
  banner: string;
  bannerUntil: number;
}

export function createHud(): Hud {
  return { feed: [], hitMarkerUntil: 0, damageUntil: 0, flashUntil: 0, killedBy: null, respawnAtTick: 0, moneyGain: 0, moneyUntil: 0, banner: "", bannerUntil: 0 };
}

export function hudLocalShot(hud: Hud, nowMs: number): void {
  hud.flashUntil = nowMs + FLASH_MS;
}

export function gainMoney(hud: Hud, amount: number, nowMs: number): void {
  hud.moneyGain = nowMs < hud.moneyUntil ? hud.moneyGain + amount : amount;
  hud.moneyUntil = nowMs + MONEY_MS;
}

export function pushFeed(hud: Hud, text: string, nowMs: number): void {
  hud.feed.push({ text, untilMs: nowMs + FEED_MS });
  if (hud.feed.length > FEED_MAX) hud.feed.shift();
}

/** Updates HUD state from one snapshot's events. */
export function hudEvents(hud: Hud, events: readonly MatchEvent[], localId: number | null, names: ReadonlyMap<number, string>, tick: number, nowMs: number): void {
  const name = (id: number) => (isMonsterId(id) ? "MONSTER" : (names.get(id) ?? `#${id}`));
  for (const e of events) {
    if (e.kind === EventKind.Hit) {
      if (e.a === localId) hud.hitMarkerUntil = nowMs + HIT_MARKER_MS;
      if (e.b === localId) hud.damageUntil = nowMs + DAMAGE_MS;
    } else if (e.kind === EventKind.Kill) {
      if (e.a === localId && !isMonsterId(e.b)) gainMoney(hud, KILL_REWARD, nowMs);
      if (isMonsterId(e.b)) continue;
      pushFeed(hud, `${name(e.a)} killed ${name(e.b)}`, nowMs);
      if (e.b === localId) {
        hud.killedBy = name(e.a);
        hud.respawnAtTick = tick - 1 + RESPAWN_TICKS;
      }
    } else if (e.kind === EventKind.Respawn && e.a === localId) {
      hud.killedBy = null;
    } else if (e.kind === EventKind.Pickup && e.a === localId) {
      gainMoney(hud, e.value * 10, nowMs);
    } else if (e.kind === EventKind.Gift) {
      if (e.a === localId) {
        hud.banner = `YOU GOT ${shopItemName(e.b)}!`;
        hud.bannerUntil = nowMs + BANNER_MS;
      } else {
        pushFeed(hud, `${name(e.a)} got ${shopItemName(e.b)} from Vinted`, nowMs);
      }
    }
  }
}

function blit(r: Renderer, bmp: Bitmap, x0: number, y0: number, scale: number): void {
  for (let y = 0; y < bmp.height; y++) {
    for (let x = 0; x < bmp.width; x++) {
      const c = bmp.data[y * bmp.width + x] as number;
      if (c !== TRANSPARENT) fillRect(r, x0 + x * scale, y0 + y * scale, scale, scale, PALETTE32[c] as number);
    }
  }
}

function drawCrosshair(r: Renderer, hud: Hud, nowMs: number): void {
  const cx = SCREEN_W / 2;
  const cy = SCREEN_H / 2;
  fillRect(r, cx - 4, cy, 3, 1, CROSSHAIR);
  fillRect(r, cx + 2, cy, 3, 1, CROSSHAIR);
  fillRect(r, cx, cy - 4, 1, 3, CROSSHAIR);
  fillRect(r, cx, cy + 2, 1, 3, CROSSHAIR);
  if (nowMs < hud.hitMarkerUntil) {
    for (let i = 2; i <= 4; i++) {
      fillRect(r, cx - i, cy - i, 1, 1, HIT_MARKER);
      fillRect(r, cx + i, cy - i, 1, 1, HIT_MARKER);
      fillRect(r, cx - i, cy + i, 1, 1, HIT_MARKER);
      fillRect(r, cx + i, cy + i, 1, 1, HIT_MARKER);
    }
  }
}

function drawGun(r: Renderer, hud: Hud, weapon: number, nowMs: number): void {
  const scale = 2;
  const firing = nowMs < hud.flashUntil;
  const sprite = GUN_SPRITES[weapon] ?? (GUN_SPRITES[0] as Bitmap);
  const x = SCREEN_W / 2 - (sprite.width * scale) / 2;
  const y = SCREEN_H - sprite.height * scale + (firing ? 2 : 0);
  if (firing) blit(r, FLASH_SPRITE, SCREEN_W / 2 - FLASH_SPRITE.width, y - FLASH_SPRITE.height * scale + 4, scale);
  blit(r, sprite, x, y, scale);
}

/** Halves the brightness of every pixel (death screen). */
function darken(r: Renderer): void {
  const px = r.pixels;
  for (let i = 0; i < px.length; i++) px[i] = (((px[i] as number) >>> 1) & 0x7f7f7f7f) | 0xff000000;
}

function drawCentered(r: Renderer, text: string, y: number, color: number, scale = 1): void {
  drawText(r, text, Math.round((SCREEN_W - textWidth(text, scale)) / 2), y, color, scale);
}

export function drawHud(r: Renderer, hud: Hud, self: SnapshotPlayer | null, tick: number, nowMs: number): void {
  if (self && !self.alive && hud.killedBy !== null) {
    darken(r);
    drawCentered(r, `KILLED BY ${hud.killedBy}`, 80, RED, 2);
    const seconds = Math.max(0, Math.ceil(((hud.respawnAtTick - tick) * TICK_MS) / 1000));
    drawCentered(r, `RESPAWN IN ${seconds}`, 100, WHITE);
  } else if (self) {
    drawGun(r, hud, self.weapon, nowMs);
    drawCrosshair(r, hud, nowMs);
    if (nowMs < hud.damageUntil) {
      fillRect(r, 0, 0, SCREEN_W, 3, DAMAGE);
      fillRect(r, 0, SCREEN_H - 3, SCREEN_W, 3, DAMAGE);
      fillRect(r, 0, 0, 3, SCREEN_H, DAMAGE);
      fillRect(r, SCREEN_W - 3, 0, 3, SCREEN_H, DAMAGE);
    }
  }

  if (self) {
    const bottom = SCREEN_H - CHAR_H * 2 - 2;
    drawText(r, `${self.health}`, 6, bottom, self.health > 25 ? WHITE : RED, 2);
    const hpWidth = textWidth(`${self.health}`, 2) + 2;
    drawText(r, "HP", 6 + hpWidth, bottom + 6, GRAY);
    const armorX = 6 + hpWidth + textWidth("HP") + 8;
    drawText(r, `${self.armor}`, armorX, bottom, self.armor > 0 ? ARMOR : GRAY, 2);
    drawText(r, "AR", armorX + textWidth(`${self.armor}`, 2) + 2, bottom + 6, GRAY);
    const gun = gunOf(self.weapon);
    const ammo = self.reloading ? "RELOAD" : `${self.ammo}/${gun.magazine}`;
    drawText(r, ammo, SCREEN_W - textWidth(ammo, 2) - 4, bottom, self.ammo === 0 || self.reloading ? RED : WHITE, 2);
    drawText(r, gun.name, SCREEN_W - textWidth(gun.name) - 4, bottom - CHAR_H - 1, GRAY);
    const grenades = `X${self.grenades}`;
    const grenadesX = SCREEN_W - textWidth(grenades) - 4;
    const grenadesY = bottom - CHAR_H * 2 - 4;
    blit(r, GRENADE_ICON_SPRITE, grenadesX - GRENADE_ICON_SPRITE.width - 1, grenadesY - 1, 1);
    drawText(r, grenades, grenadesX, grenadesY, self.grenades > 0 ? WHITE : GRAY);
    const money = `$${self.money}`;
    drawText(r, money, 6, bottom - CHAR_H * 2 - 2, MONEY, 2);
    if (nowMs < hud.moneyUntil) drawText(r, `+$${hud.moneyGain}`, 8 + textWidth(money, 2), bottom - CHAR_H * 2 + 4, MONEY);
    const kills = `KILLS ${self.kills}`;
    drawText(r, kills, SCREEN_W - textWidth(kills) - 4, 4, YELLOW);
  }

  if (nowMs < hud.bannerUntil) {
    const w = textWidth(hud.banner, 2);
    fillRect(r, (SCREEN_W - w) / 2 - 4, 44, w + 8, CHAR_H * 2 + 6, BANNER_BG);
    drawText(r, hud.banner, (SCREEN_W - w) / 2, 47, BANNER, 2);
  }

  let y = 4;
  for (let i = hud.feed.length - 1; i >= 0; i--) {
    const entry = hud.feed[i] as FeedEntry;
    if (nowMs > entry.untilMs) continue;
    drawText(r, entry.text, 4, y, WHITE);
    y += CHAR_H + 1;
  }
  while (hud.feed.length > 0 && nowMs > (hud.feed[0] as FeedEntry).untilMs) hud.feed.shift();
}
