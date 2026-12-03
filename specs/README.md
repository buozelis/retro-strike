# Retro Strike: what's been built

A browser multiplayer shooter: Counter-Strike gameplay with a Doom 95 look.
Play it at <https://game--retro-strike.playground.vinted.dev>.

This page sums up all eight spec folders. Each folder is one feature, built in order with
GitHub Spec Kit (spec → plan → tasks → implement). Open a folder only when you need the detail.

## The game today

- **Up to 64 players** on one map; deathmatch, everyone against everyone.
- **Controls:** WASD to move, mouse to aim, click to shoot, R to reload, B for the shop,
  1–7 to buy, G to throw a grenade, M for the minimap, Tab for the scoreboard, H to show or hide tips.
- **Spawn:** 100 health, 100 armor, a rifle, 2 seconds of spawn protection.
- **Money:** from killing players, from monster drops, and by taking a victim's money when you kill them.
- **Shop:** SMG, shotgun, heavy rifle, sniper, health potion, armor refill, grenade.
- **On the map:** monsters, a rare Vinted-logo monster, armor pickups, and double-damage and speed power-ups.
- **Extras:** health regenerates after 5 s without taking damage; headshots do double damage;
  kill streaks get announced.

## Features, one line each

| # | Folder | What it added |
|---|--------|---------------|
| 001 | `001-deathmatch-mvp` | The base game: join in the browser, move, shoot, die, respawn, scoreboard, Playground deploy |
| 002 | `002-monsters-shop-minimap` | Monsters that drop money, a gun shop, minimap |
| 003 | `003-armor-desert-map` | Armor (spawn + pickups), money stealing on kill, health regen, health potion, new desert map "Sandstorm" |
| 004 | `004-capacity-grenades-shop` | 16 players, grenades, more shop items (sniper, armor refill), tips bar ("press B to shop") |
| 005 | `005-vinted-gift` | Rare Vinted-logo monster; killing it drops a gift with a random free shop item |
| 006 | `006-streaks-headshots-powerups` | Kill streaks and shutdown bounty, headshots, spawn protection, double-damage and speed power-ups |
| 007 | `007-64-players` | 64 players: smaller per-player network updates, a separate scores message, top-16 scoreboard |
| 008 | `008-announcer-balance` | Voice announcer (MONSTER KILL, GODLIKE, FIRST BLOOD…), multi-kills, faster heavy rifle |

## Feature details

### 001: Deathmatch MVP
- Players type a name and land on a shared map with other people.
- Hitscan rifle: 25 damage, 30-round magazine, reload. Dead players respawn after 3 s.
- Kill feed and a Tab scoreboard (kills and deaths).
- Reconnects automatically if the connection drops. Joining a full server shows "server full".
- Deployed on Vinted Playground, so anyone with the link can play.

### 002: Monsters, shop, minimap
- Up to 6 horned demon monsters roam, chase and bite players.
- Each monster drops a $100 money bag. Killing a player pays $150.
- B opens the shop: SMG $200, shotgun $350, heavy rifle $650. Guns reset when you die.
- M toggles the minimap (walls, you, monsters, money).

### 003: Armor, money steal, regen, desert map
- You spawn with 100 armor, and armor pickups lie on the map. Armor absorbs half of each hit.
- Killing someone takes all their money.
- Health regenerates 5 s after the last damage taken. Health potion for $100.
- New map "Sandstorm": an original desert map inspired by Dust 2 (not a copy of it).

### 004: 16 players, grenades, bigger shop, tips
- The player cap went from 8 to 16. The map got 16 spawn points and there are 16 player colours.
- Grenades: $200, carry up to 3. They bounce off walls and explode after 1.5 s. Walls block the blast,
  and the thrower takes damage too.
- Shop has 7 items: guns plus sniper $900 (100 damage, slow), potion, armor refill $150, grenade.
- A tips bar at the bottom ("PRESS B TO OPEN THE SHOP", "G throws a grenade", …).

### 005: Vinted gift monster
- A teal Vinted-logo monster with an angry white V. About 1 in 4 monster spawns is one, at most one at a time, and it has 150 health.
- Killing it drops a gift. Picking up the gift gives a random shop item for free.
- The text "YOU GOT SNIPER!" shows on screen; other players see it in the kill feed.

### 006: Streaks, headshots, spawn protection, power-ups
- Streak announcements: DOUBLE KILL (2 kills), KILLING SPREE (3), RAMPAGE (5), UNSTOPPABLE (7), GODLIKE (10).
- Killing someone on a streak of 3 or more pays a bounty ($50 per streak kill, max $500) and
  announces "SHUT DOWN".
- Headshots: a dead-centre hit does double damage, with a red X, "HEADSHOT" text and a ding.
- Spawn protection: 2 s with no damage after spawning; shooting ends it. Protected players flicker.
- Power-ups: DOUBLE DAMAGE (purple skull) and SPEED (lightning bolt), two of each on the map. Each lasts 10 s
  and comes back 30 s after pickup.

### 007: 64 players
- The player cap went from 16 to 64; the 65th player gets "server full".
- To stay within bandwidth, each player gets full details only about themselves; everyone else
  is a compact 8-byte entry (position, facing, status).
- Events are filtered per player (kills, announcements, your own hits, nearby gunshots), at most 24 per update.
- Kills and deaths for the scoreboard arrive once a second. The scoreboard shows the top 16
  plus your own rank.
- Server tick p95 is 1.6 ms with 64 players (the budget is 8.3 ms).

### 008: Voice announcer, multi-kills, heavy rifle
- A deep announcer voice, generated by the browser's speech synthesis (no recorded audio), speaks your achievements. V mutes it.
- Multi-kills (each kill within 4 s of the last): DOUBLE, MULTI, MEGA, ULTRA, MONSTER KILL.
- Streaks: KILLING SPREE (3), RAMPAGE (5), DOMINATING (7), UNSTOPPABLE (10), GODLIKE (15). FIRST BLOOD for the first kill.
- Other players' achievements are spoken only for MONSTER KILL, GODLIKE and FIRST BLOOD.
- Heavy rifle: 34 damage, 10 shots/s, 30 rounds (340 damage per second, vs 250 for the starter rifle).

## How it works (tech)

- **Code:** TypeScript monorepo with three packages: `shared` (game rules and network protocol),
  `server` (Node.js), `client` (browser, no game engine).
- **Graphics:** a hand-written raycaster like Doom 95: 320×200 resolution, a 256-colour palette,
  sprites drawn in code. All art is original (see `ASSETS.md`).
- **Real time:** WebSockets with a compact binary protocol (currently v8), 30 updates per second.
- **Fair play:** the server decides everything (moves, hits, money). Clients only send inputs.
- **Hiding lag:** your own movement is predicted locally, other players are smoothed, and hits are
  checked against what the shooter saw on screen.
- **Same rules everywhere:** the client and server run identical game code, with seeded random numbers.
- **Limits:** each player receives at most 32 KB/s. Server tick p95 is about 1.6 ms with 64 players
  (the budget is 8.3 ms). Client frames are well under the 60 FPS budget.
- **Tests:** 208 automated tests, including a replay test that runs a whole match twice and
  checks the results are identical.

## Project rules (constitution)

`.specify/memory/constitution.md`, currently version 1.4.0. In short:
1. **Deterministic simulation:** the same inputs always give the same game.
2. **Server-authoritative:** the server is the only source of truth.
3. **60 FPS:** performance budgets for the client, the server and the network.
4. **Simple, readable code.**
5. **Game logic is tested.**
6. **Retro look and deathmatch play:** original art only, no copied assets.

## What's inside each spec folder

- `spec.md`: what and why (user stories, requirements). Start here.
- `plan.md`: how (architecture and technical decisions).
- `tasks.md`: the checklist that got implemented.
- 001 and 002 also have `research.md`, `data-model.md`, `contracts/` (protocol) and
  `quickstart.md` (how to run and test).

## Run it locally

```bash
npm install
npm run build && npm start        # http://localhost:3000
npm run check                     # typecheck + lint + tests
npm run bots -- 8 ws://localhost:3000/ws fire   # fill the server with bots
```
