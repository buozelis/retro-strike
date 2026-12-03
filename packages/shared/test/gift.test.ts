import { describe, expect, it } from "vitest";
import { unarmored } from "./util";
import {
  DROP_LIFETIME_TICKS,
  MAX_ARMOR,
  MAX_DROPS,
  MAX_GRENADES_CARRIED,
  MAX_HEALTH,
  MONSTER_SPAWN_TICKS,
  VINTED_HEALTH,
} from "../src/constants";
import { parseMap } from "../src/map/map";
import { resolveShot } from "../src/sim/combat";
import { dropMoney, grantGift, updateDrops } from "../src/sim/economy";
import { spawnMonsters } from "../src/sim/monsters";
import { addPlayer } from "../src/sim/players";
import { createMatch, DropKind, EventKind, MonsterKind, type MatchState, type PlayerState } from "../src/sim/state";
import { GUNS, GunId, MAX_SHOP_ITEM, ShopItem } from "../src/sim/weapons";

const ROOM = parseMap("room", [
  "####################",
  "#>.................#",
  "#..................#",
  "#........#.......m.#",
  "#........#.......m.#",
  "####################",
]);

function setup(seed = 5): { state: MatchState; player: PlayerState } {
  const state = createMatch(ROOM, seed);
  const player = unarmored(addPlayer(state, "p"));
  Object.assign(player, { x: 1.5, y: 1.5, yaw: 0 });
  return { state, player };
}

describe("Vinted monster", () => {
  it("spawns sometimes, with VINTED_HEALTH, never two alive at once", () => {
    const { state, player } = setup();
    player.x = 1.5;
    player.y = 4.5;
    let vinted = 0;
    for (let i = 0; i < 200; i++) {
      state.monsters.length = 0;
      state.nextMonsterSpawnTick = 0;
      spawnMonsters(state);
      state.nextMonsterSpawnTick = 0;
      spawnMonsters(state);
      const v = state.monsters.filter((m) => m.kind === MonsterKind.Vinted);
      expect(v.length).toBeLessThanOrEqual(1);
      for (const m of v) expect(m.health).toBe(VINTED_HEALTH);
      vinted += v.length;
      state.tick += MONSTER_SPAWN_TICKS;
    }
    expect(vinted).toBeGreaterThan(20);
    expect(vinted).toBeLessThan(200);
  });

  it("drops a gift where it dies", () => {
    const { state, player } = setup();
    state.monsters.push({ id: 40000, kind: MonsterKind.Vinted, x: 6.5, y: 1.5, heading: 0, health: 1, targetId: 0, nextThinkTick: 0, nextBiteTick: 0 });
    resolveShot(state, player);
    expect(state.drops).toEqual([{ id: 1, kind: DropKind.Gift, x: 6.5, y: 1.5, expiresAtTick: DROP_LIFETIME_TICKS }]);
  });
});

describe("gift", () => {
  it("picking it up grants a free random shop item and announces it, money unchanged", () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 80; seed++) {
      const { state, player } = setup(seed);
      dropMoney(state, player.x, player.y, DropKind.Gift);
      updateDrops(state);
      expect(state.drops).toHaveLength(0);
      expect(player.money).toBe(0);
      const e = state.events.find((x) => x.kind === EventKind.Gift)!;
      expect(e.a).toBe(player.id);
      expect(e.b).toBeGreaterThanOrEqual(1);
      expect(e.b).toBeLessThanOrEqual(MAX_SHOP_ITEM);
      seen.add(e.b);
    }
    expect(seen.size).toBe(MAX_SHOP_ITEM);
  });

  it("applies each item, even ones the shop would refuse", () => {
    const { state, player } = setup();
    const grant = (item: number) => {
      for (let seed = 0; ; seed++) {
        const s: MatchState = { ...state, rngState: seed, events: [] };
        const copy = { ...player };
        grantGift(s, copy);
        if (s.events[0]!.b === item) return copy;
      }
    };
    expect(grant(ShopItem.Sniper)).toMatchObject({ weapon: GunId.Sniper, ammo: GUNS[GunId.Sniper]!.magazine });
    expect(grant(ShopItem.Potion).health).toBe(MAX_HEALTH);
    expect(grant(ShopItem.Armor).armor).toBe(MAX_ARMOR);
    player.grenades = MAX_GRENADES_CARRIED;
    expect(grant(ShopItem.Grenade).grenades).toBe(MAX_GRENADES_CARRIED);
  });

  it("is kept over money drops when the ground is full", () => {
    const { state } = setup();
    dropMoney(state, 5.5, 2.5, DropKind.Gift);
    for (let i = 0; i < MAX_DROPS + 3; i++) dropMoney(state, 5.5, 2.5);
    expect(state.drops).toHaveLength(MAX_DROPS);
    expect(state.drops[0]!.kind).toBe(DropKind.Gift);
  });
});
