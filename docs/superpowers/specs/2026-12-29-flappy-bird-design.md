# Flappy Bird in 3D (design, approved 2026-12-29)

**Why:** a small, addictive one-more-go game beside the circus and the wheelchair race.

**Goals**
- The bird always flies on and finds its own way from ring to ring. The player only flaps: a click, a touch or the space bar. (Steering with the mouse was taken out on 2026-12-29, at the user's word.)
- One point for each next ring flown through. Touching a rim or post turns that ring red and ends the round, and so does the sea. Going over the top of a ring is not a loss: it gives no point, and the bird flies on to the next.
- Bird, rings, sea, haze, shadows, score and Game Over follow the five screenshots. Bird and ring are Forma models.
- Camera: a constant horizontal distance behind the bird; its height is a smooth spline through the ring heights at `n + d_n / (d_n + d_(n+1))`, with n rings crossed; azimuth points at the bird. The camera quickly comes round behind it by itself, as in the clip of the original (about 20 degrees in a tenth of a second). Inclination points at the bird too, through a damped spring.
- Rings stand high and low from the start, each a clear climb or drop from the last. The first 10 are equally easy; from then on it gets harder ring by ring: faster (9.5 to 14 m/s), rings closer together, and larger steps up and down and to the sides. Drops stay smaller than climbs, so that every ring can be reached.
- The first ring stands 45 m off, so that the row of rings is seen from afar first.
- After the clip: a ring is about four times as wide as the bird, a crossed ring stays solid as it sweeps past the eye, and the slant of the eye is loose, so that the horizon swings with every climb and drop.
- The way winds at random but comes round in the end, so that every flight sees the sun ahead and its own shadow in turn.
- The sun stands in the sky, lies as a bright patch on the sea, and throws the shadows of bird and rings, as in the clip. (The user asked for this gleam, which `docs/LOOK.md` does not otherwise allow.)
- Best score is kept. A finished round counts for the park (`tellPlayed`). English and Vietnamese.

**Non-goals:** online play, levels, sound beyond what exists.

**Place (first; see "Its place in the city"):** free lot 7, across the lane from the circus, with the lake between it and the race. A large green ring and the yellow bird stand there. It is a stop, on both maps and on the Play tab.

**Approaches**
1. *Picked:* an overlay with its own canvas and scene, the city standing still behind it, as the circus does. Light, and shares nothing fragile.
2. Flying in the city itself: buildings in the way, and the whole city to draw.
3. The empty lot next to the circus (`spareLot`): needs the repo owner's word first.

**Left to the builder:** speeds, ring spacing, the names of files, how rules and drawing are split (rules stay free of Babylon and are tested).

## Its place in the city (2026-12-29, the user's word)

- It moved from lot 7 to lot 3, right behind the pho shop. Lot 7 is free again.
- Two striped masts carry a red sign with bulbs, readable from both sides: "Kiếm lúa khum? Zô đey!" ("Earn some coins? Come on in!") in round letters, the same in every language. A light runs round its rim through bulbs in Christmas colours, and a red alarm lamp turns on top, with under two flares a second; with reduced motion all burn evenly.
- It all stands on a round stage: an ivory step with running lights, a dark floor with golden rays, a basin of water under the ring, and a foot under each mast.
- A red cone wound with a cream ribbon stands on either side of the bird and sprays golden sparks that fall like a willow; a big golden coin turns on each mast.
- All words of the game itself are English, also when the arcade is in Vietnamese; only the sign keeps its Vietnamese call.
- In the ring below, a big bird hops, flaps and turns to whoever comes by; every fourth hop is high, with a turn right round. With reduced motion it sits still.

## Sound

- Each flap, each ring (a bell that climbs over eight rings), the rim and the sea are heard, made with `audioEngine.ts`. The sound button of the menu turns them off too.

## Xu (approved 2026-12-29)

- A coin hangs in every third ring; flying through takes it. It is worth 1, from the 10th ring on 2, from the 25th on 3 (`gameplay/coins.ts`).
- A new best of ten rings or more gives 5 more.
- Coins go to the wallet at once, so a lost round keeps them.
