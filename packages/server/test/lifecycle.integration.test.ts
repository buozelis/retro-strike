import { MAX_PLAYERS, MsgType, RejectReason } from "@rs/shared";
import { afterEach, describe, expect, it } from "vitest";
import { silentLogger } from "../src/log";
import { startServer, type RunningServer } from "../src/server";
import { connectClient, type TestClient } from "./support/test-client";

describe("server lifecycle", () => {
  let server: RunningServer | null = null;
  const clients: TestClient[] = [];
  afterEach(async () => {
    for (const c of clients) c.close();
    clients.length = 0;
    await server?.close();
    server = null;
  });

  it("rejects an old client version with Reject(2) and closes", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    const client = await connectClient(server.port);
    client.hello("old", 0);
    expect(await client.waitFor((m) => m.type === MsgType.Reject)).toMatchObject({ reason: RejectReason.VersionMismatch });
    expect(await client.closed).toBe(1008);
  });

  it("closes sockets that never send Hello", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger, helloTimeoutMs: 200 });
    const client = await connectClient(server.port);
    expect(await client.closed).toBe(1008);
  });

  it("sends Shutdown and closes with 1001 when the server stops", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    const client = await connectClient(server.port);
    client.hello("bye");
    await client.waitFor((m) => m.type === MsgType.Welcome);
    const closing = server.close();
    server = null;
    await closing;
    expect(await client.closed).toBe(1001);
    expect(client.messages.some((m) => m.type === MsgType.Shutdown)).toBe(true);
  });

  it("answers /healthz in under 1 s with a full match", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const c = await connectClient(server.port);
      c.hello(`bot${i}`);
      await c.waitFor((m) => m.type === MsgType.Welcome);
      clients.push(c);
    }
    const start = performance.now();
    const res = await fetch(`http://127.0.0.1:${server.port}/healthz`);
    const body = (await res.json()) as { players: number };
    expect(performance.now() - start).toBeLessThan(1000);
    expect(body.players).toBe(MAX_PLAYERS);
  });
});
