import { pal, Ramp, TRANSPARENT } from "./palette";
import { columnSprite } from "./sprite-def";

// The Vinted monster: a teal app-icon tile with a white V that grew angry eyes, fangs and legs.
const MONSTER_ART = [
  "...kkkkkkkkkkkkkk...",
  "..kTTTTTTTTTTTTTTk..",
  ".kTttttttttttttttTk.",
  "kTtkkttttttttttkktTk",
  "kTttkkkttttttkkkttTk",
  "kTttYYkttttttkYYttTk",
  "kTttYkkttttttkkYttTk",
  "kTttttttttttttttttTk",
  "kTtwwttttttttttwwtTk",
  "kTtwwwttttttttwwwtTk",
  "kTttwwwttttttwwwttTk",
  "kTttwwwttttttwwwttTk",
  "kTtttwwwttttwwwtttTk",
  "kTtttwwwttttwwwtttTk",
  "kTttttwwwttwwwttttTk",
  "kTttttwwwwwwwwttttTk",
  "kTtttttwwwwwwtttttTk",
  "kTtttttkwwwwktttttTk",
  "kTttttkwkkkkwkttttTk",
  ".kTttttttttttttttTk.",
  "..kTTTTTTTTTTTTTTk..",
  "...kkkkkkkkkkkkkk...",
  "....kTk......kTk....",
  "....kTk......kTk....",
  "...kTTk......kTTk...",
  "...kkkk......kkkk...",
];

// Teal gift box with a white ribbon, dropped by the Vinted monster.
const GIFT_ART = [
  "...ww..ww...",
  "..w..ww..w..",
  "...wwwwww...",
  "kkkkkwwkkkkk",
  "kTTTTwwTTTTk",
  "kTttTwwTttTk",
  "kwwwwwwwwwwk",
  "kTttTwwTttTk",
  "kTttTwwTttTk",
  "kTttTwwTttTk",
  "kkkkkkkkkkkk",
];

const COLORS: Record<string, number> = {
  ".": TRANSPARENT,
  k: pal(Ramp.Gray, 1),
  T: pal(Ramp.Cyan, 5),
  t: pal(Ramp.Cyan, 8),
  w: pal(Ramp.Gray, 15),
  Y: pal(Ramp.Yellow, 15),
};

export const VINTED_SPRITE = columnSprite(MONSTER_ART, COLORS, 0.85);
export const GIFT_SPRITE = columnSprite(GIFT_ART, COLORS, 0.35);
