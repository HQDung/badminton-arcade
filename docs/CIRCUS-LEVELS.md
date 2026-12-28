# Circus: every level plays its own way

The owner, 2026-12-28: "xét 1 trò trình diễn bất kì đều có 3 level nhưng tôi thấy chúng không khác gì nhau, ví dụ game 1 level 1 thả trên xuống thì level [2] thả từ trái sang phải hoặc phải sang trái, level 3 nghĩ thêm hướng phát triển khác khó hoặc lạ hơn".

Before, a level was only a faster clock with narrower margins. The rule, the direction and the picture stayed the same.

## Rules
1. **A level is a new way to play, not a faster one.** What moves, where it comes from, or what the finger does must change.
2. **The new way is there from the first second to the last**, never only in the finale.
3. **Each level teaches its own way:** levels 2 and 3 begin with the gentle `learn` part too, with the hand.
4. **Never hide the right place, and explain by showing.** No words.
5. **Same act, same clothes, same things.** New pieces come from the models that are there.
6. The grand show keeps the way of level 1.

## The ways
| Act | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| juggling | from above, left and right by turns | flat across from the wings, either side | up from the floor, and some change hands on the way |
| plates | straight down | in an arc from the left or the right | a boomerang: over the head, round, and back |
| chairs | the chair swings | the chair hangs still, the tower rolls | the chair flies past once, the tower rolls |
| rope | wind and balloon | the whole rope swings | birds sit down on the pole and stay |
| spinning | help the one that calls | the sticks change places | nobody calls: all slow down by themselves, keep every one going |
| hats | two change places on the table | all fly at once | the flower itself leaps from hat to hat |
| trapeze | let go in the light | the other bar swings as well | let go, and take hold again on arrival |
| silks | follow the light | only the next stretch is lit | the whole way sways |
| seesaw | swipe as the arrow says | see the arrows first, then swipe by heart | a blue arrow means the other way |
| chest | the keyhole stands still | it runs round the ring | a bolt runs round as well: keep clear |
| globe | pick stars, mind the crossings | the star rides away | a chicken rides after you |
| hoops | the same song | the rings change places first | the song backwards |
| monkey | jump the ring | high rings: stay down | tall rings: jump again in the air |
| elephant | put the torches out | the torches walk | chicks stand between: keep them dry |
| lady | rings at one height | the rings rise and sink | clouds to keep out of |
| wheel | it turns | it swings to and fro | only the golden balloon |
| cannon | the barrel swings | the ring moves, the barrel rests | hold to raise, let go to fire |
| penguins | always from the left | from either side | each bounce somewhere else |
| seals | the same tune | they change seats first | two at a time |
| lion | stop when it stirs | it only pretends at times | steps make noise: short ones |
| strong | hammer | on the beat | left and right by turns |
| doves | one stroke through all | the flock circles | the raven comes after the ribbon |
| mirror | look and dress | look, then by heart | the mirror changes its mind |
| ostrich | leap out of the red | low pies: hop on the spot | the birds change lanes |
| bubble | hold and let go | the ring breathes | tap to blow, keep it in the ring |
| rabbits | tap it while it looks out | it hops from hat to hat | some turn into ravens |
| giraffe | throw at the head | the wind bends the throw | it ducks and comes up elsewhere |
| pairs | two alike | the cards change places | three alike |
| drums | notes from above | notes from the sides | notes change over, red ones are left alone |
| beams | turn a mirror | a tap turns its whole row | the lamp moves as well |

## How
`Act.begin(part, ease, bulbs, level = 1)`. An act keeps `way: Level`; its rules and its view read the same numbers for places, so that what is seen is what counts. `levels.test.ts` plays every act on every level with a hand that is a tenth of a second late.
