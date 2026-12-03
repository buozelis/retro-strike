# Feature Specification: Armor, Money Steal, Health Regen, Potions, Desert Map

**Feature Branch**: `003-armor-desert-map`
**Created**: 2026-12-03
**Status**: Draft
**Input**: "Add armor both when you spawn in with 100 and that you can pick up on map. Also when you
kill someone who has money you steal their money automatically. Also change the map, a Dust
2x2-like map. Also health regen after like 5 seconds if you don't get killed. Also add health
potion into shop for $100."

## User Scenarios & Testing

### User Story 1 - Armor (Priority: P1)

Players spawn with 100 armor that soaks up half of every hit. Armor pickups lie on the map.

**Acceptance Scenarios**:

1. **Given** a fresh spawn, **When** the HUD shows, **Then** armor reads 100.
2. **Given** 100 armor, **When** hit by a 25-damage rifle shot, **Then** health −13, armor −12.
3. **Given** armor below 100, **When** walking over an armor pickup, **Then** armor +50 (max 100)
   and the pickup disappears for 20 s. With full armor the pickup stays.

### User Story 2 - Money steal (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a victim with $500, **When** a player kills them, **Then** the killer gets $500 +
   $150 and the victim has $0.
2. **Given** a monster kills a player, **Then** the player keeps their money.

### User Story 3 - Health regen and potion (Priority: P2)

**Acceptance Scenarios**:

1. **Given** 40 health and no damage for 5 s, **Then** health rises 10 per second up to 100.
2. **Given** damage taken, **Then** the 5 s wait restarts.
3. **Given** $100 and less than full health, **When** buying a potion (shop key 4), **Then**
   health becomes 100 and $100 is taken. At full health or with less than $100 nothing happens.

### User Story 4 - Desert map (Priority: P2)

An original desert-themed map in the spirit of classic two-site Counter-Strike maps: two site
rooms, a middle lane, long and short routes, side tunnels, crates, sandy walls and floor, pale
sky ceiling. Not a copy of any existing map layout.

**Acceptance Scenarios**:

1. **Given** a join, **Then** the new map is shown with sand textures, 8 spawn points, monster
   spawns, armor pickups, and every floor tile reachable.

## Requirements

- **FR-001**: Players MUST spawn (and respawn) with 100 armor (max 100).
- **FR-002**: Damage to a player with armor MUST be split: armor absorbs `min(armor, floor(d/2))`,
  health takes the rest. Applies to shots and monster bites.
- **FR-003**: Armor pickups at fixed map points MUST give +50 armor (cap 100) to a living player
  with armor below 100 who touches them (lowest id first), then reappear after 20 s.
- **FR-004**: When a player kills another player, the killer MUST receive the victim's whole
  wallet plus $150 (cap $9999); the victim's wallet becomes $0. Monster kills take nothing.
- **FR-005**: A living player who took no damage for 5 s MUST regain 10 health per second up to 100.
- **FR-006**: The shop MUST sell a health potion for $100 (key 4) that sets health to 100; refused
  when dead, at full health, or with too little money.
- **FR-007**: The HUD MUST show armor; the minimap MUST show available armor pickups.
- **FR-008**: The match map MUST be replaced with an original desert map (32×32, 8 spawns,
  ≥ 8 monster spawns, 4 armor pickups) with new sand-coloured textures.
- **FR-009**: Everything above MUST be decided in the shared deterministic simulation and stay
  within the 16 KB/s snapshot budget.

## Success Criteria

- **SC-001**: All rules above covered by unit tests; replay determinism still holds.
- **SC-002**: Worst-case snapshot ≤ 533 bytes; frame p95 and tick p95 stay within budget.
