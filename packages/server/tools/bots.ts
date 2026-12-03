/**
 * Headless bot clients for load, "server full", and combat testing.
 *   npm run bots -- 8                               # wander on a local server
 *   npm run bots -- 3 ws://localhost:3000/ws fire   # aim at the nearest player and shoot
 *   npm run bots -- 8 wss://host.example/ws         # deployed server
 */
import {
  createWriter,
  decodeServerMessage,
  encodeHello,
  encodeInput,
  encodePong,
  MsgType,
  normalizeYaw,
  PROTOCOL_VERSION,
  TICK_MS,
  writtenBytes,
  type PlayerInput,
  type SnapshotPlayer,
} from "@rs/shared";
import { WebSocket } from "ws";

const count = Number(process.argv[2] ?? 1);
const url = process.argv[3] ?? "ws://localhost:3000/ws";
const shoot = process.argv[4] === "fire";

function nearestEnemy(players: SnapshotPlayer[], self: SnapshotPlayer): SnapshotPlayer | null {
  let best: SnapshotPlayer | null = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = (p.x - self.x) ** 2 + (p.y - self.y) ** 2;
    if (p.id !== self.id && p.alive && d < bestD) [best, bestD] = [p, d];
  }
  return best;
}

function startBot(index: number): void {
  const name = `bot${index + 1}`;
  const socket = new WebSocket(url);
  const writer = createWriter(256);
  const recent: PlayerInput[] = [];
  let seq = 0;
  let yaw = index;
  let playerId = 0;
  let players: SnapshotPlayer[] = [];
  let timer: NodeJS.Timeout | null = null;
  const send = () => socket.send(writtenBytes(writer).slice());

  const tick = () => {
    const self = players.find((p) => p.id === playerId);
    const enemy = shoot && self ? nearestEnemy(players, self) : null;
    // Wander: walk forward and turn a little each tick, or aim at the nearest enemy.
    yaw = enemy && self ? Math.atan2(enemy.y - self.y, enemy.x - self.x) : normalizeYaw(yaw + 0.05 + (seq % 90 < 10 ? 0.25 : 0));
    const strafe = enemy ? (Math.floor(seq / 45) % 2 === 0 ? 1 : -1) : 0;
    recent.unshift({ seq: ++seq, moveForward: 1, moveRight: strafe, yaw: normalizeYaw(yaw), fire: enemy !== null, reload: false });
    if (recent.length > 3) recent.length = 3;
    encodeInput(writer, recent);
    send();
  };

  socket.on("open", () => {
    encodeHello(writer, PROTOCOL_VERSION, name);
    send();
  });
  socket.on("message", (data: Buffer) => {
    const msg = decodeServerMessage(new Uint8Array(data));
    if (msg.type === MsgType.Welcome) {
      playerId = msg.playerId;
      console.log(`${name}: joined as player ${msg.playerId}`);
      timer = setInterval(tick, TICK_MS);
    } else if (msg.type === MsgType.Snapshot) {
      players = msg.players;
      for (const e of msg.events) if (e.kind === 3 && e.a === playerId) console.log(`${name}: killed player ${e.b}`);
    } else if (msg.type === MsgType.Reject) {
      console.log(`${name}: rejected, reason ${msg.reason}`);
    } else if (msg.type === MsgType.Ping) {
      encodePong(writer, msg.pingId);
      send();
    }
  });
  socket.on("close", (code) => {
    if (timer) clearInterval(timer);
    console.log(`${name}: closed (${code})`);
  });
  socket.on("error", (err) => console.log(`${name}: ${err.message}`));
}

for (let i = 0; i < count; i++) setTimeout(() => startBot(i), i * 100);
