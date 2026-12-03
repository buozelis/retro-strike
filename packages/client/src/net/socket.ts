import { decodeServerMessage, writtenBytes, type ServerMessage, type Writer } from "@rs/shared";

export interface SocketHandlers {
  onOpen(): void;
  onMessage(msg: ServerMessage): void;
  onClose(code: number): void;
}

export interface GameSocket {
  send(w: Writer): void;
  close(): void;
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
