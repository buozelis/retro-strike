# Implementation Plan: Armor, Money Steal, Health Regen, Potions, Desert Map

**Branch**: `003-armor-desert-map` | **Spec**: [spec.md](./spec.md)

## Summary

Extend the shared simulation (armor, armor pickups, regen, potion, wallet transfer), bump the
protocol to v3, replace the arena with an original desert map, and update HUD, shop, minimap,
and textures.

## Constitution Check (v1.2.0)

| # | Gate | Result |
|---|------|--------|
| 1 | Deterministic simulation in `step` | ✅ all new rules in `packages/shared/src/sim` |
| 2 | Server authoritative; buys are validated inputs | ✅ potion = buy id 4 |
| 3 | Netcode baseline / 16 KB/s | ✅ worst case 521 B (see below) |
| 4 | 60 fps | ✅ ≤ 4 extra billboards |
| 5 | Tests first for shared code | ✅ |
| 6 | Retro look, deathmatch; economy/pickups/armor/regen allowed by VI | ✅ |

## Design

- **Constants**: `MAX_ARMOR 100`, `ARMOR_PICKUP_VALUE 50`, `ARMOR_RESPAWN_TICKS 600`,
  `REGEN_DELAY_TICKS 150`, `REGEN_INTERVAL_TICKS 3` (1 HP each, = 10/s), `POTION_PRICE 100`.
- **State**: `PlayerState.armor`, `PlayerState.lastDamageTick`; `MatchState.armorPickups:
  {x, y, availableAtTick}[]` created from map `a` tiles (max 16).
- **Damage**: one `damagePlayer` path splits damage and sets `lastDamageTick`.
- **Shop**: `ShopItem.Potion = 4`; input `buy` accepts 1–4.
- **Steal**: in `damagePlayer` on a player kill: `addMoney(killer, victim.money + KILL_REWARD)`,
  `victim.money = 0`. The HUD shows "+$" from the killer's wallet change between snapshots.
- **Protocol v3**: player record 25 B (+ `armor u8`); monster record 7 B (reserved flags byte
  dropped); after drops a `u16` bitmask of available armor pickups (bit i = map pickup i).
  Worst case 12 + 8·25 + 1 + 16·7 + 1 + 16·6 + 2 + 1 + 16·6 = 521 B.
- **Map**: `ARENA` keeps its export name (it is "the match map") but becomes the desert map
  `"sandstorm"`: `#` sandstone, `2` wooden crates, `3` plaster tunnels, `a` armor pickups.
  New textures: sandstone, crate, plaster; sand floor; pale sky ceiling.
- **Client**: armor HUD number, armor-vest billboard sprite, minimap armor dots, shop row 4.
