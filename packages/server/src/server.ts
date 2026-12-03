import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { MAX_CLIENT_FRAME_BYTES } from "@rs/shared";
import { WebSocketServer } from "ws";
import { startGameLoop, type GameLoop } from "./game-loop";
import { createHttpHandler } from "./http";
import type { Logger } from "./log";
import { createMatchServer, type Match } from "./match";

const KEEPALIVE_INTERVAL_MS = 15_000;
const MAX_MISSED_PONGS = 2;

export interface ServerOptions {
  port: number;
  clientDist: string;
  log: Logger;
  seed?: number;
}

export interface RunningServer {
  port: number;
  match: Match;
  loop: GameLoop;
  close(): Promise<void>;
}

export async function startServer(options: ServerOptions): Promise<RunningServer> {
  const { log } = options;
  const match = createMatchServer(log, options.seed ?? 0x5eed);
  const handler = createHttpHandler({ clientDist: options.clientDist, playerCount: () => match.state.players.length });
  const http = createServer((req, res) => {
    handler(req, res).catch((err: unknown) => {
      log("error", "http_error", { message: String(err) });
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_CLIENT_FRAME_BYTES });

  http.on("upgrade", (req, socket, head) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== "/ws") {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      const conn = match.connect(ws);
      ws.on("message", (data, isBinary) => {
        if (isBinary && data instanceof Buffer) match.receive(conn, data);
      });
      ws.on("pong", () => {
        conn.missedPongs = 0;
      });
      ws.on("close", () => match.disconnect(conn));
      ws.on("error", (err) => log("warn", "socket_error", { message: err.message }));
    });
  });

  const keepalive = setInterval(() => {
    for (const conn of match.connections) {
      if (conn.missedPongs >= MAX_MISSED_PONGS) {
        conn.socket.terminate();
        continue;
      }
      conn.missedPongs++;
      conn.socket.ping();
    }
  }, KEEPALIVE_INTERVAL_MS);

  const loop = startGameLoop(() => match.tick());

  await new Promise<void>((resolve) => http.listen(options.port, resolve));
  const port = (http.address() as AddressInfo).port;
  log("info", "listening", { port });

  return {
    port,
    match,
    loop,
    close: () =>
      new Promise<void>((resolve) => {
        loop.stop();
        clearInterval(keepalive);
        match.shutdown();
        wss.close();
        http.close(() => resolve());
        http.closeAllConnections();
      }),
  };
}
