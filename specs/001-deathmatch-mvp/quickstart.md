# Quickstart & Validation: Deathmatch MVP

How to run the game and prove each user story works. Protocol and endpoints: see
[contracts/protocol.md](contracts/protocol.md) and [contracts/http.md](contracts/http.md).

## Prerequisites

- Node.js 22 LTS, npm 10+
- Desktop Chrome, Firefox, or Safari (latest two versions)
- Docker (only to test the production image locally)
- Access to a Playground project (web console) for deployment

## Run locally

```bash
npm install
npm run check        # type check + lint + all tests (must pass)
npm run dev          # game server on :3000 + client dev server on :5173 (proxies /ws)
```

Open `http://localhost:5173` in two browser windows (or two machines on the same network using
your LAN IP).

Production-like run:

```bash
npm run build && npm start            # serves client + /ws on :3000
docker build -t retro-strike . && docker run -p 3000:3000 retro-strike
```

## Validation scenarios

### Q1 — Hosting smoke test (FR-021, do this first)

**Result 2026-12-03: PASS.** Deployed from public repo `github.com/buozelis/retro-strike`
(branch `001-deathmatch-mvp`) via Playground MCP: project `retro-strike`, app `game`,
URL https://game--retro-strike.playground.vinted.dev. `/healthz` 200; two `wss://` clients joined
(ids 1 and 2, each saw 2 players), stayed connected through 70 s of player idle with ~30
snapshots/s, last snapshot < 1 s old. Redeploy with MCP `deploy_app` after pushing.

1. Push to the deployed branch, then `deploy_app` (or, for a private copy, `npm run package` →
   `retro-strike.zip` and upload in the Playground web console).
2. Playground app builds the Dockerfile. Port 3000.
3. Open the app URL on two different machines, join with two names.
4. Expected: both see each other move; leave both idle 60+ s; both still connected afterwards.
5. `GET <app-url>/healthz` returns `200` with `"status":"ok"`.
6. If the WebSocket never connects or drops when idle → stop; amend the constitution (choose a
   different host or transport) before continuing.

### Results on the deployed app (2026-12-03, commit `ec11f47`)

Automated with headless Chrome and `npm run bots` against
https://game--retro-strike.playground.vinted.dev. Human checks on two real machines are still
part of the playtest (T092).

| Check | Result |
|-------|--------|
| Q2 browser joins, raycaster + HUD render | PASS |
| Q2 9th player (browser + 8 bots) gets "server full" | PASS (Reject 1) |
| Q3 bots kill each other, victims respawn, kill feed shows names | PASS |
| Q4 kills/deaths in snapshots and scoreboard order | PASS (unit tests + live kills) |
| Q5 app restart → "RECONNECTING…" → rejoined automatically (~15 s) | PASS |
| Q5 old protocol version → Reject(2) | PASS |
| Origin check behind Playground proxy: real browser allowed, foreign Origin → 403 | PASS |
| Q6 netcode test (100 ms RTT, jitter, spikes) | PASS |
| Q7 renderer p95 0.40 ms (Chrome); server tick p95 0.50 ms with 8 players | PASS (Firefox/Safari still to run) |
| Q8 replay determinism | PASS |
| 60 s `summary` log line in Playground logs | PASS |

### Q2 — Join & presence (User Story 1)

- Join with a valid name → spawned and moving within 5 s.
- Walk into walls → slides, never passes through.
- Close one tab → that character disappears for the other within 5 s.
- Open 9 clients (e.g. `npm run bots -- 8` + one browser) → 9th sees "server full".

### Q3 — Combat (User Story 2)

- Shoot another player in view → hit marker for shooter, damage indicator for victim, health
  drops by 25. Four hits kill.
- Shoot through a wall → no damage.
- Victim sees death screen with killer's name; respawns after 3 s with 100 health, 30 ammo, at
  the spawn farthest from living players.
- Empty magazine → firing does nothing; reload (key or auto) → can fire after 2 s.
- All players see "A killed B" in the kill feed.

### Q4 — Scoreboard (User Story 3)

- Hold the scoreboard key → all players listed with kills/deaths, sorted by kills then fewer
  deaths; releases on key up.
- After 2 kills: killer 2/0, victim 0/2 on both machines within 1 s.
- Leave and rejoin → 0/0.

### Q5 — Reliability (User Story 4)

- Idle 2 minutes, then move → still connected.
- Restart the app in Playground → clients show "reconnecting", then rejoin automatically.
- Bump `PROTOCOL_VERSION` locally and connect to the old server → "new version, please reload".

### Q6 — Network conditions (SC-004, constitution Principle II)

```bash
npm test -- netcode        # integration tests with emulated 100 ms RTT, ±20 ms jitter, 1% spikes
```

Expected: p95 local correction ≤ 0.25 units; no remote-player freeze > 250 ms.
For a manual check, play on the deployed app from a remote network (real latency).

### Q7 — Performance (SC-003, constitution Principle III)

1. On the reference machine, open `http://localhost:3000/?bench=1`.
2. A 60 s scripted camera path with 8 sprites runs and prints p95 frame time.
3. Expected: p95 ≤ 16.6 ms in each reference browser. Record numbers in the PR description.
4. Server: `npm run bench:server` → p95 tick time ≤ 8.3 ms (25% of 33.3 ms) with 8 bot players.

### Q8 — Determinism (constitution Principle I / V)

```bash
npm test -- replay
```

Expected: a recorded 8-player input log replayed twice produces identical state hashes.

## Done when

All of Q1–Q8 pass, `npm run check` is green, and a playtest with colleagues covers SC-002,
SC-005, and SC-006.
