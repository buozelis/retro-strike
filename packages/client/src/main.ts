import { ARENA, TICK_MS } from "@rs/shared";
import { createControls, requestLock, sampleInput } from "./input/controls";
import { startSession, tickSession, type Session } from "./game/session";
import { renderServerTime, sampleRemotes, type RemoteView } from "./net/interpolation";
import { decayCorrection, viewX, viewY } from "./net/prediction";
import { fillRect } from "./render/font";
import { pal, PALETTE32, Ramp } from "./render/palette";
import { createRenderer, renderScene, SCREEN_H, SCREEN_W, type Camera } from "./render/raycaster";
import { drawPlayers } from "./render/sprites";
import { createDevOverlay } from "./ui/dev-overlay";
import { hideJoinScreen, rejectText, setPauseVisible, setupJoinScreen, showJoinScreen, showMessage } from "./ui/join-screen";
import { setupSettings } from "./ui/settings";

/** Long stalls (tab in background) are dropped instead of replayed as a burst of inputs. */
const MAX_FRAME_MS = 250;
const ATTRACT_SPIN = 0.0002;

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const renderer = createRenderer();
const dev = createDevOverlay();
const remotes: RemoteView[] = [];
const camera: Camera = { x: 0, y: 0, yaw: 0 };
const crosshair = PALETTE32[pal(Ramp.Yellow, 14)] as number;

let session: Session | null = null;
let yawSynced = false;

const controls = createControls(canvas, (locked) => setPauseVisible(session?.localId != null && !locked));
setupSettings((value) => (controls.sensitivity = value));
canvas.addEventListener("click", () => session?.localId != null && requestLock(canvas));
document.getElementById("pause")?.addEventListener("click", () => requestLock(canvas));

setupJoinScreen((name) => {
  if (session) return;
  yawSynced = false;
  let rejection: string | null = null;
  session = startSession(name, {
    onJoined() {
      hideJoinScreen();
      requestLock(canvas);
      setPauseVisible(!controls.locked);
    },
    onRejected(reason) {
      rejection = rejectText(reason);
      showMessage(rejection);
    },
    onClosed(s) {
      if (session !== s) return;
      session = null;
      if (document.pointerLockElement) document.exitPointerLock();
      showJoinScreen(rejection ?? "Disconnected.");
    },
    onSnapshot(s) {
      if (!yawSynced && s.self) {
        controls.yaw = s.self.yaw;
        yawSynced = true;
      }
    },
  });
});

const makeInput = (seq: number) => sampleInput(controls, seq);

function drawCrosshair(): void {
  const cx = SCREEN_W / 2;
  const cy = SCREEN_H / 2;
  fillRect(renderer, cx - 4, cy, 3, 1, crosshair);
  fillRect(renderer, cx + 2, cy, 3, 1, crosshair);
  fillRect(renderer, cx, cy - 4, 1, 3, crosshair);
  fillRect(renderer, cx, cy + 2, 1, 3, crosshair);
}

let last = performance.now();
let accumulator = 0;

function frame(now: number): void {
  const dt = Math.min(MAX_FRAME_MS, now - last);
  last = now;
  const s = session;

  if (s && s.prediction.initialized) {
    accumulator += dt;
    while (accumulator >= TICK_MS) {
      accumulator -= TICK_MS;
      if (controls.locked) tickSession(s, makeInput);
    }
    decayCorrection(s.prediction, dt);
    camera.x = viewX(s.prediction);
    camera.y = viewY(s.prediction);
    camera.yaw = controls.yaw;
    renderScene(renderer, ARENA, camera);
    const count = sampleRemotes(s.snapshots, renderServerTime(s.snapshots, now), s.localId, remotes);
    drawPlayers(renderer, camera, remotes, count);
    drawCrosshair();
    dev.setPing(s.rttMs);
  } else {
    const spawn = ARENA.spawns[0];
    camera.x = spawn?.x ?? 1.5;
    camera.y = spawn?.y ?? 1.5;
    camera.yaw = (now * ATTRACT_SPIN) % (Math.PI * 2);
    renderScene(renderer, ARENA, camera);
  }

  ctx.putImageData(renderer.image, 0, 0);
  dev.frame(dt);
  requestAnimationFrame(frame);
}

if (new URLSearchParams(location.search).has("bench")) {
  hideJoinScreen();
  void import("./bench").then((m) => m.runBench(ctx, renderer));
} else {
  requestAnimationFrame(frame);
}
