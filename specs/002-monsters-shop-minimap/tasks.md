---
description: "Task list for Monsters, Money, Gun Shop, and Minimap"
---

# Tasks: Monsters, Money, Gun Shop, and Minimap

**Input**: `specs/002-monsters-shop-minimap/` (plan.md, research.md, data-model.md, contracts/)

**Tests**: REQUIRED for `packages/shared` simulation and protocol code (constitution Principle V).

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Foundational (blocks all stories)

- [X] T001 Add constants from data-model.md in packages/shared/src/constants.ts
- [X] T002 Parse `m` monster spawn tiles into `MapDef.monsterSpawns` in packages/shared/src/map/map.ts (test in packages/shared/test/map.test.ts) and add ≥ 8 `m` tiles to packages/shared/src/map/arena.ts
- [X] T003 Add gun table (research.md R5) in packages/shared/src/sim/weapons.ts
- [X] T004 Extend state: `PlayerState.money/weapon`, `PlayerInput.buy`, `MonsterState`, `Drop`, `MatchState.monsters/drops/nextMonsterId/nextDropId/nextMonsterSpawnTick`, event kinds Pickup/Buy in packages/shared/src/sim/state.ts; initialise in players.ts; respawn resets weapon in spawn.ts
- [X] T005 Protocol v2 (contracts/protocol-v2.md): version 2, input `buy`, snapshot money/weapon/monsters/drops in packages/shared/src/protocol/*, with round-trip, `buy > 3` rejection, and worst-case size tests in packages/shared/test/protocol.test.ts
- [X] T006 Update existing callers (server match encode, bots, client session/test helpers) to compile with the new state and protocol

**Checkpoint**: `npm run check` green with no behaviour change yet

---

## Phase 2: User Story 1 - Monsters that drop money (P1) 🎯

- [X] T007 [P] [US1] Write monster tests (spawn rules: interval, cap, distance, line of sight, no players → none; chase visible player; never inside walls; bite 5 dmg / 15 ticks; monster kill of player counts death, no kill) in packages/shared/test/monsters.test.ts
- [X] T008 [P] [US1] Write economy tests (monster death leaves drop; pickup adds $100; tie → lowest id; expiry 900 ticks; cap 16 evicts oldest; player kill reward $150; money cap 9999) in packages/shared/test/economy.test.ts
- [X] T009 [US1] Implement monster spawning, thinking, chasing, wandering, biting in packages/shared/src/sim/monsters.ts
- [X] T010 [US1] Implement drops, pickup, expiry, kill reward, money cap in packages/shared/src/sim/economy.ts
- [X] T011 [US1] Make monsters shootable (closest target incl. monsters, per-gun damage, monster death → drop) in packages/shared/src/sim/combat.ts with new cases in packages/shared/test/combat.test.ts
- [X] T012 [US1] Wire monsters and economy into `step` in packages/shared/src/sim/step.ts; extend packages/shared/test/replay.test.ts with monsters
- [X] T013 [P] [US1] Original monster and money-drop sprites in packages/client/src/render/monster-sprite.ts and packages/client/src/render/pickup-sprite.ts; list in ASSETS.md
- [X] T014 [US1] Interpolate monsters in packages/client/src/net/interpolation.ts (test in packages/client/test/interpolation.test.ts)
- [X] T015 [US1] Generic billboard drawing for players, monsters, drops in packages/client/src/render/sprites.ts
- [X] T016 [US1] HUD wallet, "MONSTER killed X" feed text, pickup sound in packages/client/src/render/hud.ts, audio/sfx.ts, main.ts

---

## Phase 3: User Story 2 - Gun shop (P2)

- [X] T017 [P] [US2] Write shop/weapon tests (buy validation, money deducted, full magazine, reload cancelled, dead can't buy, respawn → rifle; per-gun fire interval and magazine; shotgun 7 pellets fixed pattern) in packages/shared/test/shop.test.ts
- [X] T018 [US2] Implement `applyBuy` in packages/shared/src/sim/economy.ts and per-gun rules in packages/shared/src/sim/weapon.ts and combat.ts; call from step.ts
- [X] T019 [P] [US2] Weapon sprites per gun in packages/client/src/render/weapon-sprite.ts; HUD gun name + magazine size
- [X] T020 [US2] Shop overlay (B toggles, 1–3 buy SMG/shotgun/heavy rifle, greyed when unaffordable) in packages/client/src/ui/shop.ts; send `buy` in the next input via packages/client/src/input/controls.ts and main.ts; local shot prediction uses gun fire interval

---

## Phase 4: User Story 3 - Minimap (P3)

- [X] T021 [US3] Minimap (56×56, north-up, walls, self arrow, monsters, drops, no players; M toggles) in packages/client/src/render/minimap.ts, wired in main.ts

---

## Phase 5: Polish

- [X] T022 Benchmarks: `npm run bench:server` and `?bench=1` with monsters/drops; record in research.md
- [X] T023 Update README controls and quickstart results; merge into the deployed branch, push, redeploy, verify M1–M3 on the live app

## Dependencies

Phase 1 → US1 → US2 (shop needs money) ; US3 needs only Phase 1 (+ monsters to be useful) → Polish.
