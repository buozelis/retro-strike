# Plan: 16 Players, Grenades, Bigger Shop, Tutorial

**Constitution**: v1.3.0 (16 players, 32 KB/s, ≤ 16 grenades). All gates pass.

## Protocol v4 (changes vs v3)

- Input `buttons` bit 6 = throw grenade (bit 7 still reserved). `buy` accepts 1–7.
- Player record 26 B: v3 + `grenades u8`.
- After the drops and armor mask: `grenadeCount u8`, grenades × 6 B (`id u16`, `x u16`, `y u16`
  in 1/256 tile).
- Event 8 explode: a = thrower, b = grenade id. The client places the blast at that grenade's
  last known position.
- Worst case: 12 + 16·26 + 1 + 16·7 + 1 + 16·6 + 2 + 1 + 16·6 + 1 + 24·6 = 883 B ≈ 26.5 KB/s.

## State

- `PlayerState.grenades`, `PlayerState.nextThrowTick`.
- `GrenadeState {id, ownerId, x, y, vx, vy, explodeAtTick}`; `MatchState.grenades`,
  `MatchState.nextGrenadeId` (wraps 1..65535).
- `GunId.Sniper = 4`; `ShopItem` 1–7 as in the spec.

## Work split (parallel)

- **Lead**: shared interfaces + protocol v4, grenade simulation, shop items, tests.
- **Subagent A (client)**: tutorial tip bar, 7-item shop UI + keys 1–7, G key, H toggle, HUD
  grenade count, sniper weapon sprite, grenade + explosion sprites and sound, join-screen help.
- **Subagent B (capacity)**: 16 spawn points in the map, 16 tints, sockets 24, server-full text,
  scoreboard for 16, 16-client bench + bots, capacity tests.
