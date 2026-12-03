/** Abuse limits from contracts/protocol.md "Server-side limits". Time is passed in for testing. */

export const MAX_MESSAGES_PER_SECOND = 60;
export const FLOOD_MESSAGES_PER_SECOND = 180;
/** Consecutive seconds above the flood rate before the client is rejected. */
export const FLOOD_SECONDS = 2;
export const MALFORMED_MAX = 10;
export const MALFORMED_WINDOW_MS = 10_000;
/** 64 players plus 16 sockets of headroom (joining, reconnecting). */
export const MAX_SOCKETS = 80;

export type RateVerdict = "accept" | "drop" | "kick";

export interface ClientLimits {
  windowStartMs: number;
  windowCount: number;
  floodSeconds: number;
  malformedAt: number[];
}

export function createClientLimits(nowMs: number): ClientLimits {
  return { windowStartMs: nowMs, windowCount: 0, floodSeconds: 0, malformedAt: [] };
}

/** Counts one incoming message in a 1-second window. */
export function checkRate(limits: ClientLimits, nowMs: number): RateVerdict {
  const elapsed = nowMs - limits.windowStartMs;
  if (elapsed >= 1000) {
    const flooded = limits.windowCount > FLOOD_MESSAGES_PER_SECOND && elapsed < 2000;
    limits.floodSeconds = flooded ? limits.floodSeconds + 1 : 0;
    limits.windowStartMs = elapsed < 2000 ? limits.windowStartMs + 1000 : nowMs;
    limits.windowCount = 0;
  }
  limits.windowCount++;
  if (limits.windowCount > FLOOD_MESSAGES_PER_SECOND && limits.floodSeconds + 1 >= FLOOD_SECONDS) return "kick";
  return limits.windowCount > MAX_MESSAGES_PER_SECOND ? "drop" : "accept";
}

/** Records a malformed message. Returns true when the client should be disconnected. */
export function recordMalformed(limits: ClientLimits, nowMs: number): boolean {
  const recent = limits.malformedAt.filter((t) => nowMs - t < MALFORMED_WINDOW_MS);
  recent.push(nowMs);
  limits.malformedAt = recent;
  return recent.length >= MALFORMED_MAX;
}

/**
 * Browsers always send `Origin` on WebSocket upgrades; it must match the page's host so other
 * sites cannot open sockets on a visitor's behalf. Non-browser clients (bots) send none.
 * Behind a proxy the public host may arrive as `X-Forwarded-Host`.
 */
export function originAllowed(origin: string | undefined, hosts: readonly (string | undefined)[]): boolean {
  if (origin === undefined) return true;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  return hosts.some((h) => h !== undefined && h.split(",")[0]?.trim() === originHost);
}
