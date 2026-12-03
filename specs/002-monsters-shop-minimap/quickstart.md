# Quickstart & Validation: Monsters, Money, Gun Shop, and Minimap

Run as in [001 quickstart](../001-deathmatch-mvp/quickstart.md): `npm run check`, `npm run dev`.

## M1 — Monsters and money (User Story 1)

- Join alone; within ~20 s monsters appear (never right next to you) and chase you when they see
  you; standing next to one costs ~10 health per second.
- Kill one (3 rifle hits): a money drop appears; walk over it → wallet +$100.
- Let a monster kill you: kill feed "MONSTER killed <you>", deaths +1, nobody gets a kill.
- Leave a drop alone 30 s → it disappears.

## M2 — Shop (User Story 2)

- Press B: shop lists Rifle, SMG $200, Shotgun $350, Heavy rifle $650; unaffordable ones greyed.
- With $200+, press 2 → SMG equipped, magazine 40, wallet −$200; weapon sprite changes.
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
