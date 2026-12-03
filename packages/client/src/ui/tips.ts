import { CHAR_H, drawText, fillRect, textWidth } from "../render/font";
import { pal, PALETTE32, Ramp } from "../render/palette";
import { SCREEN_H, SCREEN_W, type Renderer } from "../render/raycaster";

export const TIPS: readonly string[] = [
  "PRESS B TO OPEN THE SHOP",
  "PRESS G TO THROW A GRENADE",
  "PRESS M FOR THE MINIMAP",
  "HOLD TAB FOR SCORES",
  "PRESS R TO RELOAD",
  "KILL MONSTERS FOR MONEY",
  "AIM FOR THE CENTRE FOR HEADSHOTS",
  "GRAB GLOWING ORBS FOR 2X DAMAGE OR SPEED",
  "SHUT DOWN A KILL STREAK FOR A BOUNTY",
  "V MUTES THE ANNOUNCER",
];
export const TIP_MS = 5000;
export const INTRO_MS = 60_000;

/** Sits above the first-person gun sprite (40 px tall at the bottom centre). */
const TOP = SCREEN_H - 52;
const BACKING = PALETTE32[pal(Ramp.Gray, 1)] as number;
const TEXT = pal(Ramp.Yellow, 14);

/**
 * Tip to show at `nowMs`, or null. Tips show for the first INTRO_MS after joining and until the
 * shop has been opened once; `forced` (from the H key) overrides that when not null.
 */
export function tipFor(nowMs: number, joinedAtMs: number, shopOpenedOnce: boolean, forced: boolean | null): string | null {
  const elapsed = Math.max(0, nowMs - joinedAtMs);
  const visible = forced ?? (elapsed < INTRO_MS || !shopOpenedOnce);
  return visible ? (TIPS[Math.floor(elapsed / TIP_MS) % TIPS.length] as string) : null;
}

export function drawTip(r: Renderer, tip: string): void {
  const w = textWidth(tip);
  const x = Math.round((SCREEN_W - w) / 2);
  fillRect(r, x - 3, TOP - 2, w + 5, CHAR_H + 3, BACKING);
  drawText(r, tip, x, TOP, TEXT);
}
