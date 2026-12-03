import {
  createWriter,
  decodeServerMessage,
  encodeHello,
  encodeInput,
  encodePong,
  PROTOCOL_VERSION,
  writtenBytes,
  type PlayerInput,
  type ServerMessage,
} from "@rs/shared";
import { WebSocket } from "ws";

export interface TestClient {
  socket: WebSocket;
  messages: ServerMessage[];
  closed: Promise<number>;
  hello(name: string, version?: number): void;
  input(newestFirst: PlayerInput[]): void;
  pong(pingId: number): void;
  waitFor<T extends ServerMessage>(predicate: (m: ServerMessage) => m is T, timeoutMs?: number): Promise<T>;
  waitFor(predicate: (m: ServerMessage) => boolean, timeoutMs?: number): Promise<ServerMessage>;
  close(): void;
}

export async function connectClient(port: number): Promise<TestClient> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  socket.binaryType = "nodebuffer";
  const writer = createWriter(256);
  const messages: ServerMessage[] = [];
  const listeners = new Set<() => void>();

  socket.on("message", (data: Buffer) => {
    messages.push(decodeServerMessage(new Uint8Array(data)));
    for (const listener of listeners) listener();
  });
  const closed = new Promise<number>((resolve) => socket.on("close", (code) => resolve(code)));
  await new Promise<void>((resolve, reject) => {
    socket.once("open", () => resolve());
    socket.once("error", reject);
  });

  const sendWriter = () => socket.send(writtenBytes(writer).slice());

  return {
    socket,
    messages,
    closed,
    hello(name, version = PROTOCOL_VERSION) {
      encodeHello(writer, version, name);
      sendWriter();
    },
    input(newestFirst) {
      encodeInput(writer, newestFirst);
      sendWriter();
    },
    pong(pingId) {
      encodePong(writer, pingId);
      sendWriter();
    },
    waitFor(predicate: (m: ServerMessage) => boolean, timeoutMs = 3000) {
      return new Promise<ServerMessage>((resolve, reject) => {
        const check = () => {
          const found = messages.find(predicate);
          if (!found) return;
          listeners.delete(check);
          clearTimeout(timer);
          resolve(found);
        };
        const timer = setTimeout(() => {
          listeners.delete(check);
          reject(new Error("timed out waiting for message"));
        }, timeoutMs);
        listeners.add(check);
        check();
      });
    },
    close() {
      socket.close();
    },
  } as TestClient;
}
