import { readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { PROTOCOL_VERSION } from "@rs/shared";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

export interface HttpOptions {
  clientDist: string;
  playerCount: () => number;
}

export function createHttpHandler(options: HttpOptions) {
  const root = path.resolve(options.clientDist);

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (url.pathname === "/healthz") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ status: "ok", players: options.playerCount(), version: PROTOCOL_VERSION }));
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }

    let relative: string;
    try {
      relative = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const filePath = path.resolve(root, "." + relative);
    if (!filePath.startsWith(root + path.sep)) {
      res.writeHead(404).end();
      return;
    }

    try {
      const body = await readFile(filePath);
      const isIndex = filePath.endsWith("index.html");
      res.writeHead(200, {
        "Content-Type": CONTENT_TYPES[path.extname(filePath)] ?? "application/octet-stream",
        "Cache-Control": isIndex ? "no-cache" : relative.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  };
}
