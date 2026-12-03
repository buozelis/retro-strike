import {
  createWriter,
  decodeServerMessage,
  encodeHello,
  encodeInput,
  MsgType,
  PROTOCOL_VERSION,
  TICK_MS,
  writtenBytes,
  ARENA,
  type PlayerInput,
  type ServerMessage,
} from "@rs/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { createPrediction, predictInput, reconcile } from "../../client/src/net/prediction";
import { createSnapshotBuffer, pushSnapshot, renderServerTime, sampleRemotes, type RemoteView } from "../../client/src/net/interpolation";
import { silentLogger } from "../src/log";
import { startServer, type RunningServer } from "../src/server";
import { CONSTITUTION_LINK, createLink, type Link } from "./support/net-emulator";

const RUN_MS = 6000;
let server: RunningServer;

beforeAll(async () => {
  server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
});
afterAll(async () => {
  await server.close();
});

interface EmulatedClient {
  ws: WebSocket;
  playerId: number;
  send(bytes: Uint8Array): void;
  onMessage(handler: (msg: ServerMessage) => void): void;
}

async function connectEmulated(name: string, up: Link, down: Link): Promise<EmulatedClient> {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
  await new Promise((resolve) => ws.once("open", resolve));
  const handlers: ((msg: ServerMessage) => void)[] = [];
  ws.on("message", (data: Buffer) => {
    const msg = decodeServerMessage(new Uint8Array(data));
    down(() => handlers.forEach((h) => h(msg)));
  });
  const send = (bytes: Uint8Array) => {
    const copy = bytes.slice();
    up(() => ws.readyState === WebSocket.OPEN && ws.send(copy));
  };
  const w = createWriter(64);
  encodeHello(w, PROTOCOL_VERSION, name);
  send(writtenBytes(w));
  const playerId = await new Promise<number>((resolve) =>
    handlers.push((m) => m.type === MsgType.Welcome && resolve(m.playerId)),
  );
  return { ws, playerId, send, onMessage: (h) => handlers.push(h) };
}

const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.95)] ?? 0;

describe("netcode under emulated 100 ms RTT, jitter and delay spikes", () => {
  it("keeps local corrections small and remote players moving", async () => {
    const link = (seed: number) => createLink({ ...CONSTITUTION_LINK, seed });
    const mover = await connectEmulated("mover", link(1), link(2));
    const observer = await connectEmulated("observer", link(3), link(4));

    // Mover: predicted local movement, forward/back so it never reaches a wall.
    const pred = createPrediction(ARENA);
    const corrections: number[] = [];
    let spawnYaw: number | null = null;
    mover.onMessage((m) => {
      if (m.type !== MsgType.Snapshot) return;
      const self = m.players.find((p) => p.id === mover.playerId);
      if (!self) return;
      if (spawnYaw === null) spawnYaw = self.yaw;
      const wasInitialized = pred.initialized;
      const error = reconcile(pred, self, m.ackInputSeq);
      if (wasInitialized) corrections.push(error);
    });

    // Observer: interpolated view of the mover, sampled at 60 Hz.
    const buffer = createSnapshotBuffer();
    observer.onMessage((m) => m.type === MsgType.Snapshot && pushSnapshot(buffer, performance.now(), m.tick, m.players));

    while (spawnYaw === null) await new Promise((r) => setTimeout(r, 10));
    const w = createWriter(64);
    const recent: PlayerInput[] = [];
    let seq = 0;
    const inputTimer = setInterval(() => {
      seq++;
      const input: PlayerInput = {
        seq,
        moveForward: Math.floor((seq - 1) / 15) % 2 === 0 ? 1 : -1,
        moveRight: 0,
        yaw: spawnYaw as number,
        fire: false,
        reload: false, throwGrenade: false, buy: 0,
      };
      predictInput(pred, input);
      recent.unshift(input);
      recent.length = Math.min(recent.length, 3);
      encodeInput(w, recent);
      mover.send(writtenBytes(w));
    }, TICK_MS);

    const views: RemoteView[] = [];
    let last: { x: number; y: number } | null = null;
    let frozenSince = performance.now();
    let longestFreezeMs = 0;
    const startedAt = performance.now();
    const sampleTimer = setInterval(() => {
      const now = performance.now();
      const n = sampleRemotes(buffer, renderServerTime(buffer, now), observer.playerId, views);
      const view = views.slice(0, n).find((v) => v.id === mover.playerId);
      if (!view || now - startedAt < 1000) return;
      if (last && view.x === last.x && view.y === last.y) {
        longestFreezeMs = Math.max(longestFreezeMs, now - frozenSince);
      } else {
        frozenSince = now;
        last = { x: view.x, y: view.y };
      }
    }, 1000 / 60);

    await new Promise((r) => setTimeout(r, RUN_MS));
    clearInterval(inputTimer);
    clearInterval(sampleTimer);
    mover.ws.close();
    observer.ws.close();

    expect(corrections.length).toBeGreaterThan(100);
    expect(p95(corrections)).toBeLessThanOrEqual(0.25);
    expect(longestFreezeMs).toBeLessThanOrEqual(250);
  }, 15_000);
});
