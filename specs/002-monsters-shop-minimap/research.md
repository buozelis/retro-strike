# Research: Monsters, Money, Gun Shop, and Minimap

## R1. Entity ids

- **Decision**: monsters get ids from their own counter starting at 40000 (wrapping within
  40000–65535); players keep 1–39999. Events and hit tests use one id space, so `id >= 40000`
  means "monster".
- **Rationale**: events stay 6 bytes; the client can tell "MONSTER killed X" without a new
  event kind.
- **Alternatives**: separate event kinds per entity type (more protocol surface).

## R2. Monster behaviour (deterministic)

- **Decision**: every 10 ticks a monster picks the nearest living player within 20 tiles that it
  can see (DDA line of sight). It moves toward its target at 2.0 tiles/s using the same
  `slideMove` as players (radius 0.3). Without a target it wanders: keeps a heading and picks a
  new one from the match PRNG when blocked or every 60 ticks. Within 0.8 tiles it bites for 5
  damage every 15 ticks (10 dps). Monsters ignore each other and do not block players.
- **Rationale**: simple, cheap (≤ 6 × 8 line-of-sight checks every 10 ticks), readable.
- **Alternatives**: A* path-finding (more code; line-of-sight chase is enough on this map).

## R3. Monster spawning

- **Decision**: every 90 ticks, if at least one player is present and fewer than 6 monsters are
  alive, choose uniformly (match PRNG) among monster spawn points (`m` tiles) that are ≥ 6 tiles
  from every living player and not in their line of sight. If none qualify, skip.
- **Rationale**: matches FR-001; never pops monsters into view.

## R4. Drops and pickups

- **Decision**: drops are `{id, x, y, expiresAtTick}` worth $100 (`MONEY_DROP_VALUE`), radius
  0.5, expire after 900 ticks (30 s). At most 16: when full, the oldest drop is removed first.
  Pickup is checked after each player's movement, in player-id order, so ties go to the lowest id.
- **Rationale**: FR-005/006; oldest-first eviction keeps fresh loot visible.

## R5. Shop and guns

- **Decision**: gun table in `sim/weapons.ts`:

  | id | Gun | Price | Damage | Interval (ticks) | Magazine | Pellets |
  |----|-----|-------|--------|------------------|----------|---------|
  | 0 | Rifle | 0 | 25 | 3 | 30 | 1 |
  | 1 | SMG | 200 | 18 | 2 | 40 | 1 |
  | 2 | Shotgun | 350 | 12 | 20 | 8 | 7 |
  | 3 | Heavy rifle | 650 | 40 | 5 | 20 | 1 |

  Shotgun pellets use fixed yaw offsets (−3…+3) × 0.035 rad: no randomness, predictable feel.
  The input entry carries `buy` (0 = none, 1–3 = gun id). The server applies it once (input
  seq de-duplication already guarantees once), only when alive and money ≥ price; it then sets
  the gun, fills the magazine, cancels reload, and emits a `buy` event. Respawn resets to the
  rifle. Reload time stays 60 ticks for all guns.
- **Rationale**: purchases travel with inputs, so redundancy and ordering come for free.

## R6. Protocol v2 and bandwidth

- **Decision**: `PROTOCOL_VERSION = 2`. Input entry 10 bytes (adds `buy u8`). Snapshot player
  record 24 bytes (adds `money u16`, `weapon u8`). Snapshot appends monsters (8 bytes: `id u16`,
  `x u16`, `y u16` in 1/256 tile, `health u8`, `flags u8`) and drops (6 bytes: `id u16`, `x u16`,
  `y u16`). New event kinds 5 pickup (a player, b drop, value $/10), 6 buy (a player, b gun).
  Worst case 12 + 8·24 + 1 + 16·8 + 1 + 16·6 + 1 + 16·6 = 527 B per snapshot ≈ 15.8 KB/s at 30 Hz (drop cap lowered 24 → 16 to fit).
- **Rationale**: stays under the 16 KB/s budget; old clients get Reject(2) "please reload".

## R7. Client rendering

- **Decision**: one billboard routine draws players, monsters, and drops, sorted far to near with
  the per-column depth buffer. Monsters are interpolated like remote players (same snapshot
  buffer). Drops are static (no interpolation). Minimap: 56×56 px, north-up, ~10-tile radius,
  walls sampled per pixel, self arrow, monster and drop dots; no other players (FR-016).
  Shop overlay drawn with the bitmap font. Each gun has its own ASCII-art weapon sprite.
- **Rationale**: reuse existing renderer; ≤ 1 ms extra per frame.

## R8. Lag compensation for monsters

- **Decision**: monsters are hit-tested at their current server position (no rewind).
- **Rationale**: they move at 2 tiles/s; 200 ms of lag is ≤ 0.4 tiles, close to their radius.
  Keeps history for players only. Revisit if playtesters report missed shots.

## Measured (2026-12-03)

Server tick p95 0.36 ms with 8 clients and monsters (budget 8.3 ms). Client frame p95 0.60 ms
with 29 billboards and the minimap (+0.2 ms vs 001, target ≤ +1 ms). Worst-case snapshot 527 B.
