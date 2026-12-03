import {
  ARENA,
  createWriter,
  encodeHello,
  encodePong,
  MsgType,
  PROTOCOL_VERSION,
  type PlayerInput,
  type ServerMessage,
  type SnapshotMsg,
  type ScoreEntry,
  type SnapshotPlayer,
} from "@rs/shared";
import { createSnapshotBuffer, pushSnapshot, type SnapshotBuffer } from "../net/interpolation";
import { createPrediction, predictInput, reconcile, type Prediction } from "../net/prediction";
import { openGameSocket, sendInput, type GameSocket } from "../net/socket";

export interface SessionEvents {
  onJoined(session: Session): void;
  onRejected(reason: number): void;
  onClosed(session: Session): void;
  onSnapshot(session: Session, msg: SnapshotMsg): void;
}

/** One connection to the match: socket, local prediction, remote snapshot buffer, roster. */
export interface Session {
  socket: GameSocket;
  localId: number | null;
  prediction: Prediction;
  snapshots: SnapshotBuffer;
  names: Map<number, string>;
  /** Everyone's kills and deaths from the latest Scores message. */
  scores: Map<number, ScoreEntry>;
  /** Latest snapshot's tick and players. */
  tick: number;
  players: SnapshotPlayer[];
  self: SnapshotPlayer | null;
  /** Latest snapshot's available armor pickups, bit i = map armor pickup i. */
  armorMask: number;
  /** Latest snapshot's available power-ups, bit i = map power-up i. */
  powerupMask: number;
  rttMs: number;
  rejected: boolean;
  seq: number;
  recentInputs: PlayerInput[];
}

const writer = createWriter(256);

export function startSession(name: string, events: SessionEvents): Session {
  const session: Session = {
    socket: undefined as unknown as GameSocket,
    localId: null,
    prediction: createPrediction(ARENA),
    snapshots: createSnapshotBuffer(),
    names: new Map(),
    scores: new Map(),
    tick: 0,
    players: [],
    self: null,
    armorMask: 0,
    powerupMask: 0,
    rttMs: 0,
    rejected: false,
    seq: 0,
    recentInputs: [],
  };

  const onMessage = (msg: ServerMessage) => {
    switch (msg.type) {
      case MsgType.Welcome:
        session.localId = msg.playerId;
        events.onJoined(session);
        break;
      case MsgType.Reject:
        session.rejected = true;
        events.onRejected(msg.reason);
        break;
      case MsgType.Roster:
        session.names.clear();
        for (const p of msg.players) session.names.set(p.playerId, p.name);
        break;
      case MsgType.Snapshot:
        handleSnapshot(session, msg);
        events.onSnapshot(session, msg);
        break;
      case MsgType.Ping:
        encodePong(writer, msg.pingId);
        session.socket.send(writer);
        break;
      case MsgType.Scores:
        session.scores.clear();
        for (const e of msg.scores) session.scores.set(e.id, e);
        break;
      case MsgType.Shutdown:
        break;
    }
  };

  session.socket = openGameSocket({
    onOpen: () => {
      encodeHello(writer, PROTOCOL_VERSION, name);
      session.socket.send(writer);
    },
    onMessage,
    onClose: () => events.onClosed(session),
  });
  return session;
}

function handleSnapshot(session: Session, msg: SnapshotMsg): void {
  session.rttMs = msg.rttMs;
  session.tick = msg.tick;
  session.players = msg.players;
  session.armorMask = msg.armorMask;
  session.powerupMask = msg.powerupMask;
  pushSnapshot(session.snapshots, performance.now(), msg.tick, msg.players, msg.monsters, msg.drops, msg.grenades);
  const self = msg.players.find((p) => p.id === session.localId) ?? null;
  session.self = self;
  if (self) reconcile(session.prediction, self, msg.ackInputSeq);
}

/** One client tick: predict locally and send to the server. */
export function tickSession(session: Session, makeInput: (seq: number) => PlayerInput): void {
  if (session.localId === null || !session.prediction.initialized) return;
  const input = makeInput(++session.seq);
  predictInput(session.prediction, input);
  sendInput(session.socket, writer, session.recentInputs, input);
}
