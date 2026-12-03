# Quickstart & Validation: Monsters, Money, Gun Shop, and Minimap

Run as in [001 quickstart](../001-deathmatch-mvp/quickstart.md): `npm run check`, `npm run dev`.

## M1 — Monsters and money (User Story 1)

- Join alone; within ~20 s monsters appear (never right next to you) and chase you when they see
  you; standing next to one costs ~10 health per second.
- Kill one (3 rifle hits): a money drop appears; walk over it → wallet +$100.
- Let a monster kill you: kill feed "MONSTER killed <you>", deaths +1, nobody gets a kill.
- Leave a drop alone 30 s → it disappears.

## M2 — Shop (User Story 2)

- Press B: shop lists Rifle (starter), 1 SMG $200, 2 Shotgun $350, 3 Heavy rifle $650; unaffordable ones greyed.
- With $200+, press 1 → SMG equipped, magazine 40, wallet −$200; weapon sprite changes.
- With too little money nothing happens. Die → respawn with the rifle, money kept.

## M3 — Minimap (User Story 3)

- Minimap in the top-right shows walls, your arrow turning with you, red monster dots, yellow
  drop dots, and no other players. M hides/shows it.

## M4 — Checks

```bash
npm run check          # includes monsters/economy/shop/weapons tests, protocol v2, replay
npm run bench:server   # tick p95 still ≤ 8.3 ms with monsters
```

Open `/?bench=1`: p95 frame time stays within budget (≤ +1 ms vs 001).

## Results (2026-12-03, MacBook, Chrome)

| Check | Result |
|-------|--------|
| `npm run check` | 140 tests pass, typecheck + lint clean |
| `npm run bench:server -- 30` (8 clients + monsters) | tick p95 0.36 ms, 0 overruns |
| `/?bench=1` (7 players + 6 monsters + 16 drops in view + minimap) | p50 0.40 ms, p95 0.60 ms (001: 0.40 ms) |
| 3 firing bots, 75 s, local | 20 monsters killed, 11 pickups, 4 guns bought, player kills too |
| Headless browser | monster sprite, minimap dots, wallet, "MONSTER killed Tester" feed seen |
