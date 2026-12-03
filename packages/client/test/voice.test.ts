import { EventKind, type MatchEvent } from "@rs/shared";
import { describe, expect, it } from "vitest";
import {
  decideVoice,
  HEADSHOT_PRIORITY,
  initVoice,
  loadVoiceEnabled,
  pickVoice,
  REPEAT_MS,
  saveVoiceEnabled,
  speakLine,
  toggleVoice,
  voiceLineFor,
  type VoiceState,
} from "../src/audio/voice";

const ev = (kind: MatchEvent["kind"], a: number, b = 0, value = 0): MatchEvent => ({ kind, a, b, value });
const text = (events: MatchEvent[]) => voiceLineFor(events, 1)?.text ?? null;

describe("voiceLineFor", () => {
  it("returns null when nothing qualifies", () => {
    expect(voiceLineFor([], 1)).toBeNull();
    expect(text([ev(EventKind.Kill, 1, 2), ev(EventKind.Shot, 1)])).toBeNull();
    expect(voiceLineFor([ev(EventKind.MultiKill, 1, 0, 2)], null)).toBeNull();
  });

  it("speaks the local player's multi-kills, streaks, headshots and shutdowns", () => {
    expect(text([ev(EventKind.MultiKill, 1, 0, 3)])).toBe("MULTI KILL");
    expect(text([ev(EventKind.Streak, 1, 0, 5)])).toBe("RAMPAGE");
    expect(text([ev(EventKind.Headshot, 1, 2)])).toBe("HEADSHOT");
    expect(text([ev(EventKind.Shutdown, 1, 2, 10)])).toBe("SHUT DOWN");
    expect(text([ev(EventKind.Shutdown, 2, 1, 10)])).toBe("SHUT DOWN");
  });

  it("speaks others only for MONSTER KILL, GODLIKE and FIRST BLOOD", () => {
    expect(text([ev(EventKind.MultiKill, 2, 0, 5)])).toBeNull();
    expect(text([ev(EventKind.MultiKill, 2, 0, 7)])).toBe("MONSTER KILL");
    expect(text([ev(EventKind.Streak, 2, 0, 10)])).toBeNull();
    expect(text([ev(EventKind.Streak, 2, 0, 15)])).toBe("GODLIKE");
    expect(text([ev(EventKind.FirstBlood, 2, 3)])).toBe("FIRST BLOOD");
    expect(text([ev(EventKind.Headshot, 2, 1)])).toBeNull();
    expect(text([ev(EventKind.Shutdown, 2, 3, 10)])).toBeNull();
  });

  it("picks the highest-priority line, with HEADSHOT the lowest", () => {
    expect(text([ev(EventKind.Headshot, 1, 2), ev(EventKind.Shutdown, 1, 2, 5)])).toBe("SHUT DOWN");
    expect(text([ev(EventKind.Headshot, 1, 2), ev(EventKind.MultiKill, 1, 0, 2)])).toBe("DOUBLE KILL");
    expect(text([ev(EventKind.MultiKill, 1, 0, 3), ev(EventKind.Streak, 1, 0, 3), ev(EventKind.Headshot, 1, 2)])).toBe("KILLING SPREE");
    expect(text([ev(EventKind.FirstBlood, 1, 2), ev(EventKind.Headshot, 1, 2)])).toBe("FIRST BLOOD");
    expect(text([ev(EventKind.Streak, 1, 0, 15), ev(EventKind.MultiKill, 2, 0, 6)])).toBe("GODLIKE");
    expect(voiceLineFor([ev(EventKind.Headshot, 1, 2)], 1)?.priority).toBe(HEADSHOT_PRIORITY);
  });
});

describe("decideVoice", () => {
  const idle = (): VoiceState => ({ current: null, lastText: "", lastAtMs: -Infinity });
  const hs = { text: "HEADSHOT", priority: HEADSHOT_PRIORITY };
  const godlike = { text: "GODLIKE", priority: 10 };

  it("speaks when idle and drops repeats within REPEAT_MS", () => {
    expect(decideVoice(idle(), hs, false, 0)).toBe("speak");
    const s = { current: null, lastText: "HEADSHOT", lastAtMs: 1000 };
    expect(decideVoice(s, hs, false, 1000 + REPEAT_MS - 1)).toBe("drop");
    expect(decideVoice(s, hs, false, 1000 + REPEAT_MS)).toBe("speak");
  });

  it("never queues: higher priority interrupts, lower or equal is dropped", () => {
    const speakingHs = { current: hs, lastText: "HEADSHOT", lastAtMs: 0 };
    expect(decideVoice(speakingHs, godlike, true, 100)).toBe("interrupt");
    const speakingGodlike = { current: godlike, lastText: "GODLIKE", lastAtMs: 0 };
    expect(decideVoice(speakingGodlike, hs, true, 5000)).toBe("drop");
    expect(decideVoice(speakingGodlike, { text: "MONSTER KILL", priority: 10 }, true, 5000)).toBe("drop");
    expect(decideVoice(idle(), hs, true, 0)).toBe("interrupt");
  });
});

describe("voice setup", () => {
  it("prefers deep English voices, then any English voice", () => {
    const v = (name: string, lang: string) => ({ name, lang });
    expect(pickVoice([v("Samantha", "en-US"), v("Daniel", "en-GB")])?.name).toBe("Daniel");
    expect(pickVoice([v("Google UK English Male", "en-GB"), v("Fred", "en-US")])?.name).toBe("Fred");
    expect(pickVoice([v("Thomas", "fr-FR"), v("Karen", "en-AU")])?.name).toBe("Karen");
    expect(pickVoice([v("Thomas", "fr-FR")])).toBeNull();
  });

  it("persists the mute choice, defaulting to on", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, val: string) => void data.set(k, val) };
    expect(loadVoiceEnabled(store)).toBe(true);
    saveVoiceEnabled(store, false);
    expect(loadVoiceEnabled(store)).toBe(false);
    saveVoiceEnabled(store, true);
    expect(loadVoiceEnabled(store)).toBe(true);
    expect(loadVoiceEnabled(null)).toBe(true);
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(loadVoiceEnabled(broken)).toBe(true);
    expect(() => saveVoiceEnabled(broken, false)).not.toThrow();
  });

  it("is a silent no-op without speechSynthesis", () => {
    expect(() => initVoice()).not.toThrow();
    expect(speakLine({ text: "GODLIKE", priority: 10 }, 0)).toBe(false);
    expect(toggleVoice()).toBe(false);
    expect(toggleVoice()).toBe(true);
  });
});
