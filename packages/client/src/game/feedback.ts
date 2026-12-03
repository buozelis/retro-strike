import {
  EventKind,
  isMonsterId,
  multiKillName,
  POWERUP_DURATION_TICKS,
  PowerupKind,
  STREAK_NAMES,
  TICK_MS,
  type MatchEvent,
} from "@rs/shared";
import { gainMoney, pushFeed, type Hud } from "../render/hud";

/** Others' streaks below this (UNSTOPPABLE) go to the kill feed only, so big servers don't spam the centre. */
export const BIG_STREAK = 10;
/** Likewise for others' multi-kills: only MONSTER KILL is announced centrally. */
export const BIG_MULTI_KILL = 6;

export const ANNOUNCE_MS = 2000;
/** Pending announcements beyond this drop the oldest, so the announcer never lags far behind. */
export const MAX_QUEUED = 3;
export const HEADSHOT_MS = 400;
export const HEADSHOT_TAKEN_MS = 200;
export const POWERUP_DURATION_MS = POWERUP_DURATION_TICKS * TICK_MS;
export const TOAST_MS = 1500;

export interface Announcement {
  text: string;
  kind: "streak" | "multikill" | "firstblood" | "shutdown";
}

export interface Announcer {
  queue: Announcement[];
  current: Announcement | null;
  untilMs: number;
}

/** Client-only reactions to streak, headshot and power-up events. */
export interface Feedback {
  announcer: Announcer;
  /** Local player landed a headshot. */
  headshotUntil: number;
  /** Local player took a headshot. */
  headshotTakenUntil: number;
  /** Local time each power-up kind (index = PowerupKind) was picked up by the local player. */
  boostStartMs: (number | null)[];
  /** Short status line such as VOICE OFF, shown until `toastUntil`. */
  toast: string;
  toastUntil: number;
}

export function createFeedback(): Feedback {
  return {
    announcer: { queue: [], current: null, untilMs: 0 },
    headshotUntil: 0,
    headshotTakenUntil: 0,
    boostStartMs: [null, null],
    toast: "",
    toastUntil: 0,
  };
}

export function showToast(fb: Feedback, text: string, nowMs: number): void {
  fb.toast = text;
  fb.toastUntil = nowMs + TOAST_MS;
}

export function currentToast(fb: Feedback, nowMs: number): string | null {
  return nowMs < fb.toastUntil ? fb.toast : null;
}

function advance(a: Announcer, nowMs: number): void {
  if (a.current && nowMs < a.untilMs) return;
  a.current = a.queue.shift() ?? null;
  a.untilMs = a.current ? nowMs + ANNOUNCE_MS : 0;
}

export function announce(a: Announcer, item: Announcement, nowMs: number): void {
  a.queue.push(item);
  if (a.queue.length > MAX_QUEUED) a.queue.shift();
  advance(a, nowMs);
}

/** Announcement to show at `nowMs`; each one shows for ANNOUNCE_MS, then the next queued one. */
export function currentAnnouncement(a: Announcer, nowMs: number): Announcement | null {
  advance(a, nowMs);
  return a.current;
}

export function streakName(length: number): string {
  return STREAK_NAMES[length] ?? `${length} KILL STREAK`;
}

export function powerupName(kind: number): string {
  return kind === PowerupKind.Damage ? "DOUBLE DAMAGE" : "SPEED";
}

/** Updates feedback state (and the HUD's kill feed and money popup) from one snapshot's events. */
export function feedbackEvents(
  fb: Feedback,
  hud: Hud,
  events: readonly MatchEvent[],
  localId: number | null,
  names: ReadonlyMap<number, string>,
  nowMs: number,
): void {
  const name = (id: number) => (isMonsterId(id) ? "MONSTER" : (names.get(id) ?? `#${id}`));
  for (const e of events) {
    if (e.kind === EventKind.Headshot) {
      if (e.a === localId) fb.headshotUntil = nowMs + HEADSHOT_MS;
      if (e.b === localId) fb.headshotTakenUntil = nowMs + HEADSHOT_TAKEN_MS;
    } else if (e.kind === EventKind.Streak) {
      const title = streakName(e.value);
      if (e.a === localId || e.value >= BIG_STREAK) {
        announce(fb.announcer, { text: e.a === localId ? title : `${name(e.a)}: ${title}`, kind: "streak" }, nowMs);
      }
      pushFeed(hud, `${name(e.a)}: ${title}`, nowMs);
    } else if (e.kind === EventKind.MultiKill && e.value >= 2) {
      const title = multiKillName(e.value);
      if (e.a === localId || e.value >= BIG_MULTI_KILL) {
        announce(fb.announcer, { text: e.a === localId ? title : `${name(e.a)}: ${title}`, kind: "multikill" }, nowMs);
      }
      pushFeed(hud, `${name(e.a)}: ${title}`, nowMs);
    } else if (e.kind === EventKind.FirstBlood) {
      const text = e.a === localId ? "FIRST BLOOD" : `${name(e.a)} DREW FIRST BLOOD`;
      announce(fb.announcer, { text, kind: "firstblood" }, nowMs);
      pushFeed(hud, `${name(e.a)} drew first blood on ${name(e.b)}`, nowMs);
    } else if (e.kind === EventKind.Shutdown) {
      const bounty = e.value * 10;
      const text = e.a === localId ? `SHUT DOWN! +$${bounty}` : `${name(e.a)} SHUT DOWN ${name(e.b)} +$${bounty}`;
      if (e.a === localId || e.b === localId) announce(fb.announcer, { text, kind: "shutdown" }, nowMs);
      pushFeed(hud, `${name(e.a)} shut down ${name(e.b)} +$${bounty}`, nowMs);
      if (e.a === localId) gainMoney(hud, bounty, nowMs);
    } else if (e.kind === EventKind.Powerup) {
      if (e.a === localId) fb.boostStartMs[e.value] = nowMs;
      pushFeed(hud, `${name(e.a)} got ${powerupName(e.value)}`, nowMs);
    }
  }
}

/**
 * Whole seconds left on the local player's boost of `kind`, or null when the snapshot says it is
 * not active. A boost seen without its pickup event is timed from when it was first seen.
 */
export function boostSecondsLeft(fb: Feedback, kind: number, active: boolean, nowMs: number): number | null {
  if (!active) {
    fb.boostStartMs[kind] = null;
    return null;
  }
  const start = fb.boostStartMs[kind] ?? (fb.boostStartMs[kind] = nowMs);
  return Math.max(1, Math.ceil((start + POWERUP_DURATION_MS - nowMs) / 1000));
}
