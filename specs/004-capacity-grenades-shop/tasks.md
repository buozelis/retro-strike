# Tasks: 16 Players, Grenades, Bigger Shop, Tutorial

- [X] T001 Constitution 1.3.0, spec, plan; shared interfaces + protocol v4 with tests (lead)
- [X] T002 [US2] Grenade simulation: throw, flight/bounce, fuse, blast with line of sight, armor, kill credit (lead, packages/shared/src/sim/grenades.ts + test/grenades.test.ts)
- [X] T003 [US3] Shop items: sniper, armor refill, grenade; consumable rules (lead, economy.ts + tests)
- [X] T004 Replay determinism covers grenades and all shop items (lead)
- [ ] T005 [P] [US1] 16 spawn points, 16 tints, sockets 24, server-full text, scoreboard for 16, bench/bots for 16 + grenades (subagent B)
- [ ] T006 [P] [US2][US3][US4] Client: tutorial tips, 7-item shop UI + keys, G/H keys, HUD grenades, sniper sprite, grenade + explosion rendering and sound, join help (subagent A)
- [ ] T007 Integrate, `npm run check`, benchmarks (16 clients), deploy, live check with 16 bots + 17th rejected (lead)
