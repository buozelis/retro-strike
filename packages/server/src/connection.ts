import { INPUT_QUEUE_MAX, type PlayerInput } from "@rs/shared";
import type { WebSocket } from "ws";

/** Queue length above which two inputs are applied per tick to drain a backlog. */
const CATCH_UP_THRESHOLD = 2;

export interface Connection {
  socket: WebSocket;
  playerId: number | null;
  queue: PlayerInput[];
  lastQueuedSeq: number;
  /** Reused per tick to avoid allocating input arrays. */
  tickInputs: PlayerInput[];
  rttMs: number;
  missedPongs: number;
  helloTimer: NodeJS.Timeout | null;
}

export function createConnection(socket: WebSocket): Connection {
  return {
    socket,
    playerId: null,
    queue: [],
    lastQueuedSeq: 0,
    tickInputs: [],
    rttMs: 0,
    missedPongs: 0,
    helloTimer: null,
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
