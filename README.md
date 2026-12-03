# Retro Strike

Browser deathmatch: Counter-Strike style shooting with a Doom 95 look. Up to 8 players, one
shared map, server-authoritative netcode.

**Play:** https://game--retro-strike.playground.vinted.dev

Controls: click to play, WASD move, mouse aim, left click fire, R reload, hold Tab for the
scoreboard, B shop (then 1 SMG, 2 shotgun, 3 heavy rifle, 4 health potion), M minimap, Esc for the menu
(mouse sensitivity). Monsters roam the desert map "Sandstorm"; kill them for money drops, kill
players to take their whole wallet, and spend it in the shop. You spawn with 100 armor (soaks
half of each hit), blue vests on the map give +50, and health regenerates after 5 s without
damage.

## Run locally

Needs Node.js 20.19+ (22 recommended).

```bash
npm install
npm run check   # type check + lint + all tests
npm run dev     # server on :3000, client on http://localhost:5173
```

Production-like: `npm run build && npm start`, then open http://localhost:3000.

## Useful tools

| Command | What it does |
|---------|--------------|
| `npm run bots -- 8` | 8 headless players on the local server (add a URL and `fire` to make them shoot) |
| `npm run bench:server` | server tick time with 8 active players |
| open `/?bench=1` | 60 s renderer benchmark, prints p95 frame time |
| open `/?dev=1` | FPS / frame time / ping overlay |

## Deploy

The Playground app `game` in project `retro-strike` builds the `Dockerfile` from the
`001-deathmatch-mvp` branch of the public GitHub repo. Push, then redeploy (Playground MCP
`deploy_app`, or the web console).

## Layout

- `packages/shared`: deterministic simulation (movement, weapon, combat, spawns) and the binary protocol
- `packages/server`: Node WebSocket server, 30 Hz game loop, lag compensation, abuse limits
- `packages/client`: software raycaster, prediction and interpolation, HUD

Design docs and validation steps: [specs/001-deathmatch-mvp](specs/001-deathmatch-mvp/) (start
with [quickstart.md](specs/001-deathmatch-mvp/quickstart.md)). Project rules:
[.specify/memory/constitution.md](.specify/memory/constitution.md). Art and sound sources:
[ASSETS.md](ASSETS.md).
