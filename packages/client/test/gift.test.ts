import { EventKind, ShopItem } from "@rs/shared";
import { describe, expect, it } from "vitest";
import { createHud, hudEvents } from "../src/render/hud";
import { GIFT_SPRITE, VINTED_SPRITE } from "../src/render/vinted-sprite";

describe("Vinted gift", () => {
  it("tells the local player what they got and puts others in the feed", () => {
    const hud = createHud();
    const names = new Map([[1, "ME"], [2, "BOB"]]);
    hudEvents(hud, [{ kind: EventKind.Gift, a: 1, b: ShopItem.Sniper, value: 0 }], 1, names, 10, 1000);
    expect(hud.banner).toBe("YOU GOT SNIPER!");
    expect(hud.bannerUntil).toBeGreaterThan(1000);
    hudEvents(hud, [{ kind: EventKind.Gift, a: 2, b: ShopItem.Grenade, value: 0 }], 1, names, 11, 1100);
    expect(hud.feed.map((f) => f.text)).toEqual(["BOB got GRENADE from Vinted"]);
  });

  it("sprites are rectangular", () => {
    for (const s of [VINTED_SPRITE, GIFT_SPRITE]) expect(s.data.length).toBe(s.width * s.height);
    expect([VINTED_SPRITE.width, VINTED_SPRITE.height]).toEqual([20, 26]);
  });
});
