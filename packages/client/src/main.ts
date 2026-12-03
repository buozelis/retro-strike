import {
  ARENA,
  createWriter,
  encodeHello,
  encodeInput,
  encodePong,
  MsgType,
  normalizeYaw,
  PROTOCOL_VERSION,
  RejectReason,
  TICK_MS,
  TICK_SECONDS,
  type PlayerInput,
  type ServerMessage,
  type SnapshotPlayer,
} from "@rs/shared";
import { openGameSocket, type GameSocket } from "./net/socket";
import { drawTopDown } from "./render/debug-topdown";

const TURN_SPEED = 2.5; // rad/s for keyboard turning in the debug client

const canvas = document.getElementById("screen") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const joinForm = document.getElementById("join") as HTMLFormElement;
const nameInput = document.getElementById("name") as HTMLInputElement;
const message = document.getElementById("message") as HTMLDivElement;

const REJECT_TEXT: Record<number, string> = {
  [RejectReason.ServerFull]: "Server full (8 players). Try again later.",
  [RejectReason.VersionMismatch]: "New version available, please reload the page.",
  [RejectReason.InvalidName]: "Please choose a different name.",
  [RejectReason.RateLimit]: "Disconnected for sending too much data.",
};

const writer = createWriter(256);
const keys = new Set<string>();
let socket: GameSocket | null = null;
let localId: number | null = null;
let players: SnapshotPlayer[] = [];
let yaw = 0;
let seq = 0;
const recentInputs: PlayerInput[] = [];
let inputTimer: number | null = null;

window.addEventListener("keydown", (e) => keys.add(e.code));
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());

const axis = (positive: string, negative: string): -1 | 0 | 1 =>
  keys.has(positive) && !keys.has(negative) ? 1 : keys.has(negative) && !keys.has(positive) ? -1 : 0;

function sendInput() {
  if (!socket || localId === null) return;
  yaw = normalizeYaw(yaw + axis("ArrowRight", "ArrowLeft") * TURN_SPEED * TICK_SECONDS);
  const input: PlayerInput = {
    seq: ++seq,
    moveForward: axis("KeyW", "KeyS"),
    moveRight: axis("KeyD", "KeyA"),
    yaw,
    fire: keys.has("Space"),
    reload: keys.has("KeyR"),
  };
  recentInputs.unshift(input);
  recentInputs.length = Math.min(recentInputs.length, 3);
  encodeInput(writer, recentInputs);
  socket.send(writer);
}

function onMessage(msg: ServerMessage) {
  switch (msg.type) {
    case MsgType.Welcome:
      localId = msg.playerId;
      joinForm.classList.add("hidden");
      inputTimer = window.setInterval(sendInput, TICK_MS);
      break;
    case MsgType.Snapshot:
      if (players.length === 0) yaw = msg.players.find((p) => p.id === localId)?.yaw ?? yaw;
      players = msg.players;
      break;
    case MsgType.Ping:
      encodePong(writer, msg.pingId);
      socket?.send(writer);
      break;
    case MsgType.Reject:
      message.textContent = REJECT_TEXT[msg.reason] ?? "Rejected by server.";
      break;
    default:
      break;
  }
}

function onClose() {
  if (inputTimer !== null) window.clearInterval(inputTimer);
  inputTimer = null;
  socket = null;
  localId = null;
  players = [];
  joinForm.classList.remove("hidden");
  if (!message.textContent) message.textContent = "Disconnected.";
}

joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (socket) return;
  message.textContent = "";
  const name = nameInput.value;
  socket = openGameSocket({
    onOpen: () => {
      encodeHello(writer, PROTOCOL_VERSION, name);
      socket?.send(writer);
    },
    onMessage,
    onClose,
  });
});

function frame() {
  drawTopDown(ctx, ARENA, players, localId);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
