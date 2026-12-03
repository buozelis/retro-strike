# Data Model: Monsters, Money, Gun Shop, and Minimap

Extends [001 data model](../001-deathmatch-mvp/data-model.md). Plain data in `packages/shared`.

## New constants

| Name | Value |
|------|-------|
| `MONSTER_TARGET_COUNT` | 6 |
| `MAX_MONSTERS` | 16 |
| `MONSTER_ID_BASE` | 40000 |
| `MONSTER_HEALTH` | 60 |
| `MONSTER_SPEED` | 2.0 tiles/s |
| `MONSTER_RADIUS` | 0.3 |
| `MONSTER_SIGHT` | 20 tiles |
| `MONSTER_REACH` | 0.8 tiles |
| `MONSTER_BITE_DAMAGE` / `MONSTER_BITE_TICKS` | 5 / 15 |
| `MONSTER_SPAWN_TICKS` | 90 |
| `MONSTER_SPAWN_MIN_DISTANCE` | 6 tiles |
| `MAX_DROPS` | 16 |
| `MONEY_DROP_VALUE` | 100 |
| `DROP_LIFETIME_TICKS` | 900 |
| `PICKUP_RADIUS` | 0.5 |
| `KILL_REWARD` | 150 |
| `MAX_MONEY` | 9999 |

## PlayerState (added fields)

| Field | Type | Rules |
|-------|------|-------|
| `money` | 0..9999 | 0 on join; kept on death |
| `weapon` | gun id 0..3 | 0 on join and on respawn |

`ammo` max is the current gun's magazine.

## PlayerInput (added field)

| Field | Type | Rules |
|-------|------|-------|
| `buy` | 0..3 | 0 = none; 1–3 = gun id to buy |

## MonsterState

| Field | Type | Notes |
|-------|------|-------|
| `id` | 40000..65535 | from `MatchState.nextMonsterId` |
| `x`, `y` | float | never inside a wall |
| `heading` | float | wander direction |
| `health` | 0..60 | removed at 0 |
| `targetId` | player id or 0 | re-evaluated every 10 ticks |
| `nextBiteTick` | integer | |
| `nextThinkTick` | integer | |

## Drop

| Field | Type |
|-------|------|
| `id` | integer, from `MatchState.nextDropId` (wraps at 65535) |
| `x`, `y` | float |
| `expiresAtTick` | integer |

## MatchState (added fields)

`monsters: MonsterState[]` (sorted by spawn order), `drops: Drop[]` (oldest first),
`nextMonsterId`, `nextDropId`, `nextMonsterSpawnTick`.

## MapDef (added field)

`monsterSpawns: {x, y}[]` from `m` tiles (floor).

## Gun (static table)

`id`, `name`, `price`, `damage`, `fireIntervalTicks`, `magazine`, `pellets`.

## Events (added)

| Kind | a | b | value |
|------|---|---|-------|
| hit / kill | shooter or monster id | victim player or monster id | damage / 0 |
| pickup (5) | player id | drop id | amount / 10 |
| buy (6) | player id | gun id | 0 |
