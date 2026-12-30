# Zombie levels: other ways each time, one round

**Why:** the last two levels of a map came by the very same ways, and three waves in every level were too many.

**Decided by the owner (2026-12-29):** the first level of a map has few ways, the next ones have more to guard, the last has no ways at all: zombies go as they please. No line of a way is shown there, so that nobody is misled. Two waves in a level.

**Approaches:** crossings where zombies turn at random (proposed, not chosen); more straight ways only (still easy to foresee); **no ways in the last level (chosen by the owner)**.

**My calls:**
- The first and the last wave of each old level are kept, the middle one is gone. Light, prices and level numbers stay.
- Maps with four or five levels use a different set of ways in every level.
- A roaming zombie passes one or two places on its way, starts from the far edge or a side (from a nest in the dry safari) and walks at most 110 metres.
- The paving, the arrows of the tour, the marks above the ways and the lines on the map are all gone in the last level; a line of words says so before it starts.
- The lesson is unchanged.

## The whole map follows the level (owner, 2026-12-29)

"One way" means that the place looks like it has one way, not only that zombies take one.

- Paving, arrows, marks, both maps and the radar show only the ways of the level; only places along them are marked, flown past in the tour and pay light.
- A way the level never comes by is shut (`src/shutWays.ts`), for whoever walks too. The house: the garden wall runs on, the doors of that wing are closed, flower beds lie where the way ran. The pho street: a bamboo fence across the end of the alley that looks to the gate; the far end stays open so that nobody is locked in. Open country: trees, rocks, graves or cacti grow where it lay.
- What would be guarded there is gone, and the light under it.
- The floating market shuts nothing, since its ways turn from wave to wave. Neither does a last level, where they come from everywhere.

## One round (owner, 2026-12-29, replaces the two waves above)

Zombies simply keep coming: loose at times, all at once at others, by how hard the map and level are. No break with a count, no second wave. Numbers and rules: `pace` and `lineUp` in `gameplay/guard.ts`, `rushes` and `crowd` in `gameplay/levels.ts`. The same simple bot, playing old and new, does as well or better in most of the hard levels it tried, so the start light keeps its old ceiling of 575.

## Lost with the last place (owner, 2026-12-29, replaces three through the gate)

Hold the places; when all of them have been torn down, the zombies pour in and the level is lost. How many there are depends on the map and level. Zombies take over a place that fell and wait there, and the player can do nothing in that lane any more. A simple bot that adds friends and helps with the racket keeps two or three stars; with friends set up only once, not close to the places, and nobody helping, it loses most last levels.

## Three bold ideas (owner, 2026-12-29)

The owner found the last level of map 1 still looked like three lanes, saw three samples (`2026-12-29-last-level-samples.png`), liked all of them and asked for them to be written down for the maps to come. The first is built as level 3.

1. **The garden in ruins (level 3, built).** Walls and buildings have fallen, fires burn, zombies come over the rubble from every side. Three places round the gate are held; arcs round it show where friends stand well. Another map breaks in its own way: fallen houses and overturned stalls in the pho street, a burst dam in the park.
2. **Holes in the ground.** The ground is full of holes and zombies climb out of them. The next holes light up and count down the seconds, so that one has time to move a friend there: the fight is about reading the ground, not about lanes.
3. **The dark night.** Only what a lamp lights can be seen, with eyes beyond its edge. Lamps can be carried further out to see more, at the price of a gap elsewhere. Keep it apart from the cemetery (map 4), which already hides zombies outside the light, and check that it can be read on a phone in daylight.

For every later map:

- The last level changes the place itself, not only how zombies walk. Seen from above and at eye level it must not be taken for the level before.
- What to do is shown by the place: where friends belong, and what is held.
- No map uses the break of the map before it.
