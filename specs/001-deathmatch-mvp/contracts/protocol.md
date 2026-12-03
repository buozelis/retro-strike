# Contract: Game Protocol (WebSocket, binary)

Defined once in `packages/shared/src/protocol/` and used by client and server.

- Endpoint: `GET /ws` upgraded to WebSocket, same host and port as the page
  (`ws://` locally, `wss://` behind HTTPS; URL derived from `window.location`).
- All messages are binary frames. Little-endian. First byte = message type.
- `PROTOCOL_VERSION = 1`. Any change to this file's layouts increments it.
- Client→server frames > 1024 bytes are rejected (`ws` `maxPayload`).
- Types: `u8/u16/u32` unsigned ints, `f32` IEEE float, `str` = `u8 length` + UTF-8 bytes.

## Connection flow

```text
client                                   server
  │── Hello(version, name) ───────────────▶│  validate version, name, capacity
  │◀──────────── Reject(reason) ───────────│  (then close)      ─┐ one of
  │◀──────────── Welcome(id, tick, seed) ──│                    ─┘
  │◀──────────── Roster(all players) ──────│  also re-sent on every join/leave
  │◀──────────── Snapshot (every tick) ────│
  │── Input (every client tick) ──────────▶│
  │◀──────────── Ping(id) (every 1 s) ─────│
  │── Pong(id) ───────────────────────────▶│  server updates RTT
  │◀──────────── Shutdown ─────────────────│  on SIGTERM, then close
```

Clients must send `Hello` within 5 s of connecting, else the server closes the socket.

## Client → Server

### 0x01 Hello

| Field | Type | Notes |
|-------|------|-------|
| type | u8 | `0x01` |
| version | u16 | must equal `PROTOCOL_VERSION` |
| name | str | 1–16 chars after trim/sanitize |

### 0x02 Input (≈ 28 bytes)

| Field | Type | Notes |
|-------|------|-------|
| type | u8 | `0x02` |
| count | u8 | 1–3; newest first; redundancy against delayed frames |
| entries[count] | see below | |

Entry (9 bytes): `seq u32`, `buttons u8`, `yaw f32`.
`buttons` bits: 0–1 moveForward (0 = none, 1 = +1, 2 = -1), 2–3 moveRight (same encoding),
4 fire, 5 reload, 6–7 reserved (must be 0).

Server applies entries with `seq > lastInputSeq` in ascending order.

### 0x03 Pong

| Field | Type |
|-------|------|
| type | u8 `0x03` |
| pingId | u16 |

## Server → Client

### 0x81 Welcome

| Field | Type | Notes |
|-------|------|-------|
| type | u8 | `0x81` |
| playerId | u16 | |
| tick | u32 | current server tick |
| tickRate | u8 | 30 |
| mapId | str | e.g. `"arena"` |

### 0x82 Reject (then socket closes)

| Field | Type | Notes |
|-------|------|-------|
| type | u8 | `0x82` |
| reason | u8 | 1 = server full, 2 = version mismatch, 3 = invalid name, 4 = rate limit |

### 0x83 Roster

| Field | Type |
|-------|------|
| type | u8 `0x83` |
| count | u8 |
| entries[count] | `playerId u16`, `name str` |

### 0x84 Snapshot (≈ 15 + 21·N + 6·E bytes)

| Field | Type | Notes |
|-------|------|-------|
| type | u8 | `0x84` |
| tick | u32 | |
| ackInputSeq | u32 | last applied input of the receiving player |
| rttMs | u16 | receiving player's RTT as measured by server |
| playerCount | u8 | |
| players[playerCount] | 21 bytes each | |
| eventCount | u8 | |
| events[eventCount] | 6 bytes each | |

Player (21 bytes): `id u16`, `x f32`, `y f32`, `yaw f32`, `health u8`,
`flags u8` (bit0 alive, bit1 reloading), `ammo u8`, `kills u16`, `deaths u16`.

Event (6 bytes): `kind u8` (1 shot, 2 hit, 3 kill, 4 respawn), `a u16`, `b u16`, `value u8`.

| kind | a | b | value |
|------|---|---|-------|
| shot | shooterId | 0 | 0 |
| hit | shooterId | victimId | damage |
| kill | killerId | victimId | 0 |
| respawn | playerId | 0 | 0 |

### 0x85 Ping

| Field | Type |
|-------|------|
| type | u8 `0x85` |
| pingId | u16 |

### 0x86 Shutdown

| Field | Type |
|-------|------|
| type | u8 `0x86` |

## Server-side limits (Security & Abuse)

| Rule | Action |
|------|--------|
| Frame > 1024 bytes | close connection |
| Unknown type, bad length, reserved bits set, non-finite yaw | drop message; 10 in 10 s → close |
| > 60 messages/s | drop excess; > 180/s sustained 2 s → `Reject(4)` + close |
| Concurrent sockets > 12 (8 players + 4) | refuse upgrade with HTTP 503 |
| `Origin` header not matching host | refuse upgrade (warning only in development) |
| No `Hello` within 5 s | close |
| Missed 2 WebSocket pings (15 s interval) | terminate |

## Tests required (Principle V)

- Encode → decode round trip for every message type, including boundary values.
- Decoder rejects truncated frames, oversize names, reserved bits, NaN/Infinity yaw.
- Version mismatch produces `Reject(2)`.
