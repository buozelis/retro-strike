import { EventKind, PowerupKind, type MatchEvent } from "@rs/shared";
import { describe, expect, it } from "vitest";
import {
  announce,
  ANNOUNCE_MS,
  BIG_MULTI_KILL,
  BIG_STREAK,
  boostSecondsLeft,
  createFeedback,
  currentAnnouncement,
  currentToast,
  feedbackEvents,
  HEADSHOT_MS,
  MAX_QUEUED,
  POWERUP_DURATION_MS,
  showToast,
  TOAST_MS,
} from "../src/game/feedback";
import { createHud } from "../src/render/hud";
import { DAMAGE_BOOST_TINT, PROTECTED_TINT, remoteTint, tintForPlayer } from "../src/render/player-sprite";
import { DAMAGE_ART, powerupSprite, SPEED_ART } from "../src/render/powerup-sprite";

const names = new Map([[1, "ME"], [2, "BOB"], [3, "ANN"]]);
const ev = (kind: MatchEvent["kind"], a: number, b = 0, value = 0): MatchEvent => ({ kind, a, b, value });

function run(events: MatchEvent[], nowMs = 1000) {
  const fb = createFeedback();
  const hud = createHud();
  feedbackEvents(fb, hud, events, 1, names, nowMs);
  return { fb, hud };
}

describe("announcer", () => {
  it("names other players' streaks and just the title for the local player", () => {
    const { fb, hud } = run([ev(EventKind.Streak, 2, 0, BIG_STREAK)]);
    expect(currentAnnouncement(fb.announcer, 1000)).toEqual({ text: "BOB: UNSTOPPABLE", kind: "streak" });
    expect(hud.feed.map((f) => f.text)).toEqual(["BOB: UNSTOPPABLE"]);
    expect(currentAnnouncement(run([ev(EventKind.Streak, 1, 0, 3)]).fb.announcer, 1000)?.text).toBe("KILLING SPREE");
  });

  it("announces shutdowns with the bounty and pays the local killer", () => {
    const other = run([ev(EventKind.Shutdown, 2, 3, 15)]);
    expect(currentAnnouncement(other.fb.announcer, 1000)).toBeNull();
    expect(other.hud.feed.map((f) => f.text)).toEqual(["BOB shut down ANN +$150"]);
    expect(other.hud.moneyUntil).toBe(0);

    const mine = run([ev(EventKind.Shutdown, 1, 2, 30)]);
    expect(currentAnnouncement(mine.fb.announcer, 1000)).toEqual({ text: "SHUT DOWN! +$300", kind: "shutdown" });
    expect(mine.hud.moneyGain).toBe(300);
    expect(mine.hud.moneyUntil).toBeGreaterThan(1000);
  });

  it("queues announcements so each shows for ANNOUNCE_MS, dropping the oldest beyond MAX_QUEUED", () => {
    const { fb } = run([ev(EventKind.Shutdown, 1, 3, 5), ev(EventKind.Streak, 2, 0, 15)]);
    expect(currentAnnouncement(fb.announcer, 1000)?.kind).toBe("shutdown");
    expect(currentAnnouncement(fb.announcer, 1000 + ANNOUNCE_MS - 1)?.kind).toBe("shutdown");
    expect(currentAnnouncement(fb.announcer, 1000 + ANNOUNCE_MS)?.text).toBe("BOB: GODLIKE");
    expect(currentAnnouncement(fb.announcer, 1000 + ANNOUNCE_MS * 2)).toBeNull();

    for (let i = 0; i < MAX_QUEUED + 3; i++) announce(fb.announcer, { text: `${i}`, kind: "streak" }, 9000);
    expect(fb.announcer.current?.text).toBe("0");
    expect(fb.announcer.queue.map((a) => a.text)).toEqual(["3", "4", "5"]);
  });

  it("keeps others' small streaks in the feed only, so big servers don't spam the centre", () => {
    const { fb, hud } = run([ev(EventKind.Streak, 2, 0, 7), ev(EventKind.Streak, 1, 0, 3)]);
    expect(currentAnnouncement(fb.announcer, 1000)?.text).toBe("KILLING SPREE");
    expect(fb.announcer.queue).toHaveLength(0);
    expect(hud.feed.map((f) => f.text)).toContain("BOB: DOMINATING");
  });

  it("announces the local player's multi-kills and only others' MONSTER KILLs", () => {
    const mine = run([ev(EventKind.MultiKill, 1, 0, 2)]);
    expect(currentAnnouncement(mine.fb.announcer, 1000)).toEqual({ text: "DOUBLE KILL", kind: "multikill" });
    expect(mine.hud.feed.map((f) => f.text)).toEqual(["ME: DOUBLE KILL"]);

    const small = run([ev(EventKind.MultiKill, 2, 0, BIG_MULTI_KILL - 1)]);
    expect(currentAnnouncement(small.fb.announcer, 1000)).toBeNull();
    expect(small.hud.feed.map((f) => f.text)).toEqual(["BOB: ULTRA KILL"]);

    const big = run([ev(EventKind.MultiKill, 2, 0, 8)]);
    expect(currentAnnouncement(big.fb.announcer, 1000)?.text).toBe("BOB: MONSTER KILL");
    expect(currentAnnouncement(run([ev(EventKind.MultiKill, 1, 0, 9)]).fb.announcer, 1000)?.text).toBe("MONSTER KILL");
  });

  it("announces first blood to everyone", () => {
    const mine = run([ev(EventKind.FirstBlood, 1, 2)]);
    expect(currentAnnouncement(mine.fb.announcer, 1000)).toEqual({ text: "FIRST BLOOD", kind: "firstblood" });
    const other = run([ev(EventKind.FirstBlood, 2, 3)]);
    expect(currentAnnouncement(other.fb.announcer, 1000)?.text).toBe("BOB DREW FIRST BLOOD");
    expect(other.hud.feed.map((f) => f.text)).toEqual(["BOB drew first blood on ANN"]);
  });

  it("shows a toast for TOAST_MS", () => {
    const fb = createFeedback();
    expect(currentToast(fb, 0)).toBeNull();
    showToast(fb, "VOICE OFF", 1000);
    expect(currentToast(fb, 1000 + TOAST_MS - 1)).toBe("VOICE OFF");
    expect(currentToast(fb, 1000 + TOAST_MS)).toBeNull();
  });

  it("does not touch the Vinted gift banner", () => {
    const { hud } = run([ev(EventKind.Streak, 2, 0, 3)]);
    expect(hud.banner).toBe("");
  });
});

describe("headshots", () => {
  it("shows the marker only for the local shooter, and a flash for the local victim", () => {
    const shooter = run([ev(EventKind.Headshot, 1, 2)]);
    expect(shooter.fb.headshotUntil).toBe(1000 + HEADSHOT_MS);
    expect(shooter.fb.headshotTakenUntil).toBe(0);
    const victim = run([ev(EventKind.Headshot, 2, 1)]);
    expect(victim.fb.headshotUntil).toBe(0);
    expect(victim.fb.headshotTakenUntil).toBeGreaterThan(1000);
    expect(run([ev(EventKind.Headshot, 2, 3)]).fb.headshotUntil).toBe(0);
  });
});

describe("power-ups", () => {
  it("times the local boost from its pickup event and hides it when the flag drops", () => {
    const { fb, hud } = run([ev(EventKind.Powerup, 1, 0, PowerupKind.Damage)]);
    expect(hud.feed.map((f) => f.text)).toEqual(["ME got DOUBLE DAMAGE"]);
    expect(boostSecondsLeft(fb, PowerupKind.Damage, true, 1000)).toBe(POWERUP_DURATION_MS / 1000);
    expect(boostSecondsLeft(fb, PowerupKind.Damage, true, 1000 + 2500)).toBe(POWERUP_DURATION_MS / 1000 - 2);
    expect(boostSecondsLeft(fb, PowerupKind.Damage, true, 1000 + POWERUP_DURATION_MS + 50)).toBe(1);
    expect(boostSecondsLeft(fb, PowerupKind.Damage, false, 1000 + POWERUP_DURATION_MS + 100)).toBeNull();
    expect(boostSecondsLeft(fb, PowerupKind.Speed, false, 1000)).toBeNull();
  });

  it("restarts the timer on a second pickup and ignores other players' pickups", () => {
    const fb = createFeedback();
    const hud = createHud();
    feedbackEvents(fb, hud, [ev(EventKind.Powerup, 1, 1, PowerupKind.Speed)], 1, names, 0);
    feedbackEvents(fb, hud, [ev(EventKind.Powerup, 2, 0, PowerupKind.Speed)], 1, names, 4000);
    expect(boostSecondsLeft(fb, PowerupKind.Speed, true, 4000)).toBe(POWERUP_DURATION_MS / 1000 - 4);
    feedbackEvents(fb, hud, [ev(EventKind.Powerup, 1, 1, PowerupKind.Speed)], 1, names, 5000);
    expect(boostSecondsLeft(fb, PowerupKind.Speed, true, 5000)).toBe(POWERUP_DURATION_MS / 1000);
    expect(hud.feed.map((f) => f.text)).toEqual(["ME got SPEED", "BOB got SPEED", "ME got SPEED"]);
  });

  it("sprites are rectangular and pulse between two frames", () => {
    for (const art of [DAMAGE_ART, SPEED_ART]) for (const row of art) expect(row.length).toBe(art[0]!.length);
    const a = powerupSprite(PowerupKind.Speed, 0);
    expect(a.data.length).toBe(a.width * a.height);
    expect(powerupSprite(PowerupKind.Speed, 300)).not.toBe(a);
    expect(powerupSprite(PowerupKind.Damage, 0)).not.toBe(a);
  });
});

describe("remote player tints", () => {
  const base = tintForPlayer(2);
  const flags = (p: boolean, d: boolean) => ({ protected: p, damageBoost: d });

  it("flickers protected players between hidden and a ghost tint", () => {
    expect(remoteTint(base, flags(true, false), 50)).toBeNull();
    expect(remoteTint(base, flags(true, true), 150)).toBe(PROTECTED_TINT);
  });

  it("pulses red with DOUBLE DAMAGE and is normal otherwise", () => {
    expect(remoteTint(base, flags(false, true), 0)).toBe(DAMAGE_BOOST_TINT);
    expect(remoteTint(base, flags(false, true), 300)).toBe(base);
    expect(remoteTint(base, flags(false, false), 0)).toBe(base);
  });
});
