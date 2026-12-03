import { nextUint32 } from "@rs/shared";

export interface LinkOptions {
  /** One-way base delay. */
  delayMs: number;
  /** Uniform ± jitter on top of the delay. */
  jitterMs: number;
  /** Probability that a message is held back by `spikeMs` (how TCP loss looks to the app). */
  spikeChance: number;
  spikeMs: number;
  seed: number;
}

/** Target conditions from the constitution: 100 ms RTT, ±20 ms jitter, +200 ms on 1%. */
export const CONSTITUTION_LINK: Omit<LinkOptions, "seed"> = {
  delayMs: 50,
  jitterMs: 10,
  spikeChance: 0.01,
  spikeMs: 200,
};

export type Link = (deliver: () => void) => void;

/**
 * One direction of an emulated connection. Like TCP, delivery order is preserved, so a
 * delayed message also holds back everything behind it (head-of-line blocking).
 */
export function createLink(options: LinkOptions): Link {
  const rng = { rngState: options.seed };
  const random = () => nextUint32(rng) / 0x100000000;
  let lastDeliveryAt = 0;

  return (deliver) => {
    const now = performance.now();
    let delay = options.delayMs + (random() * 2 - 1) * options.jitterMs;
    if (random() < options.spikeChance) delay += options.spikeMs;
    const at = Math.max(lastDeliveryAt, now + delay);
    lastDeliveryAt = at;
    setTimeout(deliver, at - now);
  };
}
