import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { MAX_CLIENT_FRAME_BYTES } from "@rs/shared";
import { WebSocketServer } from "ws";
import { startGameLoop, tickP95, type GameLoop } from "./game-loop";
import { createHttpHandler } from "./http";
import { MAX_SOCKETS, originAllowed } from "./limits";
import type { Logger } from "./log";
import { createMatchServer, type Match } from "./match";

const KEEPALIVE_INTERVAL_MS = 15_000;
const MAX_MISSED_PONGS = 2;
const SUMMARY_INTERVAL_MS = 60_000;

export interface ServerOptions {
  port: number;
  clientDist: string;
  log: Logger;
  seed?: number;
  /** Refuse WebSocket upgrades whose `Origin` does not match the host. */
  checkOrigin?: boolean;
  helloTimeoutMs?: number;
}

export interface RunningServer {
  port: number;
  match: Match;
  loop: GameLoop;
  close(): Promise<void>;
}

export async function startServer(options: ServerOptions): Promise<RunningServer> {
  const { log } = options;
  const match = createMatchServer(log, options.seed ?? 0x5eed, options.helloTimeoutMs);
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
    if (match.connections.size >= MAX_SOCKETS) {
      log("warn", "connection_cap", { connections: match.connections.size });
      socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
      return;
    }
    const forwardedHost = req.headers["x-forwarded-host"];
    const hosts = [req.headers.host, Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost];
    if (!originAllowed(req.headers.origin, hosts)) {
      log("warn", "bad_origin", { origin: req.headers.origin, hosts, enforced: options.checkOrigin === true });
      if (options.checkOrigin) {
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
        return;
      }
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

  let lastBytes = 0;
  let lastOverruns = 0;
  const summary = setInterval(() => {
    log("info", "summary", {
      players: match.state.players.length,
      connections: match.connections.size,
      tickP95Ms: Number(tickP95(loop.stats).toFixed(3)),
      tickOverruns: loop.stats.overruns - lastOverruns,
      bytesOutPerSec: Math.round((match.stats.bytesOut - lastBytes) / (SUMMARY_INTERVAL_MS / 1000)),
    });
    lastBytes = match.stats.bytesOut;
    lastOverruns = loop.stats.overruns;
  }, SUMMARY_INTERVAL_MS);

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
        clearInterval(summary);
        match.shutdown();
        wss.close();
        http.close(() => resolve());
        http.closeAllConnections();
      }),
  };
}
