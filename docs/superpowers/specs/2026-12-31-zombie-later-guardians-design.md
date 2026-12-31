# Guardians from later maps, and more light in a room

Approved by the owner on 2026-12-31.

## Why

Whoever goes back to an earlier level with a guardian won later should feel how far they have come. Until now such a guardian could not be placed there at all.

## Rules

- Every guardian one has can be placed on every map.
- On its own map a guardian rests 0.35 times its rest, far from it 1.5 times (as before).
- On a map before its own it is quicker than those who suit that map: 5 % for each map it is ahead, without end (1 map 5 %, 4 maps 20 %, 11 maps 55 %). Guardians belong to maps, not to levels, so nothing changes within the three levels of one map.
- Only the rest changes. Blow, reach, price and the words in the book stay.
- Several of one kind slow each other as little as those who suit the map; a sandstorm does not shorten their reach.
- Those who stop, lure or send zombies back never rest less than their own `rest`. Without that the durian (stops for 2 s) was back before anybody could move and level 2 never ended.
- The lotus, the lesson and the guardians lent on level 1 gain nothing.
- The placing list shows them after those who suit the map, the latest map first, with the percentage.
- In a room each person beyond the first brings 200 light from level 2 on (it was 100).

## Approaches

- **Quicker rest (chosen):** one rule for all, and it is what "suits this map" already means.
- Stronger blows or longer reach: does nothing for guardians that slow, block or heal, and makes the book untrue.
- Steps of 18 / 38 / 63 / 92 % that end at four maps, or 20 or 10 % for each map: turned down by the owner, the steps are too far apart.

## Measured

Players that play by themselves, 40 fights each on levels 2, 5, 9, 13, 19, 25, 29 and 32. Rounds won on average with 100 and with 200 light for each further person:

| People | 100 | 200 |
|---|---|---|
| 2 | 66 % | 72 % |
| 3 | 84 % | 89 % |
| 4 | 94 % | 93 % |

These players were set up anew for this, so only the difference counts, not the height. `crews` in `forMany.ts` was left as it is.

One person with 16 fights a level: a mix of all later guardians wins less often than those who suit the map on levels 2, 3 and 5 and more often on level 8. The best single later kind wins 81 % on level 2 (the melon 75 %) and 94 % on level 5 (the chilli, which suits it, 100 %).
