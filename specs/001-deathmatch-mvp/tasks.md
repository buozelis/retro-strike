---

description: "Task list for Deathmatch MVP"
---

# Tasks: Deathmatch MVP

**Input**: Design documents from `specs/001-deathmatch-mvp/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: REQUIRED for `packages/shared` simulation and protocol code and for server netcode
(constitution Principle V overrides the template's "tests optional" default). Write each test
task before or alongside its implementation task.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Paths follow plan.md: `packages/shared`, `packages/server`, `packages/client`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Monorepo, tooling, and the `npm run check` gate

- [X] T001 Create root `package.json` with npm workspaces (`packages/*`), engines Node 22, and scripts `dev`, `build`, `start`, `check` (tsc -b + eslint + vitest run), `test`, `package`, `bots`, `bench:server` in package.json
- [X] T002 [P] Create `tsconfig.base.json` (strict, ES2022, moduleResolution bundler) and project-reference tsconfigs in packages/shared/tsconfig.json, packages/server/tsconfig.json, packages/client/tsconfig.json
- [X] T003 [P] Create workspace manifests packages/shared/package.json, packages/server/package.json (dependency `ws`), packages/client/package.json (dev dependency `vite`)
- [X] T004 [P] Create eslint.config.js with typescript-eslint, `max-lines: 300` (warn), and for `packages/shared/**` `no-restricted-globals`/`no-restricted-properties` banning `Date`, `performance`, `Math.random`, `window`, `document`, `process`, `setTimeout`, `setInterval` (research.md R8)
- [X] T005 [P] Create vitest.config.ts (Vitest 4 replaced workspace files) covering packages/shared/test, packages/server/test, packages/client/test
- [X] T006 [P] Create packages/client/index.html (canvas, join form root) and packages/client/vite.config.ts with dev proxy `/ws` → `ws://localhost:3000`
- [X] T007 [P] Update .gitignore and create .dockerignore (node_modules, dist, *.zip) and an ASSETS.md table header (asset, source, licence)

**Checkpoint**: `npm install && npm run check` succeeds on empty packages

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Movement-only simulation, protocol, server, minimal client, and the Playground
smoke test (FR-021, quickstart Q1). Must finish before any user story.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete, including T036.

### Shared core

- [X] T008 [P] Implement constants from data-model.md "Constants" table in packages/shared/src/constants.ts
- [X] T009 [P] Implement mulberry32 PRNG (`nextUint32`, `nextInt(max)`) operating on data-model.md `MatchState.rngState` in packages/shared/src/rng.ts, with tests in packages/shared/test/rng.test.ts (same seed ⇒ same sequence)
- [X] T010 [P] Implement angle helpers (`normalizeYaw` to [-π, π), `forwardVector`, `rightVector`) in packages/shared/src/angle.ts, with tests in packages/shared/test/angle.test.ts
- [X] T011 Implement `MapDef` and ASCII-grid parser (`#`/digit walls, `.` floor, `S`+direction spawns) producing data-model.md `MapDef.tiles` and `MapDef.spawns` in packages/shared/src/map/map.ts, with tests in packages/shared/test/map.test.ts
- [X] T012 Author the MVP arena (rooms + corridors, ~32×32 tiles, ≥ 8 spawns per data-model.md `MapDef.spawns`, ≥ 3 wall texture ids) in packages/shared/src/map/arena.ts
- [X] T013 [P] Implement circle-vs-tile collision with axis-separated sliding using `PLAYER_RADIUS`, keeping data-model.md `PlayerState.x`/`PlayerState.y` out of walls, in packages/shared/src/map/collide.ts, with tests in packages/shared/test/collide.test.ts (wall slide, corner, never inside wall)
- [X] T014 [P] Implement DDA grid raycast (`castRay` → distance + tile hit + side, `hasLineOfSight`) in packages/shared/src/map/raycast.ts, with tests in packages/shared/test/raycast.test.ts
- [X] T015 Define `MatchState`, `PlayerState`, `MatchEvent`, `PlayerInput` types and `createMatch(seed)` per data-model.md (`MatchState.tick`, `MatchState.rngState`, `MatchState.players`, `MatchState.nextPlayerId`, `MatchState.events`, all `PlayerState` fields) in packages/shared/src/sim/state.ts
- [X] T016 Implement `sanitizeName` (data-model.md `PlayerState.name`), `addPlayer` (assigns data-model.md `PlayerState.id` from `MatchState.nextPlayerId`, keeps `MatchState.players` sorted by id, enforces `MAX_PLAYERS`), `removePlayer` in packages/shared/src/sim/players.ts, with tests in packages/shared/test/players.test.ts (trim, control chars, empty rejected, 16-char cap, ids never reused, 9th player refused)
- [X] T017 Implement `applyMovement(player, input)` using data-model.md `PlayerInput.moveForward`, `PlayerInput.moveRight`, `PlayerInput.yaw` (normalized via angle.ts, diagonal normalized to `MOVE_SPEED`) and collide.ts in packages/shared/src/sim/movement.ts, with tests in packages/shared/test/movement.test.ts
- [X] T018 Implement `step(state, inputsByPlayerId, tick)` (clear `MatchState.events`, apply inputs in player-id order, update data-model.md `PlayerState.lastInputSeq` honouring `PlayerInput.seq` ordering, increment `MatchState.tick`) in packages/shared/src/sim/step.ts, with tests in packages/shared/test/step.test.ts
- [X] T019 [P] Implement FNV-1a hash over bytes in packages/shared/src/hash.ts, with tests in packages/shared/test/hash.test.ts

### Protocol (contracts/protocol.md)

- [X] T020 [P] Define `PROTOCOL_VERSION = 1` in packages/shared/src/protocol/version.ts and message type/union definitions in packages/shared/src/protocol/messages.ts
- [X] T021 [P] Implement reusable little-endian `Writer` (pre-allocated, growable, `u8/u16/u32/f32/str`) in packages/shared/src/protocol/writer.ts and bounds-checked `Reader` (throws on truncation) in packages/shared/src/protocol/reader.ts
- [X] T022 Implement encode/decode for Hello, Input (1–3 entries, `buttons` bit layout, reserved bits rejected, non-finite yaw rejected per data-model.md `PlayerInput.yaw`), Pong, Welcome, Reject, Roster, Snapshot (21-byte player records incl. `PlayerState.health`, `PlayerState.ammo`, `PlayerState.kills`, `PlayerState.deaths`, alive/reloading flags; 6-byte events), Ping, Shutdown in packages/shared/src/protocol/codec.ts
- [X] T023 Write round-trip and malformed-input tests for every message type in packages/shared/test/protocol.test.ts (boundary values, truncated frames, 17-char names, reserved bits, NaN/Infinity yaw)

### Server

- [X] T024 [P] Implement JSON-lines logger (`log(level, event, fields)`) in packages/server/src/log.ts
- [X] T025 [P] Implement HTTP handler: static files from packages/client/dist (index.html no-cache, hashed assets long cache), `GET /healthz` per contracts/http.md, 404 otherwise, in packages/server/src/http.ts
- [X] T026 [P] Implement fixed-timestep 30 Hz game loop (hrtime accumulator, max catch-up 5 ticks, tick-duration samples for p95) in packages/server/src/game-loop.ts
- [X] T027 Implement per-socket `Connection` (5 s Hello timeout, version check → Reject(2), name check → Reject(3), input queue max 6 applying entries with `seq > lastInputSeq` per data-model.md `PlayerInput.seq`, WebSocket ping every 15 s and terminate after 2 missed pongs) in packages/server/src/connection.ts
- [X] T028 Implement `Match` (owns `MatchState`, join → Welcome + Roster broadcast, leave → remove + Roster broadcast, per tick: gather inputs, `step`, encode one Snapshot per client with its `ackInputSeq`) in packages/server/src/match.ts
- [X] T029 Implement entry point: read `PORT` (default 3000), create http server + `ws` server on `/ws` with `maxPayload: 1024`, start loop, `SIGTERM` → broadcast Shutdown, close sockets (1001), exit within 5 s, in packages/server/src/main.ts
- [X] T030 Write server integration test: two in-process clients connect, Hello, receive Welcome/Roster, send inputs, observe each other's movement in snapshots; leaving client removed within 5 s, in packages/server/test/match.integration.test.ts

### Minimal client + deployment

- [X] T031 [P] Implement socket wrapper deriving `ws:`/`wss:` URL from `window.location`, binary send/receive via codec, in packages/client/src/net/socket.ts
- [X] T032 [P] Implement temporary top-down debug view (dots for players, map tiles) in packages/client/src/render/debug-topdown.ts
- [X] T033 Implement minimal client boot (name prompt → Hello → WASD input at 30 Hz → debug view from snapshots) in packages/client/src/main.ts
- [X] T034 Create multi-stage Dockerfile (node:22-alpine; build stage `npm ci && npm run check && npm run build`; runtime stage prod deps + dist; `CMD node packages/server/dist/main.js`; `EXPOSE 3000`) in Dockerfile
- [X] T035 Implement `npm run package` producing `retro-strike.zip` via `git archive HEAD` in scripts/package.sh
- [X] T036 Deploy zip to Playground (web console, port 3000, single replica) and run quickstart.md Q1: two machines connect, idle ≥ 60 s, `/healthz` 200; record result and app URL in specs/001-deathmatch-mvp/quickstart.md. STOP and amend constitution if WebSockets fail

**Checkpoint**: Hosting verified; movement-only multiplayer works end to end

---

## Phase 3: User Story 1 - Join a shared map and see other players (Priority: P1) 🎯 MVP

**Goal**: Retro first-person view of a shared map with smooth local and remote movement, join
screen, and "server full" handling.

**Independent Test**: Two browsers on different machines join the deployed link and see each
other move smoothly; walls block; closing a tab removes the player; 9th client sees "server full"
(quickstart Q2).

### Tests for User Story 1

- [X] T037 [P] [US1] Write prediction/reconciliation tests (replay of unacked inputs, correction offset decays over ~100 ms, no correction when server agrees) in packages/client/test/prediction.test.ts
- [X] T038 [P] [US1] Write interpolation tests (render time = now − 100 ms, lerp between bracketing snapshots, yaw wrap-around, hold last when starved) in packages/client/test/interpolation.test.ts
- [X] T039 [P] [US1] Implement network emulator (delay, ±jitter, +200 ms spikes on 1% of messages, deterministic seed) in packages/server/test/support/net-emulator.ts
- [X] T040 [US1] Write netcode movement test under emulated 100 ms RTT: p95 local correction ≤ 0.25 units, no remote freeze > 250 ms (constitution Principle II) in packages/server/test/netcode.movement.test.ts

### Renderer (benchmark first, research.md R2)

- [X] T041 [P] [US1] Implement fixed 256-colour palette and 32-level distance shade tables in packages/client/src/render/palette.ts
- [X] T042 [P] [US1] Implement procedural 64×64 wall/floor/ceiling textures from the palette (≥ 3 wall types matching arena.ts ids) in packages/client/src/render/textures.ts
- [X] T043 [US1] Implement software raycaster: walls via shared raycast.ts, floor/ceiling casting, distance shading, into a reused 320×200 `Uint32Array` + per-column depth buffer, blit via `putImageData`, CSS `image-rendering: pixelated`, in packages/client/src/render/raycaster.ts
- [X] T044 [US1] Implement `?bench=1` page: 60 s scripted camera path with 8 dummy sprites, report p95 frame time on screen and console, in packages/client/src/bench.ts; run on reference machine and record numbers in specs/001-deathmatch-mvp/research.md (R2 risk control: revisit if p95 > 10 ms)
- [X] T045 [P] [US1] Create original indexed player sprite as pixel art in code (24×40, palette indices, no image file) in packages/client/src/render/player-sprite.ts and list it in ASSETS.md
- [X] T046 [US1] Implement billboard sprite rendering with per-column depth test and per-player palette tint in packages/client/src/render/sprites.ts
- [X] T047 [P] [US1] Implement bitmap font renderer for HUD text and names (text only, never HTML) in packages/client/src/render/font.ts

### Input, netcode, UI

- [X] T048 [P] [US1] Implement controls: WASD, mouse yaw via Pointer Lock with "click to play" fallback, sensitivity multiplier, produce `PlayerInput` per client tick in packages/client/src/input/controls.ts
- [X] T049 [US1] Implement prediction + reconciliation using shared `applyMovement` and Snapshot `ackInputSeq` (data-model.md `PlayerState.lastInputSeq`) in packages/client/src/net/prediction.ts
- [X] T050 [US1] Implement snapshot buffer and 100 ms remote interpolation in packages/client/src/net/interpolation.ts
- [X] T051 [US1] Send Input messages with the last 3 inputs (newest first) per contracts/protocol.md in packages/client/src/net/socket.ts
- [X] T052 [P] [US1] Implement join screen (name field validated per data-model.md `PlayerState.name`, Play button, "server full" message on Reject(1), "invalid name" on Reject(3)) in packages/client/src/ui/join-screen.ts
- [X] T053 [P] [US1] Implement settings menu (Esc) with mouse sensitivity slider saved to localStorage in packages/client/src/ui/settings.ts
- [X] T054 [P] [US1] Implement dev overlay (FPS, p95 frame time, server tick time, ping), hidden in production builds, in packages/client/src/ui/dev-overlay.ts
- [X] T055 [US1] Replace debug view with raycaster + sprites in the frame loop (requestAnimationFrame render, fixed 30 Hz client tick for input/prediction, no per-frame allocations) in packages/client/src/main.ts
- [X] T056 [US1] Enforce `MAX_PLAYERS`: Reject(1) for 9th Hello in packages/server/src/connection.ts and implement headless bot clients (`npm run bots -- N`) in packages/server/tools/bots.ts
- [ ] T057 [US1] Redeploy to Playground and run quickstart.md Q2 on two machines

**Checkpoint**: User Story 1 fully functional — MVP demoable

---

## Phase 4: User Story 2 - Shoot, kill, die, and respawn (Priority: P2)

**Goal**: One automatic hitscan weapon, server-authoritative hits with lag compensation, death
screen, kill feed, automatic respawn.

**Independent Test**: Two players; one shoots the other until death; victim sees killer's name
and respawns after 3 s with full health and ammo; walls block shots (quickstart Q3).

### Tests for User Story 2

- [X] T058 [P] [US2] Write weapon state machine tests (fire rate, ammo decrement, auto-reload on empty, reload key, fire ignored while reloading, death cancels reload) in packages/shared/test/weapon.test.ts
- [X] T059 [P] [US2] Write combat tests (hit in line of sight, blocked by wall, closest target wins, 4 hits kill, dead players cannot fire, simultaneous lethal shots resolved in player-id order) in packages/shared/test/combat.test.ts
- [X] T060 [P] [US2] Write spawn selection tests (farthest from nearest living player, PRNG tie-break deterministic, no living players) in packages/shared/test/spawn.test.ts
- [X] T061 [P] [US2] Write lag-compensation tests (rewind = clamp(RTT + 100 ms, 0, 200 ms) in whole ticks, see research.md R7, uses historical positions, never client-claimed ticks) in packages/server/test/lag-comp.test.ts

### Implementation for User Story 2

- [X] T062 [P] [US2] Implement weapon state machine on data-model.md `PlayerState.ammo`, `PlayerState.reloadDoneTick`, `PlayerState.nextFireTick` using `PlayerInput.fire` and `PlayerInput.reload` in packages/shared/src/sim/weapon.ts
- [X] T063 [P] [US2] Implement `resolveShot(state, shooterId, targetPositions)` hitscan vs circles before first wall, applying `DAMAGE_PER_HIT` to data-model.md `PlayerState.health` and transitioning `PlayerState.life` to dead at 0 health, emitting `MatchEvent` shot/hit/kill, in packages/shared/src/sim/combat.ts
- [X] T064 [P] [US2] Implement `chooseSpawnPoint` (data-model.md `SpawnPoint` selection rule, ties via `MatchState.rngState`) and `respawnPlayer` (full health/ammo, sets `PlayerState.respawnAtTick` to null, emits respawn event) in packages/shared/src/sim/spawn.ts
- [X] T065 [US2] Integrate weapon, combat (with optional rewound target positions), death (`PlayerState.respawnAtTick = tick + RESPAWN_TICKS`), and respawn into `step`; addPlayer spawns via `chooseSpawnPoint`, in packages/shared/src/sim/step.ts with new cases in packages/shared/test/step.test.ts
- [X] T066 [US2] Implement per-player position history ring buffer (7 ticks) and rewind lookup in packages/server/src/lag-comp.ts
- [X] T067 [US2] Send Ping every 1 s, compute RTT EWMA from Pong, include `rttMs` in snapshots, in packages/server/src/connection.ts
- [X] T068 [US2] Wire lag compensation into the tick (record history after step, pass rewound positions for shooters) in packages/server/src/match.ts
- [X] T069 [US2] Write replay determinism test: record 8-player scripted input log (move + fire + deaths), run twice, assert identical hash of encoded snapshots every tick (quickstart Q8) in packages/shared/test/replay.test.ts
- [X] T070 [P] [US2] Implement synthesized sound effects (shot, hit, death, respawn) with AudioContext resumed on first gesture in packages/client/src/audio/sfx.ts
- [X] T071 [US2] Implement HUD: health, ammo, crosshair, hit marker, damage indicator, local muzzle flash on fire input in packages/client/src/render/hud.ts
- [X] T072 [US2] Implement kill feed ("A killed B", ~4 s) and death screen naming killer with respawn countdown, driven by snapshot events and Roster names, in packages/client/src/render/hud.ts
- [X] T073 [US2] Route snapshot events (shot/hit/kill/respawn) to HUD and sfx; render dead players as hidden in packages/client/src/main.ts
- [ ] T074 [US2] Redeploy and run quickstart.md Q3 with two machines

**Checkpoint**: User Stories 1 and 2 both work

---

## Phase 5: User Story 3 - See the scoreboard (Priority: P3)

**Goal**: Kill/death tracking, hold-to-show scoreboard, kill count on HUD.

**Independent Test**: One player kills another twice; both scoreboards show 2/0 and 0/2; rejoin
resets to 0/0 (quickstart Q4).

- [X] T075 [US3] Write scoring tests (kill increments killer `kills` and victim `deaths`, rejoin starts at 0/0) in packages/shared/test/scoring.test.ts
- [X] T076 [US3] Increment data-model.md `PlayerState.kills` and `PlayerState.deaths` on kill events in packages/shared/src/sim/combat.ts
- [X] T077 [P] [US3] Implement scoreboard overlay (hold Tab; name, kills, deaths; sorted by kills desc then deaths asc; names via font.ts) in packages/client/src/ui/scoreboard.ts
- [X] T078 [US3] Add always-visible own kill count to HUD in packages/client/src/render/hud.ts
- [ ] T079 [US3] Redeploy and run quickstart.md Q4

**Checkpoint**: All gameplay stories functional

---

## Phase 6: User Story 4 - Play reliably from the shared hosted link (Priority: P4)

**Goal**: Reconnect flow, version mismatch handling, graceful shutdown, abuse limits, logging.

**Independent Test**: Idle 2 minutes and keep playing; restart the Playground app and clients
reconnect automatically; old client gets "please reload" (quickstart Q5).

### Tests for User Story 4

- [ ] T080 [P] [US4] Write limits tests (oversize frame closes, 61st message/s dropped, sustained 3× rate → Reject(4), 10 malformed in 10 s → close, 13th socket → 503) in packages/server/test/limits.test.ts
- [ ] T081 [P] [US4] Write lifecycle integration tests (version mismatch → Reject(2), no Hello in 5 s → closed, SIGTERM path sends Shutdown, `/healthz` < 1 s with 8 bots) in packages/server/test/lifecycle.integration.test.ts

### Implementation for User Story 4

- [ ] T082 [US4] Implement rate limiter, malformed-message counter, connection cap (12, HTTP 503 on upgrade), and `Origin` check (enforced when `NODE_ENV=production`) in packages/server/src/limits.ts and apply in packages/server/src/main.ts and packages/server/src/connection.ts
- [ ] T083 [US4] Add log events (connect, disconnect, reject with reason, error) and 60 s summary (players, tickP95Ms, tickOverruns, bytesOutPerSec) in packages/server/src/match.ts and packages/server/src/log.ts
- [ ] T084 [US4] Implement auto-reconnect with exponential backoff (0.5 s → 8 s cap) and handling of Shutdown/close in packages/client/src/net/socket.ts
- [ ] T085 [US4] Show "reconnecting…" overlay and "new version available, please reload" on Reject(2) in packages/client/src/ui/join-screen.ts
- [ ] T086 [US4] Redeploy and run quickstart.md Q5 (idle 2 min, app restart, version mismatch)

**Checkpoint**: Reliable hosted play

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T087 [P] Implement server tick benchmark with 8 bots reporting p95 tick time (target ≤ 8.3 ms) in packages/server/tools/bench.ts
- [ ] T088 Run client benchmark (quickstart Q7) in Chrome, Firefox, and Safari on the reference machine; fix hot-path allocations if p95 > 16.6 ms; record numbers in specs/001-deathmatch-mvp/research.md
- [ ] T089 [P] Complete ASSETS.md (procedural textures, player sprite, synthesized sounds: source and licence)
- [ ] T090 [P] Write README.md with run, test, and deploy instructions linking specs/001-deathmatch-mvp/quickstart.md
- [ ] T091 Remove debug top-down view if unused and resolve all `max-lines` warnings in packages/client/src/render/debug-topdown.ts
- [ ] T092 Run full quickstart.md Q1–Q8 on the final Playground deployment and an 8-person 15-minute playtest (SC-002, SC-005, SC-006); record results in specs/001-deathmatch-mvp/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; T036 (Playground smoke test) gates everything after
- **US1 (Phase 3)**: depends on Foundational
- **US2 (Phase 4)**: depends on Foundational; needs US1's renderer/HUD font to be *visible* (T043, T046, T047), but simulation tasks T058–T069 can start right after Foundational
- **US3 (Phase 5)**: depends on kill events from US2 (T063, T065)
- **US4 (Phase 6)**: depends only on Foundational; can run in parallel with US1–US3
- **Polish (Phase 7)**: after all desired stories

### User Story Dependencies

```text
Setup → Foundational (T036 gate) ─┬─▶ US1 ─▶ US2 (client parts) ─▶ US3
                                  ├─▶ US2 (shared sim + server parts)
                                  └─▶ US4
```

### Within Each User Story

- Tests written first (or alongside), and must fail before the implementation lands
- Shared simulation → server wiring → client rendering/UI → redeploy + quickstart check

### Parallel Opportunities

- Setup: T002–T007
- Foundational: T008–T010, T013/T014, T019–T021, T024–T026, T031/T032
- US1: T037–T039, T041/T042, T045, T047/T048, T052–T054
- US2: T058–T061 (tests), T062–T064 (sim modules), T070
- US4 entirely in parallel with US1–US3

---

## Parallel Example: User Story 2

```bash
# Tests together:
Task: "Weapon state machine tests in packages/shared/test/weapon.test.ts"
Task: "Combat tests in packages/shared/test/combat.test.ts"
Task: "Spawn selection tests in packages/shared/test/spawn.test.ts"
Task: "Lag-compensation tests in packages/server/test/lag-comp.test.ts"

# Simulation modules together:
Task: "Weapon state machine in packages/shared/src/sim/weapon.ts"
Task: "resolveShot in packages/shared/src/sim/combat.ts"
Task: "chooseSpawnPoint/respawnPlayer in packages/shared/src/sim/spawn.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 Setup → Phase 2 Foundational
2. **T036: verify Playground WebSockets** — stop if it fails
3. Phase 3 (US1) → validate with quickstart Q2 → demo walking around together

### Incremental Delivery

1. Setup + Foundational + smoke deploy → hosting proven
2. US1 → shared retro world (MVP)
3. US2 → actual deathmatch
4. US3 → scoreboard
5. US4 → reliability hardening
6. Polish → benchmarks, docs, playtest

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks
- `npm run check` must be green at every checkpoint (constitution quality gate)
- Changes to render loop or tick must record before/after benchmark numbers in the commit/PR
- Commit after each task or logical group
