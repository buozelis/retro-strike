/**
 * Headless bot clients for load and "server full" testing.
 *   npm run bots -- 8                         # local server
 *   npm run bots -- 8 wss://host.example/ws  # deployed server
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
} from "@rs/shared";
import { WebSocket } from "ws";

const count = Number(process.argv[2] ?? 1);
const url = process.argv[3] ?? "ws://localhost:3000/ws";

function startBot(index: number): void {
  const name = `bot${index + 1}`;
  const socket = new WebSocket(url);
  const writer = createWriter(256);
  const recent: PlayerInput[] = [];
  let seq = 0;
  let yaw = index;
  let timer: NodeJS.Timeout | null = null;
  const send = () => socket.send(writtenBytes(writer).slice());

  socket.on("open", () => {
    encodeHello(writer, PROTOCOL_VERSION, name);
    send();
  });
  socket.on("message", (data: Buffer) => {
    const msg = decodeServerMessage(new Uint8Array(data));
    if (msg.type === MsgType.Welcome) {
      console.log(`${name}: joined as player ${msg.playerId}`);
      timer = setInterval(() => {
        // Wander: walk forward, turn a little each tick, change direction now and then.
        yaw = normalizeYaw(yaw + 0.05 + (seq % 90 < 10 ? 0.25 : 0));
        recent.unshift({ seq: ++seq, moveForward: 1, moveRight: 0, yaw, fire: false, reload: false });
        if (recent.length > 3) recent.length = 3;
        encodeInput(writer, recent);
        send();
      }, TICK_MS);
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
