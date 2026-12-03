import { ARENA } from "@rs/shared";
import type { RemoteView } from "./net/interpolation";
import { drawText } from "./render/font";
import { pal, Ramp } from "./render/palette";
import { renderScene, type Camera, type Renderer } from "./render/raycaster";
import { drawPlayers } from "./render/sprites";

const DURATION_MS = 60_000;
const DUMMIES = 8;

/**
 * `?bench=1`: renders a scripted camera path past 8 dummy players for 60 s and reports the
 * p95 time spent rendering one frame (scene + sprites + blit), excluding vsync waits.
 */
export function runBench(ctx: CanvasRenderingContext2D, r: Renderer): void {
  const spawns = ARENA.spawns;
  const dummies: RemoteView[] = Array.from({ length: DUMMIES }, (_, i) => ({ id: i + 1, x: 0, y: 0, yaw: 0, alive: true }));
  const cam: Camera = { x: 0, y: 0, yaw: 0 };
  const samples: number[] = [];
  const start = performance.now();
  const yellow = pal(Ramp.Yellow, 14);

  function frame(now: number): void {
    const t = now - start;
    // Visit each spawn in turn, spinning slowly so walls, floor and sprites all get drawn.
    const leg = (t / 3000) % spawns.length;
    const a = spawns[Math.floor(leg)] ?? { x: 2, y: 2 };
    cam.x = a.x;
    cam.y = a.y;
    cam.yaw = (t / 1000) % (Math.PI * 2);
    // Worst case: keep every dummy in the field of view, fanned out at different distances.
    dummies.forEach((d, i) => {
      const angle = cam.yaw + (i - (DUMMIES - 1) / 2) * 0.12;
      const dist = 1.2 + i * 0.5;
      d.x = cam.x + Math.cos(angle) * dist;
      d.y = cam.y + Math.sin(angle) * dist;
    });

    const t0 = performance.now();
    renderScene(r, ARENA, cam);
    drawPlayers(r, cam, dummies, dummies.length);
    ctx.putImageData(r.image, 0, 0);
    samples.push(performance.now() - t0);

    if (t < DURATION_MS) {
      requestAnimationFrame(frame);
      return;
    }
    samples.sort((x, y) => x - y);
    const p95 = samples[Math.floor(samples.length * 0.95)] ?? 0;
    const p50 = samples[Math.floor(samples.length * 0.5)] ?? 0;
    const result = `BENCH P50 ${p50.toFixed(2)}MS P95 ${p95.toFixed(2)}MS FRAMES ${samples.length}`;
    console.log(result);
    drawText(r, result, 4, 4, yellow);
    ctx.putImageData(r.image, 0, 0);
  }
  requestAnimationFrame(frame);
}
