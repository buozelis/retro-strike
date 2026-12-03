import { TRANSPARENT } from "./palette";

/** A billboard image: column-major palette indices plus its height in world units. */
export interface SpriteDef {
  width: number;
  height: number;
  /** x * height + y, for fast vertical stripes. */
  data: Uint8Array;
  worldHeight: number;
}

export function columnSprite(rows: readonly string[], colors: Record<string, number>, worldHeight: number): SpriteDef {
  const width = rows[0]?.length ?? 0;
  const height = rows.length;
  const data = new Uint8Array(width * height);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) data[x * height + y] = colors[row[x] as string] ?? TRANSPARENT;
  });
  return { width, height, data, worldHeight };
}
