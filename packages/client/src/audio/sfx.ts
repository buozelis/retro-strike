import { EventKind, type MatchEvent } from "@rs/shared";

/** Synthesized sound effects (no audio files). Call `unlockAudio` from a user gesture. */
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let rumble: AudioBuffer | null = null;
let master: GainNode | null = null;

export function unlockAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    noise = noiseBuffer(ctx, 0.3);
    rumble = noiseBuffer(ctx, 1);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function noiseBuffer(audio: AudioContext, seconds: number): AudioBuffer {
  const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
  const data = buffer.getChannelData(0);
  // Fixed pattern instead of Math.random keeps each sound identical every time.
  let seed = 12345;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data[i] = (seed / 0x3fffffff - 1) * (1 - i / data.length);
  }
  return buffer;
}

function envelope(gain: GainNode, now: number, peak: number, decay: number): void {
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + decay);
}

function playNoise(volume: number, cutoff: number, decay: number, buffer = noise): void {
  if (!ctx || !buffer || !master) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  envelope(gain, now, volume, decay);
  src.connect(filter).connect(gain).connect(master);
  src.start(now);
  src.stop(now + decay);
}

function playTone(type: OscillatorType, from: number, to: number, volume: number, duration: number, delay = 0): void {
  if (!ctx || !master) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + duration);
  const gain = ctx.createGain();
  envelope(gain, now, volume, duration);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + duration);
}

export const sfx = {
  shot: () => playNoise(0.9, 2400, 0.18),
  remoteShot: () => playNoise(0.3, 1200, 0.15),
  hit: () => playTone("square", 1400, 1800, 0.15, 0.06),
  hurt: () => playTone("sawtooth", 220, 110, 0.3, 0.15),
  death: () => playTone("square", 400, 60, 0.35, 0.6),
  respawn: () => playTone("triangle", 300, 900, 0.3, 0.3),
  empty: () => playTone("square", 900, 800, 0.08, 0.03),
  pickup: () => playTone("square", 900, 1500, 0.15, 0.1),
  buy: () => playTone("triangle", 500, 1000, 0.25, 0.15),
  explosion: () => {
    playNoise(1, 500, 0.9, rumble);
    playTone("sine", 110, 35, 0.5, 0.4);
  },
  headshot: () => {
    playTone("sine", 2640, 2600, 0.35, 0.25);
    playTone("square", 5280, 5200, 0.05, 0.04);
  },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => playTone("square", f, f * 1.01, 0.14, i === 3 ? 0.35 : 0.1, i * 0.09)),
  shutdown: () => {
    playTone("sawtooth", 880, 110, 0.25, 0.45);
    playTone("square", 1320, 1320, 0.1, 0.12, 0.05);
  },
  powerup: () => {
    playTone("triangle", 300, 1500, 0.3, 0.3);
    playTone("square", 600, 2400, 0.08, 0.25, 0.1);
  },
};

/** Sounds for streak, shutdown, headshot and power-up events. */
export function feedbackSfx(events: readonly MatchEvent[], localId: number | null): void {
  for (const e of events) {
    if (e.kind === EventKind.Headshot && e.a === localId) sfx.headshot();
    else if (e.kind === EventKind.Streak) sfx.fanfare();
    else if (e.kind === EventKind.Shutdown) sfx.shutdown();
    else if (e.kind === EventKind.Powerup && e.a === localId) sfx.powerup();
  }
}
