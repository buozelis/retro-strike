# Assets

Every art and sound asset used by the game, with its source and licence.

| Asset | Source | Licence |
|-------|--------|---------|
| 256-colour palette | Original, `packages/client/src/render/palette.ts` | Project licence |
| Sandstone, crate, plaster walls; sand floor; sky ceiling | Procedurally generated in code, `packages/client/src/render/textures.ts` | Project licence |
| "Sandstorm" map layout | Original, `packages/shared/src/map/arena.ts` | Project licence |
| Armor vest sprite (14×11) | Original pixel art in code, `packages/client/src/render/armor-sprite.ts` | Project licence |
| Player sprite (24×40, tinted per player) | Original pixel art in code, `packages/client/src/render/player-sprite.ts` | Project licence |
| 3×5 bitmap font | Original, `packages/client/src/render/font.ts` | Project licence |
| First-person rifle, SMG, shotgun, heavy rifle, sniper, muzzle flash, and HUD grenade icon | Original pixel art in code, `packages/client/src/render/weapon-sprite.ts` | Project licence |
| Monster sprite (22×24 horned demon) | Original pixel art in code, `packages/client/src/render/monster-sprite.ts` | Project licence |
| Money bag sprite (12×11) | Original pixel art in code, `packages/client/src/render/pickup-sprite.ts` | Project licence |
| Vinted monster (20×26) and gift (12×11) sprites | Pixel art in code inspired by the Vinted logo (used with Vinted's own branding for an internal game), `packages/client/src/render/vinted-sprite.ts` | Vinted trademark; project licence for the art |
| Grenade sprite (7×8) and blast frames (16×16) | Original pixel art in code, `packages/client/src/render/grenade-sprite.ts` | Project licence |
| Sound effects (shot, hit, hurt, death, respawn, pickup, buy, explosion) | Synthesized at runtime with Web Audio, `packages/client/src/audio/sfx.ts` | Project licence |
| DOUBLE DAMAGE (skull in a red/purple orb) and SPEED (lightning bolt in a cyan orb) power-up sprites (14×14, two glow frames each) | Original pixel art in code, `packages/client/src/render/powerup-sprite.ts` | Project licence |
| Spawn-protection ghost and double-damage red tints for players | Original palette translation tables, `packages/client/src/render/player-sprite.ts` | Project licence |
| Sound effects (headshot ding, kill-streak fanfare, shutdown, power-up pickup) | Synthesized at runtime with Web Audio, `packages/client/src/audio/sfx.ts` | Project licence |
| Announcer voice (multi-kills, streaks, FIRST BLOOD, HEADSHOT, SHUT DOWN) | Spoken at runtime by the browser's built-in speech synthesis (Web Speech API), `packages/client/src/audio/voice.ts`; no recorded assets | Project licence (voices belong to the user's OS/browser) |
