import { describe, expect, it } from "vitest";
import { addMonster, exposed } from "./util";
import { KILL_REWARD, MAX_STREAK_BOUNTY, STREAK_BOUNTY_PER_KILL } from "../src/constants";
import { parseMap } from "../src/map/map";
import { damagePlayer } from "../src/sim/combat";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, STREAK_NAMES, type MatchState, type PlayerState } from "../src/sim/state";

const ROOM = parseMap("room", ["########", "#>....<#", "#>....<#", "########"]);

function setup(count: number): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 2);
  const players: PlayerState[] = [];
  for (let i = 0; i < count; i++) players.push(exposed(addPlayer(state, `p${i}`)));
  return { state, players };
}

/** Kills `victim` outright, bringing them back first if they are dead. */
function kill(state: MatchState, killerId: number, victim: PlayerState): void {
  Object.assign(victim, { life: "alive", health: 100, armor: 0, protectedUntilTick: 0 });
  state.events.length = 0;
  damagePlayer(state, victim, killerId, 100);
}

const ofKind = (state: MatchState, kind: number) => state.events.filter((e) => e.kind === kind);

describe("kill streaks", () => {
  it("count player kills and announce at STREAK_NAMES lengths", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    const announced: number[] = [];
    for (let i = 1; i <= 16; i++) {
      kill(state, a.id, b);
      expect(a.streak).toBe(i);
      announced.push(...ofKind(state, EventKind.Streak).map((e) => e.value));
    }
    expect(announced).toEqual([3, 5, 7, 10, 15]);
    expect(announced).toEqual(Object.keys(STREAK_NAMES).map(Number));
    expect(ofKind(state, EventKind.Streak)).toEqual([]);
  });

  it("reset on any death, including to a monster or your own grenade; monster kills do not count", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    a.streak = 4;
    kill(state, a.id, a);
    expect(a.streak).toBe(0);
    b.streak = 4;
    kill(state, addMonster(state, 3.5, 1.5).id, b);
    expect(b.streak).toBe(0);
    expect(ofKind(state, EventKind.Shutdown)).toEqual([]);
  });
});

describe("shutdown bounty", () => {
  it("killing a player on a streak of 3+ pays 50 per streak kill and announces it", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    b.streak = 4;
    b.money = 0;
    kill(state, a.id, b);
    const bounty = STREAK_BOUNTY_PER_KILL * 4;
    expect(a.money).toBe(KILL_REWARD + bounty);
    expect(b.streak).toBe(0);
    expect(state.events.map((e) => e.kind)).toEqual([EventKind.Hit, EventKind.Kill, EventKind.FirstBlood, EventKind.Shutdown]);
    expect(ofKind(state, EventKind.Shutdown)).toEqual([{ kind: EventKind.Shutdown, a: a.id, b: b.id, value: bounty / 10 }]);
  });

  it("is capped at MAX_STREAK_BOUNTY and not paid below the minimum streak", () => {
    const { state, players } = setup(3);
    const [a, b, c] = players as [PlayerState, PlayerState, PlayerState];
    b.streak = 25;
    kill(state, a.id, b);
    expect(a.money).toBe(KILL_REWARD + MAX_STREAK_BOUNTY);
    expect(ofKind(state, EventKind.Shutdown)[0]!.value).toBe(MAX_STREAK_BOUNTY / 10);

    c.streak = 2;
    kill(state, a.id, c);
    expect(ofKind(state, EventKind.Shutdown)).toEqual([]);
    expect(a.streak).toBe(2);
    expect(ofKind(state, EventKind.Streak)).toEqual([]);
  });

  it("orders a kill's events: hit, kill, first blood, shutdown, multi-kill, streak", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(a, { streak: 2, multiKill: 1, lastKillTick: state.tick });
    b.streak = 3;
    kill(state, a.id, b);
    expect(state.events.map((e) => e.kind)).toEqual([
      EventKind.Hit,
      EventKind.Kill,
      EventKind.FirstBlood,
      EventKind.Shutdown,
      EventKind.MultiKill,
      EventKind.Streak,
    ]);
  });
});
