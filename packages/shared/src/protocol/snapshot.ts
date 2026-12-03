import type { ArmorPickup, Drop, GrenadeState, MatchEvent, MonsterState, PlayerState, Powerup } from "../sim/state";
import { MsgType } from "./messages";
import { resetWriter, writeF32, writeU16, writeU32, writeU8, type Writer } from "./writer";

/** Map coordinate as tiles × 256 in a u16. */
function toFixed(v: number): number {
  return Math.max(0, Math.min(0xffff, Math.round(v * 256)));
}

/** Bit i set when pickup i is available at `tick`. */
function availableMask(pickups: readonly { availableAtTick: number }[], tick: number): number {
  let mask = 0;
  pickups.forEach((p, i) => {
    if (tick >= p.availableAtTick) mask |= 1 << i;
  });
  return mask;
}

export function encodeSnapshot(
  w: Writer,
  tick: number,
  ackInputSeq: number,
  rttMs: number,
  players: readonly PlayerState[],
  monsters: readonly MonsterState[],
  drops: readonly Drop[],
  armorPickups: readonly ArmorPickup[],
  powerups: readonly Powerup[],
  grenades: readonly GrenadeState[],
  events: readonly MatchEvent[],
): void {
  resetWriter(w);
  writeU8(w, MsgType.Snapshot);
  writeU32(w, tick);
  writeU32(w, ackInputSeq);
  writeU16(w, Math.min(0xffff, Math.max(0, Math.round(rttMs))));
  writeU8(w, players.length);
  for (const p of players) {
    writeU16(w, p.id);
    writeF32(w, p.x);
    writeF32(w, p.y);
    writeF32(w, p.yaw);
    writeU8(w, p.health);
    writeU8(
      w,
      (p.life === "alive" ? 1 : 0) |
        (p.reloadDoneTick !== null ? 2 : 0) |
        (tick < p.protectedUntilTick ? 4 : 0) |
        (tick < p.damageBoostUntilTick ? 8 : 0) |
        (tick < p.speedBoostUntilTick ? 16 : 0),
    );
    writeU8(w, p.ammo);
    writeU16(w, Math.min(0xffff, p.kills));
    writeU16(w, Math.min(0xffff, p.deaths));
    writeU16(w, p.money);
    writeU8(w, p.weapon);
    writeU8(w, p.armor);
    writeU8(w, p.grenades);
    writeU8(w, Math.min(0xff, p.streak));
  }
  writeU8(w, monsters.length);
  for (const m of monsters) {
    writeU16(w, m.id);
    writeU8(w, m.kind);
    writeU16(w, toFixed(m.x));
    writeU16(w, toFixed(m.y));
    writeU8(w, m.health);
  }
  writeU8(w, drops.length);
  for (const d of drops) {
    writeU16(w, d.id);
    writeU8(w, d.kind);
    writeU16(w, toFixed(d.x));
    writeU16(w, toFixed(d.y));
  }
  writeU16(w, availableMask(armorPickups, tick));
  writeU8(w, availableMask(powerups, tick));
  writeU8(w, grenades.length);
  for (const g of grenades) {
    writeU16(w, g.id);
    writeU16(w, toFixed(g.x));
    writeU16(w, toFixed(g.y));
  }
  writeU8(w, events.length);
  for (const e of events) {
    writeU8(w, e.kind);
    writeU16(w, e.a);
    writeU16(w, e.b);
    writeU8(w, e.value);
  }
}
