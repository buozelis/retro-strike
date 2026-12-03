import { describe, expect, it } from "vitest";
import { unprotected } from "./util";
import {
  ARMOR_PICKUP_VALUE,
  ARMOR_RESPAWN_TICKS,
  MAX_ARMOR,
  MAX_HEALTH,
  POTION_PRICE,
  REGEN_DELAY_TICKS,
  REGEN_INTERVAL_TICKS,
} from "../src/constants";
import { parseMap } from "../src/map/map";
import { damagePlayer } from "../src/sim/combat";
import { applyBuy } from "../src/sim/economy";
import { addPlayer } from "../src/sim/players";
import { respawnPlayer } from "../src/sim/spawn";
import { createMatch, EventKind, type MatchState, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";
import { regenerateHealth, updateArmorPickups } from "../src/sim/vitals";
import { ShopItem } from "../src/sim/weapons";

const ROOM = parseMap("room", [
  "##########",
  "#>..a...<#",
  "#........#",
  "##########",
]);

function setup(count = 1): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 4);
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(unprotected(addPlayer(state, `p${i}`)));
  return { state, players };
}

describe("armor", () => {
  it("players join and respawn with 100 armor", () => {
    const { state, players } = setup();
    const p = players[0]!;
    expect(p.armor).toBe(MAX_ARMOR);
    p.armor = 3;
    respawnPlayer(state, p);
    expect(p.armor).toBe(MAX_ARMOR);
  });

  it("absorbs half of each hit (rounded down) until it runs out", () => {
    const { state, players } = setup();
    const p = players[0]!;
    damagePlayer(state, p, 99, 25);
    expect([p.health, p.armor]).toEqual([MAX_HEALTH - 13, MAX_ARMOR - 12]);
    p.armor = 4;
    p.health = 100;
    damagePlayer(state, p, 99, 40);
    expect([p.health, p.armor]).toEqual([64, 0]);
    damagePlayer(state, p, 99, 10);
    expect(p.health).toBe(54);
  });

  it("pickups give +50 up to 100, skip full armor, go to the lowest id, and return after 20 s", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(a, { x: 4.5, y: 1.5 });
    Object.assign(b, { x: 4.5, y: 1.5 });
    updateArmorPickups(state);
    expect(state.armorPickups[0]!.availableAtTick).toBe(0);
    a.armor = 70;
    b.armor = 10;
    updateArmorPickups(state);
    expect([a.armor, b.armor]).toEqual([MAX_ARMOR, 10]);
    expect(state.events).toEqual([{ kind: EventKind.Armor, a: a.id, b: 0, value: 0 }]);
    state.tick = ARMOR_RESPAWN_TICKS - 1;
    updateArmorPickups(state);
    expect(b.armor).toBe(10);
    state.tick = ARMOR_RESPAWN_TICKS;
    updateArmorPickups(state);
    expect(b.armor).toBe(10 + ARMOR_PICKUP_VALUE);
  });
});

describe("health regen", () => {
  it("starts 5 s after the last damage at 10 per second and stops at 100", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.armor = 0;
    damagePlayer(state, p, 99, 60);
    for (let i = 0; i < REGEN_DELAY_TICKS; i++) step(state, new Map());
    expect(p.health).toBe(40);
    for (let i = 0; i < 30; i++) step(state, new Map());
    expect(p.health).toBe(40 + 30 / REGEN_INTERVAL_TICKS);
    for (let i = 0; i < 300; i++) step(state, new Map());
    expect(p.health).toBe(MAX_HEALTH);
  });

  it("restarts the wait when hit again and never heals the dead", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.health = 50;
    p.lastDamageTick = 0;
    state.tick = REGEN_DELAY_TICKS - 1;
    damagePlayer(state, p, 99, 2);
    state.tick = REGEN_DELAY_TICKS;
    regenerateHealth(state);
    expect(p.health).toBe(49);
    p.life = "dead";
    state.tick += REGEN_DELAY_TICKS;
    regenerateHealth(state);
    expect(p.health).toBe(49);
  });
});

describe("health potion", () => {
  it("costs $100 and heals to full; refused at full health, when poor, or dead", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.money = 150;
    expect(applyBuy(state, p, ShopItem.Potion)).toBe(false);
    p.health = 30;
    expect(applyBuy(state, p, ShopItem.Potion)).toBe(true);
    expect([p.health, p.money]).toEqual([MAX_HEALTH, 150 - POTION_PRICE]);
    expect(state.events).toContainEqual({ kind: EventKind.Buy, a: p.id, b: ShopItem.Potion, value: 0 });
    p.health = 30;
    expect(applyBuy(state, p, ShopItem.Potion)).toBe(false);
    p.money = 500;
    p.life = "dead";
    expect(applyBuy(state, p, ShopItem.Potion)).toBe(false);
  });
});
