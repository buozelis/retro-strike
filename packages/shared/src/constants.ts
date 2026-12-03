export const TICK_RATE = 30;
export const TICK_SECONDS = 1 / TICK_RATE;
export const TICK_MS = 1000 / TICK_RATE;

export const MAX_PLAYERS = 64;
export const NAME_MAX_LENGTH = 16;

export const PLAYER_RADIUS = 0.25;
export const MOVE_SPEED = 3.5;

export const MAX_HEALTH = 100;
export const DAMAGE_PER_HIT = 25;
export const MAGAZINE_SIZE = 30;
export const FIRE_INTERVAL_TICKS = 3;
export const RELOAD_TICKS = 60;
export const RESPAWN_TICKS = 90;
export const WEAPON_RANGE = 64;

export const MAX_REWIND_TICKS = 6;
export const INTERP_DELAY_MS = 100;

export const MONSTER_TARGET_COUNT = 6;
export const MAX_MONSTERS = 16;
/** Monster ids live above every player id, so one id space covers both in events. */
export const MONSTER_ID_BASE = 40000;
export const MONSTER_HEALTH = 60;
/** The rare Vinted monster: tougher, at most one alive, drops a gift instead of money. */
export const VINTED_HEALTH = 150;
/** A spawn becomes the Vinted monster with probability 1/VINTED_SPAWN_ODDS while none is alive. */
export const VINTED_SPAWN_ODDS = 4;
export const MONSTER_SPEED = 2;
export const MONSTER_RADIUS = 0.3;
export const MONSTER_SIGHT = 20;
export const MONSTER_REACH = 0.8;
export const MONSTER_BITE_DAMAGE = 5;
export const MONSTER_BITE_TICKS = 15;
export const MONSTER_THINK_TICKS = 10;
export const MONSTER_WANDER_TICKS = 60;
export const MONSTER_SPAWN_TICKS = 90;
export const MONSTER_SPAWN_MIN_DISTANCE = 6;

export const MAX_DROPS = 16;
export const MONEY_DROP_VALUE = 100;
export const DROP_LIFETIME_TICKS = 900;
export const PICKUP_RADIUS = 0.5;
export const KILL_REWARD = 150;
export const MAX_MONEY = 9999;

export const MAX_ARMOR = 100;
export const ARMOR_PICKUP_VALUE = 50;
export const ARMOR_RESPAWN_TICKS = 600;
export const ARMOR_PICKUP_RADIUS = 0.5;
/** 5 s without damage before health regenerates, then 1 HP every 3 ticks (10 per second). */
export const REGEN_DELAY_TICKS = 150;
export const REGEN_INTERVAL_TICKS = 3;
export const POTION_PRICE = 100;

export const GRENADE_PRICE = 200;
export const MAX_GRENADES_CARRIED = 3;
export const MAX_GRENADES = 16;
export const GRENADE_THROW_SPEED = 8;
/** Velocity multiplier per tick (3% slow-down). */
export const GRENADE_FRICTION = 0.97;
export const GRENADE_BOUNCE = 0.5;
export const GRENADE_RADIUS = 0.1;
export const GRENADE_FUSE_TICKS = 45;
export const GRENADE_THROW_COOLDOWN_TICKS = 15;
export const GRENADE_BLAST_RADIUS = 3.5;
export const GRENADE_MAX_DAMAGE = 100;
export const ARMOR_REFILL_PRICE = 150;

/** Per-recipient snapshot event cap; broadcast and own events first, then nearby shots. */
export const MAX_SNAPSHOT_EVENTS = 24;
export const SHOT_HEARING_RANGE = 20;
/** Kills/deaths of everyone go out once a second in the Scores message. */
export const SCORES_INTERVAL_TICKS = 30;

/** Damage is ignored for 2 s after spawning; firing ends it early. */
export const SPAWN_PROTECTION_TICKS = 60;
/** A hitscan ray passing within this distance of a player's centre is a headshot. */
export const HEADSHOT_RADIUS = 0.07;
export const HEADSHOT_MULTIPLIER = 2;
/** Killing a player on a streak of at least SHUTDOWN_MIN_STREAK pays a bounty per streak kill. */
export const SHUTDOWN_MIN_STREAK = 3;
export const STREAK_BOUNTY_PER_KILL = 50;
export const MAX_STREAK_BOUNTY = 500;
/** Kills each within 4 s of the previous one chain into DOUBLE KILL … MONSTER KILL. */
export const MULTI_KILL_WINDOW_TICKS = 120;
export const MAX_POWERUPS = 8;
export const POWERUP_RESPAWN_TICKS = 900;
export const POWERUP_DURATION_TICKS = 300;
export const POWERUP_PICKUP_RADIUS = 0.5;
export const DAMAGE_BOOST_MULTIPLIER = 2;
export const SPEED_BOOST_MULTIPLIER = 1.5;

export const MAX_INPUTS_PER_MESSAGE = 3;
export const INPUT_QUEUE_MAX = 6;
export const MAX_CLIENT_FRAME_BYTES = 1024;
