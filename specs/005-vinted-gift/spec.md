# Feature Specification: Vinted Gift Monster

**Feature Branch**: `005-vinted-gift` | **Status**: Implemented

## User Story

A rare enemy shaped like the Vinted logo roams the map. Killing it drops a gift; whoever picks
the gift up gets a random shop item for free, and on-screen text says what they got.

## Requirements

- **FR-001**: While no Vinted monster lives, each monster spawn is a Vinted monster with probability 1/4. At most one is alive.
- **FR-002**: The Vinted monster has 150 health (grunts 60) and otherwise behaves like a grunt.
- **FR-003**: Killing it leaves a gift drop (not money) where it died; gifts expire like money drops and are never evicted while a money drop could go instead.
- **FR-004**: A living player touching a gift receives a uniformly random shop item 1–7 for free (guns equip with a full magazine; potion = full health; armor = full armor; grenade +1 up to the cap), deterministic via the match PRNG.
- **FR-005**: The collector sees "YOU GOT <ITEM>!" in the centre of the screen for 3 s; others see "<NAME> got <ITEM> from Vinted" in the feed.
- **FR-006**: Protocol v5: monsters and drops carry a kind byte; worst-case snapshot 931 B (≤ 1066 B budget).
