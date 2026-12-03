# Feature Specification: 16 Players, Grenades, Bigger Shop, Tutorial

**Feature Branch**: `004-capacity-grenades-shop`
**Created**: 2026-12-03
**Input**: "Up people capacity so more people could join (at least 16). Add tutorial at the
bottom so people know they can buy by pressing B. Add more options in the shop. Add grenades."

## User Stories

- **US1 (P1) 16 players**: 16 people can play at once; the 17th gets "server full".
- **US2 (P1) Grenades**: buy grenades, throw with G, they bounce and explode.
- **US3 (P2) Bigger shop**: sniper rifle, armor refill, grenades join the existing items.
- **US4 (P2) Tutorial**: rotating tips at the bottom of the screen teach B, G, M, Tab, R.

## Requirements

- **FR-001**: `MAX_PLAYERS` MUST be 16; the map MUST have 16 spawn points; 16 distinct player
  colours; sockets cap 24; scoreboard fits 16 rows.
- **FR-002**: A grenade costs $200; a player carries at most 3; none on (re)spawn or join.
- **FR-003**: Pressing G throws one grenade (cooldown 15 ticks) from the player along their yaw
  at 8 tiles/s; it slows by 3% per tick, bounces off walls (velocity on that axis reversed and
  halved), and explodes 45 ticks (1.5 s) after the throw.
- **FR-004**: The explosion deals `round(100 × (1 − d / 3.5))` to every living player and monster
  within 3.5 tiles with line of sight from the explosion, the thrower included; armor applies;
  kills credit the thrower (kill reward + wallet steal; self-kill gives nothing).
- **FR-005**: At most 16 live grenades; a throw at the cap is refused.
- **FR-006**: Shop items (buy byte / key): 1 SMG $200, 2 Shotgun $350, 3 Heavy rifle $650,
  4 Sniper $900 (100 dmg, 1 shot per 1.2 s, magazine 5), 5 Health potion $100, 6 Armor refill
  $150 (armor → 100, refused at 100), 7 Grenade $200 (refused at 3).
- **FR-007**: The HUD MUST show the grenade count; thrown grenades and explosions MUST be drawn
  (sprite + flash) with a sound.
- **FR-008**: A tip line at the bottom of the screen MUST cycle every 5 s through: "PRESS B TO
  OPEN THE SHOP", "PRESS G TO THROW A GRENADE", "PRESS M FOR THE MINIMAP", "HOLD TAB FOR
  SCORES", "PRESS R TO RELOAD", "KILL MONSTERS FOR MONEY". It shows during the first 60 s of
  a session and until the player has opened the shop once; H toggles it.
- **FR-009**: The join screen help MUST mention B (shop) and G (grenade).
- **FR-010**: Worst-case snapshot (16 players, 16 monsters, 16 drops, 16 grenades, 24 events)
  MUST stay within 32 KB/s at 30 Hz (≤ 1066 B).

## Success Criteria

- **SC-001**: 16 bots join the live server; a 17th is rejected.
- **SC-002**: Server tick p95 with 16 clients ≤ 8.3 ms; tests cover grenades and new shop items;
  replay determinism holds.
