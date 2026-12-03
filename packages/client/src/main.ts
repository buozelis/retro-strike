import { ARENA, EventKind, gunOf, TICK_MS, type PlayerInput, type SnapshotMsg } from "@rs/shared";
import { sfx, unlockAudio } from "./audio/sfx";
import { createControls, requestLock, sampleInput } from "./input/controls";
import { startSession, tickSession, type Session } from "./game/session";
import { renderServerTime, sampleDrops, sampleMonsters, sampleRemotes, type MonsterView, type RemoteView } from "./net/interpolation";
import { decayCorrection, viewX, viewY } from "./net/prediction";
import { createHud, drawHud, hudEvents, hudLocalShot } from "./render/hud";
import { createRenderer, renderScene, type Camera } from "./render/raycaster";
import { drawMinimap } from "./render/minimap";
import { ARMOR_SPRITE } from "./render/armor-sprite";
import { MONSTER_SPRITE } from "./render/monster-sprite";
import { MONEY_SPRITE } from "./render/pickup-sprite";
import { PLAYER_DEF, tintForPlayer } from "./render/player-sprite";
import { drawBillboards, NO_TINT, type Billboard } from "./render/sprites";
import { createDevOverlay } from "./ui/dev-overlay";
import { reconnectDelayMs } from "./net/socket";
import {
  hideJoinScreen,
  rejectText,
  setPauseVisible,
  setStatus,
  setupJoinScreen,
  showJoinScreen,
  showMessage,
} from "./ui/join-screen";
import { drawScoreboard } from "./ui/scoreboard";
import { drawShop } from "./ui/shop";
import { setupSettings } from "./ui/settings";

/** Long stalls (tab in background) are dropped instead of replayed as a burst of inputs. */
const MAX_FRAME_MS = 250;
const ATTRACT_SPIN = 0.0002;

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const renderer = createRenderer();
const dev = createDevOverlay();
const hud = createHud();
const remotes: RemoteView[] = [];
const monsters: MonsterView[] = [];
const billboards: Billboard[] = [];
const camera: Camera = { x: 0, y: 0, yaw: 0 };

let session: Session | null = null;
let yawSynced = false;
let clientTick = 0;
let nextLocalShotTick = 0;

const controls = createControls(canvas, (locked) => setPauseVisible(session?.localId != null && !locked));
setupSettings((value) => (controls.sensitivity = value));
canvas.addEventListener("click", () => session?.localId != null && requestLock(canvas));
document.getElementById("pause")?.addEventListener("click", () => requestLock(canvas));

function onSnapshot(s: Session, msg: SnapshotMsg): void {
  const now = performance.now();
  hudEvents(hud, msg.events, s.localId, s.names, msg.tick, now);
  for (const e of msg.events) {
    if (e.kind === EventKind.Shot && e.a !== s.localId) sfx.remoteShot();
    else if (e.kind === EventKind.Hit && e.a === s.localId) sfx.hit();
    else if (e.kind === EventKind.Hit && e.b === s.localId) sfx.hurt();
    else if (e.kind === EventKind.Kill && e.b === s.localId) sfx.death();
    else if (e.kind === EventKind.Pickup && e.a === s.localId) sfx.pickup();
    else if (e.kind === EventKind.Buy && e.a === s.localId) sfx.buy();
    else if (e.kind === EventKind.Armor && e.a === s.localId) sfx.pickup();
    else if (e.kind === EventKind.Respawn && e.a === s.localId) {
      sfx.respawn();
      yawSynced = false;
    }
  }
  if (!yawSynced && s.self?.alive) {
    controls.yaw = s.self.yaw;
    yawSynced = true;
  }
}

let reconnectAttempt = 0;
let reconnectTimer: number | null = null;

/** Lost connections retry with backoff and rejoin as a new player; rejections stop retrying. */
function join(name: string, reconnecting: boolean): void {
  if (session) return;
  yawSynced = false;
  Object.assign(hud, createHud());
  let joined = false;
  let rejection: string | null = null;
  session = startSession(name, {
    onJoined() {
      joined = true;
      reconnectAttempt = 0;
      setStatus("");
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
      setPauseVisible(false);
      if (document.pointerLockElement) document.exitPointerLock();
      if (rejection !== null) {
        setStatus("");
        showJoinScreen(rejection);
      } else if (joined || reconnecting) {
        setStatus("RECONNECTING…");
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          join(name, true);
        }, reconnectDelayMs(reconnectAttempt++));
      } else {
        showJoinScreen("Could not connect. Try again.");
      }
    },
    onSnapshot,
  });
}

setupJoinScreen((name) => {
  unlockAudio();
  if (reconnectTimer !== null) return;
  reconnectAttempt = 0;
  join(name, false);
});

/** Muzzle flash and shot sound play immediately; the server still decides hits. */
function predictLocalShot(s: Session, input: PlayerInput): void {
  const self = s.self;
  if (!input.fire || !self?.alive || self.reloading || clientTick < nextLocalShotTick) return;
  if (self.ammo === 0) return;
  nextLocalShotTick = clientTick + gunOf(self.weapon).fireIntervalTicks;
  hudLocalShot(hud, performance.now());
  sfx.shot();
}

const makeInput = (seq: number) => {
  const input = sampleInput(controls, seq);
  if (session) predictLocalShot(session, input);
  return input;
};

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
      clientTick++;
      if (controls.locked) tickSession(s, makeInput);
    }
    decayCorrection(s.prediction, dt);
    camera.x = viewX(s.prediction);
    camera.y = viewY(s.prediction);
    camera.yaw = controls.yaw;
    renderScene(renderer, ARENA, camera);
    const t = renderServerTime(s.snapshots, now);
    const remoteCount = sampleRemotes(s.snapshots, t, s.localId, remotes);
    const monsterCount = sampleMonsters(s.snapshots, t, monsters);
    const drops = sampleDrops(s.snapshots, t);
    let count = 0;
    const add = (x: number, y: number, def: Billboard["def"], tint: Uint8Array) => {
      const b = billboards[count] ?? (billboards[count] = { x: 0, y: 0, def, tint });
      b.x = x;
      b.y = y;
      b.def = def;
      b.tint = tint;
      count++;
    };
    for (let i = 0; i < remoteCount; i++) {
      const v = remotes[i] as RemoteView;
      if (v.alive) add(v.x, v.y, PLAYER_DEF, tintForPlayer(v.id));
    }
    for (let i = 0; i < monsterCount; i++) add((monsters[i] as MonsterView).x, (monsters[i] as MonsterView).y, MONSTER_SPRITE, NO_TINT);
    for (const d of drops) add(d.x, d.y, MONEY_SPRITE, NO_TINT);
    ARENA.armorSpawns.forEach((a, i) => {
      if (s.armorMask & (1 << i)) add(a.x, a.y, ARMOR_SPRITE, NO_TINT);
    });
    drawBillboards(renderer, camera, billboards, count);
    drawHud(renderer, hud, s.self, s.tick, now);
    if (controls.minimapOn) drawMinimap(renderer, ARENA, camera.x, camera.y, camera.yaw, monsters, monsterCount, drops, s.armorMask);
    if (controls.shopOpen && s.self?.alive) drawShop(renderer, s.self);
    if (controls.keys.has("Tab")) drawScoreboard(renderer, s.players, s.names, s.localId);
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
