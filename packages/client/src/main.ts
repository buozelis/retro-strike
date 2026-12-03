import { ARENA, DropKind, EventKind, gunOf, MonsterKind, TICK_MS, type PlayerInput, type SnapshotMsg } from "@rs/shared";
import { feedbackSfx, sfx, unlockAudio } from "./audio/sfx";
import { initVoice, speakLine, toggleVoice, voiceLineFor } from "./audio/voice";
import { createFeedback, feedbackEvents, showToast } from "./game/feedback";
import { createControls, requestLock, sampleInput } from "./input/controls";
import { startSession, tickSession, type Session } from "./game/session";
import { addExplosion, explosionProgress, pruneExplosions, type Explosion } from "./game/explosions";
import {
  lastGrenadePosition,
  renderServerTime,
  sampleDrops,
  sampleGrenades,
  sampleMonsters,
  sampleRemotes,
  type GrenadeView,
  type MonsterView,
  type RemoteView,
} from "./net/interpolation";
import { decayCorrection, viewX, viewY } from "./net/prediction";
import { createHud, drawHud, hudEvents, hudLocalShot } from "./render/hud";
import { createRenderer, renderScene, type Camera } from "./render/raycaster";
import { drawMinimap } from "./render/minimap";
import { ARMOR_SPRITE } from "./render/armor-sprite";
import { explosionFrame, GRENADE_SPRITE } from "./render/grenade-sprite";
import { MONSTER_SPRITE } from "./render/monster-sprite";
import { MONEY_SPRITE } from "./render/pickup-sprite";
import { GIFT_SPRITE, VINTED_SPRITE } from "./render/vinted-sprite";
import { PLAYER_DEF, remoteTint, tintForPlayer } from "./render/player-sprite";
import { powerupSprite } from "./render/powerup-sprite";
import { drawFeedback } from "./render/feedback-hud";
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
import { drawScoreboard, withScores } from "./ui/scoreboard";
import { drawShop } from "./ui/shop";
import { setupSettings } from "./ui/settings";
import { drawTip, tipFor } from "./ui/tips";

/** Long stalls (tab in background) are dropped instead of replayed as a burst of inputs. */
const MAX_FRAME_MS = 250;
const ATTRACT_SPIN = 0.0002;

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const renderer = createRenderer();
const dev = createDevOverlay();
const hud = createHud();
const feedback = createFeedback();
const remotes: RemoteView[] = [];
const monsters: MonsterView[] = [];
const grenades: GrenadeView[] = [];
const explosions: Explosion[] = [];
const billboards: Billboard[] = [];
const camera: Camera = { x: 0, y: 0, yaw: 0 };

let session: Session | null = null;
let yawSynced = false;
let clientTick = 0;
let nextLocalShotTick = 0;
let joinedAtMs = 0;
let shopOpenedOnce = false;
/** Set by the H key; null = automatic tip visibility. */
let tipsForced: boolean | null = null;

const controls = createControls(canvas, (locked) => setPauseVisible(session?.localId != null && !locked));
setupSettings((value) => (controls.sensitivity = value));
initVoice();
canvas.addEventListener("click", () => session?.localId != null && requestLock(canvas));
document.getElementById("pause")?.addEventListener("click", () => requestLock(canvas));

function onSnapshot(s: Session, msg: SnapshotMsg): void {
  const now = performance.now();
  hudEvents(hud, msg.events, s.localId, s.names, msg.tick, now);
  feedbackEvents(feedback, hud, msg.events, s.localId, s.names, now);
  const line = voiceLineFor(msg.events, s.localId);
  feedbackSfx(msg.events, s.localId, line !== null && speakLine(line, now));
  let remoteShots = 0;
  for (const e of msg.events) {
    if (e.kind === EventKind.Shot) {
      if (e.a !== s.localId) remoteShots++;
    } else if (e.kind === EventKind.Hit && e.a === s.localId) sfx.hit();
    else if (e.kind === EventKind.Hit && e.b === s.localId) sfx.hurt();
    else if (e.kind === EventKind.Kill && e.b === s.localId) sfx.death();
    else if (e.kind === EventKind.Pickup && e.a === s.localId) sfx.pickup();
    else if (e.kind === EventKind.Buy && e.a === s.localId) sfx.buy();
    else if (e.kind === EventKind.Armor && e.a === s.localId) sfx.pickup();
    else if (e.kind === EventKind.Gift && e.a === s.localId) sfx.buy();
    else if (e.kind === EventKind.Explode) {
      const g = lastGrenadePosition(s.snapshots, e.b);
      if (g) addExplosion(explosions, g.x, g.y, msg.tick * TICK_MS);
    }
    else if (e.kind === EventKind.Respawn && e.a === s.localId) {
      sfx.respawn();
      yawSynced = false;
    }
  }
  if (remoteShots > 0) sfx.remoteShots(remoteShots);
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
  Object.assign(feedback, createFeedback());
  explosions.length = 0;
  let joined = false;
  let rejection: string | null = null;
  session = startSession(name, {
    onJoined() {
      joined = true;
      joinedAtMs = performance.now();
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
    const grenadeCount = sampleGrenades(s.snapshots, t, grenades);
    pruneExplosions(explosions, t);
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
      const tint = remoteTint(tintForPlayer(v.id), v, now);
      if (v.alive && tint) add(v.x, v.y, PLAYER_DEF, tint);
    }
    for (let i = 0; i < monsterCount; i++) {
      const m = monsters[i] as MonsterView;
      add(m.x, m.y, m.kind === MonsterKind.Vinted ? VINTED_SPRITE : MONSTER_SPRITE, NO_TINT);
    }
    for (const d of drops) add(d.x, d.y, d.kind === DropKind.Gift ? GIFT_SPRITE : MONEY_SPRITE, NO_TINT);
    ARENA.armorSpawns.forEach((a, i) => {
      if (s.armorMask & (1 << i)) add(a.x, a.y, ARMOR_SPRITE, NO_TINT);
    });
    ARENA.powerupSpawns.forEach((p, i) => {
      if (s.powerupMask & (1 << i)) add(p.x, p.y, powerupSprite(p.kind, now), NO_TINT);
    });
    for (let i = 0; i < grenadeCount; i++) add((grenades[i] as GrenadeView).x, (grenades[i] as GrenadeView).y, GRENADE_SPRITE, NO_TINT);
    for (const e of explosions) {
      const progress = explosionProgress(e, t);
      if (progress < 0) continue;
      if (!e.sounded) {
        e.sounded = true;
        sfx.explosion();
      }
      add(e.x, e.y, explosionFrame(progress), NO_TINT);
    }
    drawBillboards(renderer, camera, billboards, count);
    drawHud(renderer, hud, s.self, s.tick, now);
    drawFeedback(renderer, feedback, s.self, now);
    const shopShown = controls.shopOpen && s.self?.alive === true;
    if (shopShown) shopOpenedOnce = true;
    if (controls.toggleTips) {
      controls.toggleTips = false;
      tipsForced = tipFor(now, joinedAtMs, shopOpenedOnce, tipsForced) === null;
    }
    if (controls.toggleVoice) {
      controls.toggleVoice = false;
      showToast(feedback, toggleVoice() ? "VOICE ON" : "VOICE OFF", now);
    }
    const tip = tipFor(now, joinedAtMs, shopOpenedOnce, tipsForced);
    if (tip !== null && s.self?.alive && !shopShown) drawTip(renderer, tip);
    if (controls.minimapOn) {
      drawMinimap(renderer, ARENA, camera.x, camera.y, camera.yaw, monsters, monsterCount, drops, s.armorMask, grenades, grenadeCount, explosions, t, s.powerupMask);
    }
    if (shopShown && s.self) drawShop(renderer, s.self);
    if (controls.keys.has("Tab")) drawScoreboard(renderer, withScores(s.players, s.scores, s.localId), s.names, s.localId);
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
