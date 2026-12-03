import { MsgType, type PlayerInput, type RosterMsg, type SnapshotMsg, type WelcomeMsg } from "@rs/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { silentLogger } from "../src/log";
import { startServer, type RunningServer } from "../src/server";
import { connectClient } from "./support/test-client";

let server: RunningServer;

beforeEach(async () => {
  server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
});
afterEach(async () => {
  await server.close();
});

const isWelcome = (m: { type: number }): m is WelcomeMsg => m.type === MsgType.Welcome;
const isSnapshot = (m: { type: number }): m is SnapshotMsg => m.type === MsgType.Snapshot;
const forward = (seq: number, yaw: number): PlayerInput => ({ seq, moveForward: 1, moveRight: 0, yaw, fire: false, reload: false, throwGrenade: false, buy: 0 });

describe("match over WebSockets", () => {
  it("two players join, see each other move, and leaving removes the player", async () => {
    const a = await connectClient(server.port);
    const b = await connectClient(server.port);
    a.hello("alice");
    const welcomeA = await a.waitFor(isWelcome);
    b.hello("bob");
    const welcomeB = await b.waitFor(isWelcome);
    expect(welcomeA.playerId).not.toBe(welcomeB.playerId);

    await b.waitFor((m): m is RosterMsg => m.type === MsgType.Roster && m.players.length === 2);

    const first = await b.waitFor((m): m is SnapshotMsg => isSnapshot(m) && m.players.length === 2);
    const start = first.players.find((p) => p.id === welcomeA.playerId)!;

    for (let seq = 1; seq <= 10; seq++) a.input([forward(seq, start.yaw)]);
    const moved = await b.waitFor(
      (m): m is SnapshotMsg =>
        isSnapshot(m) &&
        m.players.some((p) => p.id === welcomeA.playerId && Math.hypot(p.x - start.x, p.y - start.y) > 0.5),
    );
    expect(moved.players.length).toBe(2);

    const ackedA = await a.waitFor((m): m is SnapshotMsg => isSnapshot(m) && m.ackInputSeq === 10);
    expect(ackedA.ackInputSeq).toBe(10);

    a.close();
    await b.waitFor((m): m is RosterMsg => m.type === MsgType.Roster && m.players.length === 1, 5000);
    expect(server.match.state.players.map((p) => p.id)).toEqual([welcomeB.playerId]);
    b.close();
  });

  it("rejects a client with the wrong protocol version", async () => {
    const c = await connectClient(server.port);
    c.hello("old", 999);
    const reject = await c.waitFor((m) => m.type === MsgType.Reject);
    expect(reject).toEqual({ type: MsgType.Reject, reason: 2 });
    await c.closed;
  });

  it("serves /healthz", async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok", players: 0 });
  });
});
