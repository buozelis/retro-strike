/** Synthesized sound effects (no audio files). Call `unlockAudio` from a user gesture. */
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let master: GainNode | null = null;

export function unlockAudio(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    // Fixed pattern instead of Math.random keeps the shot sound identical every time.
    let seed = 12345;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x3fffffff - 1) * (1 - i / data.length);
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function envelope(gain: GainNode, now: number, peak: number, decay: number): void {
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + decay);
}

function playNoise(volume: number, cutoff: number, decay: number): void {
  if (!ctx || !noise || !master) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  envelope(gain, now, volume, decay);
  src.connect(filter).connect(gain).connect(master);
  src.start(now);
  src.stop(now + decay);
}

function playTone(type: OscillatorType, from: number, to: number, volume: number, duration: number): void {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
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
};
