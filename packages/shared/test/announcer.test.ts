import { describe, expect, it } from "vitest";
import { addMonster, exposed } from "./util";
import { MULTI_KILL_WINDOW_TICKS } from "../src/constants";
import { parseMap } from "../src/map/map";
import { damagePlayer } from "../src/sim/combat";
import { addPlayer, removePlayer } from "../src/sim/players";
import { respawnPlayer } from "../src/sim/spawn";
import { createMatch, EventKind, multiKillName, type MatchState, type PlayerState } from "../src/sim/state";

const ROOM = parseMap("room", ["########", "#>....<#", "#>....<#", "########"]);

function setup(count: number): { state: MatchState; players: PlayerState[] } {
  const state = createMatch(ROOM, 3);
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

describe("multi-kills", () => {
  it("grow while each kill lands within the window of the last, announced from 2", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    state.tick = 500;
    kill(state, a.id, b);
    expect(a).toMatchObject({ multiKill: 1, lastKillTick: 500 });
    expect(ofKind(state, EventKind.MultiKill)).toEqual([]);
    const counts: number[] = [];
    for (let i = 0; i < 4; i++) {
      state.tick += MULTI_KILL_WINDOW_TICKS;
      kill(state, a.id, b);
      counts.push(...ofKind(state, EventKind.MultiKill).map((e) => e.value));
    }
    expect(counts).toEqual([2, 3, 4, 5]);
    expect(ofKind(state, EventKind.MultiKill)).toEqual([{ kind: EventKind.MultiKill, a: a.id, b: 0, value: 5 }]);
  });

  it("restart at 1 without an event when the window has passed", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    kill(state, a.id, b);
    kill(state, a.id, b);
    expect(a.multiKill).toBe(2);
    state.tick += MULTI_KILL_WINDOW_TICKS + 1;
    kill(state, a.id, b);
    expect(a.multiKill).toBe(1);
    expect(ofKind(state, EventKind.MultiKill)).toEqual([]);
  });

  it("end when the killer dies, by any cause, and on respawn", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    kill(state, a.id, b);
    kill(state, a.id, a);
    expect(a.multiKill).toBe(0);
    kill(state, a.id, b);
    expect(ofKind(state, EventKind.MultiKill)).toEqual([]);
    kill(state, addMonster(state, 3.5, 1.5).id, a);
    expect(a.multiKill).toBe(0);
    a.multiKill = 3;
    respawnPlayer(state, a);
    expect(a.multiKill).toBe(0);
  });

  it("are not extended by monster kills or self kills", () => {
    const { state, players } = setup(2);
    const [a] = players as [PlayerState, PlayerState];
    const monster = addMonster(state, 3.5, 1.5);
    kill(state, monster.id, a);
    expect(a.multiKill).toBe(0);
    expect(ofKind(state, EventKind.MultiKill)).toEqual([]);
    expect(ofKind(state, EventKind.FirstBlood)).toEqual([]);
  });

  it("cap the event value at 255", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    Object.assign(a, { multiKill: 300, lastKillTick: state.tick });
    kill(state, a.id, b);
    expect(a.multiKill).toBe(301);
    expect(ofKind(state, EventKind.MultiKill)[0]!.value).toBe(255);
  });

  it("are named DOUBLE to MONSTER KILL, which covers 6 and above", () => {
    expect([2, 3, 4, 5, 6, 9, 255].map(multiKillName)).toEqual([
      "DOUBLE KILL",
      "MULTI KILL",
      "MEGA KILL",
      "ULTRA KILL",
      "MONSTER KILL",
      "MONSTER KILL",
      "MONSTER KILL",
    ]);
  });
});

describe("first blood", () => {
  it("is announced once, on the first player kill only", () => {
    const { state, players } = setup(3);
    const [a, b, c] = players as [PlayerState, PlayerState, PlayerState];
    kill(state, a.id, a);
    kill(state, addMonster(state, 3.5, 1.5).id, b);
    expect(state.firstBloodDone).toBe(false);
    kill(state, c.id, b);
    expect(state.firstBloodDone).toBe(true);
    expect(ofKind(state, EventKind.FirstBlood)).toEqual([{ kind: EventKind.FirstBlood, a: c.id, b: b.id, value: 0 }]);
    kill(state, a.id, c);
    expect(ofKind(state, EventKind.FirstBlood)).toEqual([]);
  });

  it("resets only when the server empties", () => {
    const { state, players } = setup(2);
    const [a, b] = players as [PlayerState, PlayerState];
    kill(state, a.id, b);
    removePlayer(state, b.id);
    expect(state.firstBloodDone).toBe(true);
    removePlayer(state, a.id);
    expect(state.firstBloodDone).toBe(false);
    const [c, d] = [exposed(addPlayer(state, "c")), exposed(addPlayer(state, "d"))];
    kill(state, c.id, d);
    expect(ofKind(state, EventKind.FirstBlood)).toEqual([{ kind: EventKind.FirstBlood, a: c.id, b: d.id, value: 0 }]);
  });
});
