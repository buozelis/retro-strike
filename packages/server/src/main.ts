import path from "node:path";
import { fileURLToPath } from "node:url";
import { log } from "./log";
import { startServer } from "./server";

const SHUTDOWN_TIMEOUT_MS = 5000;

const here = path.dirname(fileURLToPath(import.meta.url));
const server = await startServer({
  port: Number(process.env.PORT ?? 3000),
  clientDist: process.env.CLIENT_DIST ?? path.resolve(here, "../../client/dist"),
  log,
  checkOrigin: process.env.NODE_ENV === "production",
});

let stopping = false;
function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  log("info", "shutdown", { signal });
  setTimeout(() => process.exit(0), SHUTDOWN_TIMEOUT_MS).unref();
  server.close().then(() => process.exit(0));
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
