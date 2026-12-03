<!--
Sync Impact Report
- Version change: 1.3.0 → 1.4.0 (MINOR: Netcode Baseline loosened by amendment)
- Netcode Baseline: maximum players 16 → 64; snapshots become per-recipient (compact records for
  other players, full record for the recipient, at most 24 events chosen by relevance); scores
  travel in a separate once-a-second message. Budget unchanged (≤ 32 KB/s per client).
- Constitution Check item 3 updated
- Added/removed sections: none
- Deferred TODOs: none
-->

# Retro Strike Constitution

Browser-based retro first-person shooter: free-for-all online deathmatch with Counter-Strike-like
gunplay feel, rendered with Doom (1995 PC era) visuals. Audience: internal demo for colleagues.

## Core Principles

### I. Deterministic Simulation (NON-NEGOTIABLE)

- All gameplay logic (movement, collision, shooting, damage, respawns, scoring) MUST live in a
  pure simulation core shaped as `step(state, inputs, tickIndex) → nextState`.
- The simulation MUST advance on a fixed tick rate (see Netcode Baseline), independent of
  render frame rate.
- The simulation MUST NOT read wall-clock time, `Math.random`, the DOM, network sockets, or any
  other ambient global state. Randomness MUST come from a seeded PRNG stored in the state.
  This is enforced by ESLint `no-restricted-globals` / `no-restricted-properties` in
  `packages/shared`.
- Given the same initial state and inputs, the simulation MUST produce identical state on the
  same JavaScript engine. Cross-engine floating-point differences between browsers and Node.js
  are tolerated; they are corrected by server reconciliation (Principle II).
- Iteration order MUST be explicit (arrays, sorted ids). Never depend on object key or `Set`
  ordering produced by mutation history.
- Rendering, audio, input capture, and networking are adapters around the core and MUST NOT
  mutate simulation state directly.

Rationale: determinism makes game logic testable, enables client prediction and replay-based
debugging; same-engine determinism gives those benefits without fixed-point complexity.

### II. Server-Authoritative Multiplayer

- The server runs the same simulation core and is the single source of truth for game state.
- Clients MUST send only inputs (tick-stamped commands), never positions, hits, or outcomes.
- The server MUST validate every input (rate, ranges, legality) and MUST tolerate malformed,
  late, duplicated, or malicious messages without crashing or corrupting state.
- Clients MUST use prediction with server reconciliation for the local player and
  interpolation for remote entities.
- Hit detection MUST be resolved on the server. The rewind time for lag compensation MUST be
  derived by the server from its own measured RTT plus the interpolation delay, clamped to the
  maximum in the Netcode Baseline; client-claimed ticks are never trusted for rewind.
- Each client input message MUST carry the last 3 inputs (redundancy), and the server MUST keep
  a small per-client input buffer to absorb jitter.
- The network protocol MUST be versioned and defined in one shared module used by both client
  and server. Incompatible versions MUST be rejected at handshake.
- Playability target, measured with a network emulator that adds 100 ms RTT, ±20 ms jitter, and
  delay spikes of +200 ms on 1% of messages (how TCP loss appears to a WebSocket app): p95
  local-player correction ≤ 0.25 map units, and remote players never freeze longer than 250 ms.

Rationale: competitive shooters are only fair when the server decides; sharing the simulation
removes divergence between client and server rules. WebSockets run over TCP, so loss shows up as
latency spikes rather than drops, and the target is defined accordingly.

### III. 60 FPS Performance Budget

- Reference machine: Apple M1 MacBook Air (or an Intel Core i5 laptop with integrated graphics
  from 2020 or later). Reference browsers: latest two major desktop versions of Chrome, Firefox,
  and Safari.
- On the reference machine and browsers, the client MUST hold p95 frame time ≤ 16.6 ms over a
  60-second scripted benchmark run on the benchmark map with the maximum player count.
- Hot paths (simulation tick, render loop, network encode/decode) MUST NOT allocate per-frame
  garbage; reuse buffers and pooled objects.
- Each feature plan MUST state its expected frame-time and tick-time cost. A change that worsens
  benchmark p95 frame time by more than 1 ms MUST be justified in review.
- A performance overlay (FPS, frame time, tick time, ping) MUST be available in development
  builds and hidden by default in production builds.
- The server MUST complete a simulation tick for a full match in ≤ 25% of the tick interval
  (p95).

Rationale: smooth, responsive input is the core of the genre; a fixed machine, scene, and
percentile make the budget reproducible.

### IV. Simple, Readable Code

- Prefer plain functions and plain data over classes, inheritance, and frameworks.
- Each module MUST have one clear responsibility; files SHOULD stay under 300 lines (ESLint
  `max-lines` warning).
- No speculative abstraction (YAGNI). Add a layer only when a second concrete use exists.
- Names MUST describe game concepts (`applyDamage`, `respawnPlayer`), not implementation trivia.
- Dependencies MUST be justified; each runtime dependency is a liability for determinism,
  bundle size, and performance.
- Comments explain constraints and "why", never restate the code.

Rationale: a small, readable codebase is easier to keep deterministic and fast.

### V. Tested Game Logic

- Tests for simulation and protocol code in `packages/shared` MUST always be generated and
  implemented, regardless of the tasks template's "tests are optional" default.
- Simulation behaviour SHOULD be specified by tests written before the implementation.
  Exploratory tuning (movement feel, weapon numbers) MAY be tuned first and covered by tests
  once values settle.
- Every simulation feature MUST have unit tests that drive `step` with scripted inputs and
  assert on resulting state.
- A replay test MUST run a recorded input sequence twice and assert identical state hashes.
- Network protocol changes MUST have encode/decode round-trip tests and at least one
  client-server integration test using the emulated network conditions from Principle II.
- Rendering is verified manually or via screenshot checks; it MUST NOT contain logic that
  requires unit testing.

Rationale: deterministic code is cheap to test; tests are the guardrail that keeps it that way.

### VI. Retro Look, Deathmatch Play

- Visuals MUST evoke Doom 95: low internal resolution (e.g. 320×200 or 640×400) scaled with
  nearest-neighbour filtering, sprite-based (billboard) characters and pickups, textured
  walls/floors, and distance-based light falloff.
- Art MUST be authored in one fixed 256-colour palette; the renderer MAY use true colour at
  runtime (e.g. for lighting).
- Gameplay MUST be free-for-all deathmatch: a player joins, spawns at a spawn point on the map,
  and can damage and kill any other player. There are no teams.
- A killed player MUST respawn automatically after a short delay at a spawn point chosen by the
  simulation (seeded, deterministic). Score is kills and deaths per player.
- Players MUST be able to join and leave a running match at any time without restarting it.
- Server-controlled monsters MAY share the map with players. Monsters are simulation entities:
  their spawning, movement, targeting, and attacks MUST run inside `step` using the seeded
  PRNG, like everything else (Principle I).
- A simple per-player economy MAY exist: money is earned in the simulation (e.g. picking up what
  a killed monster drops, or taking a killed player's wallet) and spent in a buy menu on weapons
  and consumables (e.g. health potions). Money and owned items are part of the player's
  simulation state, reset on rejoin like score. Purchases are inputs that the server validates
  (Principle II).
- Players MAY have armor, MAY regenerate health, and the map MAY contain pickups (e.g. armor).
  All of it is simulation state decided inside `step` (Principle I).
- Rounds, bomb or other objectives, teams, and multiple rooms are OUT OF SCOPE unless this
  constitution is amended.
- HUD, fonts, menus, and audio SHOULD match the same era; no modern post-processing effects.

Rationale: a consistent aesthetic and the simplest possible game mode keep scope small and let
effort go into feel, performance, and netcode.

## Technical Constraints

- Language: TypeScript in strict mode for client, server, and shared code.
- Structure: `packages/shared` (simulation core + network protocol), consumed by a browser
  client and a Node.js game server. The shared package MUST have no browser or Node specific
  imports.
- Transport: WebSockets with binary messages. Any change of transport MUST stay behind the
  shared protocol module.
- Rendering technology (Canvas 2D raycaster or WebGL) is chosen in the first rendering plan,
  which MUST include a prototype benchmark against Principle III before committing.
- Assets MUST be original or licensed CC0/CC-BY, each listed in `ASSETS.md` with source and
  licence. No assets copied from Doom or Counter-Strike.
- No user accounts or persistent storage unless a feature spec requires it.

### Netcode Baseline

Project-wide defaults. Feature specs MAY tighten these but MUST NOT loosen them without an
amendment.

- Match model: one global match per server process, maximum 64 players. Extra joiners receive a
  "server full" message. At most 16 monsters, 32 ground pickups, and 16 thrown projectiles (grenades) exist at once; they count
  toward the snapshot bandwidth budget below.
- Simulation tick: 30 Hz. Server snapshots: 20 Hz. Remote-entity interpolation delay: 100 ms.
- Lag-compensation rewind cap: 200 ms.
- Snapshots are full-state for the world but per-recipient for players: other players get a
  compact record (position, yaw, flags), the recipient a full one; events are filtered to those
  the recipient needs (broadcast, own, nearby shots), at most 24. No delta compression. Binary
  encoded into reused buffers. Everyone's kills/deaths go out in a once-a-second Scores message. Downstream budget: ≤ 32 KB/s per client; upstream ≤ 4 KB/s.
- A joining client receives a full snapshot first. A disconnected player is removed immediately;
  rejoining starts a new player with score reset (no reconnection grace for the internal demo).

### Client Platform

- Desktop browsers only; mobile and touch are out of scope.
- Keyboard and mouse with the Pointer Lock API; mouse sensitivity MUST be adjustable, and key
  bindings SHOULD be rebindable.
- Audio starts only after the first user gesture (browser autoplay policy).
- Player names: 1–16 characters, rendered as text only (never as HTML).

### Deployment (Playground)

- The game is deployed on Playground (a container platform that builds from a git repository,
  zip, or Docker image). The repository MUST contain a Dockerfile that produces a production
  image without manual steps; its build stage MUST run `npm run check` so failing checks block
  deployment.
- A single Node.js process MUST serve the built client assets over HTTP and accept WebSocket
  connections on the same port, read from the `PORT` environment variable (default 3000).
- `GET /healthz` MUST respond within 1 s even during a full match, without touching match state.
- The client MUST derive the WebSocket URL from `window.location` (`ws:` locally, `wss:` behind
  HTTPS), never from a hard-coded host.
- The server MUST send WebSocket pings at least every 15 s and drop clients that miss two. The
  client MUST auto-reconnect with exponential backoff and show a "reconnecting" state.
- Match state lives in memory; the app MUST run as exactly one replica and MUST NOT be scaled to
  zero while players are connected. A pod restart ends the match.
- The server MUST handle `SIGTERM` by notifying clients, closing sockets cleanly, and exiting.
- The first multiplayer feature MUST include a smoke deploy to Playground that verifies the
  WebSocket upgrade and an idle connection of ≥ 60 s through its ingress. If either fails, work
  stops and a constitution amendment chooses a different platform or transport.

### Security & Abuse

Scoped for an internal demo; revisit before any public release.

- Client→server messages larger than 1 KB MUST be rejected.
- Inputs above 60 messages per second per client MUST be dropped; a client sustaining 3× that
  rate MUST be disconnected.
- The server MUST cap concurrent WebSocket connections (max players + 4).
- The server SHOULD check the `Origin` header against the deployed host.

### Observability

- The server MUST write structured JSON logs to stdout: connects, disconnects, handshake and
  protocol rejections, errors, and every 60 s a summary with player count, tick-time p95, and
  tick overruns.

## Development Workflow & Quality Gates

- Work follows the Spec Kit flow: specify → (clarify) → plan → tasks → implement. Every plan
  MUST include the Constitution Check checklist below.
- A single `npm run check` MUST run type check, lint, unit tests, replay test, and protocol
  tests. It MUST pass before every commit to the main branch and in the Docker build. A CI
  pipeline, when added, runs the same command.
- Changes touching the render loop or simulation tick MUST include before/after benchmark p95
  frame-time or tick-time numbers in the review description.
- Reviews MUST reject simulation code that reads ambient state (time, randomness, DOM, I/O) and
  clients that send authoritative state to the server.

## Governance

- This constitution supersedes other conventions in the project. Where a plan conflicts with
  it, the plan changes or the constitution is amended first.
- Amendments are made via `/speckit-constitution`, documented in the Sync Impact Report, and
  committed together with any dependent changes.
- Versioning follows semantic versioning: MAJOR for removing or redefining a principle, MINOR
  for adding a principle or materially expanding guidance, PATCH for clarifications.
- Any violation accepted in a plan MUST be recorded in that plan's Complexity Tracking table
  with justification and the simpler alternative that was rejected.

Constitution Check checklist (copy into every plan, answer yes/no):

1. All gameplay logic lives in `packages/shared` and reads no ambient state?
2. Clients send only inputs; the server validates them and decides all outcomes?
3. Netcode Baseline values respected (64 players, 30 Hz tick, 20 Hz snapshots, bandwidth)?
4. Expected frame-time and tick-time cost stated, with no per-frame allocations in hot paths?
5. Tests planned for all shared simulation/protocol changes, including the replay test?
6. Scope stays within free-for-all deathmatch (plus optional monsters and buy-menu economy)
   and the Doom 95 look?
7. Deployment rules kept (single port, `/healthz`, pings, one replica, `SIGTERM`)?
8. Security limits and structured logging covered for any new message types?

**Version**: 1.4.0 | **Ratified**: 2026-12-03 | **Last Amended**: 2026-12-03
