import { INPUT_QUEUE_MAX, type PlayerInput } from "@rs/shared";
import { performance } from "node:perf_hooks";
import type { WebSocket } from "ws";
import { createClientLimits, type ClientLimits } from "./limits";

/** Queue length above which two inputs are applied per tick to drain a backlog. */
const CATCH_UP_THRESHOLD = 2;

export interface Connection {
  socket: WebSocket;
  playerId: number | null;
  queue: PlayerInput[];
  lastQueuedSeq: number;
  /** Reused per tick to avoid allocating input arrays. */
  tickInputs: PlayerInput[];
  /** Smoothed round-trip time from protocol Ping/Pong, measured by the server. */
  rttMs: number;
  pingId: number;
  pingSentAtMs: number | null;
  missedPongs: number;
  helloTimer: NodeJS.Timeout | null;
  limits: ClientLimits;
}

const RTT_SMOOTHING = 0.2;

export function startPing(conn: Connection, nowMs: number): number {
  conn.pingId = (conn.pingId + 1) >>> 0;
  conn.pingSentAtMs = nowMs;
  return conn.pingId;
}

/** Updates the RTT estimate. Late or unknown pong ids are ignored. */
export function receivePong(conn: Connection, pingId: number, nowMs: number): void {
  if (pingId !== conn.pingId || conn.pingSentAtMs === null) return;
  const sample = nowMs - conn.pingSentAtMs;
  conn.pingSentAtMs = null;
  conn.rttMs = conn.rttMs === 0 ? sample : conn.rttMs + (sample - conn.rttMs) * RTT_SMOOTHING;
}

export function createConnection(socket: WebSocket): Connection {
  return {
    socket,
    playerId: null,
    queue: [],
    lastQueuedSeq: 0,
    tickInputs: [],
    rttMs: 0,
    pingId: 0,
    pingSentAtMs: null,
    missedPongs: 0,
    helloTimer: null,
    limits: createClientLimits(performance.now()),
  };
}

/** Queues new inputs (message order is newest first); duplicates and old seqs are ignored. */
export function queueInputs(conn: Connection, newestFirst: readonly PlayerInput[]): void {
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const input = newestFirst[i] as PlayerInput;
    if (input.seq <= conn.lastQueuedSeq) continue;
    conn.queue.push(input);
    conn.lastQueuedSeq = input.seq;
  }
  while (conn.queue.length > INPUT_QUEUE_MAX) conn.queue.shift();
}

/**
 * Inputs to apply this tick, oldest first. Every input is applied exactly once so the
 * client's prediction matches the server; a late burst is drained at two per tick.
 */
export function takeInputs(conn: Connection): PlayerInput[] {
  const out = conn.tickInputs;
  out.length = 0;
  const count = conn.queue.length > CATCH_UP_THRESHOLD ? 2 : 1;
  for (let i = 0; i < count && conn.queue.length > 0; i++) out.push(conn.queue.shift() as PlayerInput);
  return out;
}
