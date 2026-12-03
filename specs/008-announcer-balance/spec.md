# Feature Specification: Voice Announcer, Multi-kills, Heavy Rifle Balance

**Feature Branch**: `008-announcer-balance`

## Requirements

- **FR-001 Multi-kills**: Player kills each within 4 s of the previous one form a chain: 2 DOUBLE KILL, 3 MULTI KILL, 4 MEGA KILL, 5 ULTRA KILL, 6+ MONSTER KILL. Dying ends the chain.
- **FR-002 Streaks**: Streak announcements move to UT-style lengths: 3 KILLING SPREE, 5 RAMPAGE, 7 DOMINATING, 10 UNSTOPPABLE, 15 GODLIKE.
- **FR-003 First blood**: The first player kill since the server was last empty announces FIRST BLOOD.
- **FR-004 Voice**: Announcements are spoken by a deep announcer voice generated in the browser (Web Speech API; no recorded assets): multi-kills, streaks, first blood, headshot, shutdown, for the local player; others only for MONSTER KILL, GODLIKE and FIRST BLOOD. Speech never queues up behind (stale lines are dropped). The voice can be muted (V key) and the choice persists.
- **FR-005 Heavy rifle**: 34 damage every 3 ticks (340 DPS, 30 rounds) so it beats the starter rifle (250 DPS) as a $650 gun should.
- **FR-006**: Protocol v8 (new event kinds MultiKill 14, FirstBlood 15, both broadcast).
