import { createWriter, encodeHello, MsgType, PROTOCOL_VERSION, RejectReason, writtenBytes } from "@rs/shared";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import {
  checkRate,
  createClientLimits,
  FLOOD_MESSAGES_PER_SECOND,
  MAX_MESSAGES_PER_SECOND,
  MAX_SOCKETS,
  originAllowed,
  recordMalformed,
} from "../src/limits";
import { silentLogger } from "../src/log";
import { startServer, type RunningServer } from "../src/server";
import { connectClient } from "./support/test-client";

describe("checkRate", () => {
  it("accepts 60 messages per second and drops the 61st", () => {
    const limits = createClientLimits(0);
    const verdicts = Array.from({ length: MAX_MESSAGES_PER_SECOND + 1 }, (_, i) => checkRate(limits, i));
    expect(verdicts.slice(0, MAX_MESSAGES_PER_SECOND).every((v) => v === "accept")).toBe(true);
    expect(verdicts.at(-1)).toBe("drop");
    expect(checkRate(limits, 1000)).toBe("accept");
  });

  it("kicks only after the flood rate is sustained for 2 seconds", () => {
    const limits = createClientLimits(0);
    const burst = (start: number) =>
      Array.from({ length: FLOOD_MESSAGES_PER_SECOND + 1 }, (_, i) => checkRate(limits, start + i));
    expect(burst(0)).not.toContain("kick");
    expect(burst(1000)).toContain("kick");
  });

  it("forgets a flood after a quiet second", () => {
    const limits = createClientLimits(0);
    for (let i = 0; i <= FLOOD_MESSAGES_PER_SECOND; i++) checkRate(limits, i);
    checkRate(limits, 1500);
    const verdicts = Array.from({ length: FLOOD_MESSAGES_PER_SECOND + 1 }, (_, i) => checkRate(limits, 3000 + i));
    expect(verdicts).not.toContain("kick");
  });
});

describe("recordMalformed", () => {
  it("disconnects at 10 malformed messages within 10 s", () => {
    const limits = createClientLimits(0);
    for (let i = 0; i < 9; i++) expect(recordMalformed(limits, i * 1000)).toBe(false);
    expect(recordMalformed(limits, 9500)).toBe(true);
  });

  it("forgets malformed messages older than 10 s", () => {
    const limits = createClientLimits(0);
    for (let i = 0; i < 9; i++) recordMalformed(limits, i);
    expect(recordMalformed(limits, 20_000)).toBe(false);
  });
});

describe("originAllowed", () => {
  it("allows a matching origin or a missing one, refuses others", () => {
    expect(originAllowed("https://game.example", ["game.example"])).toBe(true);
    expect(originAllowed("https://game.example", ["internal:3000", "game.example"])).toBe(true);
    expect(originAllowed(undefined, ["game.example"])).toBe(true);
    expect(originAllowed("https://evil.example", ["game.example"])).toBe(false);
    expect(originAllowed("not a url", ["game.example"])).toBe(false);
  });
});

describe("limits over a real socket", () => {
  let server: RunningServer;
  const sockets: WebSocket[] = [];
  afterEach(async () => {
    for (const s of sockets) s.terminate();
    sockets.length = 0;
    await server.close();
  });

  it("closes the connection on an oversize frame", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    const client = await connectClient(server.port);
    client.socket.send(new Uint8Array(2000));
    expect(await client.closed).toBe(1009);
  });

  it("closes after 10 malformed messages", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    const client = await connectClient(server.port);
    for (let i = 0; i < 10; i++) client.socket.send(new Uint8Array([0x7f, 1, 2]));
    expect(await client.closed).toBe(1008);
  });

  it("rejects a sustained flood with Reject(4)", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    const client = await connectClient(server.port);
    client.hello("flood");
    await client.waitFor((m) => m.type === MsgType.Welcome);
    const w = createWriter(64);
    encodeHello(w, PROTOCOL_VERSION, "x");
    const frame = writtenBytes(w).slice();
    const timer = setInterval(() => {
      for (let i = 0; i < 60; i++) if (client.socket.readyState === WebSocket.OPEN) client.socket.send(frame);
    }, 100);
    try {
      const reject = await client.waitFor((m) => m.type === MsgType.Reject, 4000);
      expect(reject).toMatchObject({ reason: RejectReason.RateLimit });
    } finally {
      clearInterval(timer);
    }
  });

  it("refuses the 25th socket with HTTP 503", async () => {
    server = await startServer({ port: 0, clientDist: "/nonexistent", log: silentLogger });
    for (let i = 0; i < MAX_SOCKETS; i++) sockets.push((await connectClient(server.port)).socket);
    const status = await new Promise<number>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
      ws.on("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0));
      ws.on("error", () => {});
      ws.on("open", () => {
        sockets.push(ws);
        resolve(101);
      });
    });
    expect(status).toBe(503);
  });
});
