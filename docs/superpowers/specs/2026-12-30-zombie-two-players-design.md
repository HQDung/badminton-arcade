# Playing together: two to four guard one house

> **More than two (owner, 2026-12-30, after the approval):** a room is for more than two people. It holds **two to four** (the number four is a proposal, open to correction). Where the text below says "both", "the friend" or "the other", it means everybody in the room; what changes with the number is this:
> - Waiting room: four seats; the game starts once **everybody there** has pressed Start, two at least. Whoever hosts picks the level; when the host leaves, the next in line hosts.
> - The Start of a round on the map is pressed by everybody who is not away.
> - Four ring colours, one for each seat. One pot of light, each only their own guardians, the same victims for all.
> - Nobody new comes in while a level is played; seats that fall free are filled again only in the waiting room.
> - The crowd grows with how many play (`forMany`), measured with bots for two, three and four each.
> - Snapshots grow by one person each; the aim of 2 KB is measured with four.

**Status:** approved by the owner on 2026-12-30 and built on `feat/zombie-two-players` (not deployed). Plan: `docs/superpowers/plans/2026-12-30-zombie-two-players.md`.

**Why:** the zombie game can only be played alone, while racing, badminton and boxing already have rooms. The owner asked whether what those do can be used here, and chose two people guarding one house together.

**Goal:** two people, each on their own phone, walk the same map, set guardians up from one pot of light, fight the same zombies, and win or lose together.

**Not now:** more than four players, playing against each other, matching strangers, voice or chat, maps after the first one, the lesson for two.

**It has failed if** playing alone feels any different, if the walker lags behind the thumb, or if a friend's lost connection throws away the round.

## Approaches

| | How | For | Against |
|---|---|---|---|
| **A. The server runs the fight (chosen)** | As in the race: the room steps the rules, phones send what they do and draw what they are told | Nobody's phone matters to the other; the pattern exists | The rules must learn about two people, and the layout of the map must stop being one for the whole process |
| B. One phone runs it, the server passes messages on | The host steps the rules as today | The layout may stay as it is | The host locks the phone and both stand still; the host's lag is the other's lag |
| C. Both phones run it in step | Same seed, only presses are sent | Almost no traffic | One different rounding or one late press and the two fights drift apart; the walker would have to wait for the other's presses |

## What the owner reads and plays

Everything marked *(call)* was decided while writing and is open to correction.

### Meeting
- From the park: tap a friend, invite, as for the race. Or a room code: **Menu › Play › With friends**, and one button on the level map. No new tab or row group.
- **The waiting room comes first** (owner, 2026-12-30: the game starts once all have pressed Start). It is a full `Sheet` like the one before a race, not a place to walk in *(call)*, and holds up to four:

  ```
  Stop the zombies together       code K7M2QX  [copy]

     (you)                 (friend, or an empty seat: Invite)
     Ready                  Waiting

  Level 2 · The house       the host picks, from those open to them (call)

                 [ Start ]          Leave
  ```

- Each presses Start; a second press takes it back. When both have, both go to the gate on the other side together. Picking another level or somebody leaving takes both back to waiting. Alone in the room there is no Start, only the code and Invite.
- **The host's levels count, not the guest's.** Somebody at level 1 may join a friend at level 10. The maps are the ones that exist; none is built for two. Every level is open to rooms (owner, 2026-12-30), and from level 2 on the levels themselves are hard enough to want company.
- One waits there only once. The next levels are laid out on the map, as alone, without going back to the room.
- Whoever leaves the room is back where they stood in the city, and their own house is as they left it.
- **No lesson in a room, for anybody** (owner, 2026-12-30): one joins and plays. `?` is still there, and a first visit alone still begins with the lesson. The tour of the map stays, for it shows this level's ways and not how to play; each may skip it.

### Before the round
- The tour flies on each phone by itself and can be skipped by each. Neither waits for the other's camera.
- The Start of the round on the map is another one: the waiting room only brings both there, and guardians have to be set up first. It too is **pressed once by each** *(call)*. After the first press the other's Start glows, and a few words say who is ready. The round begins with the second press. Nobody is thrown into a round while still setting up. If the friend is away, one press is enough.
- The rule stays that one guardian who fights must stand first; either player's counts.

### In the round
- **One pot of light.** A drop flies to whoever is nearer, and counts for both.
- **Each has only their own guardians**, with their own hearts (owner, 2026-12-30: never the friend's). A newcomer with only the melon has only the melon, at level 10 as well. On level 1 both have the three on loan, as alone. A ring in the owner's colour under each guardian says whose it is.
- **Only the owner lifts or takes away** a guardian *(call)*. Once the friend has left for good, the one who stays may do it for all.
- **The more of one kind, the slower** counts both players' together *(call)*, or two people would simply set up twice as many melons.
- Zombies go for whichever player is nearer and in sight. Each has three hearts, falls and wakes alone.
- What a guardian does for "the player" (heal, run, shield) goes to the nearest player in its circle who can use it. One heart never helps two at once *(call)*.
- The friend is seen as in the park, with their look and name, and is a dot on the radar and the map. No other sign is added to the HUD.
- **Only the two of the room see one another over there** *(call)*. The park already sends everybody's place, on the other side too, so people of the same park room walk about there today as mere figures: each has their own level, guardians and zombies, and nothing one does reaches the other. In a room those figures are hidden, or a stranger would seem to join in and the friend would be drawn twice.
- **Menus do not stop the fight.** Alone they do; here the other one is still fighting.

### The end
- Won: both see the stars. Going on lays the next level out for both; either may press it.
- Lost: both watch the same crowd reach the gate, then the film of zombies biting people in the city, **with the same victims for both** (owner, 2026-12-30: they lose together and see it together). The server sends one seed with the loss, and both phones roll the victims from it with `rollBite` over everybody in the city. `flood` cannot be used for it: it looks at who is bitten already, and that differs between the two. Afterwards each phone keeps only those victims who fit its own older ones (never more than `areaMost` places in all), so that the bitten never cover the whole map *(call)*.

| | Level already open to you | Level not open to you yet |
|---|---|---|
| Won | Stars and Xu as alone | 5 Xu, no stars |
| Lost | Those people stay bitten until you win that level | Those people stay bitten too, until you win **the level you are at** |

- **The city of a newcomer is bitten as well** (owner, 2026-12-30). The bite is written down for the highest level open to them (`currentLevel`) and not for the one played, since they could never win that. Winning it cures them all, as ever; a thrown fruit cures them one by one before that. Losing that same level alone replaces them by its own victims, as losing a level twice does today.
- No stars for a level that is not open: `readDoor` drops everything after a gap in them.
- **Only the cities of the two who played are bitten** (approved with this design). There is no one city for all: everybody has a city of their own on their phone, and the online park only shares who stands where, in rooms of up to eight that the server fills by itself. Two who play together may even come from different ones. Biting everybody would need the server to keep a list for each park room, tell it to whoever comes later, and rules for who cures whom; people who never played would find their city bitten. If it is wanted, it is a piece of its own after this one.
- Guarding still does not count as a finished game (`tellPlayed`), as today.
- The guardians set up in a room are never written over the ones that stand in one's own house.

### When a connection goes
- Within 15 seconds one comes back to the same place, with everything as it is now.
- Meanwhile the round goes on. Zombies ignore whoever is away, and their guardians keep fighting.
- After 15 seconds the seat is free. The one who stays plays the round to its end with all guardians and all the light; the next level is laid out for one.
- A phone that says nothing for 3 seconds (locked, or another app) counts as away in the same way.
- If the room itself is gone, a few words say so and one is back in one's own house. No loss is counted.

## How it is built

### 1. The rules learn about two people
- `Guard.me` becomes `Guard.people: Me[]`. `carrying`, `mates` and personal news (bitten, knocked down, woken) move into `Me`, which also gets `here` (not away). `Guard.me` stays as the one who plays on this device, so that drawing and the HUD are left nearly alone.
- Whatever a person does takes the person: `pick(g, me, id)`, `putDown`, `lift`, `pull`, `swing`, `floatPad`, `kindle`, `pour`, and `actAt`.
- `stepMe`, `biteMe`, `swat`, `breakNests`, `gather`, whom a zombie goes for, `seenAt`, and five skills (heal, run, shield, the monitor lizard, the shadow that strikes along) go over `people`.
- `Post` gets `by`, whose it is. Hearts come from that person.
- With one person every number must be exactly what it is now. A test records fights of today and compares them step by step.

### 2. One layout for each room
Today the map lies in module variables: `otherSide.ts` (`map`, `shut`, `broken`, `areas`, `ways`, `otherSolids`, `standGround`, `bedSide`, `corners`, `sees`) and `guard.ts` (`togo`, `passes`). Two rooms on one server would overwrite each other, even on the same level, since roaming routes are made up for each fight.

- `holdField()` gives all of these as one object, and `useField(field)` puts them back. Only references move, so it costs nothing and nothing is measured again.
- A room calls `useField` before everything it does with its fight: a step, a command, a snapshot. Nothing in between may wait (`await`), or another room gets in.
- `asked`, `taken`, `spotX` and `spotZ` are scratch within one step and stay.
- Handing the layout to every function instead would touch walking, the radar, both maps and the scene, for no gain here.
- **This comes first and has its own test:** two rooms on different levels, and two on the same level without ways, stepped in turns, end exactly as each does alone.

### 3. The room (`server/houseRoom.ts`, path `/ws/house`)
- Modelled on `RaceRoomEngine`: identity from the park token, blocked people never meet, tickets for invitations, codes of six, 15 seconds to come back. It runs in the Node server and in the Worker's Durable Object, and is added to both.
- Phases: `lobby` (the waiting room, left when both are ready), `calm`, `wave`, `won`, `lost`. The step is 50 ms. In the calm it still steps, since people walk and set up.
- Snapshots go out 10 times a second in a round, 5 in the calm, and at once when something is placed, falls or ends.
- **Walking belongs to the phone.** It sends its place 10 times a second; the server puts it on the ground (`settleOver`) and refuses more than 1.5 times the speed one can run. A shove or waking in bed is ordered by the server and overrules the phone. Steering therefore feels as it does alone.
- **Everything else belongs to the server.** The swing and the friend in hand are shown at once, but hits, light and who stands where are what the server says.
- Hearts are what the phone reports, checked for known names, 1 to 3 hearts and no doubles. Today they live on the phone alone as well.
- At most 25 messages a second from one phone. Joining may take 8 KB, because of the list of guardians; anything else 1 KB.

Phone to server:

| Message | Carries |
|---|---|
| `house_create`, `house_join` | token, name, look, guardians with hearts, levels open; for joining also code, ticket or seat |
| `house_level` | level (host, not in a round) |
| `house_ready` | ready or not, in the waiting room |
| `house_start` | round, on the map |
| `house_pose` | round, number, x, z, yaw |
| `house_do` | round, number, what: swing, pick (who), put, lift, pull, drop, pad, kindle, pour |
| `house_leave` | |

Server to phone:

| Message | Carries |
|---|---|
| `house_joined` | code, seat |
| `house_room` | both people, who is host, ready, away |
| `house_laid` | round, level as played, seed, each one's guardians |
| `house_state` | round, tick, phase, light, people, zombies, guardians, fruit, fires, traps, drops, places, what happened |
| `house_lost` | round, seed of the victims |
| `house_error` | code |

`round` goes up with every level laid out, so that late messages of an old one are dropped.

### 4. The phone draws a copy
- `house_laid` makes a real `Guard` with the same level and seed, so routes, holes and closed ways are the same without being sent.
- `houseGuard.ts` gets a second way to step: instead of `stepGuard` it writes snapshots into that `Guard`, moving zombies and the friend smoothly between the last two. Drawing, HUD, radar and maps read the same `Guard` as today.
- What runs each frame is a new `houseMirror.hot.ts` and allocates nothing. Reading a message may.
- Fruit in the air is sent when thrown and flown on the phone.
- The friend's figure uses what the park already draws for others.
- One's own fight in the house is called off on joining and laid out again on leaving, from the save.

### 5. Files the server must be able to load
`node server/index.ts` cannot load the rules now: imports in the files they reach (friends, the maps, the cemetery's list of ghosts, the walk map) lack `.ts`. They get it, as the race and boxing files have. `walkmap.ts` also reads `juice-stand.json`, which Node takes only with `with { type: 'json' }`. A test starts the real Node server and opens a room.

## How hard it is for two

Two rackets are more than one, so the crowd must grow. First try *(call)*: a third more zombies of every kind, a fifth less time between them, the same light, and places as tough as now. This is a function over the level and the number of people (`forMany`), never a second list of levels.

It is measured before it is done, with the simple bot that balanced the levels: two bots should hold each level about as often as one bot does alone, within 10 points in 100 over at least 200 seeds. One kind of guardian set up by both must still lose to a mix. `mostFoes` stays 14, unless the bots show that crowds queue up outside; the marks for who was hit are bits of one number and allow 31.

## Checked before it is done
- Fights for one person are the same as before, step by step.
- Two rooms never touch each other (part 2).
- Room tests: join, full, blocked, invitation, both ready, ready taken back, the level changed while one is ready, leaving in the calm and in a round, coming back in time and too late, an old round's message, a wrong place, too many messages.
- Bytes in a snapshot at its fullest, from a real fight. Zombies, guardians and places came to about 0.9 KB in a first measurement, without fruit, fires, traps and drops. The aim is 2 KB, or 20 KB a second for each player.
- Two browsers at 390 × 844, with 150 ms of delay added: walking, setting up, a held and a lost level, the page reloaded in a round.
- Frame time on a phone beside playing alone.
- `npm test`, `npm run build`, `git diff --check`.

## In what order

| Step | What comes out | Can go in alone |
|---|---|---|
| 1 | One layout for each fight, imports with `.ts` | Yes, nothing changes for players |
| 2 | Rules for two people, one person exactly as before | Yes, nothing changes for players |
| 3 | The room on the server, with tests | Yes, nobody can reach it yet |
| 4 | The phone: copy, friend's figure, waiting room, both Starts, coming back | Together with 5 |
| 5 | Numbers for one to four on all 33 levels, checked with bots and in browsers | Opens it to players |

Later maps open one at a time after that, each with its own numbers and a look at what is special there: pads, lanterns, nests, the pot of broth.

New rules go into `AGENTS.md` and the words into `src/i18n.ts` and `src/i18n.vi.ts` in the change that builds them. Guardians are `hộ vệ` there, never `bạn`.

## Afterwards: more people, more to hold (2026-12-30)

The owner saw that four people at a level with two places had too little to do. Decided:

- In a room at least three ways are open, and there are as many places to hold as people (three at the least). A fourth way and place for each of the
  eleven maps are in `src/moreWays.ts`; the list can be made longer when more people may play. The levels without ways get only the place.
- Each further person also brings more zombies, closer together, and a hardness measured for that number of people (`crews` in `forMany.ts`).
- Whoever wears Goku fights with the Kamehameha: ten metres, everybody along it, slower than the racket.

Playing alone is as it was, but for Goku's beam.
