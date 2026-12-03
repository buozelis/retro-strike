import { PALETTE32 } from "./palette";
import { SCREEN_H, SCREEN_W, type Renderer } from "./raycaster";

// 3×5 bitmap font. Text is always drawn as pixels, never interpreted as markup.
const GLYPHS: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111",
  "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010",
  "8": "111101111101111", "9": "111101111001110",
  " ": "000000000000000", ".": "000000000000010", ":": "000010000010000", "-": "000000111000000",
  "!": "010010010000010", "?": "110001010000010", "/": "001001010100100", "%": "101001010100101",
  "(": "010100100100010", ")": "010001001001010", "'": "010010000000000", "_": "000000000000111",
  "$": "011110010011110", "+": "000010111010000", ",": "000000000010100", "<": "001010100010001", ">": "100010001010100",
};

export const CHAR_W = 4;
export const CHAR_H = 6;

export function textWidth(text: string, scale = 1): number {
  return Array.from(text).length * CHAR_W * scale;
}

/** Draws `text` with its top-left at (x, y). Unknown characters render as `?`. */
export function drawText(r: Renderer, text: string, x: number, y: number, color: number, scale = 1): void {
  const pixel = PALETTE32[color] as number;
  const shadow = PALETTE32[0] as number;
  let cx = Math.round(x);
  const cy = Math.round(y);
  for (const raw of text) {
    const glyph = GLYPHS[raw.toUpperCase()] ?? (GLYPHS["?"] as string);
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[gy * 3 + gx] !== "1") continue;
        fillRect(r, cx + (gx + 1) * scale, cy + (gy + 1) * scale, scale, scale, shadow);
        fillRect(r, cx + gx * scale, cy + gy * scale, scale, scale, pixel);
      }
    }
    cx += CHAR_W * scale;
  }
}

export function fillRect(r: Renderer, x: number, y: number, w: number, h: number, pixel: number): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(SCREEN_W, x + w);
  const y1 = Math.min(SCREEN_H, y + h);
  for (let py = y0; py < y1; py++) r.pixels.fill(pixel, py * SCREEN_W + x0, py * SCREEN_W + x1);
}
