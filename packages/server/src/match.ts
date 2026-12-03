import {
  addPlayer,
  ARENA,
  createMatch,
  createWriter,
  decodeClientMessage,
  encodeReject,
  encodeRoster,
  encodeScores,
  encodeShutdown,
  encodeSnapshot,
  encodeWelcome,
  MAX_PLAYERS,
  MsgType,
  PROTOCOL_VERSION,
  RejectReason,
  removePlayer,
  sanitizeName,
  encodePing,
  step,
  SCORES_INTERVAL_TICKS,
  TICK_RATE,
  writtenBytes,
  type ClientMessage,
  type MatchState,
  type PlayerInput,
  type RewindLookup,
  type TargetPosition,
  type Writer,
} from "@rs/shared";
import { performance } from "node:perf_hooks";
import { WebSocket } from "ws";
import { createConnection, queueInputs, receivePong, startPing, takeInputs, type Connection } from "./connection";
import { createHistory, positionsAt, recordHistory, rewindTicks } from "./lag-comp";
import { checkRate, recordMalformed } from "./limits";
import type { Logger } from "./log";

const HELLO_TIMEOUT_MS = 5000;
const PING_INTERVAL_TICKS = TICK_RATE;

export interface Match {
  state: MatchState;
  connections: Set<Connection>;
  /** Total bytes sent to clients since start. */
  stats: { bytesOut: number };
  connect(socket: WebSocket): Connection;
  receive(conn: Connection, data: Uint8Array): void;
  disconnect(conn: Connection): void;
  tick(): void;
  shutdown(): void;
}

export function createMatchServer(log: Logger, seed: number, helloTimeoutMs = HELLO_TIMEOUT_MS): Match {
  const state = createMatch(ARENA, seed);
  const connections = new Set<Connection>();
  const writer: Writer = createWriter(1024);
  const inputs = new Map<number, PlayerInput[]>();
  const byPlayer = new Map<number, Connection>();
  const history = createHistory();
  const rewoundByTicks = new Map<number, Map<number, TargetPosition>>();

  const rewind: RewindLookup = (shooterId) => {
    const conn = byPlayer.get(shooterId);
    if (!conn) return undefined;
    const back = rewindTicks(conn.rttMs);
    let positions = rewoundByTicks.get(back);
    if (!positions) {
      positions = positionsAt(history, state.tick - back);
      rewoundByTicks.set(back, positions);
    }
    return positions;
  };

  const stats = { bytesOut: 0 };

  // Copies the bytes: `ws` may still hold the buffer after send() returns.
  const send = (conn: Connection, w: Writer) => {
    if (conn.socket.readyState !== WebSocket.OPEN) return;
    stats.bytesOut += w.pos;
    conn.socket.send(writtenBytes(w).slice());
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
    byPlayer.set(player.id, conn);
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
        receivePong(conn, msg.pingId, performance.now());
        return;
    }
  };

  return {
    state,
    connections,
    stats,

    connect(socket) {
      const conn = createConnection(socket);
      conn.helloTimer = setTimeout(() => socket.close(1008), helloTimeoutMs);
      connections.add(conn);
      log("info", "connect", { connections: connections.size });
      return conn;
    },

    receive(conn, data) {
      if (conn.socket.readyState !== WebSocket.OPEN) return;
      const now = performance.now();
      const verdict = checkRate(conn.limits, now);
      if (verdict === "kick") return reject(conn, RejectReason.RateLimit);
      if (verdict === "drop") return;
      let msg: ClientMessage;
      try {
        msg = decodeClientMessage(data);
      } catch {
        if (recordMalformed(conn.limits, now)) {
          log("warn", "malformed_disconnect", { playerId: conn.playerId });
          conn.socket.close(1008);
        }
        return;
      }
      handle(conn, msg);
    },

    disconnect(conn) {
      if (!connections.delete(conn)) return;
      if (conn.helloTimer) clearTimeout(conn.helloTimer);
      if (conn.playerId !== null) {
        byPlayer.delete(conn.playerId);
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
      rewoundByTicks.clear();
      step(state, inputs, rewind);
      recordHistory(history, state);

      const sendPing = state.tick % PING_INTERVAL_TICKS === 0;
      const sendScores = state.tick % SCORES_INTERVAL_TICKS === 0;
      const now = performance.now();
      for (const conn of connections) {
        if (conn.playerId === null) continue;
        const player = state.players.find((p) => p.id === conn.playerId);
        encodeSnapshot(writer, state.tick, player?.lastInputSeq ?? 0, Math.round(conn.rttMs), conn.playerId, state.players, state.monsters, state.drops, state.armorPickups, state.powerups, state.grenades, state.events);
        send(conn, writer);
        if (sendScores) {
          encodeScores(writer, state.players);
          send(conn, writer);
        }
        if (sendPing) {
          encodePing(writer, startPing(conn, now));
          send(conn, writer);
        }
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
