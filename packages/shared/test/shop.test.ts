import { describe, expect, it } from "vitest";
import { exposed } from "./util";
import { RESPAWN_TICKS, TICK_RATE } from "../src/constants";
import { parseMap } from "../src/map/map";
import { resolveShot } from "../src/sim/combat";
import { applyBuy } from "../src/sim/economy";
import { addPlayer } from "../src/sim/players";
import { createMatch, EventKind, type MatchState, type PlayerInput, type PlayerState } from "../src/sim/state";
import { step } from "../src/sim/step";
import { weaponInput } from "../src/sim/weapon";
import { GUNS, GunId } from "../src/sim/weapons";

const ROOM = parseMap("room", [
  "##############",
  "#>..........<#",
  "#............#",
  "##############",
]);

function setup(): { state: MatchState; player: PlayerState } {
  const state = createMatch(ROOM, 9);
  const player = exposed(addPlayer(state, "p"));
  Object.assign(player, { x: 1.5, y: 1.5, yaw: 0 });
  return { state, player };
}

const input = (seq: number, over: Partial<PlayerInput> = {}): PlayerInput => ({
  seq,
  moveForward: 0,
  moveRight: 0,
  yaw: 0,
  fire: false,
  reload: false,
  throwGrenade: false,
  buy: 0,
  ...over,
});

describe("shop", () => {
  it("buys a gun: pays, switches, fills the magazine, cancels reload, emits buy", () => {
    const { state, player } = setup();
    player.money = 400;
    player.ammo = 0;
    player.reloadDoneTick = 50;
    step(state, new Map([[player.id, [input(1, { buy: GunId.Shotgun })]]]));
    expect(player).toMatchObject({ money: 50, weapon: GunId.Shotgun, ammo: 8, reloadDoneTick: null });
    expect(state.events).toContainEqual({ kind: EventKind.Buy, a: player.id, b: GunId.Shotgun, value: 0 });
  });

  it("refuses when too poor, when dead, and for the free rifle", () => {
    const { state, player } = setup();
    player.money = 649;
    expect(applyBuy(state, player, GunId.HeavyRifle)).toBe(false);
    player.money = 1000;
    expect(applyBuy(state, player, GunId.Rifle)).toBe(false);
    player.life = "dead";
    expect(applyBuy(state, player, GunId.Smg)).toBe(false);
    expect(player).toMatchObject({ money: 1000, weapon: GunId.Rifle });
    expect(state.events).toHaveLength(0);
  });

  it("a buy repeated in redundant inputs is applied once", () => {
    const { state, player } = setup();
    player.money = 1000;
    const buy = input(1, { buy: GunId.Smg });
    step(state, new Map([[player.id, [buy]]]));
    state.tick++;
    step(state, new Map([[player.id, []]]));
    expect(player.money).toBe(800);
  });

  it("respawn gives back the rifle with a full magazine", () => {
    const { state, player } = setup();
    player.money = 1000;
    applyBuy(state, player, GunId.HeavyRifle);
    Object.assign(player, { life: "dead", health: 0, respawnAtTick: state.tick });
    step(state, new Map());
    expect(player).toMatchObject({ life: "alive", weapon: GunId.Rifle, ammo: GUNS[GunId.Rifle]!.magazine, money: 350 });
    expect(RESPAWN_TICKS).toBeGreaterThan(0);
  });
});

describe("guns", () => {
  it.each(GUNS.map((g) => [g.name, g] as const))("%s uses its own fire interval and magazine", (_, gun) => {
    const { player } = setup();
    player.weapon = gun.id;
    player.ammo = gun.magazine;
    let shots = 0;
    for (let tick = 0; tick < gun.fireIntervalTicks * 4; tick++) if (weaponInput(player, input(1, { fire: true }), tick)) shots++;
    expect(shots).toBe(4);
    expect(player.ammo).toBe(gun.magazine - 4);
  });

  it("the heavy rifle out-damages the starter rifle per second and can still be bought", () => {
    const dps = (gun: (typeof GUNS)[number]) => (gun.damage * TICK_RATE) / gun.fireIntervalTicks;
    const heavy = GUNS[GunId.HeavyRifle]!;
    expect(dps(heavy)).toBeGreaterThan(dps(GUNS[GunId.Rifle]!));
    const { state, player } = setup();
    player.money = heavy.price;
    expect(applyBuy(state, player, GunId.HeavyRifle)).toBe(true);
    expect(player).toMatchObject({ money: 0, weapon: GunId.HeavyRifle, ammo: heavy.magazine });
  });

  it("the shotgun fires 7 pellets in a fixed fan, summed into one hit per target", () => {
    const { state, player } = setup();
    const other = exposed(addPlayer(state, "q"));
    // Close and off-centre so all 7 pellets hit the body and none passes within HEADSHOT_RADIUS.
    Object.assign(other, { x: 2.0, y: 1.66 });
    player.weapon = GunId.Shotgun;
    resolveShot(state, player);
    const hits = state.events.filter((e) => e.kind === EventKind.Hit);
    expect(hits).toEqual([{ kind: EventKind.Hit, a: player.id, b: other.id, value: 12 * 7 }]);
    expect(other.health).toBe(100 - 84);

    Object.assign(other, { x: 12.5, health: 100 });
    state.events.length = 0;
    resolveShot(state, player);
    const far = state.events.find((e) => e.kind === EventKind.Hit);
    expect(far!.value).toBeLessThan(84);
    expect(far!.value % 12).toBe(0);
  });
});
