/**
 * Server tick benchmark: a real server with MAX_PLAYERS (16) socket clients that move and fire every tick.
 * Reports p95 tick time (target ≤ 8.3 ms, half the 16.6 ms frame budget).
 *   npm run bench:server -- [seconds]
 */
import {
  createWriter,
  encodeHello,
  encodeInput,
  MAX_PLAYERS,
  PROTOCOL_VERSION,
  TICK_MS,
  writtenBytes,
  type PlayerInput,
} from "@rs/shared";
import { WebSocket } from "ws";
import { tickP95 } from "../src/game-loop";
import { silentLogger } from "../src/log";
import { startServer } from "../src/server";

const seconds = Number(process.argv[2] ?? 30);
const server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
const timers: NodeJS.Timeout[] = [];
const sockets: WebSocket[] = [];

for (let i = 0; i < MAX_PLAYERS; i++) {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
  sockets.push(ws);
  const w = createWriter(256);
  const recent: PlayerInput[] = [];
  let seq = 0;
  ws.on("open", () => {
    encodeHello(w, PROTOCOL_VERSION, `bench${i}`);
    ws.send(writtenBytes(w).slice());
    timers.push(
      setInterval(() => {
        seq++;
        recent.unshift({ seq, moveForward: 1, moveRight: seq % 60 < 30 ? 1 : -1, yaw: (seq * 0.07 + i) % 3, fire: true, reload: false, throwGrenade: false, buy: 0 });
        if (recent.length > 3) recent.length = 3;
        encodeInput(w, recent);
        ws.send(writtenBytes(w).slice());
      }, TICK_MS),
    );
  });
}

await new Promise((r) => setTimeout(r, 2000));
server.loop.stats.count = 0;
server.loop.stats.overruns = 0;
await new Promise((r) => setTimeout(r, seconds * 1000));

const p95 = tickP95(server.loop.stats);
console.log(
  JSON.stringify({
    players: server.match.state.players.length,
    ticks: server.loop.stats.count,
    tickP95Ms: Number(p95.toFixed(3)),
    overruns: server.loop.stats.overruns,
    pass: p95 <= 8.3,
  }),
);
for (const t of timers) clearInterval(t);
for (const s of sockets) s.terminate();
await server.close();
process.exit(0);
