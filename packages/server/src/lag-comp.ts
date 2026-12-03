import { INTERP_DELAY_MS, MAX_REWIND_TICKS, TICK_MS, type MatchState, type TargetPosition } from "@rs/shared";

const HISTORY_TICKS = MAX_REWIND_TICKS + 1;

interface Sample extends TargetPosition {
  tick: number;
}

/** Per player ring buffer of the last 7 ticks of positions, indexed by `tick % 7`. */
export type PositionHistory = Map<number, Sample[]>;

export function createHistory(): PositionHistory {
  return new Map();
}

/** Records every player's position for `state.tick`. Call after each step. */
export function recordHistory(history: PositionHistory, state: MatchState): void {
  for (const id of history.keys()) {
    if (!state.players.some((p) => p.id === id)) history.delete(id);
  }
  for (const p of state.players) {
    let ring = history.get(p.id);
    if (!ring) {
      ring = Array.from({ length: HISTORY_TICKS }, () => ({ tick: -1, x: 0, y: 0, alive: false }));
      history.set(p.id, ring);
    }
    const s = ring[state.tick % HISTORY_TICKS] as Sample;
    s.tick = state.tick;
    s.x = p.x;
    s.y = p.y;
    s.alive = p.life === "alive";
  }
}

/**
 * How many ticks to rewind for a shooter, from the server's own RTT measurement. The shooter
 * sees remote players one round trip plus the interpolation delay in the past.
 */
export function rewindTicks(rttMs: number): number {
  const ticks = Math.round((rttMs + INTERP_DELAY_MS) / TICK_MS);
  return Math.min(MAX_REWIND_TICKS, Math.max(0, ticks));
}

/** Positions at exactly `tick`; players without a sample for it are left out (use current). */
export function positionsAt(history: PositionHistory, tick: number): Map<number, TargetPosition> {
  const out = new Map<number, TargetPosition>();
  for (const [id, ring] of history) {
    const s = ring[((tick % HISTORY_TICKS) + HISTORY_TICKS) % HISTORY_TICKS] as Sample;
    if (s.tick === tick) out.set(id, s);
  }
  return out;
}
