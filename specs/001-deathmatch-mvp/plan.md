# Implementation Plan: Deathmatch MVP

**Branch**: `001-deathmatch-mvp` | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-deathmatch-mvp/spec.md`

## Summary

First playable online free-for-all deathmatch for up to 8 colleagues in desktop browsers: join
with a name, spawn on one grid map, move, shoot one hitscan weapon, die, respawn after 3 s, and
see a kill/death scoreboard, with Doom-95-style visuals. Hosted on Playground.

Technical approach: TypeScript monorepo with a pure, deterministic simulation in
`packages/shared` (30 Hz fixed tick) run authoritatively by a Node.js server and predicted by the
browser client. Binary WebSocket protocol (full snapshots every tick, redundant inputs), client
prediction + reconciliation, 100 ms remote interpolation, server-side hitscan with lag
compensation capped at 200 ms. Rendering is a software raycaster drawing a 320×200 pixel buffer
to a Canvas 2D, scaled with nearest-neighbour. One Node process serves the static client, `/ws`,
and `/healthz` on `PORT`; deployed as a Docker image via zip upload to Playground. Details in
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS

**Primary Dependencies**: `ws` (server WebSockets); dev-only: Vite, Vitest, ESLint +
typescript-eslint, TypeScript

**Storage**: N/A (in-memory match state; mouse sensitivity in the browser's localStorage)

**Testing**: Vitest (unit, replay/determinism, protocol round-trip, server integration with
network emulator); manual browser benchmark page for frame time

**Target Platform**: Linux container (Playground, `node:22-alpine`) for the server; latest two
desktop versions of Chrome, Firefox, Safari for the client

**Project Type**: web application — browser game client + Node.js game server + shared library

**Performance Goals**: client p95 frame time ≤ 16.6 ms on reference machine with 8 players
(target ≤ 10 ms render budget); server p95 tick ≤ 8.3 ms; 30 Hz simulation and snapshots

**Constraints**: downstream ≤ 16 KB/s per client (estimated ≈ 7 KB/s), upstream ≤ 4 KB/s
(≈ 1.2 KB/s); no per-frame allocations in hot paths; client→server frames ≤ 1 KB; single
replica; `/healthz` < 1 s

**Scale/Scope**: 1 match, 8 players max, 1 map, 1 weapon; ~25 source modules

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Check | Pre-research | Post-design | Evidence |
|---|-------|--------------|-------------|----------|
| 1 | All gameplay logic in `packages/shared`, no ambient state | ✅ | ✅ | `step()` in shared/sim; ESLint bans `Date`, `performance`, `Math.random`, DOM, Node globals in shared (R8); PRNG in state (R4) |
| 2 | Clients send only inputs; server validates and decides | ✅ | ✅ | Input message carries buttons + yaw only; server-side hitscan + lag comp from server-measured RTT (R7, protocol.md) |
| 3 | Netcode Baseline respected | ✅ | ✅ | 8 players, 30 Hz tick, snapshots 30 Hz (tighter than 20 Hz), 100 ms interpolation, 200 ms rewind cap, ≈ 7 KB/s down, ≈ 1.2 KB/s up |
| 4 | Frame/tick cost stated; no hot-path allocations | ✅ | ✅ | Render ≤ 10 ms target, tick ≤ 8.3 ms; reused pixel buffer, depth buffer, encode buffers, pooled snapshot objects; benchmark page first (R2) |
| 5 | Tests planned for shared sim/protocol incl. replay test | ✅ | ✅ | Unit tests per sim module, replay hash test, protocol round-trip, netcode integration test (quickstart Q6, Q8) |
| 6 | Scope within FFA deathmatch + Doom 95 look | ✅ | ✅ | No teams/rounds/economy; 320×200, palette textures, billboard sprites, distance shading |
| 7 | Deployment rules (single port, `/healthz`, pings, one replica, SIGTERM) | ✅ | ✅ | http.md process contract; R11 Dockerfile; WS ping 15 s; Q1 smoke test first |
| 8 | Security limits + structured logging for new messages | ✅ | ✅ | protocol.md limits table; JSON logs with 60 s summary (http.md) |

Additional constitution items:

- Client platform: Pointer Lock with "click to play" fallback, sensitivity setting, audio after
  first gesture, names rendered as text (DOM `textContent` / bitmap font) — ✅
- Assets: procedural textures + one original sprite + synthesized audio, listed in `ASSETS.md` —
  ✅
- Rendering tech chosen with a benchmark prototype first — ✅ (first rendering task)

**Result**: PASS, no violations. Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-deathmatch-mvp/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R11
├── data-model.md        # Phase 1: state, entities, state machines
├── quickstart.md        # Phase 1: run + validation scenarios Q1–Q8
├── contracts/
│   ├── protocol.md      # Binary WebSocket protocol v1
│   └── http.md          # HTTP endpoints + process contract
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
package.json                 # npm workspaces, scripts: dev, build, start, check, test, package, bots, bench:server
tsconfig.base.json
eslint.config.js             # shared-package restrictions, max-lines 300
Dockerfile                   # multi-stage; build stage runs npm run check
.dockerignore
ASSETS.md

packages/shared/             # pure TS: no DOM, no Node imports
├── src/
│   ├── constants.ts         # tick rate, player limits, weapon numbers
│   ├── rng.ts               # mulberry32
│   ├── angle.ts             # normalize, vectors from yaw
│   ├── map/
│   │   ├── map.ts           # MapDef, tile queries, parse ASCII grid
│   │   ├── collide.ts       # circle vs tiles, axis-separated slide
│   │   ├── raycast.ts       # DDA: line of sight, distance to wall
│   │   └── arena.ts         # the MVP map
│   ├── sim/
│   │   ├── state.ts         # MatchState, PlayerState, events, createMatch
│   │   ├── step.ts          # step(state, inputs, tick)
│   │   ├── movement.ts      # applyMovement
│   │   ├── weapon.ts        # fire/reload state machine
│   │   ├── combat.ts        # resolveShot (hitscan vs rewound positions)
│   │   ├── spawn.ts         # chooseSpawnPoint, respawnPlayer
│   │   └── players.ts       # addPlayer, removePlayer, sanitizeName
│   ├── protocol/
│   │   ├── version.ts       # PROTOCOL_VERSION
│   │   ├── messages.ts      # message types
│   │   ├── writer.ts        # reusable DataView writer
│   │   ├── reader.ts        # bounds-checked reader
│   │   └── codec.ts         # encode/decode per message
│   └── hash.ts              # FNV-1a state hash
└── test/                    # unit, replay, protocol round-trip

packages/server/
├── src/
│   ├── main.ts              # read PORT, start http + ws + loop, SIGTERM
│   ├── http.ts              # static files, /healthz, 404
│   ├── game-loop.ts         # fixed 30 Hz accumulator, tick timing stats
│   ├── match.ts             # wraps shared state; join/leave; snapshot broadcast
│   ├── connection.ts        # per-socket: hello timeout, input queue, RTT, limits
│   ├── lag-comp.ts          # position history ring buffer, rewind lookup
│   ├── limits.ts            # rate limiter, connection cap, origin check
│   └── log.ts               # JSON line logger, 60 s summary
├── tools/
│   ├── bots.ts              # headless bot clients (load tests, "server full" test)
│   └── bench.ts             # server tick benchmark with 8 bots
└── test/                    # integration + netcode tests (network emulator)

packages/client/
├── index.html
├── vite.config.ts           # dev proxy /ws → :3000
├── src/
│   ├── main.ts              # boot, screens (join → game), frame loop
│   ├── net/
│   │   ├── socket.ts        # URL from window.location, reconnect with backoff
│   │   ├── prediction.ts    # local prediction + reconciliation + smoothing
│   │   └── interpolation.ts # snapshot buffer, 100 ms delayed remote players
│   ├── input/
│   │   └── controls.ts      # keyboard, Pointer Lock mouse, sensitivity
│   ├── render/
│   │   ├── palette.ts       # fixed 256-colour palette, shade tables
│   │   ├── textures.ts      # procedural wall/floor textures
│   │   ├── raycaster.ts     # walls + floor/ceiling into Uint32Array, depth buffer
│   │   ├── sprites.ts       # billboard players, per-column depth test
│   │   ├── hud.ts           # health, ammo, kills, crosshair, hit marker, kill feed
│   │   └── font.ts          # bitmap font for HUD and names
│   ├── ui/
│   │   ├── join-screen.ts   # name entry, server full / version / reconnecting messages
│   │   ├── scoreboard.ts
│   │   ├── settings.ts      # sensitivity
│   │   └── dev-overlay.ts   # FPS, frame time, tick time, ping (dev builds only)
│   ├── audio/
│   │   └── sfx.ts           # synthesized shot/hit/death sounds
│   └── bench.ts             # ?bench=1 scripted 60 s benchmark
└── public/
    └── sprites/player.png   # original 64×64 indexed sprite
```

**Structure Decision**: three npm workspaces as above. `shared` is imported by both `server`
and `client` and is the only place gameplay rules live. `client` builds to static files that
`server` serves in production, giving the single-port deployment required by the constitution.

## Delivery Order

Each milestone ends with `npm run check` green.

1. **M0 Foundations**: workspaces, tsconfig, ESLint rules, Vitest, `npm run check`, Dockerfile.
2. **M1 Hosting smoke test (FR-021)**: server with `/healthz`, `/ws`, Hello/Welcome/Roster,
   minimal movement-only sim and snapshots; client shows a 2D top-down dot view. Deploy to
   Playground and pass quickstart Q1 **before M3**.
3. **M2 Renderer prototype**: raycaster + benchmark page (Q7); confirm ≤ 10 ms p95 render.
4. **M3 User Story 1**: full movement, collision, prediction/reconciliation, interpolation,
   sprites, join screen, server full.
5. **M4 User Story 2**: weapon, hitscan, lag compensation, damage, death, respawn, kill feed,
   audio.
6. **M5 User Story 3**: scoreboard, HUD kill count.
7. **M6 User Story 4**: reconnect flow, version reject, shutdown handling, limits, logging
   summary; netcode tests (Q6), replay test (Q8), playtest.

## Complexity Tracking

Not needed: Constitution Check passed with no violations. Note: snapshots at 30 Hz instead of
the 20 Hz baseline is a permitted tightening, not a violation.
