# Data Model: Deathmatch MVP

All simulation entities live in `packages/shared` as plain data (no classes). Units: 1 map tile
= 1 unit; angles in radians; time in ticks (30 Hz, 1 tick ≈ 33.3 ms).

## Constants (`shared/src/constants.ts`)

| Name | Value | Source |
|------|-------|--------|
| `TICK_RATE` | 30 | Constitution Netcode Baseline |
| `MAX_PLAYERS` | 8 | FR-003 |
| `PLAYER_RADIUS` | 0.25 | R3 |
| `MOVE_SPEED` | 3.5 units/s | tuning default |
| `MAX_HEALTH` | 100 | FR-011 |
| `DAMAGE_PER_HIT` | 25 | FR-011 |
| `MAGAZINE_SIZE` | 30 | FR-010 |
| `FIRE_INTERVAL_TICKS` | 3 (600 rounds/min) | tuning default |
| `RELOAD_TICKS` | 60 (2 s) | FR-010 |
| `RESPAWN_TICKS` | 90 (3 s) | FR-015 |
| `MAX_REWIND_TICKS` | 6 (200 ms) | Constitution |
| `NAME_MAX_LENGTH` | 16 | FR-001 |

## MatchState

The whole simulation state. `step(state, inputs, tick) → nextState`.

| Field | Type | Notes |
|-------|------|-------|
| `tick` | integer | increments by 1 per step |
| `rngState` | uint32 | mulberry32 state; only source of randomness |
| `players` | `PlayerState[]` | always sorted by `id` ascending |
| `nextPlayerId` | integer | monotonically increasing, starts at 1, never reused |
| `events` | `MatchEvent[]` | events produced during the last step only (cleared each step) |

Map is static and referenced by id, not stored in state.

## PlayerState

| Field | Type | Validation / rules |
|-------|------|--------------------|
| `id` | integer 1..65535 | unique per match, never reused |
| `name` | string | 1–16 chars after trim; control chars removed; display as text only |
| `x`, `y` | float | inside a floor tile; never overlaps a wall (radius 0.25) |
| `yaw` | float | normalized to [-π, π) |
| `health` | 0..100 | 0 ⇔ `life = "dead"` |
| `life` | `"alive" \| "dead"` | see state machine |
| `respawnAtTick` | integer \| null | set on death to `tick + RESPAWN_TICKS` |
| `ammo` | 0..30 | |
| `reloadDoneTick` | integer \| null | non-null while reloading |
| `nextFireTick` | integer | earliest tick the weapon can fire again |
| `kills`, `deaths` | integer ≥ 0 | reset on (re)join |
| `lastInputSeq` | uint32 | last applied input sequence (sent back as ack) |

### Player life cycle

```text
          join (spawn at best spawn point)
               │
               ▼
   ┌──────▶ alive ──── health reaches 0 ───▶ dead
   │                                          │
   └──── tick ≥ respawnAtTick: respawn ◀──────┘
         (full health, full ammo, best spawn point)

   any state ── disconnect ──▶ removed from players[]
```

### Weapon sub-state (alive only)

```text
ready ──fire (ammo>0, tick≥nextFireTick)──▶ ready (ammo-1, nextFireTick=tick+3)
ready ──reload key, or fire with ammo=0──▶ reloading (reloadDoneTick = tick+60)
reloading ──tick ≥ reloadDoneTick──▶ ready (ammo = 30)
```

Firing while reloading does nothing. Death cancels reload.

## PlayerInput

One per client tick, produced by the client, validated by the server.

| Field | Type | Validation |
|-------|------|-----------|
| `seq` | uint32 | strictly increasing per player; older/duplicate seqs ignored |
| `moveForward` | -1, 0, 1 | |
| `moveRight` | -1, 0, 1 | |
| `yaw` | float32 | finite; normalized to [-π, π) |
| `fire` | boolean | |
| `reload` | boolean | |

Diagonal movement is normalized so speed never exceeds `MOVE_SPEED`.

## SpawnPoint (static, part of map)

| Field | Type |
|-------|------|
| `x`, `y` | tile centre coordinates |
| `yaw` | facing |

Selection rule (deterministic): choose the spawn point maximizing the distance to the nearest
living player; if no living players, or ties, pick using `rngState` among the tied candidates.

## MapDef (static)

| Field | Type | Notes |
|-------|------|------|
| `id` | string | e.g. `"arena"` |
| `width`, `height` | integer | tiles |
| `tiles` | `Uint8Array` | 0 = floor, 1..N = wall texture id |
| `spawns` | `SpawnPoint[]` | ≥ 8 (FR-006) |

## MatchEvent

Produced by `step`, sent to clients inside snapshots, cleared each tick.

| Kind | Fields | Used for |
|------|--------|----------|
| `shot` | `shooterId` | muzzle flash, sound (FR-013) |
| `hit` | `shooterId`, `victimId`, `damage` | hit marker, damage indicator |
| `kill` | `killerId`, `victimId` | kill feed, death screen, scoreboard (FR-014/016) |
| `respawn` | `playerId` | sound / effect |

## Server-only state (`packages/server`, not part of simulation)

| Entity | Fields |
|--------|--------|
| `Connection` | socket, playerId, rttMs (EWMA), message-rate counters, pending input queue (max 6) |
| `PositionHistory` | per player ring buffer of last 7 ticks `{tick, x, y, life}` for lag compensation |

## Client-only state (`packages/client`)

| Entity | Fields |
|--------|--------|
| `Prediction` | unacknowledged inputs, predicted local player, decaying correction offset |
| `SnapshotBuffer` | last ~10 snapshots with arrival time, for 100 ms interpolation |
| `Settings` | mouse sensitivity (localStorage on the player's machine only) |
