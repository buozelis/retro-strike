import { ARENA, MAX_PLAYERS } from "@rs/shared";
import { drawText } from "./render/font";
import { drawMinimap } from "./render/minimap";
import { MONSTER_SPRITE } from "./render/monster-sprite";
import { pal, Ramp } from "./render/palette";
import { MONEY_SPRITE } from "./render/pickup-sprite";
import { PLAYER_DEF, tintForPlayer } from "./render/player-sprite";
import { renderScene, type Camera, type Renderer } from "./render/raycaster";
import { drawBillboards, NO_TINT, type Billboard } from "./render/sprites";

const BENCH_ARG = Number(new URLSearchParams(location.search).get("bench"));
const DURATION_MS = BENCH_ARG > 1 ? BENCH_ARG * 1000 : 60_000;
const PLAYERS = MAX_PLAYERS - 1;
const MONSTERS = 6;
const DROPS = 16;
const DUMMIES = PLAYERS + MONSTERS + DROPS;

/**
 * `?bench=1` (or `?bench=<seconds>`): renders a scripted camera path for 60 s with every other
 * player (MAX_PLAYERS - 1), 6 monsters, and 16 money drops all in view plus the minimap, and reports the p95 time spent rendering one frame
 * (scene + sprites + minimap + blit), excluding vsync waits.
 */
export function runBench(ctx: CanvasRenderingContext2D, r: Renderer): void {
  const spawns = ARENA.spawns;
  const dummies: Billboard[] = Array.from({ length: DUMMIES }, (_, i) =>
    i < PLAYERS
      ? { x: 0, y: 0, def: PLAYER_DEF, tint: tintForPlayer(i + 1) }
      : { x: 0, y: 0, def: i < PLAYERS + MONSTERS ? MONSTER_SPRITE : MONEY_SPRITE, tint: NO_TINT },
  );
  const monsterViews = dummies.slice(PLAYERS, PLAYERS + MONSTERS).map((d, i) => ({ id: 40000 + i, kind: i % 4 === 0 ? 1 : 0, x: d.x, y: d.y }));
  const drops = dummies.slice(PLAYERS + MONSTERS).map((d, i) => ({ id: i + 1, kind: (i % 4 === 0 ? 1 : 0) as 0 | 1, x: d.x, y: d.y }));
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
      const angle = cam.yaw + (i - (DUMMIES - 1) / 2) * (1 / DUMMIES);
      const dist = 1.2 + i * 0.2;
      d.x = cam.x + Math.cos(angle) * dist;
      d.y = cam.y + Math.sin(angle) * dist;
    });

    const t0 = performance.now();
    renderScene(r, ARENA, cam);
    monsterViews.forEach((m, i) => Object.assign(m, { x: dummies[PLAYERS + i]?.x, y: dummies[PLAYERS + i]?.y }));
    drops.forEach((d, i) => Object.assign(d, { x: dummies[PLAYERS + MONSTERS + i]?.x, y: dummies[PLAYERS + MONSTERS + i]?.y }));
    drawBillboards(r, cam, dummies, dummies.length);
    drawMinimap(r, ARENA, cam.x, cam.y, cam.yaw, monsterViews, MONSTERS, drops, 0xffff);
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
