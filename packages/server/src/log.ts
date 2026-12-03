export type LogLevel = "info" | "warn" | "error";

export type Logger = (level: LogLevel, event: string, fields?: Record<string, unknown>) => void;

/** One JSON object per line on stdout. */
export const log: Logger = (level, event, fields = {}) => {
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields }) + "\n");
};

export const silentLogger: Logger = () => {};
