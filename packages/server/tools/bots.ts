/**
 * Headless bot clients for load, "server full", and combat testing.
 *   npm run bots -- 16                              # wander on a local server
 *   npm run bots -- 3 ws://localhost:3000/ws fire   # shoot/grenade the nearest player or monster, buy
 *   npm run bots -- 16 wss://host.example/ws        # deployed server
 */
import {
  createWriter,
  decodeServerMessage,
  encodeHello,
  encodeInput,
  encodePong,
  EventKind,
  GRENADE_PRICE,
  GUNS,
  isMonsterId,
  MAX_GRENADES_CARRIED,
  MsgType,
  multiKillName,
  normalizeYaw,
  POTION_PRICE,
  PowerupKind,
  PROTOCOL_VERSION,
  ShopItem,
  shopItemName,
  STREAK_NAMES,
  TICK_MS,
  writtenBytes,
  type PlayerInput,
  type SnapshotMonster,
  type SnapshotPlayer,
} from "@rs/shared";
import { WebSocket } from "ws";

const count = Number(process.argv[2] ?? 1);
const url = process.argv[3] ?? "ws://localhost:3000/ws";
const shoot = process.argv[4] === "fire";

type Enemy = { x: number; y: number };

const GRENADE_RANGE = 6;
const GRENADE_EVERY_TICKS = 90;
function nearestEnemy(players: SnapshotPlayer[], monsters: SnapshotMonster[], self: SnapshotPlayer): Enemy | null {
  let best: Enemy | null = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = (p.x - self.x) ** 2 + (p.y - self.y) ** 2;
    if (p.id !== self.id && p.alive && d < bestD) [best, bestD] = [p, d];
  }
  for (const m of monsters) {
    const d = (m.x - self.x) ** 2 + (m.y - self.y) ** 2;
    if (d < bestD) [best, bestD] = [m, d];
  }
  return best;
}

/**
 * A potion when hurt, else the most expensive gun the bot can afford and does not hold yet, else a
 * grenade once it holds the best gun it can afford, or 0.
 */
function gunToBuy(self: SnapshotPlayer): number {
  if (self.health < 50 && self.money >= POTION_PRICE) return ShopItem.Potion;
  for (let id = GUNS.length - 1; id > self.weapon; id--) if (self.money >= (GUNS[id]?.price ?? Infinity)) return id;
  if (self.grenades < MAX_GRENADES_CARRIED && self.money >= GRENADE_PRICE) return ShopItem.Grenade;
  return 0;
}

function startBot(index: number): void {
  const name = `bot${index + 1}`;
  const socket = new WebSocket(url);
  const writer = createWriter(256);
  const recent: PlayerInput[] = [];
  let seq = 0;
  let yaw = index;
  let playerId = 0;
  let players: SnapshotPlayer[] = [];
  let monsters: SnapshotMonster[] = [];
  let timer: NodeJS.Timeout | null = null;
  const send = () => socket.send(writtenBytes(writer).slice());

  const tick = () => {
    const self = players.find((p) => p.id === playerId);
    const enemy = shoot && self ? nearestEnemy(players, monsters, self) : null;
    const buy = shoot && self?.alive ? gunToBuy(self) : 0;
    // Wander: walk forward and turn a little each tick, or aim at the nearest enemy.
    yaw = enemy && self ? Math.atan2(enemy.y - self.y, enemy.x - self.x) : normalizeYaw(yaw + 0.05 + (seq % 90 < 10 ? 0.25 : 0));
    const strafe = enemy ? (Math.floor(seq / 45) % 2 === 0 ? 1 : -1) : 0;
    const close = enemy !== null && self !== undefined && Math.hypot(enemy.x - self.x, enemy.y - self.y) <= GRENADE_RANGE;
    const throwGrenade = close && self.grenades > 0 && seq % GRENADE_EVERY_TICKS === index % GRENADE_EVERY_TICKS;
    recent.unshift({ seq: ++seq, moveForward: 1, moveRight: strafe, yaw: normalizeYaw(yaw), fire: enemy !== null, reload: false, throwGrenade, buy });
    if (recent.length > 3) recent.length = 3;
    encodeInput(writer, recent);
    send();
  };

  socket.on("open", () => {
    encodeHello(writer, PROTOCOL_VERSION, name);
    send();
  });
  socket.on("message", (data: Buffer) => {
    const msg = decodeServerMessage(new Uint8Array(data));
    if (msg.type === MsgType.Welcome) {
      playerId = msg.playerId;
      console.log(`${name}: joined as player ${msg.playerId}`);
      timer = setInterval(tick, TICK_MS);
    } else if (msg.type === MsgType.Snapshot) {
      players = msg.players;
      monsters = msg.monsters;
      for (const e of msg.events) {
        if (e.a !== playerId) continue;
        if (e.kind === EventKind.Kill) console.log(`${name}: killed ${isMonsterId(e.b) ? "monster" : "player"} ${e.b}`);
        else if (e.kind === EventKind.Pickup) console.log(`${name}: picked up $${e.value * 10}`);
        else if (e.kind === EventKind.Buy) console.log(`${name}: bought ${shopItemName(e.b)}`);
        else if (e.kind === EventKind.Gift) console.log(`${name}: got ${shopItemName(e.b)} from a Vinted gift`);
        else if (e.kind === EventKind.Armor) console.log(`${name}: picked up armor`);
        else if (e.kind === EventKind.Headshot) console.log(`${name}: headshot on player ${e.b}`);
        else if (e.kind === EventKind.Streak) console.log(`${name}: ${STREAK_NAMES[e.value] ?? `streak ${e.value}`}`);
        else if (e.kind === EventKind.Shutdown) console.log(`${name}: shut down player ${e.b} for $${e.value * 10}`);
        else if (e.kind === EventKind.MultiKill) console.log(`${name}: ${multiKillName(e.value)} (${e.value} kills)`);
        else if (e.kind === EventKind.FirstBlood) console.log(`${name}: FIRST BLOOD on player ${e.b}`);
        else if (e.kind === EventKind.Powerup) {
          console.log(`${name}: picked up ${e.value === PowerupKind.Damage ? "DOUBLE DAMAGE" : "SPEED"}`);
        }
      }
    } else if (msg.type === MsgType.Reject) {
      console.log(`${name}: rejected, reason ${msg.reason}`);
    } else if (msg.type === MsgType.Ping) {
      encodePong(writer, msg.pingId);
      send();
    }
  });
  socket.on("close", (code) => {
    if (timer) clearInterval(timer);
    console.log(`${name}: closed (${code})`);
  });
  socket.on("error", (err) => console.log(`${name}: ${err.message}`));
}

for (let i = 0; i < count; i++) setTimeout(() => startBot(i), i * 100);
