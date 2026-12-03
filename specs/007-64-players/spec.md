# Feature Specification: 64 Players

**Feature Branch**: `007-64-players` | **Status**: Implemented

## User Story

Up to 64 people can play in the same match; the 65th gets "server full".

## Requirements

- **FR-001**: MAX_PLAYERS = 64; server socket cap 80 (64 + 16 headroom for joins/reconnects).
- **FR-002**: Bandwidth stays ≤ 32 KB/s per client at 64 players (worst case ≤ 1066 B per snapshot at 30 Hz):
  - Other players are sent as compact 8-byte records (id, position at 1/256 tile, yaw at 1/256 turn, flags).
  - Only the recipient's own record carries exact position and private stats (health, ammo, money, weapon, armor, grenades, streak, kills, deaths).
  - Events are chosen per recipient: broadcast events (kills, explosions, announcer, gifts, power-ups) and events involving the recipient first, then shots within 20 tiles; at most 24.
  - Everyone's kills and deaths are sent once a second in a new Scores message.
- **FR-003**: Scoreboard shows the player count and the top 16 with ranks; a local player ranked lower takes the last row.
- **FR-004**: The map keeps 16 spawn points; with more players the spawn chooser picks the point farthest from others, and spawn protection covers crowded spawns.
- **FR-005**: Protocol v7; constitution 1.4.0.

## Success Criteria

- 64 bots connect, the 65th is rejected; server tick p95 ≤ 8.3 ms with 64 clients.
