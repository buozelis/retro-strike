export const EXPLOSION_MS = 400;
const MAX_EXPLOSIONS = 16;

/** A grenade blast at server time `atMs`, shown when render time reaches it. */
export interface Explosion {
  x: number;
  y: number;
  atMs: number;
  sounded: boolean;
}

export function addExplosion(list: Explosion[], x: number, y: number, atMs: number): void {
  list.push({ x, y, atMs, sounded: false });
  if (list.length > MAX_EXPLOSIONS) list.shift();
}

/** 0..1 through the blast at render time `t`, or -1 when it has not started or is over. */
export function explosionProgress(e: Explosion, t: number): number {
  const age = t - e.atMs;
  return age >= 0 && age < EXPLOSION_MS ? age / EXPLOSION_MS : -1;
}

export function pruneExplosions(list: Explosion[], t: number): void {
  for (let i = list.length - 1; i >= 0; i--) if (t - (list[i] as Explosion).atMs >= EXPLOSION_MS) list.splice(i, 1);
}
