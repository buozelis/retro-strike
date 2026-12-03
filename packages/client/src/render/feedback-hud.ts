import { PowerupKind, type SnapshotPlayer } from "@rs/shared";
import { boostSecondsLeft, currentAnnouncement, currentToast, type Announcement, type Feedback } from "../game/feedback";
import { CHAR_H, drawText, fillRect, textWidth } from "./font";
import { pal, PALETTE32, Ramp } from "./palette";
import { SCREEN_H, SCREEN_W, type Renderer } from "./raycaster";

/** Below the minimap and the Vinted gift banner (y 44–62), above the crosshair. */
const ANNOUNCE_Y = 72;
/** Above the money readout in the bottom-left corner. */
const BOOSTS_BOTTOM = SCREEN_H - CHAR_H * 4 - 14;
/** Under the PROTECTED label, above the tips. */
const TOAST_Y = SCREEN_H / 2 + 32;

const ANNOUNCE_TEXT: Record<Announcement["kind"], number> = {
  streak: pal(Ramp.Orange, 15),
  multikill: pal(Ramp.Yellow, 15),
  firstblood: pal(Ramp.Red, 15),
  shutdown: pal(Ramp.Red, 15),
};
const TOAST_TEXT = pal(Ramp.Yellow, 14);
const ANNOUNCE_BG = PALETTE32[pal(Ramp.Gray, 1)] as number;
const HEADSHOT = pal(Ramp.Red, 14);
const HEADSHOT_PIXEL = PALETTE32[HEADSHOT] as number;
const HEADSHOT_TAKEN = PALETTE32[pal(Ramp.Red, 10)] as number;
const PROTECTED = pal(Ramp.Cyan, 14);
const DAMAGE_BOOST = pal(Ramp.Purple, 14);
const SPEED_BOOST = pal(Ramp.Cyan, 14);

function drawCentered(r: Renderer, text: string, y: number, color: number, scale = 1): void {
  drawText(r, text, Math.round((SCREEN_W - textWidth(text, scale)) / 2), y, color, scale);
}

function drawAnnouncement(r: Renderer, fb: Feedback, nowMs: number): void {
  const a = currentAnnouncement(fb.announcer, nowMs);
  if (!a) return;
  const scale = textWidth(a.text, 2) <= SCREEN_W - 12 ? 2 : 1;
  const w = textWidth(a.text, scale);
  fillRect(r, Math.round((SCREEN_W - w) / 2) - 4, ANNOUNCE_Y - 3, w + 8, CHAR_H * scale + 5, ANNOUNCE_BG);
  drawCentered(r, a.text, ANNOUNCE_Y, ANNOUNCE_TEXT[a.kind], scale);
}

function drawToast(r: Renderer, fb: Feedback, nowMs: number): void {
  const text = currentToast(fb, nowMs);
  if (text === null) return;
  const w = textWidth(text);
  fillRect(r, Math.round((SCREEN_W - w) / 2) - 3, TOAST_Y - 2, w + 5, CHAR_H + 3, ANNOUNCE_BG);
  drawCentered(r, text, TOAST_Y, TOAST_TEXT);
}

/** A bigger red X than the normal hit marker, plus a HEADSHOT label under the crosshair. */
function drawHeadshotMarker(r: Renderer): void {
  const cx = SCREEN_W / 2;
  const cy = SCREEN_H / 2;
  for (let i = 3; i <= 7; i++) {
    fillRect(r, cx - i - 1, cy - i - 1, 2, 2, HEADSHOT_PIXEL);
    fillRect(r, cx + i, cy - i - 1, 2, 2, HEADSHOT_PIXEL);
    fillRect(r, cx - i - 1, cy + i, 2, 2, HEADSHOT_PIXEL);
    fillRect(r, cx + i, cy + i, 2, 2, HEADSHOT_PIXEL);
  }
  drawCentered(r, "HEADSHOT", cy + 11, HEADSHOT);
}

function drawBorder(r: Renderer, size: number, pixel: number): void {
  fillRect(r, 0, 0, SCREEN_W, size, pixel);
  fillRect(r, 0, SCREEN_H - size, SCREEN_W, size, pixel);
  fillRect(r, 0, 0, size, SCREEN_H, pixel);
  fillRect(r, SCREEN_W - size, 0, size, SCREEN_H, pixel);
}

function drawBoosts(r: Renderer, fb: Feedback, self: SnapshotPlayer, nowMs: number): void {
  const damage = boostSecondsLeft(fb, PowerupKind.Damage, self.damageBoost, nowMs);
  const speed = boostSecondsLeft(fb, PowerupKind.Speed, self.speedBoost, nowMs);
  let y = BOOSTS_BOTTOM;
  if (speed !== null) {
    drawText(r, `SPEED ${speed}S`, 6, y, SPEED_BOOST);
    y -= CHAR_H + 2;
  }
  if (damage !== null) drawText(r, `2X DAMAGE ${damage}S`, 6, y, DAMAGE_BOOST);
}

/** Announcer, headshot feedback, spawn protection and power-up timers; drawn after `drawHud`. */
export function drawFeedback(r: Renderer, fb: Feedback, self: SnapshotPlayer | null, nowMs: number): void {
  if (self?.alive) {
    if (nowMs < fb.headshotTakenUntil) drawBorder(r, 6, HEADSHOT_TAKEN);
    if (nowMs < fb.headshotUntil) drawHeadshotMarker(r);
    if (self.protected) drawCentered(r, "PROTECTED", SCREEN_H / 2 + 22, PROTECTED);
    drawBoosts(r, fb, self, nowMs);
  }
  drawAnnouncement(r, fb, nowMs);
  drawToast(r, fb, nowMs);
}
