# Tasks: Armor, Money Steal, Health Regen, Potions, Desert Map

- [X] T001 Constants, state fields (`armor`, `lastDamageTick`, `armorPickups`), map `a` tiles in packages/shared
- [X] T002 [US4] Original desert map in packages/shared/src/map/arena.ts + test: sizes, 8 spawns, ≥ 8 monster spawns, 4 armor, all floor reachable
- [X] T003 [US1] Tests then code: armor split in `damagePlayer`, spawn/respawn armor 100, armor pickups (value, cap, full-armor skip, 20 s respawn, lowest id) in packages/shared/test/armor.test.ts
- [X] T004 [US2] Tests then code: wallet steal on player kill, none on monster kill (economy.test.ts)
- [X] T005 [US3] Tests then code: regen delay/rate/cap/reset, potion buy rules (regen.test.ts, shop.test.ts)
- [X] T006 Protocol v3 (armor, 7-byte monsters, armor bitmask, buy ≤ 4) + tests; replay test covers armor and potions
- [X] T007 [P] Client: sand textures and sky ceiling (textures.ts), armor sprite, billboards for armor pickups
- [X] T008 Client: HUD armor, shop potion row + key 4, minimap armor dots, bots buy potions
- [X] T009 Benchmarks, docs (README, ASSETS, quickstart), `npm run check`, deploy and verify live
