import { EventKind, multiKillName, STREAK_NAMES, type MatchEvent } from "@rs/shared";

/**
 * Deep announcer voice via the browser's Web Speech API (no audio files). Every entry point is a
 * no-op where `speechSynthesis` is missing, and never throws.
 */
export interface VoiceLine {
  text: string;
  /** Higher interrupts lower; HEADSHOT is the lowest. */
  priority: number;
}

export const HEADSHOT_PRIORITY = 1;
const SHUTDOWN_PRIORITY = 2;
const FIRST_BLOOD_PRIORITY = 7;
const MONSTER_KILL_PRIORITY = 9;
const STREAK_PRIORITY: Readonly<Record<number, number>> = { 3: 5, 5: 6, 7: 7, 10: 8, 15: 10 };
/** Others' achievements are only spoken for these (big servers would never stop talking). */
const MONSTER_KILL = 6;
const GODLIKE = 15;
/** The same line again within this window is dropped. */
export const REPEAT_MS = 1000;

const multiKillPriority = (count: number) => (count >= MONSTER_KILL ? MONSTER_KILL_PRIORITY : count + 1);

/** The single best line to speak for one snapshot's events, or null when nothing qualifies. */
export function voiceLineFor(events: readonly MatchEvent[], localId: number | null): VoiceLine | null {
  let best: VoiceLine | null = null;
  const offer = (text: string, priority: number) => {
    if (!best || priority > best.priority) best = { text, priority };
  };
  for (const e of events) {
    const mine = localId !== null && e.a === localId;
    if (e.kind === EventKind.Headshot && mine) offer("HEADSHOT", HEADSHOT_PRIORITY);
    else if (e.kind === EventKind.Shutdown && (mine || (localId !== null && e.b === localId))) offer("SHUT DOWN", SHUTDOWN_PRIORITY);
    else if (e.kind === EventKind.FirstBlood) offer("FIRST BLOOD", FIRST_BLOOD_PRIORITY);
    else if (e.kind === EventKind.MultiKill && e.value >= 2 && (mine || e.value >= MONSTER_KILL)) {
      offer(multiKillName(e.value), multiKillPriority(e.value));
    } else if (e.kind === EventKind.Streak && (mine || e.value === GODLIKE)) {
      const name = STREAK_NAMES[e.value];
      const priority = STREAK_PRIORITY[e.value];
      if (name && priority !== undefined) offer(name, priority);
    }
  }
  return best;
}

export interface VoiceState {
  /** Line being spoken, if the engine is still speaking. */
  current: VoiceLine | null;
  lastText: string;
  lastAtMs: number;
}

export type VoiceDecision = "speak" | "interrupt" | "drop";

/** Lines never queue: a higher-priority line cuts off the current one, anything else is dropped. */
export function decideVoice(state: VoiceState, line: VoiceLine, speaking: boolean, nowMs: number): VoiceDecision {
  if (line.text === state.lastText && nowMs - state.lastAtMs < REPEAT_MS) return "drop";
  if (!speaking) return "speak";
  if (!state.current) return "interrupt";
  return line.priority > state.current.priority ? "interrupt" : "drop";
}

const PREFERRED_VOICES = ["Daniel", "Alex", "Fred", "Google UK English Male"];

/** A deep-sounding English voice if one is installed, else any English voice, else null. */
export function pickVoice<V extends { name: string; lang: string }>(voices: readonly V[]): V | null {
  for (const preferred of PREFERRED_VOICES) {
    const match = voices.find((v) => v.name.includes(preferred));
    if (match) return match;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? null;
}

const STORAGE_KEY = "retro-strike.voice";

type Store = Pick<Storage, "getItem" | "setItem">;

export function loadVoiceEnabled(store: Store | null): boolean {
  try {
    return store?.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function saveVoiceEnabled(store: Store | null, enabled: boolean): void {
  try {
    store?.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this page only.
  }
}

const PITCH = 0.4;
const RATE = 0.9;

const synth = (): SpeechSynthesis | null => (typeof speechSynthesis === "undefined" ? null : speechSynthesis);
const storage = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

const state: VoiceState = { current: null, lastText: "", lastAtMs: -Infinity };
let enabled = loadVoiceEnabled(storage());
let voice: SpeechSynthesisVoice | null = null;
/** Held so the engine's end callback is not lost to garbage collection mid-line. */
let utterance: SpeechSynthesisUtterance | null = null;

/** Picks the announcer voice now and again whenever the browser finishes loading voices. */
export function initVoice(): void {
  const s = synth();
  if (!s) return;
  try {
    const choose = () => (voice = pickVoice(s.getVoices()));
    choose();
    s.addEventListener("voiceschanged", choose);
  } catch {
    voice = null;
  }
}

export function voiceEnabled(): boolean {
  return enabled;
}

/** Flips and persists the mute choice; returns the new state. Muting cuts off the current line. */
export function toggleVoice(): boolean {
  enabled = !enabled;
  saveVoiceEnabled(storage(), enabled);
  if (!enabled) {
    try {
      synth()?.cancel();
    } catch {
      // Ignored: nothing more to stop.
    }
    state.current = null;
  }
  return enabled;
}

/** Speaks `line` unless muted, unavailable or dropped by `decideVoice`; returns whether it spoke. */
export function speakLine(line: VoiceLine, nowMs: number): boolean {
  const s = synth();
  if (!enabled || !s || typeof SpeechSynthesisUtterance === "undefined") return false;
  try {
    const decision = decideVoice(state, line, s.speaking || s.pending, nowMs);
    if (decision === "drop") return false;
    if (decision === "interrupt") s.cancel();
    const u = new SpeechSynthesisUtterance(line.text.toLowerCase());
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    u.pitch = PITCH;
    u.rate = RATE;
    u.volume = 1;
    u.onend = u.onerror = () => {
      if (utterance === u) {
        utterance = null;
        state.current = null;
      }
    };
    utterance = u;
    state.current = line;
    state.lastText = line.text;
    state.lastAtMs = nowMs;
    s.speak(u);
    return true;
  } catch {
    return false;
  }
}
