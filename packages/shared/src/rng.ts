export interface RngHolder {
  rngState: number;
}

/** mulberry32: advances `holder.rngState` and returns a uint32. */
export function nextUint32(holder: RngHolder): number {
  holder.rngState = (holder.rngState + 0x6d2b79f5) >>> 0;
  let t = holder.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

/** Integer in [0, max). */
export function nextInt(holder: RngHolder, max: number): number {
  return nextUint32(holder) % max;
}
