import {
  addPlayer,
  ARENA,
  createMatch,
  createWriter,
  decodeClientMessage,
  encodeReject,
  encodeRoster,
  encodeShutdown,
  encodeSnapshot,
  encodeWelcome,
  MAX_PLAYERS,
  MsgType,
  PROTOCOL_VERSION,
  RejectReason,
  removePlayer,
  sanitizeName,
  step,
  TICK_RATE,
  writtenBytes,
  type ClientMessage,
  type MatchState,
  type PlayerInput,
  type Writer,
} from "@rs/shared";
import { WebSocket } from "ws";
import { createConnection, queueInputs, takeInputs, type Connection } from "./connection";
import type { Logger } from "./log";

const HELLO_TIMEOUT_MS = 5000;

export interface Match {
  state: MatchState;
  connections: Set<Connection>;
  connect(socket: WebSocket): Connection;
  receive(conn: Connection, data: Uint8Array): void;
  disconnect(conn: Connection): void;
  tick(): void;
  shutdown(): void;
}

export function createMatchServer(log: Logger, seed: number): Match {
  const state = createMatch(ARENA, seed);
  const connections = new Set<Connection>();
  const writer: Writer = createWriter(1024);
  const inputs = new Map<number, PlayerInput[]>();

  // Copies the bytes: `ws` may still hold the buffer after send() returns.
  const send = (conn: Connection, w: Writer) => {
    if (conn.socket.readyState === WebSocket.OPEN) conn.socket.send(writtenBytes(w).slice());
  };

  const broadcastRoster = () => {
    encodeRoster(writer, state.players);
    for (const conn of connections) if (conn.playerId !== null) send(conn, writer);
  };

  const reject = (conn: Connection, reason: RejectReason) => {
    log("info", "reject", { reason });
    encodeReject(writer, reason);
    send(conn, writer);
    conn.socket.close(1008);
  };

  const handleHello = (conn: Connection, version: number, rawName: string) => {
    if (conn.playerId !== null) return;
    if (version !== PROTOCOL_VERSION) return reject(conn, RejectReason.VersionMismatch);
    const name = sanitizeName(rawName);
    if (name === null) return reject(conn, RejectReason.InvalidName);
    if (state.players.length >= MAX_PLAYERS) return reject(conn, RejectReason.ServerFull);
    const player = addPlayer(state, name);
    if (!player) return reject(conn, RejectReason.ServerFull);

    conn.playerId = player.id;
    if (conn.helloTimer) clearTimeout(conn.helloTimer);
    conn.helloTimer = null;
    log("info", "join", { playerId: player.id, players: state.players.length });
    encodeWelcome(writer, player.id, state.tick, TICK_RATE, state.map.id);
    send(conn, writer);
    broadcastRoster();
  };

  const handle = (conn: Connection, msg: ClientMessage) => {
    switch (msg.type) {
      case MsgType.Hello:
        return handleHello(conn, msg.version, msg.name);
      case MsgType.Input:
        if (conn.playerId !== null) queueInputs(conn, msg.inputs);
        return;
      case MsgType.Pong:
        return;
    }
  };

  return {
    state,
    connections,

    connect(socket) {
      const conn = createConnection(socket);
      conn.helloTimer = setTimeout(() => socket.close(1008), HELLO_TIMEOUT_MS);
      connections.add(conn);
      log("info", "connect", { connections: connections.size });
      return conn;
    },

    receive(conn, data) {
      let msg: ClientMessage;
      try {
        msg = decodeClientMessage(data);
      } catch {
        return;
      }
      handle(conn, msg);
    },

    disconnect(conn) {
      if (!connections.delete(conn)) return;
      if (conn.helloTimer) clearTimeout(conn.helloTimer);
      if (conn.playerId !== null) {
        removePlayer(state, conn.playerId);
        broadcastRoster();
      }
      log("info", "disconnect", { playerId: conn.playerId, players: state.players.length });
    },

    tick() {
      inputs.clear();
      for (const conn of connections) {
        if (conn.playerId === null) continue;
        const taken = takeInputs(conn);
        if (taken.length > 0) inputs.set(conn.playerId, taken);
      }
      step(state, inputs);
      for (const conn of connections) {
        if (conn.playerId === null) continue;
        const player = state.players.find((p) => p.id === conn.playerId);
        encodeSnapshot(writer, state.tick, player?.lastInputSeq ?? 0, conn.rttMs, state.players, state.events);
        send(conn, writer);
      }
    },

    shutdown() {
      encodeShutdown(writer);
      for (const conn of connections) {
        send(conn, writer);
        conn.socket.close(1001);
      }
    },
  };
}
