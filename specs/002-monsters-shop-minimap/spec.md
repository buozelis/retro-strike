# Feature Specification: Monsters, Money, Gun Shop, and Minimap

**Feature Branch**: `002-monsters-shop-minimap`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Add a minimap and add extra enemies that drop money and add a shop where you can buy better guns"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fight monsters that drop money (Priority: P1)

Besides other players, monsters roam the map. They hunt the nearest player they can see and hurt
them up close. When a player kills a monster, it drops money on the floor; walking over it adds
it to that player's wallet.

**Why this priority**: monsters are the source of money; without them the shop has nothing to
spend. They also make the map lively when only one or two people are playing.

**Independent Test**: join alone, shoot a monster until it dies, walk over the drop, and see the
wallet on the HUD go up.

**Acceptance Scenarios**:

1. **Given** a running match, **When** fewer than the target number of monsters are alive,
   **Then** new monsters appear at monster spawn points that are not in view of or near a player.
2. **Given** a monster sees a player, **When** time passes, **Then** it walks toward that player
   and, once close, deals damage over time; it never walks through walls.
3. **Given** a player shoots a monster enough times, **When** its health reaches zero,
   **Then** it disappears and a money drop appears where it died.
4. **Given** a money drop on the floor, **When** any living player touches it, **Then** that
   player's wallet increases by the drop's value and the drop disappears for everyone.
5. **Given** a player is killed by a monster, **Then** the player dies and respawns as usual,
   their deaths count goes up, no player gets a kill, and the kill feed says a monster did it.

---

### User Story 2 - Buy better guns in the shop (Priority: P2)

A player opens the shop at any time while alive, sees the guns with their prices, and buys one
with money from the wallet. The new gun replaces the current one immediately with a full
magazine. Bought guns are lost on death; the player respawns with the free starter rifle.

**Why this priority**: gives money its purpose and adds progression within a life.

**Independent Test**: collect enough money, open the shop, buy the shotgun, and see the HUD,
weapon sprite, and firing behaviour change while the wallet drops by the price.

**Acceptance Scenarios**:

1. **Given** an alive player, **When** they press the shop key, **Then** a shop menu lists every
   gun with its price and marks the ones they cannot afford.
2. **Given** enough money, **When** the player picks a gun, **Then** the wallet decreases by the
   price, the gun is equipped with a full magazine, and the menu closes.
3. **Given** not enough money, **When** the player picks a gun, **Then** nothing is bought and the
   wallet is unchanged.
4. **Given** a player with a bought gun, **When** they die, **Then** they respawn with the
   starter rifle and keep their money.
5. **Given** a dead player, **When** they try to buy, **Then** nothing happens.

---

### User Story 3 - Minimap (Priority: P3)

A small map in a screen corner shows the walls around the player, the player's own position and
facing, monsters, and money drops, so players can find monsters and loot.

**Why this priority**: helpful navigation, but the game is playable without it.

**Independent Test**: walk around and check the minimap arrow moves and turns with the player and
that nearby monsters and drops appear as marks.

**Acceptance Scenarios**:

1. **Given** a player in the match, **Then** the minimap shows the map layout around them and an
   arrow for their own position and facing, updated every frame.
2. **Given** monsters and money drops nearby, **Then** they appear on the minimap with distinct
   colours.
3. **Given** other human players, **Then** they are NOT shown on the minimap (it is free-for-all;
   showing rivals through walls would be unfair).
4. **Given** the minimap is in the way, **When** the player presses the minimap key, **Then** it
   hides; pressing again shows it.

### Edge Cases

- Two players touch the same money drop in the same moment: exactly one gets it (decided the
  same way every time, lowest player number first).
- Money drops nobody collects disappear after 30 seconds.
- The maximum number of monsters or drops is reached: no new ones appear until some are gone.
- A monster's target dies or leaves: it picks a new visible target or wanders.
- A player buys a gun while reloading: the reload is cancelled and the new gun has a full magazine.
- A player leaves: their money and guns are gone; rejoining starts at zero money (like score).
- Monsters do not hurt each other and players' shots that hit a monster stop there (they do not
  pass through to a player behind it).

## Requirements *(mandatory)*

### Functional Requirements

**Monsters and money**

- **FR-001**: The match MUST keep up to 6 monsters alive at once when at least one player is
  present, spawning a new one at most every 3 seconds, at a monster spawn point at least 6 tiles
  from every living player.
- **FR-002**: A monster MUST have 60 health, chase the nearest living player it can see, move
  slower than players, and stay out of walls.
- **FR-003**: A monster within reach of a player MUST deal 10 damage per second to that player.
- **FR-004**: Player shots MUST damage monsters with the same hit rules as players (closest thing
  hit before a wall takes the damage).
- **FR-005**: A monster killed by a player MUST leave a money drop worth $100 at its position.
- **FR-006**: A living player touching a money drop MUST collect it; ties go to the lowest player
  number. Uncollected drops MUST disappear after 30 seconds.
- **FR-007**: Killing another player MUST also reward the killer with $150.
- **FR-008**: The wallet MUST start at $0 on join, MUST be kept through death, and MUST NOT exceed
  $9,999.
- **FR-009**: Deaths caused by monsters MUST count as deaths, give no one a kill, and appear in the
  kill feed as "MONSTER killed <name>".

**Shop and guns**

- **FR-010**: Four guns MUST exist:

  | Gun | Price | Damage per hit | Fire rate | Magazine | Note |
  |-----|-------|----------------|-----------|----------|------|
  | Rifle (starter) | free | 25 | 10 per second | 30 | current gun |
  | SMG | $200 | 18 | 15 per second | 40 | fast, weaker |
  | Shotgun | $350 | 12 × 7 pellets | 1.5 per second | 8 | spread, strong up close |
  | Heavy rifle | $650 | 40 | 6 per second | 20 | 3 hits kill |

- **FR-011**: A living player MUST be able to open and close the shop with a key while playing and
  buy a gun with a number key, without leaving mouse-look.
- **FR-012**: Buying MUST be validated by the server: enough money and alive. A successful buy
  takes the money, equips the gun with a full magazine, and cancels any reload.
- **FR-013**: On respawn the player MUST hold the starter rifle.
- **FR-014**: The HUD MUST show the wallet amount and the current gun's name; the first-person
  weapon picture MUST differ per gun.

**Minimap**

- **FR-015**: A minimap MUST be drawn in a screen corner in the same retro pixel style, showing
  walls within about 10 tiles, the player's position and facing, monsters, and money drops.
- **FR-016**: The minimap MUST NOT show other human players.
- **FR-017**: A key MUST toggle the minimap on and off.

**General**

- **FR-018**: Monster and drop behaviour MUST be identical for every player (decided by the
  server; same inputs give the same results).
- **FR-019**: Monsters, drops, and the scoreboard MUST keep the game at 60 frames per second on the
  reference machine with 8 players, 6 monsters, and a full set of drops.
- **FR-020**: Monster, gun, and drop art MUST be original, in the game's palette.

### Key Entities

- **Monster**: a computer-controlled enemy with a position, health, and current target.
- **Money drop**: a pickup on the floor with a value and an expiry time.
- **Wallet**: a player's current money (0–9,999).
- **Gun type**: name, price, damage, fire rate, magazine size, pellets per shot.
- **Monster spawn point**: a map location where monsters may appear.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new player can kill their first monster, collect the money, and buy the SMG within
  5 minutes of joining.
- **SC-002**: With 8 players and 6 monsters, frame rate stays at 60 fps (p95 frame time within the
  existing budget) and the server never falls behind.
- **SC-003**: In a playtest, every player correctly names which gun is best at short range
  (shotgun) after one session.
- **SC-004**: Collected money and purchases always show the same amount on the player's HUD and on
  the server (no case where money is shown but cannot be spent).

## Assumptions

- Shop is usable anywhere on the map (no buy zones) because there are no rounds or teams.
- Only one gun is held at a time; buying replaces it. Ammo is unlimited, as before.
- Monster count does not grow with player count in this version (fixed target of 6).
- Shotgun spread uses a fixed pellet pattern rather than random spread, so shots are predictable.
- Shop key B, minimap key M, guns bought with 1–3 (SMG, shotgun, heavy rifle) while the shop is open; the rifle is the free starter.
- Existing 32×32 arena is reused; monster spawn points are added to it.
