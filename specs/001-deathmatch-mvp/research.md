# Research: Deathmatch MVP

All Technical Context unknowns resolved below. Format: Decision / Rationale / Alternatives.

## R1. Runtime, language, repository layout

- **Decision**: TypeScript 5.x (strict), Node.js 22 LTS. npm workspaces monorepo with three
  packages: `packages/shared`, `packages/server`, `packages/client`.
- **Rationale**: the constitution mandates TypeScript everywhere and a shared simulation package.
  npm workspaces need no extra tooling (no pnpm/turbo/nx), keeping Principle IV.
- **Alternatives**: pnpm workspaces (faster, but one more tool); single package with path
  folders (weaker isolation: shared code could accidentally import Node/DOM APIs).

## R2. Rendering approach

- **Decision**: software raycaster written in TypeScript that renders into a 320×200
  `Uint32Array` pixel buffer, blitted with `putImageData` to a Canvas 2D and scaled up with CSS
  `image-rendering: pixelated`. Grid-based (tile) map with textured walls, floor/ceiling casting,
  distance shading, and billboard sprites with a per-column depth buffer.
- **Rationale**: 64,000 pixels per frame is cheap in modern JS engines (well under 5 ms on the
  reference machine for walls + floors + 8 sprites). Fully deterministic pixel output, authentic
  "pixels and palette" look, no shaders, no GPU-driver variance, tiny code. The spec has no
  vertical aiming, jumping, or height differences, so a grid raycaster covers all requirements.
- **Alternatives**: WebGL (faster at high resolutions, but shader code, more complexity, and the
  retro look must then be emulated); Doom-style BSP sector renderer (supports heights, far more
  code; not needed for this feature); Three.js (large dependency, modern look by default).
- **Risk control**: the constitution requires a prototype benchmark before committing; the first
  rendering task is a benchmark page (`?bench=1`) measuring p95 frame time. If p95 > 10 ms on the
  reference machine, revisit (lower floor-casting cost, or switch to WebGL).
- **Benchmark result (2026-12-03)**: `?bench=1`, 60 s, 8 dummy sprites always in view, Chrome
  headless on the dev MacBook (Apple silicon): **p50 0.30 ms, p95 0.40 ms** per frame (scene +
  sprites + `putImageData`), 3,524 frames. Far below the 10 ms threshold, so the software
  raycaster is confirmed.
- **Server benchmark (2026-12-03)**: `npm run bench:server -- 30`, 8 socket clients moving and
  firing every tick: **tick p95 0.50 ms**, 0 overruns in 900 ticks (target ≤ 8.3 ms).
- **Still to measure by hand**: `?bench=1` in Firefox and Safari on the reference machine
  (not automatable here; Firefox is not installed and Safari needs remote automation enabled).

## R3. Map format and collision

- **Decision**: map defined in TypeScript as an ASCII grid (`#` wall types, `.` floor, `S`
  spawn with facing) in `packages/shared/src/maps/arena.ts`. 1 tile = 1 unit. Player is a
  circle of radius 0.25. Collision: axis-separated movement against solid tiles (gives wall
  sliding). Shots and line of sight: DDA grid traversal.
- **Rationale**: trivially readable and editable, deterministic, and the same data drives both
  rendering and simulation.
- **Alternatives**: Tiled editor JSON (extra tool and parser); polygon maps (needs BSP or
  spatial index, more math).

## R4. Determinism details

- **Decision**: plain `number` (float64) math; seeded PRNG `mulberry32` stored in `MatchState`;
  players stored in an array sorted by `id`; inputs applied in player-id order per tick; state
  hash = FNV-1a over the binary snapshot encoding.
- **Rationale**: constitution v1.0.0 requires same-engine determinism only; float64 in V8 is
  deterministic for identical operation order. Reusing the snapshot encoder for hashing avoids a
  second serializer.
- **Alternatives**: fixed-point integers (cross-engine identical but noisier code; not required).

## R5. Transport and server libraries

- **Decision**: `ws` (npm) for WebSockets on top of Node's built-in `node:http` server, which
  also serves the static client build and `GET /healthz`. No web framework.
- **Rationale**: `ws` is the de-facto minimal, well-maintained Node WebSocket library supporting
  binary frames, ping/pong, and `maxPayload`. `node:http` is enough for static files + one
  endpoint (Principle IV: justify each dependency).
- **Alternatives**: Socket.IO (fallbacks and rooms we don't need, JSON-oriented, heavier);
  uWebSockets.js (faster but native binary, not needed at 8 players); Express/Fastify
  (unnecessary for two routes).

## R6. Network model

- **Decision**:
  - Server simulation 30 Hz; **snapshots sent every tick (30 Hz)** — tighter than the 20 Hz
    baseline, which the constitution allows; it also removes uneven 2-of-3 tick scheduling.
  - Full-state binary snapshots: ~16-byte header + ~26 bytes per player + events
    → ≈ 230 bytes × 30 Hz ≈ 7 KB/s per client at 8 players (budget 16 KB/s).
  - Client→server input message every client tick (30 Hz) carrying the last 3 inputs
    (≈ 40 bytes → 1.2 KB/s, budget 4 KB/s).
  - Server keeps a per-player input queue (max 6 entries) and applies every input exactly once:
    one per tick, two per tick while more than 2 are queued (drains bursts after a delay
    spike). No input is repeated or invented, so client prediction matches the server exactly.
    (Changed during implementation from "repeat last input once", which caused corrections.)
  - Client prediction for the local player with reconciliation (rewind to server state at
    `ackInputSeq`, replay unacknowledged inputs); correction applied as a visual offset that
    decays over ~100 ms so it never "jumps".
  - Remote players interpolated 100 ms in the past between buffered snapshots.
  - RTT measured with app-level `Ping`/`Pong` messages every 1 s (needed per player for lag
    compensation and the HUD ping). Separate WebSocket-level ping every 15 s for keepalive.
- **Rationale**: standard Quake/Source-style model; simplest model satisfying the constitution.
- **Alternatives**: delta-compressed snapshots (unnecessary at 8 players); WebRTC data channels
  (avoid TCP head-of-line blocking but add signalling/STUN complexity; can be revisited behind
  the protocol module).

## R7. Hit detection and lag compensation

- **Decision**: hitscan. Server keeps a ring buffer of each player's position for the last
  7 ticks (≈ 233 ms). On a fire input, rewind = clamp(RTT + 100 ms interpolation delay,
  0, 200 ms), rounded to whole ticks (a full RTT, not RTT/2: the snapshot needs half an RTT to
  reach the client and the input another half to come back, on top of the interpolation delay); target circles are taken from the rewound positions, walls
  from the static map. Closest target hit along the ray (before the first wall) takes damage.
  Fire inputs are resolved in player-id order within a tick; a player killed earlier in the tick
  cannot fire.
- **Rationale**: matches FR-012 and the spec's edge cases; rewind derived from server-measured
  RTT, never from client claims (constitution Principle II).
- **Alternatives**: client-side hit claims (cheatable, forbidden); no lag compensation (shots
  feel unfair at 100 ms RTT, fails SC-006).

## R8. Testing and tooling

- **Decision**: Vitest for unit, replay, protocol, and server integration tests; ESLint (flat
  config, typescript-eslint) with `no-restricted-globals`/`no-restricted-properties` banning
  `Date`, `performance`, `Math.random`, `window`, `document`, `process`, `setTimeout` inside
  `packages/shared`, and `max-lines: 300` (warn). `npm run check` = `tsc -b` + eslint + vitest.
  Network-condition tests use an in-test emulator that wraps client/server sockets with delay,
  jitter, and spike injection.
- **Rationale**: Vitest runs TypeScript natively, fast, one tool for all packages.
- **Alternatives**: Jest (slower TS setup); Playwright (only needed later for browser automation).

## R9. Client build

- **Decision**: Vite for dev server and production build of `packages/client`. In development,
  Vite proxies `/ws` to the local game server. In production the Node server serves `dist/`.
- **Rationale**: zero-config TypeScript bundling, fast HMR; build output is static files.
- **Alternatives**: esbuild directly (fewer features, manual dev server); webpack (heavier).

## R10. Assets (art and sound)

- **Decision**: wall/floor/ceiling textures (64×64) generated procedurally in code at startup
  from a fixed 256-colour palette; player sprite is one original hand-made 64×64 indexed PNG
  (single facing for this feature), tinted per player; sounds synthesized with Web Audio
  (oscillator + noise envelopes). All listed in `ASSETS.md`.
- **Rationale**: no licensing risk, tiny download, consistent palette.
- **Alternatives**: CC0 texture packs (licence tracking, palette conversion); recorded samples.

## R11. Deployment to Playground

- **Decision**: multi-stage `Dockerfile` (`node:22-alpine`): build stage runs `npm ci`,
  `npm run check`, `npm run build`; runtime stage contains only production dependencies and
  built output, runs `node packages/server/dist/main.js`, listens on `PORT` (default 3000).
  Deployment source: **zip upload** through the Playground web console or REST API
  (`POST /api/v1/projects/{project}/apps`), produced by `npm run package` (`git archive`).
  The Playground MCP can only create apps from public git repositories; if the team later makes
  the repo public, switch to `source_kind=git` and use MCP `deploy_app` for redeploys.
  Single replica, never scaled to zero during sessions. WebSocket path `/ws`.
- **Rationale**: keeps the code private while satisfying "Dockerfile, no manual steps".
- **Alternatives**: public GitHub repo + MCP-driven deploys (simplest automation, but makes code
  public); pre-built docker image archive upload (larger uploads, needs local Docker).
- **Open risk**: WebSocket upgrade and idle timeout through Playground ingress are unverified;
  handled by the smoke-deploy milestone (FR-021, quickstart scenario Q1).
