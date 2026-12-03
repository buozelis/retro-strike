# Contract: HTTP endpoints

Single Node.js process, one port from `PORT` (default 3000).

| Method & path | Response | Notes |
|---------------|----------|-------|
| `GET /` and static files | built client from `packages/client/dist` | `index.html` with `Cache-Control: no-cache`; hashed assets cached 1 year |
| `GET /healthz` | `200 {"status":"ok","players":N,"version":<PROTOCOL_VERSION>}` | must answer < 1 s during a full match; never touches simulation state beyond reading player count |
| `GET /ws` | WebSocket upgrade | see `protocol.md`; 503 when connection cap reached |
| anything else | `404` | |

## Process contract

- Env: `PORT` (default 3000), `NODE_ENV` (`production` hides the dev overlay and enforces the
  `Origin` check), `LOG_LEVEL` (default `info`).
- `SIGTERM`: broadcast `Shutdown`, close sockets with code 1001, close HTTP server, exit 0
  within 5 s.
- Logs: one JSON object per line on stdout:
  `{"ts":"…","level":"info","event":"connect|disconnect|reject|error|summary",…}`.
  `summary` every 60 s: `players`, `tickP95Ms`, `tickOverruns`, `bytesOutPerSec`.
