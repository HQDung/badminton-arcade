# Cửa Bên Kia, chặng 1: kế hoạch làm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người chơi bước qua cánh cửa cạnh cầu, giữ cửa ở level 1–3, thu phục sáu cây trong công viên, và xem lại tất cả trong Sổ bạn.

**Architecture:** Luật thuần (bạn bè, trận giữ cửa) nằm riêng và có test. Trận chạy trong một lớp phủ tải khi cần, có `Engine` riêng như trò câu cá; thành phố dừng vẽ trong lúc đó. Cánh cửa và khu vườn công viên là đồ dựng thêm trong sảnh, nối với React qua callback.

**Tech Stack:** TypeScript 6, Babylon.js 9 (`@babylonjs/core/...`), React 19, Vite 8, Vitest 5, Forma 0.4.2. Không thêm thư viện.

**Spec:** [thiết kế](../specs/2026-12-26-zombie-door-design.md) và [bản mẫu](../specs/2026-12-26-zombie-door-prototype.html). Mã nguồn hình của bản mẫu ở `docs/superpowers/specs/2026-12-26-zombie-door-sample/` (`kit.ts.txt` là hình từng vật, `render.ts.txt` là bố cục từng cảnh, `page.html.txt` là giao diện).

## Global Constraints

- Làm trong một worktree mới cắt từ `origin/main`, nhánh `feat/zombie-door`. Thư mục chính đang có thay đổi chưa commit của việc khác (`perf/smooth-frames`): không đụng tới. Chép ba tài liệu trên và kế hoạch này sang worktree.
- Đọc `AGENTS.md`, `docs/LOOK.md` và `docs/HOT-PATH.md` trước. Code chạy mỗi khung hình nằm trong `*.hot.ts`, không cấp phát.
- Không dùng tên "Bình Minh" cho bất cứ thứ gì mới. Không dùng hình giống Doraemon, Angry Birds hay Plants vs. Zombies.
- Chữ mặc định tiếng Anh, có bản tiếng Việt. Ít chữ, hình trước. Không khung viền; popup nền mận toàn màn; một nút san hô 64 px; nút chạm từ 44 px.
- Giữ nguyên HUD, điều khiển, trò thả diều, Bin, Ông Tư và bốn cây xanh trong công viên.
- Không gọi `CreateBox` hay helper dựng hộp trong file mới; `src/look.test.ts` không được tăng số.
- 1 tim là dùng được. Tim không bao giờ giảm. Tim chỉ hiện sau khi thắng level 1.
- Mọi số trong kế hoạch là điểm bắt đầu để chơi thử; đổi số thì đổi cả test.
- Commit từng task, có dòng `Co-Authored-By` theo quy định của phiên. Không push, không mở PR khi chủ dự án chưa bảo.

## Review Focus

1. Dữ liệu lưu hỏng hoặc có mã bạn lạ: bỏ phần hỏng, giữ phần còn đọc được (Task 1).
2. Chuyển sang app khác giữa trận rồi quay lại: trận đứng yên, zombie không nhảy cóc tới cửa (Task 2 và 7).
3. Đội chỉ có Sen, hoặc chưa có cây nào: vẫn có quả để bắn (Task 3).
4. Thả ná khi mới kéo rất ít, hoặc cử chỉ bị hệ thống huỷ: không bắn, không mất quả (Task 2 và 7).
5. Chạm liên tiếp thật nhanh lúc rung, tưới hay chiều ý: mỗi bước chỉ cho một tim (Task 1 và 10).

## File Structure

| File | Việc |
|---|---|
| `src/friends.ts` | Danh mục 77 bạn, tim, đếm lượt chơi, đọc và ghi |
| `src/friendCopy.en.ts`, `src/friendCopy.vi.ts` | Tên, skill, tác dụng, ba mức sức |
| `src/games/zombie-door/index.ts` | Cổng vào, chỉ xuất hàm tải và kiểu |
| `src/games/zombie-door/gameplay/battle.ts` | Tạo trận, trồng, bắn, nhặt sáng, ngắm |
| `src/games/zombie-door/gameplay/battle.hot.ts` | Một bước thời gian của trận |
| `src/games/zombie-door/gameplay/levels.ts` | Level 1–3, chọn đội, cho mượn cây |
| `src/games/zombie-door/save/doorSave.ts` | Sao và thưởng |
| `src/doorShapes.ts` | Hình của cây, quả, zombie, ná, cửa; cũng là hình dự phòng |
| `src/doorModels.ts` | Tải model, trả hình dự phòng khi lỗi |
| `src/games/zombie-door/rendering/battleScene.ts`, `battleScene.hot.ts` | Cảnh trận |
| `src/games/zombie-door/ui/DoorOverlay.tsx`, `doorOverlay.css` | Bản đồ, chọn đội, HUD trận, kết quả |
| `src/cityDoor.ts` | Cửa, chậu cây, giá sách trong thành phố |
| `src/parkLayout.ts` | Vị trí thuần của luống, ao, vòi, đường đá |
| `src/parkGarden.ts`, `src/parkStage.ts`, `src/parkStage.hot.ts` | Dựng vườn; cây mở mắt, nước, hạt rơi |
| `src/FriendBook.tsx`, `src/friendPictures.ts` | Sổ bạn và ảnh |

Sửa: `src/walkmap.ts`, `src/city.ts`, `src/cityGround.ts`, `src/walkway.ts`, `src/lobby.ts`, `src/court.ts`, `src/App.tsx`, `src/shellUi.ts`, `src/MenuSheet.tsx`, `src/i18n.ts`, `src/i18n.vi.ts`, `src/hud.css`, và ba chỗ kết thúc trò chơi ở Task 11.

---

### Task 1: Danh mục bạn, tim và chữ

**Files:** Create `src/friends.ts`, `src/friendCopy.en.ts`, `src/friendCopy.vi.ts`. Test `src/friends.test.ts`.

**Interfaces, produces:**

```ts
export type FriendKind = 'plant' | 'animal' | 'ghost'
export type FriendId = `${FriendKind}:${string}`
export type FriendHome = 'park' | 'cemetery' | HabitatId
export type Friend = { id: FriendId; kind: FriendKind; home: FriendHome }
export const friends: readonly Friend[]                 // cây, thú, ma, đúng thứ tự bảng mục 11 của thiết kế
export const parkPlantIds = ['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen'] as const
export type ParkPlantId = typeof parkPlantIds[number]
export const plantFriend = (id: ParkPlantId): FriendId  // 'plant:ot'

export type Hearts = 0 | 1 | 2 | 3
export type FriendsSave = {
  open: boolean                                          // đã thắng level 1
  hearts: Partial<Record<FriendId, 1 | 2 | 3>>
  plays: number                                          // số trò đã chơi xong
  watered: Partial<Record<FriendId, number>>             // `plays` lúc tưới
}
export const friendsStorageKey = 'badminton-arcade.friends'
export function emptyFriends(): FriendsSave
export function readFriends(raw: string | null | undefined): FriendsSave
export function writeFriends(save: FriendsSave): string
export function heartsOf(save: FriendsSave, id: FriendId): Hearts
export function openHearts(save: FriendsSave): FriendsSave
export function countPlay(save: FriendsSave): FriendsSave
export type PlantStep = 'closed' | 'shake' | 'water' | 'wait' | 'please' | 'done'
export function plantStep(save: FriendsSave, id: ParkPlantId): PlantStep
export function shakePlant(save: FriendsSave, id: ParkPlantId): FriendsSave
export function waterPlant(save: FriendsSave, id: ParkPlantId): FriendsSave
export function pleasePlant(save: FriendsSave, id: ParkPlantId): FriendsSave
```

Hàm không được phép ở bước hiện tại thì trả lại chính object cũ. `countPlay` không đếm khi `open` là false. Mã thú lấy từ `animalIds`, vùng lấy từ `animalKinds`; mã ma là `ghostIds` rồi `spiritIds`. Mã cây safari: `acacia co baobab hoa oaihuong anhdao xrong bui lau duoc rung duongxi tre mo nam thong dua chay`.

`friendCopy.*.ts` xuất `friendCopyEn` và `friendCopyVi`, kiểu `Record<FriendId, { name: string; skill: string; effect: string; levels: readonly [string, string, string] }>`. Bản tiếng Việt chép đúng ba bảng mục 11. Bản tiếng Anh là bản nháp, chủ dự án xem lại.

- [ ] **Step 1: Viết test**

```ts
it('lists every friend once, with a skill of its own in both languages', () => {
  expect(friends).toHaveLength(77)
  expect(new Set(friends.map((f) => f.id)).size).toBe(77)
  expect(['plant', 'animal', 'ghost'].map((k) => friends.filter((f) => f.kind === k).length)).toEqual([24, 35, 18])
  for (const copy of [friendCopyEn, friendCopyVi]) {
    expect(Object.keys(copy).sort()).toEqual(friends.map((f) => f.id).sort())
    expect(new Set(Object.values(copy).map((c) => c.skill.toLowerCase())).size).toBe(77)
    for (const c of Object.values(copy)) expect([c.name, c.effect, ...c.levels].every(Boolean)).toBe(true)
  }
})
it('gives a plant its hearts in order: shake, water, a game played, then its wish', () => {
  let s = emptyFriends()
  expect(shakePlant(s, 'ot')).toBe(s)                    // chưa mở
  s = openHearts(s)
  expect(plantStep(s, 'ot')).toBe('shake')
  s = shakePlant(s, 'ot'); expect(heartsOf(s, 'plant:ot')).toBe(1)
  expect(shakePlant(s, 'ot')).toBe(s)                    // chạm nhanh lần hai
  expect(pleasePlant(s, 'ot')).toBe(s)
  s = waterPlant(s, 'ot'); expect(heartsOf(s, 'plant:ot')).toBe(2)
  expect(plantStep(s, 'ot')).toBe('wait'); expect(pleasePlant(s, 'ot')).toBe(s)
  s = countPlay(s); expect(plantStep(s, 'ot')).toBe('please')
  s = pleasePlant(s, 'ot'); expect(heartsOf(s, 'plant:ot')).toBe(3)
  expect(plantStep(s, 'ot')).toBe('done'); expect(waterPlant(s, 'ot')).toBe(s)
})
it('keeps what can be read of a damaged save', () => {
  for (const raw of [null, '', '{', '[]', '7']) expect(readFriends(raw)).toEqual(emptyFriends())
  expect(readFriends('{"open":true,"hearts":{"plant:ot":2,"plant:x":3,"plant:sen":9,"ghost:phong":"1"},"plays":-4,"watered":{"plant:ot":"a"}}'))
    .toEqual({ open: true, hearts: { 'plant:ot': 2 }, plays: 0, watered: {} })
  const s = waterPlant(shakePlant(openHearts(emptyFriends()), 'sen'), 'sen')
  expect(readFriends(writeFriends(s))).toEqual(s)
})
```

- [ ] **Step 2:** `npx vitest run src/friends.test.ts`, chờ FAIL vì chưa có module.
- [ ] **Step 3:** Viết ba file. Cây đã 2 tim mà mất mốc `watered` thì coi như tưới ở lượt 0.
- [ ] **Step 4:** Chạy lại, chờ PASS. So tên và skill tiếng Việt với ba bảng mục 11 bằng một lệnh `node` chạy một lần, không để lại file; chờ 77 dòng khớp.
- [ ] **Step 5:** Commit `feat(door): friends, their hearts and their skills`.

### Task 2: Luật trận giữ cửa

**Files:** Create `src/games/zombie-door/gameplay/battle.ts`, `battle.hot.ts`. Test `battle.test.ts` cùng thư mục.

**Interfaces, consumes:** `ParkPlantId`, `Hearts`. **Produces:**

```ts
export const lanes = [-2.15, 0, 2.15] as const
export const cells = [2.5, 0, -2.5, -5] as const          // z của ô, gần cửa trước
export const field = { spawn: -20, door: 4.4 } as const
export type FoeKind = 'thuong' | 'toc'
export const foeKinds: Record<FoeKind, { hp: number; speed: number }>
export const plantCost: Record<ParkPlantId, number>
export type TeamPlant = { id: ParkPlantId; hearts: 1 | 2 | 3 }
export type Wave = { size: number; tough: number }        // `tough` con cuối của đợt là 'toc'
export type LevelRules = { id: number; gap: number; waves: readonly Wave[] }
export type Foe = { on: boolean; kind: FoeKind; lane: number; z: number; hp: number; still: number; linked: number; bite: number; hurt: number }
export type Planted = { on: boolean; id: ParkPlantId; hearts: 1 | 2 | 3; hp: number; grow: number }
export type Shot = { on: boolean; id: ParkPlantId; hearts: 1 | 2 | 3; lane: number; x: number; z: number; left: number }
export type Drop = { on: boolean; x: number; z: number; left: number }
export type Battle = {
  level: LevelRules; team: readonly TeamPlant[]; phase: 'play' | 'won' | 'lost'
  time: number; light: number; lamps: number; reload: number; wave: number; toCome: number
  foes: Foe[]; beds: Planted[]; shots: Shot[]; drops: Drop[]   // cố định 64, 12, 8, 12
  sling: (ParkPlantId | null)[]                                 // 5 chỗ, chỗ 0 bắn trước
  fire: number[]                                                // giây lửa còn lại của mỗi làn
}
export type Aim = { lane: number; x: number; z: number }
export function createBattle(level: LevelRules, team: readonly TeamPlant[], seed?: number): Battle
export function aimFrom(pullX: number, pullY: number): Aim | null
export function shoot(b: Battle, aim: Aim | null): boolean
export function plantAt(b: Battle, id: ParkPlantId, lane: number, cell: number): boolean
export function takeDrop(b: Battle, index: number): boolean
export function stars(b: Battle): 0 | 1 | 2 | 3
// battle.hot.ts
export function stepBattle(b: Battle, dt: number): void
```

**Số:**

| Thứ | Giá trị |
|---|---|
| `thuong` | 4 máu, 0,45 m/s |
| `toc` (áo đỏ sẫm, từ level 3) | 8 máu, 0,35 m/s |
| Cây | 10 máu; zombie cắn 1 máu mỗi giây khi còn cách dưới 0,9 m |
| Giá | chuối 25; dưa hấu và Sen 50; ớt, sầu riêng, chôm chôm 75 |
| Sáng | bắt đầu 50; cửa nhả một giọt mỗi 8 giây; mỗi giọt 25 |
| Giọt | nằm 6 giây rồi tự bay về, nên không nhặt cũng không mất |
| Quả | mỗi cây ăn quả ra 1 quả mỗi 6 giây; ná giữ tối đa 5; bắt đầu có 3 |
| Khi hết quả và không còn cây ăn quả | cửa đưa một quả sau 4 giây |
| Bắn | quả bay 0,7 giây; nạp lại 0,8 giây; trúng con gần điểm rơi nhất trong 1,3 m cùng làn |
| Nhịp | đợt 1 sau 8 giây; con cách con `gap` giây; hết đợt nghỉ 12 giây |

`aimFrom`: kéo dưới 24 px là `null`; `x = clamp(-pullX / 60, -1, 1) * 2.15`; làn gần nhất; `z` đi đều từ 3 xuống -18 khi `pullY` từ 24 tới 160 px. `stepBattle` coi `dt` trên 0,1 là 0,1. Làn của zombie lấy từ dãy ngẫu nhiên theo `seed`, tính sẵn trong `createBattle`.

- [ ] **Step 1: Viết test** (đội `[{ id: 'duaHau', hearts: 1 }]`, `run(b, s)` gọi `stepBattle(b, 1 / 60)` đủ `s` giây)

```ts
it('lets three through and then the door is lost', () => {
  const b = createBattle({ id: 1, gap: 1, waves: [{ size: 6, tough: 0 }] }, team); run(b, 90)
  expect(b.phase).toBe('lost'); expect(b.lamps).toBe(0); expect(stars(b)).toBe(0)
})
it('wins when the last one is gone, a star for each lamp still lit', () => {
  const b = createBattle({ id: 1, gap: 1, waves: [{ size: 1, tough: 0 }] }, team); run(b, 9)
  b.foes[0].hp = 0; run(b, 0.1)
  expect(b.phase).toBe('won'); expect(stars(b)).toBe(3); b.lamps = 1; expect(stars(b)).toBe(1)
})
it('plants once in a free cell and only with enough light', () => {
  expect(plantAt(b, 'duaHau', 1, 0)).toBe(true); expect(b.light).toBe(0)
  b.light = 500
  expect(plantAt(b, 'duaHau', 1, 0)).toBe(false); expect(plantAt(b, 'ot', 0, 0)).toBe(false) // không có trong đội
  expect(b.light).toBe(500)
})
it('stops a zombie at a plant until the plant is eaten', () => { /* z đứng yên khi cây còn, đi tiếp sau 10 giây cắn */ })
it('sends the light home by itself', () => { run(b, 14.2); expect(b.light).toBe(75) })
it('does not shoot on a touch, an empty sling or while loading', () => {
  expect(aimFrom(5, 10)).toBeNull(); expect(shoot(b, null)).toBe(false); expect(b.sling[0]).toBe('duaHau')
  expect(shoot(b, aimFrom(0, 90))).toBe(true); expect(shoot(b, aimFrom(0, 90))).toBe(false)
})
it('aims at the lane opposite the pull', () => {
  expect(aimFrom(0, 160)).toMatchObject({ lane: 1, z: -18 }); expect(aimFrom(80, 24)).toMatchObject({ lane: 0, z: 3 })
})
it('does not leap after the game was away', () => { const at = b.time; stepBattle(b, 40); expect(b.time - at).toBeCloseTo(0.1) })
it('repeats exactly with the same seed', () => { /* hai trận cùng seed, 60 giây, toEqual */ })
```

- [ ] **Step 2:** `npx vitest run src/games/zombie-door`, chờ FAIL.
- [ ] **Step 3:** Viết hai file. Ở task này quả nào cũng chỉ gây 2 sát thương; hiệu ứng riêng ở Task 3.
- [ ] **Step 4:** Chạy lại cùng `src/hot.test.ts`, chờ PASS.
- [ ] **Step 5:** Commit `feat(door): the rules of holding the door`.

### Task 3: Sáu skill và level 1–3

**Files:** Create `gameplay/levels.ts`, `gameplay/levels.test.ts`. Modify `gameplay/battle.ts`, `battle.hot.ts`, `battle.test.ts`.

**Interfaces, produces:** `export const levels: readonly LevelRules[]`; `export function teamFor(save: FriendsSave, picked: readonly ParkPlantId[]): TeamPlant[]`.

Skill theo số tim 1, 2, 3:

| Cây | Luật |
|---|---|
| Dưa hấu | trúng 2; thêm 3, 5, 7 miếng, mỗi miếng 1, chia lần lượt ba làn, trúng con gần nhất trong 3 m |
| Ớt | trúng 2; làn cháy 3, 4, 5 giây, mỗi giây 1 cho mọi con trong làn |
| Sầu riêng | trúng 2; đứng yên 4 giây trong 2,5 m, 5 m, cả làn |
| Chuối | bay dọc làn, trúng 2 cho 1, 2, 3 con lượt đi và chừng đó con lượt về, kể cả cùng một con |
| Chôm chôm | trúng 2; nối 3, 4, 5 con gần nhất ở mọi làn trong 5 giây, một con đau thì tất cả đau bằng nhau, không lặp vòng |
| Sen | không ra quả; mỗi 10 giây nhả 1, 2, 3 giọt |

Level (`size/tough`): 1 `gap 5`, `5/0 8/0 12/0`; 2 `gap 3.4`, `8/0 13/0 18/0`; 3 `gap 2.8`, `10/2 16/4 22/7`. Các số này đã chạy mô phỏng nháp 200 trận mỗi level: người chơi thường luôn thắng, không làm gì thì luôn thua, và level 3 không trồng cây thì luôn thua.

`teamFor` giữ tối đa 4 cây đang có tim. Không còn cây ăn quả nào thì thêm dưa hấu mượn 1 tim (bỏ bớt cây cuối nếu đã đủ 4). Cây mượn không ghi vào bản lưu.

- [ ] **Step 1: Viết test**

```ts
it.each([1, 2, 3] as const)('makes each skill stronger with hearts (%i)', (h) => { /* một ca cho mỗi hàng của bảng: đặt foes bằng tay, bắn, so máu, still, linked, fire, số drops */ })
it('lends a melon to whoever has no fruit', () => {
  expect(teamFor(emptyFriends(), [])).toEqual([{ id: 'duaHau', hearts: 1 }])
  expect(teamFor(onlyLotus, ['sen'])).toEqual([{ id: 'sen', hearts: 1 }, { id: 'duaHau', hearts: 1 }])
  expect(teamFor(emptyFriends(), ['ot'])).toEqual([{ id: 'duaHau', hearts: 1 }])   // chưa có tim thì không mang đi được
})
// `bot`: trồng dưa ở làn ít cây nhất khi đủ sáng; mỗi 2,5 giây bắn con gần cửa nhất, 35% lệch làn; seed cố định
it.each(levels)('can be won with the lent melon alone', (level) => { expect(wins(level, bot, 30)).toBeGreaterThanOrEqual(27) })
it.each(levels)('is lost by doing nothing', (level) => { expect(wins(level, idle, 10)).toBe(0) })
it('needs plants by level 3', () => { expect(wins(levels[2], shooterOnly, 20)).toBeLessThanOrEqual(6) })
it.each(levels)('lasts two to four minutes', (level) => { /* trung vị thời gian của bot trong 120..240 giây */ })
```

- [ ] **Step 2:** Chạy, chờ FAIL.
- [ ] **Step 3:** Viết luật. Nếu một test cân bằng lệch, chỉnh `gap` và `waves` trước, không nới test.
- [ ] **Step 4:** Chạy lại, chờ PASS, cả bộ dưới 20 giây.
- [ ] **Step 5:** Commit `feat(door): six plant skills and the first three levels`.

### Task 4: Sao và thưởng

**Files:** Create `src/games/zombie-door/save/doorSave.ts`, `doorSave.test.ts`.

**Interfaces, produces:** `doorStorageKey = 'badminton-arcade.door'`; `type DoorSave = { stars: number[] }` (chỗ `i` là level `i + 1`); `readDoor(raw)`, `writeDoor(save)`; `unlocked(save, level): boolean`; `finishLevel(save, level, stars): { save: DoorSave; xu: number }`.

- [ ] **Step 1: Viết test:** lần đầu 1, 2, 3 sao cho 10, 15, 20 Xu; chơi lại cho 5 Xu, kể cả khi thêm sao; sao giữ mức cao nhất; 0 sao cho 0 Xu và trả chính `save` cũ; level 2 khoá tới khi level 1 có sao; dữ liệu hỏng thành `{ stars: [] }`.
- [ ] **Step 2–4:** FAIL, viết, PASS (`npx vitest run src/games/zombie-door/save`).
- [ ] **Step 5:** Commit `feat(door): stars and rewards`.

### Task 5: Model của cây, quả, zombie, ná và cửa

**Files:** Create `src/doorShapes.ts`, `src/doorModels.ts`, `scripts/make-door-forma.mjs`, `scripts/soft/door.mjs`, `src/assets/door/{forma,soft}/`. Modify `scripts/export-forma-models.py`, `scripts/verify-forma-models.mjs`, `src/look.test.ts` (thêm hình mới vào `shapes`), `docs/ASSETS.md`. Test `src/doorModels.test.ts`.

**Interfaces, produces:**

```ts
export const doorModelNames = ['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen', 'zombie', 'zombie-toc', 'sling', 'door'] as const
export type DoorModelName = typeof doorModelNames[number]
export const doorGroups: Record<DoorModelName, readonly string[]>
// năm cây ăn quả: plant, fruit, eyes; sen: plant, eyes; zombie: body, head, weed, armL, armR, legL, legR; sling: frame; door: frame, leaf
export const doorShapes: Record<DoorModelName, Record<string, readonly Piece[]>>
export async function loadDoorModels(scene: Scene): Promise<Record<DoorModelName, Record<string, Shape & { colors: number[] }>>>
```

Hình chuyển từ `kit.ts.txt` (`fruit`, `plant`, `lotus`, `zombie`, `sling`, `doorFrame`), giữ đúng cỡ và màu. Mắt cây tách thành nhóm `eyes` để cây công viên nhắm được. Zombie là khối liền như mục 3 của `docs/LOOK.md`. Đường làm theo `src/cemeteryModels.ts`, `scripts/make-safari-forma.mjs` và `scripts/soft/spirits.mjs`: tên vật liệu `<nhóm> <màu>`, các nhóm cách nhau 2,5 m theo x, đảo hai góc tam giác khi chép.

- [ ] **Step 1: Viết test** theo mẫu `src/cemeteryModels.test.ts`: mỗi tên có `forma/*.forma`, `*.json`, `*.glb`, `soft/*.glb`; vật liệu trong GLB khớp nhóm và màu; GLB lỗi thì `loadDoorModels` trả hình từ `doorShapes`; zombie dưới 20.000 tam giác, cây và quả dưới 6.000.
- [ ] **Step 2:** Chạy, chờ FAIL.
- [ ] **Step 3:** Viết hình, hai script, rồi chạy `node scripts/make-door-forma.mjs`, `python3 scripts/export-forma-models.py src/assets`, `node scripts/soft/door.mjs`.
- [ ] **Step 4:** `npx vitest run src/doorModels.test.ts src/look.test.ts` và `node scripts/verify-forma-models.mjs`, chờ PASS. `git diff --stat` không được có model cũ nào đổi.
- [ ] **Step 5:** Xem từng model sát máy trong game, cạnh ảnh của bản mẫu: đủ chi tiết, không mặt nào bị lộn.
- [ ] **Step 6:** Commit `feat(door): models for the plants, the zombies, the sling and the door`.

### Task 6: Cảnh trận 3D

**Files:** Create `rendering/battleScene.ts`, `battleScene.hot.ts`. Test `rendering/battleScene.test.ts` (NullEngine).

**Interfaces, consumes:** `Battle`, `loadDoorModels`. **Produces:**

```ts
export type BattleView = {
  ready: Promise<void>
  show(b: Battle | null): void                 // null: cảnh đứng yên, không vẽ
  aim(a: Aim | null): void                     // vệt chấm
  offer(id: ParkPlantId | null): void          // sáng các ô còn trồng được
  cellAt(x: number, y: number): { lane: number; cell: number } | null   // toạ độ 0..1 của canvas
  dropAt(x: number, y: number): number         // -1 khi không trúng
  slingPoint(): { x: number; y: number }
  setReduced(on: boolean): void
  resize(): void
  dispose(): void
}
export function mountBattle(canvas: HTMLCanvasElement, engine?: AbstractEngine): BattleView
```

Bố cục lấy từ `battle()` trong `render.ts.txt`: camera, ba làn đá, nhà, cây khô, đèn, sương, màu `dusk`; thêm hàng ô thứ tư ở `z = -5`. Gọi `flatWorld()` trước khi tạo vật liệu, dựng cảnh trong `forTheWorld`. Zombie, quả và giọt là thin instance hoặc mesh tạo sẵn đủ số chỗ trong `Battle`. Trúng đòn thì cỏ rụng, tan thành lá; không máu. Giảm chuyển động thì không rung máy, không bay lá. Dùng `makeGovernor` và `sharpSteps` của `src/perf.ts` như `court.ts`.

- [ ] **Step 1: Viết test:** dựng với `NullEngine` không lỗi; sau 300 bước với trận đủ 64 zombie, số mesh trong `scene.meshes` không đổi; zombie đã tắt thì không vẽ; `cellAt` tại điểm chiếu của từng ô trả đúng ô đó cho cả 12 ô ở khung 390 × 844 và 360 × 640; `dispose()` xong không còn mesh.
- [ ] **Step 2–4:** FAIL, viết, PASS cùng `src/hot.test.ts` và `src/look.test.ts`.
- [ ] **Step 5:** Commit `feat(door): the twin city at dusk`.

### Task 7: Giao diện bên kia cửa

**Files:** Create `ui/DoorOverlay.tsx`, `ui/doorOverlay.css`, `index.ts`, `src/assets/door/map.webp`, `src/assets/door/mapSpots.json`, `scripts/model-pictures/door.html`, `door.ts`. Modify `src/i18n.ts`, `src/i18n.vi.ts`, `src/hud.css`. Test `ui/doorOverlay.test.tsx`.

**Interfaces, produces:**

```ts
export type DoorOverlayProps = {
  text: Copy; locale: Locale; reduced: boolean
  friends: FriendsSave; door: DoorSave
  onDoor: (next: DoorSave, xu: number, level: number) => void
  onBook: () => void; onPark: () => void; onClose: () => void
  onSound: (kind: 'pass' | 'fail') => void
  mount?: typeof mountBattle                                // để test thay cảnh 3D
}
export const loadZombieDoor: () => Promise<{ default: ComponentType<DoorOverlayProps> }>
```

Các màn, đúng bố cục `page.html.txt`:
- **Bản đồ:** ảnh cao vuốt dọc, đủ năm vùng. Level 1–3 bấm được khi đã mở; level 4–20 nằm trong sương, không bấm được.
- **Chọn đội:** chỉ có hàng cây (thẻ "Bạn" tới chặng 2 mới có), tối đa 4, nút mở sổ, nút "Giữ cửa". Cây mượn hiện không có tim. Level 1 của người mới vào thẳng, không cần chọn.
- **Trận:** nút dừng, thanh tiến độ, ba đèn, số sáng, hàng cây có giá, hàng quả đợi. Chạm cây rồi chạm ô; kéo ở vùng ná để bắn; chạm giọt để nhặt.
- **Kết quả:** sao, Xu, nút san hô. Thắng level 1 lần đầu thì nút là "Ra công viên" (`onPark`), kèm nút phụ về bản đồ. Thua thì nút là "Thử lại", không mất gì.

Chữ nằm ở `text.door`. Bản Việt: "Bước qua", "Giữ cửa", "Đi tiếp", "Ra công viên", "Thử lại".

- [ ] **Step 1: Viết test** (happy-dom, `mount` giả):

```ts
it('takes a newcomer straight to level 1 with the lent melon', ...)      // không thấy màn chọn đội
it('opens only the levels that may be played', ...)                       // level 2 disabled khi chưa có sao; 4..20 disabled
it('never takes a plant without a heart, nor a fifth one', ...)
it('shoots on release and not on a cancelled pull', ...)                  // pointercancel giữ nguyên b.sling
it('stands still while the page is hidden or paused', ...)                // visibilitychange: b.time không đổi
it('reports a win once', ...)                                              // onDoor gọi đúng một lần dù bấm nhanh
it('sends the first winner to the park', ...)
it('has a name for every button in both languages', ...)
```

- [ ] **Step 2:** Chạy, chờ FAIL.
- [ ] **Step 3:** Viết màn hình; ảnh bản đồ chụp từ cảnh `map()` của mẫu qua `scripts/model-pictures/door.html`, vị trí level ghi ra `mapSpots.json`.
- [ ] **Step 4:** Chạy test này cùng `src/i18n.test.ts`, chờ PASS.
- [ ] **Step 5:** Commit `feat(door): the map, the team, the fight and its end`.

### Task 8: Cánh cửa trong thành phố

**Files:** Create `src/cityDoor.ts`. Modify `src/walkmap.ts`, `src/walkway.ts`, `src/lobby.ts`, `src/court.ts`, `src/shellUi.ts`, `src/App.tsx`, `src/i18n*.ts`. Test `src/cityDoor.test.ts`, thêm ca vào `src/walkmap.test.ts` và `src/shellUi.test.ts`.

**Interfaces, produces:**

```ts
// walkmap.ts
export const cityDoor = { x: -38.2, z: 27.0 }              // mặt cửa nhìn về +z
export const cityDoorSolids: readonly Rect[]               // hai cột cửa, giá sách, chậu
export type DoorSpot = 'door' | 'shelf'
export function nearbyDoor(point: Point): DoorSpot | null
// cityDoor.ts
export function makeCityDoor(scene: Scene, geometry: ReturnType<typeof makeGeometry>): { setPots(ids: readonly ParkPlantId[]): void; setLit(on: boolean): void }
// court.ts
callbacks.onDoorSpot?: (spot: DoorSpot | null) => void
GameController.setDoorOpen: (open: boolean) => void        // dừng vẽ và dừng đi, như setFishingOpen
GameController.setFriends: (save: FriendsSave) => void
// shellUi.ts: thêm 'door' và 'friends' vào ShellOverlay và ShellState, xếp ngay trước 'fishing', 'friends' đứng trên 'door'
```

Đèn trên vòm sáng khi còn level mở mà chưa có sao. Nút ngữ cảnh: ở cửa là "Bước qua", ở giá sách là "Sổ bạn" (Task 12 nối). Giá sách chỉ có nút khi `friends.open`. Cửa gọi `adoptThings` cho mọi mesh.

App giữ `FriendsSave` và `DoorSave` bằng `readSetting`/`saveSetting`. `onDoor` ghi sao, gọi `earnXu(xu)`, và khi `level === 1` thì gọi `openHearts`. `onPark` đóng lớp phủ rồi `goToPlace('park')`.

- [ ] **Step 1: Viết test:** từ sảnh đi tới cửa được; đi thẳng qua cầu theo `festivalZ` và tới trạm xe, tiệm tạp hoá, quán phở vẫn thông khi có vật cản mới; không vật cản nào chạm `z 28.9..31.5` hay các vật trong `cityProps`; `nearbyDoor` đúng ở hai chỗ và `null` giữa cầu; hai lớp phủ mới che HUD và chỉ mở khi `walking`; `setPots` với 0, 3 và 6 cây không nhân đôi mesh.
- [ ] **Step 2–4:** FAIL, viết, PASS cùng `src/walkmap.test.ts`, `src/seeThrough.test.ts`, `src/shellUi.test.ts`, `src/streetTrip.test.ts`.
- [ ] **Step 5:** Chạy game, xem cửa từ phía cầu và phía phố, ngày và đêm, 390 × 844. Nếu vướng, dời `cityDoor` trong phạm vi `cityLanding`; vật cản suy ra từ đó. Chơi trọn level 1 qua cửa thật.
- [ ] **Step 6:** Commit `feat(door): the door by the bridge`.

### Task 9: Khu vườn trong công viên

**Files:** Create `src/parkLayout.ts`, `src/parkGarden.ts`. Modify `src/walkmap.ts`, `src/city.ts` (khối "The kite field"), `src/cityGround.ts`. Test `src/parkLayout.test.ts`, thêm ca vào `src/walkmap.test.ts`.

**Interfaces, produces:**

```ts
export type ParkLayout = {
  beds: Record<ParkPlantId, { x: number; z: number; rx: number; rz: number }>
  pump: Point; arch: Point; benches: readonly { x: number; z: number; yaw: number }[]
  path: readonly Point[]; solids: readonly Rect[]
}
export function parkLayout(park: Rect): ParkLayout          // parkLayout.ts, không import walkmap
export const parkPlan = parkLayout(cityKitePark)             // walkmap.ts
export function makeParkGarden(put: Put, plan: ParkLayout): void
```

Vị trí tính từ tâm công viên `(-156.2, 11)`, `(dx, dz, rx, rz)`: dưa hấu `(5.2, -9.6, 2.3, 1.4)`; ớt `(10.4, 3.4, 1.4, 1.7)`; sầu riêng `(-10.4, 5.8, 1.4, 1.6)`; chuối `(-4.4, 12.1, 1.7, 1.3)`; chôm chôm `(3.6, 12.1, 1.7, 1.3)`; ao sen `(-3.4, -10.4, 4.1, 2.4)`; vòi bơm `(1.4, -6.9)`; cổng lá `(12.1, -1.2)`; ghế `(-8.6, -5.6)`, `(9.9, 8.4)` (dời 1,2 m so với mẫu để tránh đường Bin chạy), `(0, -4.4)`; vòng đường đá tâm `(0, 1.6)`, bán kính `8 × 8.3`. Hình theo `park()` trong `render.ts.txt`. Hoa và cỏ rải sẵn không được mọc trong luống, ao và đường.

- [ ] **Step 1: Viết test:** không vật cản nào chồng nhau hay chồng bốn cây xanh, vùng đi của Bin và chỗ Ông Tư; mọi vật nằm trong `cityKitePark`; từ đường phố đi được tới từng luống (đứng cách mép dưới 1,2 m), vòi bơm, Bin và Ông Tư; `nearbyCityStop` ở chỗ thả diều vẫn là `park`; bản đồ có hình nước cho ao và mảng cây cho năm luống.
- [ ] **Step 2–4:** FAIL, viết, PASS cùng `src/cityPlaces.test.ts`, `src/streetTrip.test.ts`, `src/look.test.ts`.
- [ ] **Step 5:** Chạy game, đi hết vòng đường, thả diều, nói chuyện với Bin và Ông Tư. So với cảnh công viên của bản mẫu, ngày và đêm.
- [ ] **Step 6:** Commit `feat(park): beds, a lotus pond and a path round the kite field`.

### Task 10: Thu phục cây

**Files:** Create `src/parkStage.ts`, `src/parkStage.hot.ts`. Modify `src/city.ts`, `src/lobby.ts`, `src/court.ts`, `src/App.tsx`, `src/cityUi.tsx`, `src/i18n*.ts`. Test `src/parkStage.test.ts`.

**Interfaces, consumes:** `plantStep`, `shakePlant`, `waterPlant`, `pleasePlant`, `parkPlan`. **Produces:**

```ts
export type ParkSpot = { plant: ParkPlantId; act: 'shake' | 'water' | 'please' } | { act: 'pump' }
export const wishes: Record<ParkPlantId, { taps: number } | { stay: number }>
// duaHau 2 lần, ot 1, chuoi 1, chomChom 3, sen 3, sauRieng đứng cạnh 5 giây
export type ParkStage = {
  spot(): ParkSpot | null
  act(): void                                  // nút ngữ cảnh hoặc phím E
  tap(x: number, y: number): boolean           // chạm thẳng vào cây đang ở gần
  setFriends(save: FriendsSave): void
}
export function makeParkStage(scene: Scene, geometry: ReturnType<typeof makeGeometry>, plan: ParkLayout, on: {
  spot: (spot: ParkSpot | null) => void
  done: (plant: ParkPlantId, act: 'shake' | 'water' | 'please') => void
}): ParkStage & { step(dt: number, x: number, z: number): void }
```

Luật hiện hình:
- Trước khi `open`: cây nhắm mắt, không nút, không tim.
- Lại gần dưới 2,4 m thì cây mở mắt và quay về phía bạn. Trên đầu có tim đang có và một hình của bước kế: bàn tay, bình tưới, đồng hồ cát hoặc điều nó thích.
- Vòi bơm chỉ có nút khi có cây ở bước `water` và tay chưa cầm bình. Một bình tưới một cây. Rời công viên thì bình về chỗ cũ.
- Ớt: Bin hạ diều xuống quạt. Sầu riêng: vòng tròn đầy dần, rời đi thì về 0. Dưa xoay nửa vòng mỗi lần. Chuối dựng một cọc. Chôm chôm vuốt ba lần. Sen vớt ba lá.
- `done` chỉ gọi khi diễn xong; trong lúc diễn không nhận chạm. App nhận `done` rồi gọi hàm luật và lưu.
- Nút của cây được ưu tiên hơn nút thả diều (`suppressPill`); đi xa cây thì nút thả diều trở lại.
- Chạm bằng ngón tay ở công viên đi cùng đường với chạm ma ở nghĩa trang trong `endLobbyGesture`.

- [ ] **Step 1: Viết test** (NullEngine): chưa mở thì `spot()` là `null` cạnh mọi cây; gọi `act()` 5 lần liền ở bước rung chỉ ra một `done`; chưa có bình thì cây ở bước `water` không cho nút tưới; rời công viên mất bình; sầu riêng cần đủ 5 giây liền, rời ra ở giây 4 thì đếm lại; ớt ở bước `wait` không có nút; mỗi `wishes` cần đúng số chạm; `step` không tạo thêm mesh.
- [ ] **Step 2–4:** FAIL, viết, PASS cùng `src/hot.test.ts`, `src/cityUi.render.test.tsx`.
- [ ] **Step 5:** Chạy game, thu phục đủ sáu cây tới 3 tim bằng tay ở khung điện thoại.
- [ ] **Step 6:** Commit `feat(park): shake, water and please the six plants`.

### Task 11: Đếm trò đã chơi

**Files:** Modify `src/friends.ts`, `src/App.tsx`, `src/games/sunset-catch/ui/SunsetCatch.tsx`, `src/SkylineRound.tsx`, `src/FiveBoard.tsx`. Test `src/plays.test.tsx`.

**Interfaces, produces:** `export const playedEvent = 'city-play-finished'` và `export function tellPlayed(): void` trong `src/friends.ts`. App nghe `playedEvent`, gọi `countPlay`, lưu.

Gọi `tellPlayed()` đúng một lần khi: trận cầu xong (`onFinish`, và trận 1vs1 có kết quả); đua về đích (sau chỗ kiểm tra `result.aborted`); một lượt câu cá chuyển sang `phase === 'done'`; Skyline có `done`; ván caro có người thắng hoặc hoà; thả diều (`onStamp('kite')`). Giữ cửa không tính.

- [ ] **Step 1: Viết test:** Skyline và caro báo một lần khi xong và không báo khi thoát giữa chừng; lượt câu cá tương tự; cây ở `wait` thành `please` sau một lần báo; trước khi `open`, `plays` vẫn là 0.
- [ ] **Step 2–4:** FAIL, viết, PASS.
- [ ] **Step 5:** Commit `feat(door): any finished game in the city waters the plants`.

### Task 12: Sổ bạn

**Files:** Create `src/FriendBook.tsx`, `src/friendPictures.ts`, `src/assets/door/book/*.webp` (24 ảnh cây, 160 × 160). Modify `src/App.tsx`, `src/MenuSheet.tsx`, `src/hud.css`, `src/i18n*.ts`, `scripts/model-pictures/index.html`, `render.ts`, `README.md`. Test `src/friendBook.test.tsx`.

**Interfaces, produces:** `FriendBook({ save, locale, text, onGo, onClose }: { save: FriendsSave; locale: Locale; text: Copy; onGo: (place: 'park') => void; onClose: () => void })`; `friendPictures: Record<FriendId, string>`. Thú dùng ảnh ở `safari/album`, ma dùng ảnh ở `cemetery/book`.

Bố cục theo màn "Sổ bạn" của mẫu, dùng `Sheet` có sẵn: tổng số và thanh tiến độ, ba bộ lọc, nhóm theo nơi, ba thẻ dưới cùng có số đếm. Trang riêng của bạn đã có: ảnh, tim, skill, ba mức sức, cách lên tim kế. Trang của bạn chưa có: bóng đen, "? ? ?", nơi tìm. Chữ của ma chưa gặp lấy từ `text.city.ghostBook.places` và `.how`.

Chặng 1 chỉ cây công viên có nút "Chỉ đường" (`goToPlace('park')`) và lời chỉ bước kế. Cây safari, thú và ma chỉ ghi nơi ở, chưa hứa cách thu phục.

Cửa vào: menu thẻ Phố (dưới hàng tem), nút sổ ở màn chọn đội, giá sách cạnh cửa. Cả ba ẩn khi `friends.open` là false. Mở từ màn chọn đội thì lớp cửa vẫn giữ nguyên bên dưới, đóng sổ là quay lại đúng đội đang chọn.

- [ ] **Step 1: Viết test:**

```ts
it('has a picture for all 77 friends', ...)                         // file tồn tại
it('hides the name and the skill of whoever is still missing', ...)  // textContent không chứa name, skill
it('shows the three strengths of a friend, the reached ones lit', ...)
it('filters and counts each tab', ...)                               // 0/77 lúc đầu; 1 cây: Cây 1/24
it('leads the way only to the park for now', ...)
it('is nowhere to be seen before the first win', ...)
it('returns to the same team when opened from the team screen', ...)
```

- [ ] **Step 2:** Chạy, chờ FAIL.
- [ ] **Step 3:** Chụp 24 ảnh cây qua `scripts/model-pictures`, viết sổ và ba cửa vào.
- [ ] **Step 4:** Chạy lại cùng `src/i18n.test.ts`, chờ PASS.
- [ ] **Step 5:** Commit `feat(door): the book of friends`.

### Task 13: Kiểm tra trọn chặng

**Files:** Modify `AGENTS.md` (một mục ngắn: Cửa Bên Kia, luật tim, nơi đặt code), `docs/LOOK.md` nếu có luật hình mới.

- [ ] **Step 1:** `npm test`, `npm run build`, `git diff --check`, `node scripts/verify-forma-models.mjs`. Ghi kết quả đúng như thấy.
- [ ] **Step 2:** Chơi từ bộ nhớ trắng ở 390 × 844 rồi 360 × 640: vào cửa, thắng level 1, ra công viên, rung ớt, tưới, thả diều, chiều ý, mở sổ, quay lại level 2 và 3 với ớt. Tải lại trang giữa chừng: tim và sao còn nguyên.
- [ ] **Step 3:** Mở bằng bộ nhớ của người chơi cũ có Xu và tem: không mất gì, chưa thấy sổ và tim.
- [ ] **Step 4:** Chụp cửa, công viên, bản đồ, chọn đội, trận, kết quả và sổ, đặt cạnh ảnh bản mẫu. Liệt kê mọi chỗ khác.
- [ ] **Step 5:** Đo thời gian khung hình p95 ở đầu cầu, trong công viên và trong trận đông nhất, so với `origin/main`. Ghi rõ máy đo; chưa đo trên điện thoại thật thì nói vậy.
- [ ] **Step 6:** Commit `docs(door): rules for the door and its friends`.

## Chưa làm ở chặng này

Ra ngoài phá ổ, thu phục thú, ma và cây safari, level 4–20, bạn mệt, và zombie lạc sang quảng trường. Trong trận chỉ dùng tiếng thắng và thua có sẵn; tiếng riêng cho ná và zombie để chặng 2.
