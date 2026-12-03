import {
  decodeServerMessage,
  encodeInput,
  MAX_INPUTS_PER_MESSAGE,
  writtenBytes,
  type PlayerInput,
  type ServerMessage,
  type Writer,
} from "@rs/shared";

export interface SocketHandlers {
  onOpen(): void;
  onMessage(msg: ServerMessage): void;
  onClose(code: number): void;
}

export interface GameSocket {
  send(w: Writer): void;
  close(): void;
}

const BACKOFF_START_MS = 500;
const BACKOFF_MAX_MS = 8000;

/** Reconnect delay for the given attempt (0-based): 0.5 s, 1 s, 2 s, 4 s, then 8 s. */
export function reconnectDelayMs(attempt: number): number {
  return Math.min(BACKOFF_MAX_MS, BACKOFF_START_MS * 2 ** attempt);
}

/** Same host and port as the page; `wss:` when the page is served over HTTPS. */
export function gameSocketUrl(location: Location = window.location): string {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${location.host}/ws`;
}

export function openGameSocket(handlers: SocketHandlers): GameSocket {
  const ws = new WebSocket(gameSocketUrl());
  ws.binaryType = "arraybuffer";
  ws.onopen = () => handlers.onOpen();
  ws.onclose = (event) => handlers.onClose(event.code);
  ws.onmessage = (event) => {
    if (!(event.data instanceof ArrayBuffer)) return;
    let msg: ServerMessage;
    try {
      msg = decodeServerMessage(new Uint8Array(event.data));
    } catch (err) {
      console.warn("bad server message", err);
      return;
    }
    handlers.onMessage(msg);
  };

  return {
    send(w) {
      if (ws.readyState === WebSocket.OPEN) ws.send(writtenBytes(w));
    },
    close() {
      ws.close();
    },
  };
}

/**
 * Sends `input` together with the previous inputs (newest first, up to 3) so a lost or late
 * packet is covered by the next one. `recent` is kept by the caller and updated in place.
 */
export function sendInput(socket: GameSocket, w: Writer, recent: PlayerInput[], input: PlayerInput): void {
  recent.unshift(input);
  if (recent.length > MAX_INPUTS_PER_MESSAGE) recent.length = MAX_INPUTS_PER_MESSAGE;
  encodeInput(w, recent);
  socket.send(w);
}
