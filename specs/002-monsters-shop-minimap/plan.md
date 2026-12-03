# Implementation Plan: Monsters, Money, Gun Shop, and Minimap

**Branch**: `002-monsters-shop-minimap` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-monsters-shop-minimap/spec.md`

## Summary

Add server-simulated monsters that chase and bite players and drop $100 when killed, a per-player
wallet, a buy menu with four guns, and a north-up minimap. Everything gameplay-related goes into
the existing deterministic `step` in `packages/shared`; the protocol moves to version 2 (input
gets a `buy` byte, snapshots carry money, gun, monsters, and drops). The client draws monsters and
drops as billboard sprites, plus shop overlay, wallet/gun HUD, per-gun weapon sprites, and the
minimap into the existing 320×200 buffer. Details in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 6 (strict), Node.js 20.19+/22

**Primary Dependencies**: unchanged (`ws`; dev: Vite, Vitest, ESLint)

**Storage**: N/A (in-memory; wallet resets on rejoin)

**Testing**: Vitest unit tests per new sim module, protocol v2 round-trip, replay test extended
with monsters and purchases, existing server integration tests

**Target Platform**: unchanged (Playground container; desktop Chrome/Firefox/Safari)

**Project Type**: web application (shared sim + Node server + browser client)

**Performance Goals**: extra client cost ≤ 1 ms p95 per frame (up to 6 monster sprites, 24 drop
sprites, minimap 56×56 px); extra server cost ≤ 0.5 ms p95 per tick

**Constraints**: snapshot worst case (8 players, 16 monsters, 24 drops) ≈ 480 B × 30 Hz ≈
14.4 KB/s, within the 16 KB/s budget; no per-frame allocations in render hot paths

**Scale/Scope**: 6 monsters target (16 hard cap), 24 drops cap, 4 guns, 1 map

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Check | Pre-research | Post-design | Evidence |
|---|-------|--------------|-------------|----------|
| 1 | All gameplay logic in `packages/shared`, no ambient state | ✅ | ✅ | Monster AI, spawning, drops, wallet, shop, weapons all in `step`; randomness from `state.rngState` (R2, R3) |
| 2 | Clients send only inputs; server decides | ✅ | ✅ | Buying is a `buy` field in the input entry; server checks alive + money (R5) |
| 3 | Netcode Baseline respected | ✅ | ✅ | ≤ 16 monsters, ≤ 24 drops (constitution cap 32); ≈ 14.4 KB/s worst case (R6) |
| 4 | Frame/tick cost stated; no hot-path allocations | ✅ | ✅ | ≤ 1 ms client, ≤ 0.5 ms server; reused view arrays for monsters/drops (R7) |
| 5 | Tests for shared sim/protocol incl. replay | ✅ | ✅ | monsters, economy, shop, weapons tests; protocol v2; replay extended |
| 6 | Scope: FFA + optional monsters/economy, Doom 95 look | ✅ | ✅ | Allowed by constitution v1.1.0; no rounds/teams/buy zones |
| 7 | Deployment rules | ✅ | ✅ | No change |
| 8 | Security limits + logging for new message fields | ✅ | ✅ | `buy` validated (0–3, reserved values rejected by decoder); message sizes stay < 1 KB |

**Result**: PASS, no violations.

## Project Structure

### Documentation (this feature)

```text
specs/002-monsters-shop-minimap/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/protocol-v2.md   # changes vs 001 protocol
└── checklists/requirements.md
```

### Source Code (changes)

```text
packages/shared/src/
├── constants.ts            # monster, drop, economy constants
├── map/map.ts, arena.ts    # `m` monster spawn points
├── sim/weapons.ts          # NEW gun table
├── sim/weapon.ts           # per-gun fire interval / magazine
├── sim/combat.ts           # monsters as targets, pellets, per-gun damage, kill reward
├── sim/monsters.ts         # NEW spawn, chase, bite
├── sim/economy.ts          # NEW drops, pickup, expiry, buy
├── sim/state.ts, players.ts, spawn.ts, step.ts
└── protocol/               # v2: input buy byte, snapshot money/weapon/monsters/drops, events
packages/server/            # no logic change (encodes new state); bots decode v2
packages/client/src/
├── net/interpolation.ts    # monsters interpolated like players
├── render/monster-sprite.ts, pickup-sprite.ts   # NEW art
├── render/sprites.ts       # generic billboards (players, monsters, drops)
├── render/weapon-sprite.ts # one sprite per gun
├── render/minimap.ts       # NEW
├── render/hud.ts           # wallet, gun name, monster kill feed text
├── ui/shop.ts              # NEW buy overlay (B, 1–4)
└── main.ts, input/controls.ts
```

**Structure Decision**: extend existing packages; one new sim module per concept.

## Complexity Tracking

None.
