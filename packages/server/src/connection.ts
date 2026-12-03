import { INPUT_QUEUE_MAX, type PlayerInput } from "@rs/shared";
import type { WebSocket } from "ws";

export interface Connection {
  socket: WebSocket;
  playerId: number | null;
  queue: PlayerInput[];
  lastQueuedSeq: number;
  lastInput: PlayerInput | null;
  repeatsLeft: number;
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
    lastInput: null,
    repeatsLeft: 0,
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
 * Input to apply this tick. When the queue is empty (late packet), the last input is
 * repeated once so movement does not stutter, then the player idles.
 */
export function takeInput(conn: Connection): PlayerInput | undefined {
  const next = conn.queue.shift();
  if (next) {
    conn.lastInput = next;
    conn.repeatsLeft = 1;
    return next;
  }
  if (conn.lastInput && conn.repeatsLeft > 0) {
    conn.repeatsLeft--;
    return conn.lastInput;
  }
  return undefined;
}
