# Two to Four Guard the House: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two to four people, each on their own phone, guard one zombie map together and win or lose together, on levels 1 to 3.

**Architecture:** The server steps the existing rules (`Guard`, `stepGuard`) in a room modelled on `RaceRoomEngine`. Phones send where they walk and what they press, and write snapshots into a `Guard` of their own, which today's drawing and HUD read. Playing alone keeps stepping the rules on the phone.

**Tech Stack:** TypeScript 6, Babylon 9, React 19, Vitest 5, `ws`, Cloudflare Durable Object. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-30-zombie-two-players-design.md` (approved 2026-12-30). Written before PR 186 and 188: `bearing` (a carried lantern) and `flood` also belong to one person and one layout.

## Global Constraints

- A room holds two to four (owner asked for more than two on 2026-12-30; four is our proposal): `mostPeople = 4`. "Both" below means everybody in the room.
- Playing alone is exactly as before: same numbers, HUD, lesson, controls.
- Each has only their own guardians. Never the friend's, never one lent outside level 1.
- Waiting room first; the game starts once everybody in it, two at least, has pressed Start. No lesson in a room.
- The host picks, from the levels open to them that rooms allow (1 to 3). The guest may be at any level.
- Lost: same victims for both. For a guest whose level it is not, the bite is written under `currentLevel` of their own save.
- Only the cities of those who played are bitten.
- Files run each frame are `*.hot.ts` and allocate nothing. Rules files import no DOM or Babylon.
- Words in `src/i18n.ts` and `src/i18n.vi.ts`; guardians are `hộ vệ`, never `bạn`.
- Every file the Node server reaches imports with `.ts`.
- Nothing is committed or pushed until the owner says so; each task ends with its tests instead.

## Review Focus

- The phone locks in the middle of a round: away after 3 s, zombies ignore them, back in place on return (Task 4).
- Both press Start, or place the last light, at the same moment: one round, light never below 0 (Task 4).
- The host leaves the waiting room: the guest becomes host and the level falls back to one open to them (Task 4).
- A late message or snapshot of the round before: ignored (Tasks 4, 5).
- A guest at level 1 loses level 3: own city bitten, cured by winning level 1; no gap in the stars (Task 7).

---

### Task 1: One layout for each fight

**Files:** Modify `src/otherSide.ts`, `src/games/zombie-door/gameplay/guard.ts`, and imports in all they reach. Create `src/games/zombie-door/gameplay/field.ts`, `field.test.ts`, `server/loads.test.ts`.

**Produces:** `holdGround(): Ground` and `useGround(ground: Ground): void` in `otherSide.ts` (`map, shut, broken, flood, areas, ways, otherSolids, standGround, bedSide, corners, sees`); `holdField(): Field` and `useField(field: Field): void` in `field.ts` (ground plus `togo`, `passes`).

- [ ] Test `two fights stepped in turns end as each does alone`: for the pairs (1, 5), (3, 3 with another seed) and (9, 6), step 60 s at 0.05 s with a melon at `goodSpot`; `JSON.stringify` of each guard equals the one stepped alone.
- [ ] Test `the server can load the rules`: spawn `node --input-type=module -e "await import('./src/games/zombie-door/gameplay/guard.hot.ts')"`, exit code 0.
- [ ] Run both, see them fail; implement; `flood` changes in a fight, so `useField` callers hold again after every step.
- [ ] Run `npx vitest run src/games/zombie-door src/otherSide.test.ts server/loads.test.ts`: all pass.

### Task 2: The rules know several people

**Files:** Modify `guard.ts`, `guard.hot.ts`, `skills.hot.ts`, `culms.ts`, `jungle.ts`, `houseGuard.hot.ts`. Create `gameplay/two.test.ts`, `gameplay/alone.test.ts`.

**Produces:**
- `Me` gains `mates: readonly Mate[]; carrying: FighterId | null; bearing: number; here: boolean; news: number`.
- `Guard.people: Me[]`; `Guard.me: Me` is the one on this device. `g.carrying`, `g.bearing`, `g.mates` stay as accessors of `g.me`, so drawing and tests stay as they are.
- `Post.by: number` (index in `people`).
- `join(g: Guard, mates: readonly Mate[]): Me` adds one more, up to `mostPeople`, each 1.2 m beside the one before.
- Every command takes the person last: `pick(g, id, me = g.me)`, likewise `putDown, lift, pull, drop, swing, floatPad, kindle, pour, fell, takeLantern, setLantern, canPick, padSpot, stoneNear, lanternNear, culmNear`, and `actAt(g, book, me = g.me)`, `nearestPost(g, me = g.me)`.
- `nearestPerson(g, x, z): Me | null` in `guard.hot.ts`: the nearest who is here and not down.

- [ ] Before touching rules, record `alone.test.ts`: levels 1, 3, 6, 9, 12, 15, 30, 33, seed 7, 90 s with fixed presses; a hash of the state each second in an inline table. It must pass unchanged at the end.
- [ ] Tests in `two.test.ts`: `a zombie goes for the nearer one in sight`; `whoever is away is never bitten`; `one falls and wakes alone, the other keeps what they carry`; `a drop flies to the nearer and is paid once`; `only the owner lifts or pulls` (returns false for the other, true once the owner's seat is gone); `hearts come from the owner`; `one melon of each slows both` (`restNow` as for two); `a heart heals one person only`; `each carries a lantern of their own`; `either one's guardian lets the round begin`; `four people walk, fall and are paid as two do`.
- [ ] Implement until both files and all of `src/games/zombie-door` pass.

### Task 3: Messages, snapshot and the level for several

**Files:** Create `gameplay/houseProtocol.ts`, `gameplay/houseState.ts`, `gameplay/forMany.ts` and a test for each.

**Produces:**
- `houseRoomPath = '/ws/house'`, `parseHouseCommand(raw: string): HouseCommand | null`, `HouseEvent`, with the messages of the spec's two tables. Joining at most 8192 characters, anything else 1024. `HouseDo` is `'swing' | 'pick' | 'put' | 'lift' | 'pull' | 'drop' | 'pad' | 'kindle' | 'pour' | 'fell' | 'takeLamp' | 'setLamp'`.
- `readMates(value: unknown): { id: FighterId; hearts: 1 | 2 | 3 }[] | null`: known names, no doubles.
- `writeState(g: Guard): HouseState` (numbers rounded to 2 decimals, only what is `on`) and `readState(g: Guard, state: HouseState): void`.
- `forMany(level: Level, people: number): Level`: for each person beyond the first every count of `crowd` grows by a third (rounded) and `gap` is multiplied by 0.8, all else as it is; one person gives the very same level. `roomLevels: readonly number[] = [1, 2, 3]`.

- [ ] Tests: a round trip of a fight at 40 s draws the same (foes, posts, places, people, light); wrong token, unknown guardian, 4 hearts, doubles, NaN places and too long messages give `null`; the fullest state of level 3 for four is under 2048 bytes; `forMany(levels[0], 2).crowd.size` is 16 and for four 24.
- [ ] Implement; run the three tests.

### Task 4: The room

**Files:** Create `server/houseRoom.ts`, `server/houseRoom.test.ts`. Modify `server/roomManager.ts`, `worker/index.ts`, `worker/index.test.ts`, the park's invitations (`server/park/*`, `clubProtocol.ts`: activity `'house'`).

**Consumes:** Tasks 1 to 3. **Produces:** `class HouseRoomEngine` with `handleRawMessage`, `handleClose`, `canInvite`, `reserveParkMatch`, `dispose`, as `RaceRoomEngine`.

Values: 4 seats, 2 to begin, step 50 ms, snapshots every 100 ms in a round and 200 ms in the calm, away after 3000 ms of silence, 15 000 ms to come back, 25 messages a second, places checked at 1.5 × running speed after `settleOver`.

- [ ] Tests, with fake timers: join, full, blocked, by ticket; the level is laid out only when all are ready, with two, three and four, never alone; a fifth is refused; nobody joins while a level is played; ready taken back; a level picked while one is ready clears both; the guest cannot pick; the host leaves the waiting room; the round begins with the last Start of those who are not away; both at once begin one round; light never below 0 when both place at once; a place too far off is pulled back; a message of an old round does nothing; away at 3 s; back at 14 s; gone at 16 s and those who stay may lift the guardians of whoever left; on won either goes on once; `house_lost` carries the same seed to both; two rooms do not touch each other; more than 25 messages a second are dropped.
- [ ] Implement; add the path to both servers; run `npx vitest run server worker`.

### Task 5: The phone's copy

**Files:** Create `src/games/zombie-door/app/houseClient.ts`, `app/houseMirror.hot.ts` and tests. Modify `app/houseGuard.ts`.

**Produces:** `connectHouse(options): HouseClient` (`create, join, level, ready, start, pose, act, leave`, one try a second for 15 s to come back); `HouseGuard.online(link: HouseLink | null)`: with a link `step` calls `stepMirror(g, dt)` and never `stepGuard`, and `act`, `pick`, `pull`, `drop`, `begin` go through the link.

- [ ] Tests: zombies move smoothly between two snapshots and never jump back; an old round is dropped; own steps are never overruled except by a shove or waking; a swing shows at once; leaving gives back one's own house with its own guardians; hot files allocate nothing (`src/hot.test.ts`).
- [ ] Implement; run `src/games/zombie-door` and `src/hot.test.ts`.

### Task 6: The others in the world

**Files:** Modify `src/lobby.ts`, `rendering/guardArt.hot.ts`, `rendering/guardArt.ts`, `src/overMap.ts`, the radar.

- [ ] The friend is drawn with the park's walker (`createAvatar`) from the room's places; while in a room, park people on the other side are hidden. A ring in the owner's colour lies under each guardian. The friend is a dot on radar and map.
- [ ] Test in `otherStage.test.ts`: a guardian of each has a ring of its owner's colour, and alone there is no ring.

### Task 7: Waiting room and the ends

**Files:** Create `src/games/zombie-door/ui/HouseRoomPanel.tsx`, its css and test. Modify `src/App.tsx`, `src/ParkSession.tsx`, `ui/LevelMap.tsx`, `ui/GuardHud.tsx`, `src/bitten.ts`, both `i18n` files.

**Produces:** `bitesOf(seed: number, folk): string[]` and `biteTogether(own: Bites, victims: readonly string[], level: number): Bites` in `bitten.ts`.

- [ ] Tests: the panel shows code, four seats, levels only for the host, Start only from two on; the entries (Play › With friends, level map, tapping a friend) open it; after the first Start of a round the other's glows; a guest whose level is closed gets 5 Xu and no stars, and on a loss a bite under `currentLevel`; the same seed gives the same victims; never more than `areaMost` areas in all; the lesson never opens in a room; one's own saved guardians are unchanged afterwards.
- [ ] Implement with `Sheet`, no frames (`docs/LOOK.md`, section 8).

### Task 8: Hard enough, and seen running

- [ ] Bots: 200 seeds of levels 1 to 3, one bot alone against two, three and four with `forMany`; within 10 points in 100, and one kind set up by both loses to a mix. Change only `forMany`.
- [ ] Two browsers, then four, at 390 × 844 with 150 ms added: walking, setting up, a held level, a lost level, a reload in a round. Look at every picture.
- [ ] Rules into `AGENTS.md`; spec status to built.
- [ ] `npm test` in shards, `npm run build`, `git diff --check`.
