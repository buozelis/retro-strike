# Feature Specification: Streaks, Headshots, Spawn Protection, Power-ups

**Feature Branch**: `006-streaks-headshots-powerups`

## Requirements

- **FR-001 Kill streaks**: A player's streak counts player kills since their last death. Reaching 2/3/5/7/10 announces DOUBLE KILL / KILLING SPREE / RAMPAGE / UNSTOPPABLE / GODLIKE to everyone.
- **FR-002 Shutdown bounty**: Killing a player on a streak ≥ 3 pays the killer 50 × streak (max 500) on top of normal rewards and announces "SHUT DOWN".
- **FR-003 Headshots**: A hitscan ray within 0.07 tiles of a player's centre deals double damage; the shooter sees and hears a distinct HEADSHOT marker.
- **FR-004 Spawn protection**: For 2 s after joining or respawning a player takes no damage; firing ends it early. Protected players look visibly different.
- **FR-005 Power-ups**: Fixed map points hold DOUBLE DAMAGE (×2 damage, bullets and grenades) and SPEED (×1.5 move speed). Each lasts 10 s and respawns 30 s after pickup. The HUD shows active power-ups with time left.
- **FR-006 Protocol v6**: player flags carry protected/damage/speed bits, plus a streak byte; snapshot carries a power-up availability mask. Worst case ≈ 948 B (≤ 1066 B).
