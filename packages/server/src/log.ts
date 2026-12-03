export type LogLevel = "info" | "warn" | "error";

export type Logger = (level: LogLevel, event: string, fields?: Record<string, unknown>) => void;

const LEVELS: Record<LogLevel, number> = { info: 0, warn: 1, error: 2 };
const minLevel = LEVELS[(process.env.LOG_LEVEL as LogLevel | undefined) ?? "info"] ?? 0;

/** One JSON object per line on stdout. `LOG_LEVEL` (info|warn|error) filters lower levels. */
export const log: Logger = (level, event, fields = {}) => {
  if (LEVELS[level] < minLevel) return;
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields }) + "\n");
};

export const silentLogger: Logger = () => {};
