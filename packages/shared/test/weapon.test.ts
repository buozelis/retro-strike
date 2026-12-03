import { describe, expect, it } from "vitest";
import { FIRE_INTERVAL_TICKS, MAGAZINE_SIZE, RELOAD_TICKS } from "../src/constants";
import { ARENA } from "../src/map/arena";
import { addPlayer } from "../src/sim/players";
import { createMatch, type PlayerInput, type PlayerState } from "../src/sim/state";
import { cancelReload, finishReload, weaponInput } from "../src/sim/weapon";

const input = (fire: boolean, reload = false): PlayerInput => ({ seq: 1, moveForward: 0, moveRight: 0, yaw: 0, fire, reload, throwGrenade: false, buy: 0 });

function player(): PlayerState {
  return addPlayer(createMatch(ARENA, 1), "p")!;
}

describe("weapon", () => {
  it("fires at most once per FIRE_INTERVAL_TICKS and uses ammo", () => {
    const p = player();
    let shots = 0;
    for (let tick = 0; tick < FIRE_INTERVAL_TICKS * 4; tick++) if (weaponInput(p, input(true), tick)) shots++;
    expect(shots).toBe(4);
    expect(p.ammo).toBe(MAGAZINE_SIZE - 4);
  });

  it("fires only once when two inputs land in the same tick", () => {
    const p = player();
    expect(weaponInput(p, input(true), 10)).toBe(true);
    expect(weaponInput(p, input(true), 10)).toBe(false);
  });

  it("auto-reloads when firing with an empty magazine", () => {
    const p = player();
    p.ammo = 0;
    expect(weaponInput(p, input(true), 5)).toBe(false);
    expect(p.reloadDoneTick).toBe(5 + RELOAD_TICKS);
  });

  it("reload key starts a reload unless the magazine is full", () => {
    const p = player();
    weaponInput(p, input(false, true), 0);
    expect(p.reloadDoneTick).toBeNull();
    p.ammo = 10;
    weaponInput(p, input(false, true), 3);
    expect(p.reloadDoneTick).toBe(3 + RELOAD_TICKS);
  });

  it("ignores fire while reloading, then refills when done", () => {
    const p = player();
    p.ammo = 5;
    weaponInput(p, input(false, true), 0);
    expect(weaponInput(p, input(true), 1)).toBe(false);
    expect(p.ammo).toBe(5);
    finishReload(p, RELOAD_TICKS - 1);
    expect(p.reloadDoneTick).not.toBeNull();
    finishReload(p, RELOAD_TICKS);
    expect(p.ammo).toBe(MAGAZINE_SIZE);
    expect(p.reloadDoneTick).toBeNull();
    expect(weaponInput(p, input(true), RELOAD_TICKS)).toBe(true);
  });

  it("death cancels reload", () => {
    const p = player();
    p.ammo = 0;
    weaponInput(p, input(true), 0);
    cancelReload(p);
    expect(p.reloadDoneTick).toBeNull();
    expect(p.ammo).toBe(0);
  });
});
