# Zombie levels: other ways each time, one round

**Why:** the last two levels of a map came by the very same ways, and three waves in every level were too many.

**Decided by the owner (2026-12-29):** the first level of a map has few ways, the next ones have more to guard, the last has no ways at all: zombies go as they please. No line of a way is shown there, so that nobody is misled. Two waves in a level.

**Approaches:** crossings where zombies turn at random (proposed, not chosen); more straight ways only (still easy to foresee); **no ways in the last level (chosen by the owner)**.

**My calls:**
- The first and the last wave of each old level are kept, the middle one is gone. Light, prices and level numbers stay.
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

## One way of playing for each map (2026-12-30)

The owner: more ideas, so that nothing repeats and grows dull. Idea 2 (holes) is built as level 6. All others below are proposals that wait for the owner's yes; each asks for something no other map asks for.

| Map | Break of its last level | What the player does that is new |
| --- | --- | --- |
| 1 House | The garden in ruins (built) | holds a ring round the gate |
| 2 Pho street | Holes in the ground (built, level 6) | reads which hole lights up and moves friends there in time |
| 3 Flooded park | The dam bursts (built, level 9): water rises in steps and swallows low ground | gives ground up and moves friends to what is still dry |
| 4 Cemetery | The lanterns go out one by one | runs to light them again, choosing which side to see |
| 5 Dry safari | Stampede: a herd crosses a lane told by its dust | keeps friends out of the lane and lets the zombies be caught in it |
| 6 Windmill meadow | A whirlwind wanders and carries off whoever it meets | watches its path and takes friends out of it, or lets it take zombies away |
| 7 School yard | The bell: zombies stand like stone, then all run | sets friends up while they stand |
| 8 Floating market | The places to hold are boats that drift | moves the defence along with them |
| 9 Desert | Sand buries places and friends | digs them out with the racket while the storm blows |
| 10 Bamboo forest | A gale throws the bamboo down and it stays there (built, level 30) | fells tall bamboo onto whoever is under it; in the gale, reads the lit strip and takes guardians out of it |
| 11 Old jungle | Night: only what a lantern lights is seen (built, level 33) | watches which tree they climb down; at night, carries three lanterns to where light is wanted |

The dark night (idea 3) is the last level of map 11, far from the cemetery.

### The burst dam, as built (owner's yes, 2026-12-30)

- Approved: the water rises three times, each time after a rush, told beforehand; the two mounds with a place to hold always stay dry; a friend it reaches goes home with all their light; lily pads float; friends may be lifted and set down again during the fight.
- My numbers: it ends 50, 36 and 22 metres from the gate, twelve seconds are given, and a mound is 4.5 metres round its place, so that friends set up well ahead of it have to move. A simple bot loses most often with friends far ahead and left alone, and wins with those who are moved or added.
- The crowd went from 36 to 44, since zombies wade slowly.

## Three levels in every map (owner, 2026-12-30)

Maps 2 to 5 had four or five levels. Now every map has three and its last level is three times its number. The levels that were too many (old 5, 7, 10, 14 and 19) left their maps, and two new maps took their place at the end: 10, the bamboo forest, and 11, the old jungle. Old saves are carried over by `renumber` in `save/doorSave.ts`: stars stay with the level they were won on, and what was open stays open.
