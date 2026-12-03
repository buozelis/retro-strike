import { describe, expect, it } from "vitest";
import { DROP_LIFETIME_TICKS, KILL_REWARD, MAX_DROPS, MAX_MONEY, MONEY_DROP_VALUE, MONSTER_HEALTH } from "../src/constants";
import { parseMap } from "../src/map/map";
import { resolveShot } from "../src/sim/combat";
import { dropMoney, updateDrops } from "../src/sim/economy";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerState } from "../src/sim/state";

const ROOM = parseMap("room", [
  "############",
  "#>........<#",
  "#..........#",
  "############",
]);

function setup(count: number): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 5);
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(addPlayer(state, `p${i + 1}`)!);
  players.forEach((p, i) => Object.assign(p, { x: 1.5, y: 1.5 + i, yaw: 0 }));
  return { state, players };
}

describe("money", () => {
  it("a monster killed by a player leaves a $100 drop where it died", () => {
    const { state, players } = setup(1);
    const shooter = players[0]!;
    state.monsters.push({ id: 40000, x: 6.5, y: 1.5, heading: 0, health: 25, targetId: 0, nextThinkTick: 0, nextBiteTick: 0 });
    resolveShot(state, shooter);
    expect(state.monsters).toHaveLength(0);
    expect(state.drops).toEqual([{ id: 1, x: 6.5, y: 1.5, expiresAtTick: DROP_LIFETIME_TICKS }]);
    expect(state.events).toContainEqual({ kind: EventKind.Kill, a: shooter.id, b: 40000, value: 0 });
    expect(shooter.kills).toBe(0);
  });

  it("monsters take damage like players, closest target first", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    b.y = 1.5;
    b.x = 9.5;
    state.monsters.push({ id: 40000, x: 5.5, y: 1.5, heading: 0, health: MONSTER_HEALTH, targetId: 0, nextThinkTick: 0, nextBiteTick: 0 });
    resolveShot(state, a);
    expect(state.monsters[0]!.health).toBe(MONSTER_HEALTH - 25);
    expect(b.health).toBe(100);
  });

  it("a living player collects a drop they touch; ties go to the lowest id", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    b.y = a.y;
    dropMoney(state, a.x + 0.2, a.y);
    updateDrops(state);
    expect([a.money, b.money]).toEqual([MONEY_DROP_VALUE, 0]);
    expect(state.drops).toHaveLength(0);
    expect(state.events).toEqual([{ kind: EventKind.Pickup, a: a.id, b: 1, value: MONEY_DROP_VALUE / 10 }]);
  });

  it("dead players do not collect", () => {
    const { state, players } = setup(1);
    players[0]!.life = "dead";
    dropMoney(state, 1.5, 1.5);
    updateDrops(state);
    expect(state.drops).toHaveLength(1);
  });

  it("drops expire after 30 s and the oldest goes first when full", () => {
    const { state } = setup(0);
    for (let i = 0; i < MAX_DROPS + 2; i++) dropMoney(state, 5.5, 2.5);
    expect(state.drops).toHaveLength(MAX_DROPS);
    expect(state.drops[0]!.id).toBe(3);
    state.tick = DROP_LIFETIME_TICKS - 1;
    updateDrops(state);
    expect(state.drops).toHaveLength(MAX_DROPS);
    state.tick = DROP_LIFETIME_TICKS;
    updateDrops(state);
    expect(state.drops).toHaveLength(0);
  });

  it("killing a player pays $150, money is capped at $9999 and kept through death", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    b.y = a.y;
    b.x = 6.5;
    b.health = 25;
    b.money = 500;
    a.money = MAX_MONEY - 100;
    resolveShot(state, a);
    expect(b.life).toBe("dead");
    expect(b.money).toBe(500);
    expect(a.money).toBe(MAX_MONEY);
    a.money = 0;
    b.life = "alive";
    b.health = 25;
    resolveShot(state, a);
    expect(a.money).toBe(KILL_REWARD);
  });
});
