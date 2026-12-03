# Contract: Protocol v2 (changes vs [v1](../../001-deathmatch-mvp/contracts/protocol.md))

`PROTOCOL_VERSION = 2`. Everything not listed here is unchanged.

## 0x02 Input entry (10 bytes)

`seq u32`, `buttons u8`, `yaw f32`, `buy u8` (0 none, 1–3 gun id; other values rejected).

## 0x84 Snapshot

```text
type u8, tick u32, ackInputSeq u32, rttMs u16,
playerCount u8, players[playerCount]  (24 bytes each)
monsterCount u8, monsters[monsterCount] (8 bytes each)
dropCount u8, drops[dropCount]          (6 bytes each)
eventCount u8, events[eventCount]       (6 bytes each)
```

Player (24 bytes): v1 fields + `money u16`, `weapon u8`.

Monster (8 bytes): `id u16`, `x u16`, `y u16` (tiles × 256), `health u8`, `flags u8` (reserved, 0).

Drop (6 bytes): `id u16`, `x u16`, `y u16` (tiles × 256).

New event kinds: 5 pickup (a = player, b = drop id, value = dollars / 10), 6 buy (a = player,
b = gun id). For hit and kill, ids ≥ 40000 are monsters.

## Tests required

Round trip for the new fields at boundary values (money 9999, 16 monsters, 16 drops), decoder
rejects `buy > 3`, snapshot size for the worst case (8 players, 16 monsters, 16 drops, 16 events = 527 B) ≤ 533 bytes (16 KB/s at 30 Hz).
