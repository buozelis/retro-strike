# Feature Specification: Deathmatch MVP

**Feature Branch**: `001-deathmatch-mvp`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "First playable online deathmatch: players join from a browser,
spawn on one map, move, shoot, die, respawn, see a kill/death scoreboard, deployed on Playground
so colleagues can play together."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Join a shared map and see other players (Priority: P1)

A colleague opens the game link in a desktop browser, types a player name, and clicks "Play".
They appear at a spawn point inside a retro-looking 3D map and can walk around and look with
keyboard and mouse. Other people who joined the same link appear as sprite characters moving
around in real time. When someone leaves, their character disappears.

**Why this priority**: shared presence in one world is the foundation of online multiplayer and
proves the hosting, connection, and rendering pipeline end to end. Without it nothing else can be
played.

**Independent Test**: open the deployed link in two browsers on different machines, join with
two names, and confirm each player sees the other move around the map smoothly.

**Acceptance Scenarios**:

1. **Given** the game link is open, **When** the player enters a valid name and clicks "Play",
   **Then** they spawn at a spawn point on the map within 5 seconds and can move and look around.
2. **Given** two players are in the match, **When** one moves, **Then** the other sees that
   movement continuously, without characters teleporting or freezing under normal office
   network conditions.
3. **Given** a player walks into a wall, **When** they keep pushing forward, **Then** they slide
   along or stop at the wall and never pass through it.
4. **Given** a player is in the match, **When** they close the tab, **Then** their character
   disappears for everyone else within 5 seconds.
5. **Given** 8 players are already in the match, **When** a 9th person clicks "Play", **Then**
   they see a clear "server full" message and are not placed in the map.

---

### User Story 2 - Shoot, kill, die, and respawn (Priority: P2)

Players carry one weapon. Aiming with the mouse and clicking fires it. Hitting another player
reduces their health; when health reaches zero that player dies, sees who killed them, and
automatically respawns at a spawn point a few seconds later with full health and ammo.

**Why this priority**: combat is the core of deathmatch. It builds directly on shared presence.

**Independent Test**: with two players in the match, one shoots the other until they die; confirm
the victim sees a death screen naming the killer and respawns with full health after the delay.

**Acceptance Scenarios**:

1. **Given** player A aims at player B with a clear line of sight, **When** A fires, **Then** B
   loses health, and both see hit feedback (B: damage indicator, A: hit marker).
2. **Given** a wall is between A and B, **When** A fires toward B, **Then** B takes no damage.
3. **Given** B has 100 health, **When** B is hit 4 times without healing, **Then** B dies.
4. **Given** B has died, **When** 3 seconds pass, **Then** B respawns with full health and a
   full magazine at a spawn point, and is not placed in another player's line of fire when a
   safer spawn point exists.
5. **Given** A's magazine is empty, **When** A presses fire, **Then** nothing is fired; A can
   press reload and fire again after the reload completes.
6. **Given** a player died, **When** the death happens, **Then** every player sees a kill message
   ("A killed B") in a kill feed for a few seconds.

---

### User Story 3 - See the scoreboard (Priority: P3)

While playing, a player holds a key to see a scoreboard listing every player in the match with
their kills and deaths, sorted by kills. The player's own kill count is also always visible on
the HUD.

**Why this priority**: scoring gives the match a goal and makes it fun to compete, but the game
is already playable without it.

**Independent Test**: with two players, one kills the other twice; holding the scoreboard key on
either machine shows 2 kills / 0 deaths for the killer and 0 / 2 for the victim.

**Acceptance Scenarios**:

1. **Given** a player is in the match, **When** they hold the scoreboard key, **Then** a list of
   all current players with name, kills, and deaths appears, sorted by kills (ties by fewer
   deaths), and disappears when the key is released.
2. **Given** a player killed another, **When** the kill happens, **Then** the killer's kills and
   the victim's deaths increase by 1 for everyone within 1 second.
3. **Given** a player leaves and rejoins, **When** they rejoin, **Then** they start at 0 kills and
   0 deaths.

---

### User Story 4 - Play reliably from the shared hosted link (Priority: P4)

The game runs on the team's hosting platform at a stable link that colleagues can open on the
office network or VPN. If the connection drops or the server restarts, players are told what is
happening and can get back in without reloading by hand.

**Why this priority**: the other stories can be demonstrated locally, but the goal is that
colleagues actually play together. Hosting is verified early (see FR-021) even though polishing
reconnection comes last.

**Independent Test**: deploy, have two colleagues join from their own machines, idle without
input for 2 minutes, then continue playing; restart the server and confirm both clients show a
reconnecting state and rejoin automatically.

**Acceptance Scenarios**:

1. **Given** the game is deployed, **When** a colleague opens the link, **Then** the game loads
   and they can join without installing anything.
2. **Given** a player is idle for 2 minutes, **When** they move again, **Then** they are still
   connected and in the match.
3. **Given** the connection is lost, **When** it fails, **Then** the player sees a "reconnecting"
   message and the game retries automatically; on success they rejoin as a new player.
4. **Given** the client and server are different game versions, **When** the player connects,
   **Then** they see a "new version available, please reload" message instead of a broken game.

---

### Edge Cases

- Two players fire at each other in the same instant and both shots would be lethal: the server
  resolves shots in a fixed, deterministic order; the first resolved shot kills, and a dead player
  cannot deal damage.
- A player shoots someone who, on the shooter's screen, was still visible but had just stepped
  behind a wall on the server: the hit counts if it was valid at the moment the shooter saw it,
  up to a fixed maximum delay (a fraction of a second); older shots miss.
- All spawn points are in line of sight of other players: the spawn point farthest from the
  nearest living player is used.
- A player kills themselves (no self-damage weapons in this feature): not possible; no
  self-damage exists.
- Duplicate player names: allowed; the scoreboard shows them as-is (names are display only).
- Empty or overlong names, or names with markup: rejected (empty) or trimmed to 16 characters and
  shown as plain text.
- Player switches browser tab during a match: their character stays in place and can be shot;
  inputs stop until they return.
- Player's browser denies mouse lock: the game shows a "click to play" prompt until lock is
  granted.
- Malformed or flooding messages from a client: ignored or the client is disconnected; the match
  continues for everyone else.
- Server restart: the match resets; all scores are lost (no persistence in this feature).

## Requirements *(mandatory)*

### Functional Requirements

**Joining and presence**

- **FR-001**: Players MUST be able to join the match from a desktop browser by entering a name
  (1–16 characters) and clicking "Play", with no account or installation.
- **FR-002**: The system MUST host exactly one ongoing match that players can join or leave at
  any time; the match never ends on its own.
- **FR-003**: The system MUST allow at most 8 players in the match and show a "server full"
  message to anyone beyond that.
- **FR-004**: The system MUST show every player's character to every other player, with movement
  appearing smooth (no visible teleporting) under normal office network conditions.
- **FR-005**: The system MUST remove a player's character from the match within 5 seconds of
  them leaving or losing connection.

**Movement and map**

- **FR-006**: The game MUST provide one hand-made map of enclosed rooms and corridors sized for
  2–8 players, with at least 8 spawn points spread across it.
- **FR-007**: Players MUST be able to move forward, back, strafe left/right, and turn/look
  horizontally with keyboard and mouse; walls MUST block movement and bullets.
- **FR-008**: The player's own movement MUST respond immediately to input, even with network
  delay, and any correction from the server MUST be small and smooth rather than a visible jump.
- **FR-009**: Mouse sensitivity MUST be adjustable from an in-game settings menu.

**Combat**

- **FR-010**: Each player MUST carry one automatic weapon with a 30-round magazine, unlimited
  reserve ammo, and a 2-second reload triggered by a key or automatically when firing on empty.
- **FR-011**: Each hit MUST deal 25 damage; players start with 100 health; a player at 0 health
  dies.
- **FR-012**: Whether a shot hits MUST be decided by the server, taking into account what the
  shooter saw at the time of firing within a fixed maximum delay; players MUST NOT be able to
  claim hits themselves.
- **FR-013**: Players MUST see feedback for firing (muzzle flash, sound), landing a hit (hit
  marker), and taking damage (screen indicator and health on HUD).
- **FR-014**: When a player dies, every player MUST see a kill-feed entry "Killer killed Victim",
  and the victim MUST see a death screen naming the killer.
- **FR-015**: A dead player MUST respawn automatically after 3 seconds with full health and a full
  magazine, at the spawn point farthest from the nearest living player.

**Scoring and HUD**

- **FR-016**: The system MUST track kills and deaths per player for as long as the player stays
  connected.
- **FR-017**: Holding the scoreboard key MUST show all players with name, kills, and deaths,
  sorted by kills, then fewer deaths.
- **FR-018**: The HUD MUST always show the player's health, ammo in magazine, and kill count.

**Look and feel**

- **FR-019**: The game MUST look like a mid-1990s PC shooter: low resolution with visible pixels,
  a limited colour palette, textured walls and floors, characters drawn as flat sprites, and
  lighting that darkens with distance.

**Hosting and reliability**

- **FR-020**: The game MUST be reachable by colleagues at a single stable link on the team's
  hosting platform (Playground), serving both the game page and the live connection from that
  link.
- **FR-021**: Before combat work begins, a minimal build MUST be deployed and verified on the
  hosting platform: two players can connect from separate machines and stay connected while idle
  for at least 60 seconds.
- **FR-022**: When the connection drops or the server restarts, the client MUST show a
  "reconnecting" state and retry automatically; a successful reconnect rejoins the player as a
  new player.
- **FR-023**: A client with an incompatible game version MUST be refused with a message asking
  the player to reload.
- **FR-024**: The server MUST ignore or disconnect clients that send malformed, oversized, or
  excessively frequent messages, without affecting other players.
- **FR-025**: Player names MUST always be displayed as plain text.

### Key Entities

- **Match**: the single ongoing game session; holds the map, the current players, and the
  elapsed match time. Exists from server start until server stop.
- **Player**: a connected participant; has a display name, health, ammo, alive/dead state,
  respawn countdown, position and facing, kills, and deaths. Exists while connected.
- **Map**: static layout of walls, floors, textures, and spawn points.
- **Spawn Point**: a location and facing on the map where players appear.
- **Shot**: a single fired bullet from a player at a moment in time; resolves to a hit on one
  player or a miss.
- **Kill Event**: who killed whom and when; feeds the kill feed and scoreboard.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A colleague can go from opening the link to moving in the map in under 15 seconds.
- **SC-002**: 8 players can play together for 15 minutes with no unplanned disconnects and no
  player seeing another freeze for more than a quarter of a second.
- **SC-003**: On the reference laptop and browsers defined by the project, the game stays at a
  smooth 60 frames per second for 95% of frames during an 8-player match.
- **SC-004**: With simulated poor network conditions (100 ms delay with occasional spikes), the
  player's own movement still responds immediately and visible position corrections stay small
  (no jumps larger than a quarter of a character width in 95% of cases).
- **SC-005**: Kills and deaths shown on every player's scoreboard match exactly after a
  15-minute 8-player session.
- **SC-006**: In a playtest, at least 4 of 5 colleagues say hits "felt fair" (shots that looked
  on target counted).
- **SC-007**: A player who stays idle for 2 minutes is still connected and can continue playing.

## Assumptions

- Audience is an internal group of colleagues on the office network or VPN; the link does not
  need to be public on the internet, and no login is required.
- Desktop browsers with keyboard and mouse only (latest two versions of Chrome, Firefox, Safari);
  mobile, touch, and gamepad are out of scope.
- Free-for-all only: no teams, rounds, buying, objectives, or multiple rooms (per constitution).
- One weapon only; pickups, health packs, multiple weapons, headshots, jumping, crouching, and
  vertical aiming are out of scope for this feature and may be added later.
- No persistence: scores reset when a player rejoins or the server restarts; no match history.
- No in-game chat or voice.
- Audio is included at a basic level (shots, hits, deaths) and starts after the first click.
- All art and sound are original or freely licensed; nothing is copied from Doom or
  Counter-Strike.
- Dependency: the team's Playground hosting platform must allow a long-lived live connection
  through its routing; FR-021 verifies this before further work. If it does not, the project
  constitution requires a decision on alternative hosting before continuing.
- Tick rate, update rates, bandwidth limits, and lag-compensation limits follow the project
  constitution's Netcode Baseline.
