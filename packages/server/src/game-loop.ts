import { TICK_MS } from "@rs/shared";

const MAX_CATCH_UP_TICKS = 5;
const SAMPLE_WINDOW = 1800; // 60 s at 30 Hz

export interface TickStats {
  /** Recent tick durations in ms (ring buffer). */
  samples: Float64Array;
  count: number;
  overruns: number;
}

export interface GameLoop {
  stop(): void;
  stats: TickStats;
}

const nowMs = (): number => Number(process.hrtime.bigint()) / 1e6;

/** Runs `tick` at a fixed rate using an accumulator, independent of timer jitter. */
export function startGameLoop(tick: () => void): GameLoop {
  const stats: TickStats = { samples: new Float64Array(SAMPLE_WINDOW), count: 0, overruns: 0 };
  let nextTickAt = nowMs();
  let timer: NodeJS.Timeout | null = null;
  let running = true;

  const loop = () => {
    if (!running) return;
    const now = nowMs();
    let ran = 0;
    while (now >= nextTickAt && ran < MAX_CATCH_UP_TICKS) {
      const start = nowMs();
      tick();
      const duration = nowMs() - start;
      stats.samples[stats.count % SAMPLE_WINDOW] = duration;
      stats.count++;
      if (duration > TICK_MS) stats.overruns++;
      nextTickAt += TICK_MS;
      ran++;
    }
    // Fell too far behind (e.g. process paused): resync instead of fast-forwarding.
    if (now - nextTickAt > TICK_MS * MAX_CATCH_UP_TICKS) nextTickAt = now;
    timer = setTimeout(loop, Math.max(0, nextTickAt - nowMs()));
  };
  loop();

  return {
    stats,
    stop() {
      running = false;
      if (timer) clearTimeout(timer);
    },
  };
}

/** p95 of the most recent samples, in ms. */
export function tickP95(stats: TickStats): number {
  const n = Math.min(stats.count, SAMPLE_WINDOW);
  if (n === 0) return 0;
  const sorted = Array.from(stats.samples.subarray(0, n)).sort((a, b) => a - b);
  return sorted[Math.min(n - 1, Math.floor(n * 0.95))] as number;
}
