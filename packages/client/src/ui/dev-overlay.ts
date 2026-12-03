const SAMPLES = 240;

export interface DevOverlay {
  frame(frameMs: number): void;
  setPing(ms: number): void;
}

/** FPS / frame time / ping readout. Shown in dev builds or with `?dev=1`. */
export function createDevOverlay(): DevOverlay {
  const enabled = import.meta.env.DEV || new URLSearchParams(location.search).has("dev");
  const el = document.getElementById("dev") as HTMLDivElement;
  if (!enabled) return { frame() {}, setPing() {} };
  el.classList.remove("hidden");

  const times = new Float64Array(SAMPLES);
  const sorted = new Float64Array(SAMPLES);
  let count = 0;
  let ping = 0;
  let lastUpdate = 0;

  return {
    frame(frameMs) {
      times[count % SAMPLES] = frameMs;
      count++;
      const now = performance.now();
      if (now - lastUpdate < 500) return;
      lastUpdate = now;
      const n = Math.min(count, SAMPLES);
      sorted.set(times.subarray(0, n));
      const view = sorted.subarray(0, n).sort();
      let sum = 0;
      for (let i = 0; i < n; i++) sum += view[i] as number;
      const p95 = view[Math.floor(n * 0.95)] ?? 0;
      el.textContent = `FPS ${(1000 / (sum / n)).toFixed(0)}  P95 ${p95.toFixed(1)}MS  PING ${ping}MS`;
    },
    setPing(ms) {
      ping = ms;
    },
  };
}
