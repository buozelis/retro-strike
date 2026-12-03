import { describe, expect, it } from "vitest";
import {
  ARMOR_REFILL_PRICE,
  GRENADE_BLAST_RADIUS,
  GRENADE_FUSE_TICKS,
  GRENADE_PRICE,
  GRENADE_RADIUS,
  GRENADE_THROW_COOLDOWN_TICKS,
  KILL_REWARD,
  MAX_ARMOR,
  MAX_GRENADES,
  MAX_GRENADES_CARRIED,
  MONSTER_HEALTH,
} from "../src/constants";
import { boxHitsWall } from "../src/map/collide";
import { parseMap } from "../src/map/map";
import { applyBuy } from "../src/sim/economy";
import { blastDamage, throwGrenade, updateGrenades } from "../src/sim/grenades";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerInput, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";
import { GUNS, GunId, ShopItem } from "../src/sim/weapons";
import { unarmored } from "./util";

// Open room; the wall stub at x=8 rows 1–2 blocks line of sight between the halves of the top rows.
const ROOM = parseMap("room", [
  "################",
  "#>......#.....<#",
  "#.......#......#",
  "#..............#",
  "################",
]);

function setup(count = 1): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 6);
  state.nextMonsterSpawnTick = Infinity;
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(unarmored(addPlayer(state, `p${i}`)));
  return { state, players };
}

const throwInput = (seq: number): PlayerInput => ({
  seq,
  moveForward: 0,
  moveRight: 0,
  yaw: 0,
  fire: false,
  reload: false,
  throwGrenade: true,
  buy: 0,
});

function runUntilExploded(state: MatchState): void {
  for (let i = 0; i <= GRENADE_FUSE_TICKS && state.grenades.length > 0; i++) step(state, new Map());
}

describe("throwing", () => {
  it("needs a carried grenade, uses one, and respects the cooldown", () => {
    const { state, players } = setup();
    const p = players[0]!;
    Object.assign(p, { x: 2.5, y: 3.5, yaw: 0 });
    expect(throwGrenade(state, p)).toBe(false);
    p.grenades = 2;
    expect(throwGrenade(state, p)).toBe(true);
    expect(throwGrenade(state, p)).toBe(false);
    state.tick += GRENADE_THROW_COOLDOWN_TICKS;
    expect(throwGrenade(state, p)).toBe(true);
    expect(p.grenades).toBe(0);
    expect(state.grenades.map((g) => g.ownerId)).toEqual([p.id, p.id]);
  });

  it("a throw input in step launches a grenade that flies and explodes after the fuse", () => {
    const { state, players } = setup();
    const p = players[0]!;
    Object.assign(p, { x: 1.5, y: 3.5, yaw: 0, grenades: 1 });
    step(state, new Map([[p.id, [throwInput(1)]]]));
    expect(state.grenades).toHaveLength(1);
    const id = state.grenades[0]!.id;
    for (let i = 0; i < GRENADE_FUSE_TICKS - 1; i++) step(state, new Map());
    expect(state.grenades).toHaveLength(1);
    expect(state.grenades[0]!.x).toBeGreaterThan(4);
    step(state, new Map());
    expect(state.grenades).toHaveLength(0);
    expect(state.events).toContainEqual({ kind: EventKind.Explode, a: p.id, b: id, value: 0 });
  });

  it("refuses throws beyond MAX_GRENADES live", () => {
    const { state, players } = setup();
    const p = players[0]!;
    for (let i = 0; i < MAX_GRENADES; i++) state.grenades.push({ id: i + 1, ownerId: 9, x: 3, y: 3, vx: 0, vy: 0, explodeAtTick: 99 });
    p.grenades = 1;
    expect(throwGrenade(state, p)).toBe(false);
  });

  it("bounces off walls and never ends up inside one", () => {
    const { state, players } = setup();
    const p = players[0]!;
    Object.assign(p, { x: 6.5, y: 1.5, yaw: 0.3, grenades: 1 });
    throwGrenade(state, p);
    const g = state.grenades[0]!;
    let bounced = false;
    for (let i = 0; i < GRENADE_FUSE_TICKS - 1; i++) {
      const vx = g.vx;
      updateGrenades(state);
      state.tick++;
      if (Math.sign(g.vx) !== Math.sign(vx)) bounced = true;
      expect(boxHitsWall(ROOM, g.x, g.y, GRENADE_RADIUS)).toBe(false);
    }
    expect(bounced).toBe(true);
  });
});

describe("explosion", () => {
  it("damage falls off linearly to 0 at the blast radius", () => {
    expect(blastDamage(0)).toBe(100);
    expect(blastDamage(GRENADE_BLAST_RADIUS / 2)).toBe(50);
    expect(blastDamage(GRENADE_BLAST_RADIUS)).toBe(0);
  });

  it("hurts players and monsters in range and sight, the thrower too, not behind walls; armor applies", () => {
    const { state, players } = setup(4);
    const [thrower, near, hidden, armored] = players as [PlayerState, PlayerState, PlayerState, PlayerState];
    Object.assign(thrower, { x: 5.5, y: 3.5 });
    Object.assign(near, { x: 6.5, y: 2.5 });
    Object.assign(hidden, { x: 9.5, y: 1.5 });
    Object.assign(armored, { x: 7.5, y: 3.5, armor: MAX_ARMOR });
    state.monsters.push({ id: 40000, kind: 0 as const, x: 4, y: 3.5, heading: 0, health: MONSTER_HEALTH, targetId: 0, nextThinkTick: 0, nextBiteTick: 0 });
    state.grenades.push({ id: 1, ownerId: thrower.id, x: 6.5, y: 3.5, vx: 0, vy: 0, explodeAtTick: 0 });
    updateGrenades(state);
    expect(thrower.health).toBe(100 - blastDamage(1));
    expect(near.health).toBe(100 - blastDamage(1));
    expect(hidden.health).toBe(100);
    const d = blastDamage(1);
    expect([armored.health, armored.armor]).toEqual([100 - (d - Math.floor(d / 2)), MAX_ARMOR - Math.floor(d / 2)]);
    expect(state.monsters[0]!.health).toBe(MONSTER_HEALTH - blastDamage(2.5));
  });

  it("a grenade kill pays the thrower; killing yourself gives nothing", () => {
    const { state, players } = setup(2);
    const [thrower, victim] = players as [PlayerState, PlayerState];
    Object.assign(thrower, { x: 1.5, y: 3.5, money: 0 });
    Object.assign(victim, { x: 12.5, y: 3.5, health: 10, money: 300 });
    state.grenades.push({ id: 1, ownerId: thrower.id, x: 12.5, y: 3.5, vx: 0, vy: 0, explodeAtTick: 0 });
    updateGrenades(state);
    expect(victim.life).toBe("dead");
    expect([thrower.kills, thrower.money]).toEqual([1, 300 + KILL_REWARD]);

    Object.assign(thrower, { health: 10 });
    state.grenades.push({ id: 2, ownerId: thrower.id, x: 1.5, y: 3.5, vx: 0, vy: 0, explodeAtTick: 0 });
    updateGrenades(state);
    expect(thrower.life).toBe("dead");
    expect([thrower.kills, thrower.deaths, thrower.money]).toEqual([1, 1, 300 + KILL_REWARD]);
  });

  it("a grenade from a player who left still explodes", () => {
    const { state, players } = setup(1);
    const p = players[0]!;
    Object.assign(p, { x: 2.5, y: 3.5, health: 5 });
    state.grenades.push({ id: 1, ownerId: 999, x: 2.5, y: 3.5, vx: 0, vy: 0, explodeAtTick: 0 });
    runUntilExploded(state);
    expect(p.life).toBe("dead");
    expect(p.kills).toBe(0);
  });
});

describe("new shop items", () => {
  it("sniper: $900, 100 damage, 5 rounds", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.money = 1000;
    expect(applyBuy(state, p, ShopItem.Sniper)).toBe(true);
    expect([p.weapon, p.ammo, p.money]).toEqual([GunId.Sniper, 5, 100]);
    expect(GUNS[GunId.Sniper]).toMatchObject({ price: 900, damage: 100, magazine: 5 });
  });

  it("armor refill: $150 to 100 armor, refused when full", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.money = 400;
    expect(applyBuy(state, p, ShopItem.Armor)).toBe(true);
    expect([p.armor, p.money]).toEqual([MAX_ARMOR, 400 - ARMOR_REFILL_PRICE]);
    expect(applyBuy(state, p, ShopItem.Armor)).toBe(false);
  });

  it("grenades: $200 each, at most 3 carried, none after respawn", () => {
    const { state, players } = setup();
    const p = players[0]!;
    p.money = 2000;
    for (let i = 0; i < 4; i++) applyBuy(state, p, ShopItem.Grenade);
    expect([p.grenades, p.money]).toEqual([MAX_GRENADES_CARRIED, 2000 - 3 * GRENADE_PRICE]);
    Object.assign(p, { life: "dead", respawnAtTick: state.tick });
    step(state, new Map());
    expect(p.grenades).toBe(0);
  });
});
