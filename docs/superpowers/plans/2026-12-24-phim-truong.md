# Phim Trường: kế hoạch làm bản đầu

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chơi được hai vòng Lớp học và Bảo tàng bằng một ngón, từ mở màn đến kết, mở bằng đường dẫn `?phim-truong`.

**Architecture:** Luật là các state thuần, tạo trong `*.ts` và chạy từng khung hình trong `*.hot.ts`. Một lớp phủ React tải khi cần giữ một Babylon `Engine` riêng (như `src/characterPreview.ts`) và mỗi lúc chỉ dựng một cảnh. `App.tsx` mở và đóng lớp phủ theo đúng mẫu của trò câu cá.

**Tech Stack:** TypeScript, Babylon.js, React, Vitest, Forma 3D.

**Spec:** [bản thiết kế đã duyệt](../specs/2026-12-24-phim-truong-design.md)

**Ngoài kế hoạch này:** tòa nhà ngoài phố (chờ mở rộng thành phố), vòng 3 đến 5, cú lật cuối, các mùa, chơi online.

## Global Constraints

- Hiểu cách chơi mà không cần đọc. Chữ chỉ nằm trong `aria-label`, lấy từ `src/i18n.ts` và `src/i18n.vi.ts`.
- Màn chính 390 × 844 dọc, chơi bằng một ngón.
- Báo trước luôn có cả hình và tiếng, không bao giờ dưới 400 ms.
- Không máu me, không chết. Không mượn hình ảnh hay tên của Squid Game và Among Us. Không dùng tên "Bình Minh".
- HUD và cách điều khiển ngoài phố giữ nguyên.
- Mã chạy từng khung hình nằm trong `*.hot.ts`, không cấp phát trong hàm.
- Nhân vật kiểu khối; không kéo giãn `arm.scaling.y`.
- Vật phẩm và nhân vật mới có model Forma kèm bản dự phòng Babylon.
- Import Babylon theo từng module con, không từ gốc `@babylonjs/core`.
- Trước khi bàn giao: `npm test`, `npm run build`, `git diff --check`.

## Review Focus

- Cuộc gọi đến hoặc cử chỉ hệ thống cắt ngang lúc đang giữ (`pointercancel`): coi như đã thả, nhân vật không ngủ hay đi mãi. (Task 3)
- Ngón thứ hai chạm rồi nhấc trong lúc ngón đầu vẫn giữ: vẫn tính là đang giữ. (Task 3)
- Chuyển tab rồi quay lại: không bị tóm vì khoảng thời gian vắng mặt. (Task 3)
- Vẫn giữ ngón tay từ vòng trước khi vòng mới bắt đầu: phải nhấc lên rồi giữ lại mới tính. (Task 3)
- Dữ liệu lưu hỏng hoặc bị sửa tay: coi như chưa qua vòng nào, vẫn chơi được. (Task 6)

## Các tệp

Tất cả nằm trong `src/games/phim-truong/`, trừ khi ghi khác.

| Tệp | Việc |
|---|---|
| `rules/watch.ts`, `rules/watch.hot.ts` | Nhịp của người canh |
| `rules/disguise.ts`, `rules/disguise.hot.ts` | Ba lớp hóa trang |
| `rules/classroom.ts`, `rules/classroom.hot.ts` | Luật Lớp học |
| `rules/museum.ts`, `rules/museum.hot.ts` | Luật Bảo tàng |
| `rules/touch.ts` | Giữ, thả, vuốt |
| `rules/show.ts` | Thứ tự cảnh, thưởng, lưu |
| `stage/stage.ts` | Engine và vòng lặp vẽ |
| `stage/impostor.ts` | Anh giao bánh mì và đồ hóa trang |
| `stage/classroomSet.ts`, `stage/classroomSet.hot.ts` | Cảnh Lớp học |
| `stage/museumSet.ts`, `stage/museumSet.hot.ts` | Cảnh Bảo tàng |
| `stage/passages.ts`, `stage/passages.hot.ts` | Mở màn, bể bóng, kết |
| `stage/models.ts` | Nạp model Forma |
| `ui/PhimTruong.tsx`, `ui/phimTruong.css` | Lớp phủ, nút thoát, số thí sinh, bàn tay minh họa |
| `sound.ts` | Tiếng động, dựa trên `AudioCore` |
| `index.ts` | `loadPhimTruong` cho `App.tsx` |

---

### Task 1: Người canh và đồ hóa trang

**Files:** Create `rules/watch.ts`, `rules/watch.hot.ts`, `rules/disguise.ts`, `rules/disguise.hot.ts`; Test `rules/watch.test.ts`, `rules/disguise.test.ts`

**Interfaces — Produces:**
```ts
// watch.ts
export type WatchPhase = 'away' | 'warn' | 'look'
export type Watch = { phase: WatchPhase; left: number; sinceLook: number; seed: number }
export const graceMs = 150
export function makeWatch(seed: number): Watch               // bắt đầu ở 'away'
export function warnMs(level: number): number                // level 0..1
export function lookMs(level: number): number
export function awayRange(level: number): readonly [number, number]
// watch.hot.ts
export function stepWatch(watch: Watch, deltaMs: number, level: number): void
export function canSee(watch: Watch): boolean                // 'look' và đã qua graceMs
// disguise.ts
export const disguiseLayers = ['moustache', 'wig', 'coat'] as const   // thứ tự rơi
export const safeMs = 1500
export type Disguise = { layers: number; safeLeft: number }
export function makeDisguise(layers?: number): Disguise      // mặc định 3
export function mended(layers: number): number               // +1, tối đa 3
// disguise.hot.ts
export function stepDisguise(d: Disguise, deltaMs: number): void
export function expose(d: Disguise): boolean                 // true nếu vừa rơi một lớp
export type RoundStatus = 'playing' | 'won' | 'caught' | 'late'  // đặt ở disguise.ts
```

- [x] **Bước 1: Tạo nhánh** từ `origin/main` mới nhất: `git fetch origin && git switch -c feat/phim-truong origin/main`. Hai tài liệu trong `docs/superpowers/` chưa commit sẽ đi theo sang nhánh mới. Không đụng tới `.claude/`.
- [x] **Bước 2: Viết test**
```ts
it('runs away, warn, look in order for the times of the level', () => {
  for (const [level, warn, look, away] of [[0, 900, 1200, [3000, 5000]], [1, 600, 1800, [2000, 4000]]] as const) {
    expect(warnMs(level)).toBe(warn)
    expect(lookMs(level)).toBe(look)
    expect(awayRange(level)).toEqual(away)
  }
  const watch = makeWatch(7)
  const seen: string[] = []
  for (let t = 0; t < 30_000; t += 10) { stepWatch(watch, 10, 0); if (seen.at(-1) !== watch.phase) seen.push(watch.phase) }
  expect(seen.slice(0, 6)).toEqual(['away', 'warn', 'look', 'away', 'warn', 'look'])
})
it('gives the same rhythm for the same seed, at any frame rate', () => { /* 10 ms và 50 ms: cùng phase ở mỗi mốc 50 ms trong 60 giây; seed 1 và 2 khác nhau */ })
it('sees nobody in the first 150 ms of a look', () => {
  const watch: Watch = { phase: 'look', left: 1200, sinceLook: 0, seed: 1 }
  expect(canSee(watch)).toBe(false)
  stepWatch(watch, 149, 0); expect(canSee(watch)).toBe(false)
  stepWatch(watch, 1, 0); expect(canSee(watch)).toBe(true)
})
it('drops one layer at a time, with 1.5 s of safety between', () => {
  const d = makeDisguise()
  expect(expose(d)).toBe(true); expect(d.layers).toBe(2)
  expect(expose(d)).toBe(false); expect(d.layers).toBe(2)
  stepDisguise(d, 1500)
  expect(expose(d)).toBe(true); expect(d.layers).toBe(1)
  expect(mended(1)).toBe(2); expect(mended(3)).toBe(3)
})
```
- [x] **Bước 3:** Chạy `npx vitest run src/games/phim-truong` → FAIL vì chưa có module.
- [x] **Bước 4:** Viết bốn tệp. Số giữa hai mức là nội suy tuyến tính theo `level`. Số ngẫu nhiên lấy từ `watch.seed` (mulberry32, ghi lại vào state). `stepWatch` mang phần thời gian dư sang pha kế tiếp để không lệch theo tốc độ khung hình.
- [x] **Bước 5:** Chạy lại, cùng `npx vitest run src/hot.test.ts` → PASS.
- [x] **Bước 6:** Commit cả hai tài liệu và mã: `feat(phim-truong): the watcher's rhythm and the three disguises`.

### Task 2: Luật Lớp học

**Files:** Create `rules/classroom.ts`, `rules/classroom.hot.ts`; Test `rules/classroom.test.ts`

**Interfaces**
- Consumes: Task 1.
- Produces:
```ts
export const classroomMs = 40_000
export type Classroom = { watch: Watch; disguise: Disguise; status: RoundStatus; timeLeft: number; bubble: number; streak: number; asleep: boolean; dropped: boolean }
export function makeClassroom(seed: number, layers?: number): Classroom
export function stepClassroom(state: Classroom, deltaMs: number, held: boolean): void  // classroom.hot.ts
```
`bubble` chạy từ 0 đến 1. `dropped` chỉ đúng trong khung hình vừa rơi một lớp.

- [x] **Bước 1: Viết test**
```ts
it('is won by a pupil who sleeps only while the teacher is away', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = makeClassroom(seed)
    while (s.status === 'playing') stepClassroom(s, 16, s.watch.phase === 'away')
    expect([seed, s.status, s.disguise.layers]).toEqual([seed, 'won', 3])
  }
})
it('catches a pupil who never wakes', () => { /* held luôn true, seed 1..50: tất cả 'caught' */ })
it('ends late for a pupil who never sleeps', () => { /* held luôn false: 'late', bubble 0, layers 3 */ })
it('fills faster the longer one sleep lasts', () => { /* watch ép ở 'away' với left 1e9: 4 s liền cho bubble lớn hơn 2 lần 2 s có một nhịp thả ở giữa */ })
it('halves the bubble when a layer drops', () => { /* bubble 0.6, watch 'look' với sinceLook 150, held: layers 2, dropped true, streak 0, bubble 0.3 (toBeCloseTo, 2 chữ số) */ })
it('stands still once the round is over', () => { /* sau 'won', thêm 5 giây giữ: state không đổi */ })
```
- [x] **Bước 2:** Chạy → FAIL.
- [x] **Bước 3:** Viết `stepClassroom`. `level` đi từ 0 đến 0.5 theo thời gian đã qua. Mỗi giây ngủ tăng `0.03 * (1 + min(1, streak / 2000))`; thả ra thì `streak` về 0 còn `bubble` giữ nguyên. Thứ tự xét trong một bước: bị thấy → bị tóm; bong bóng đầy → qua; hết giờ → trễ. Rơi một lớp thì `bubble` còn một nửa và `streak` về 0.
- [x] **Bước 4:** Chạy → PASS. Commit `feat(phim-truong): the classroom round's rules`.

### Task 3: Bản chơi thử Lớp học

**Files:** Create `rules/touch.ts`, `rules/touch.test.ts`, `stage/stage.ts`, `stage/impostor.ts`, `stage/classroomSet.ts`, `stage/classroomSet.hot.ts`, `stage/stage.test.ts`, `ui/PhimTruong.tsx`, `ui/phimTruong.css`, `ui/PhimTruong.test.tsx`, `index.ts`; Modify `src/App.tsx`, `src/court.ts`, `src/shellUi.ts`, `src/shellUi.test.ts`, `src/i18n.ts`, `src/i18n.vi.ts`

**Interfaces — Produces:**
```ts
// touch.ts
export type Pose = 'up' | 'down' | 'left' | 'right'
export type Touch = {
  readonly held: boolean
  down(id: number, x: number, y: number, at: number): void
  move(id: number, x: number, y: number, at: number): Pose | null
  up(id: number): void
  release(): void        // pointercancel, ẩn tab, đổi vòng: phải chạm lại mới tính
  tick(at: number): void
}
export function makeTouch(swipes: boolean): Touch   // swipes=false: giữ tính ngay khi chạm
// stage.ts
export type SetView = { scene: Scene; draw(seconds: number, reduced: boolean): void; dispose(): void }
export type Stage = { show(build: (engine: AbstractEngine) => SetView): void; onFrame(step: (deltaMs: number) => void): void; dispose(): void }
export function mountStage(canvas: HTMLCanvasElement): Stage
// impostor.ts
export type Impostor = { root: TransformNode; athlete: ReturnType<typeof makeAthlete>; wear(layers: number): void }
export function makeImpostor(scene: Scene, look: Appearance | undefined): Impostor
// classroomSet.ts
export function buildClassroomSet(engine: AbstractEngine, state: Classroom, look: Appearance | undefined): SetView
// index.ts
export const loadPhimTruong = () => import('./ui/PhimTruong')   // default export
export type PhimTruongProps = { text: Copy; reduced: boolean; look?: Appearance; onReward(xu: number): void; onClose(): void }
```

- [x] **Bước 1: Viết test cho `touch`**
```ts
it('keeps holding when a second finger comes and goes', () => {
  const touch = makeTouch(false)
  touch.down(1, 0, 0, 0); touch.down(2, 50, 50, 10); touch.up(2)
  expect(touch.held).toBe(true)
  touch.up(1); expect(touch.held).toBe(false)
})
it('needs a new press after a release from outside', () => {
  const touch = makeTouch(false)
  touch.down(1, 0, 0, 0); touch.release(); touch.move(1, 5, 0, 20); touch.tick(500)
  expect(touch.held).toBe(false)
  touch.up(1); touch.down(1, 0, 0, 600); expect(touch.held).toBe(true)
})
it('tells a swipe from a hold by 24 px within 200 ms', () => {
  const touch = makeTouch(true)
  touch.down(1, 0, 0, 0); expect(touch.held).toBe(false)
  expect(touch.move(1, 0, -25, 199)).toBe('up'); touch.tick(400); expect(touch.held).toBe(false)
  touch.up(1); touch.down(1, 0, 0, 1000); touch.tick(1200); expect(touch.held).toBe(true)
  expect(touch.move(1, 40, 0, 1210)).toBe(null)
})
```
- [x] **Bước 2:** Chạy → FAIL, viết `touch.ts`, chạy → PASS.
- [x] **Bước 3: Viết test cho sân khấu** (`stage.test.ts`, dùng `NullEngine`): dựng cảnh Lớp học, vẽ đủ ba pha của người canh, ngủ và thức, không lỗi; `impostor.wear(2)` ẩn đúng `moustache`, `wear(1)` ẩn thêm `wig`, `wear(0)` ẩn cả ba; `dispose()` trả `engine.scenes.length` về 0.
- [x] **Bước 4:** Viết `stage`, `impostor`, `classroomSet` bằng khối từ `makeGeometry` và `makeAthlete` (ẩn vợt). Camera từ bục giảng nhìn xuống, người chơi ở giữa nửa dưới màn hình, vai thầy ở tiền cảnh phía trên. Bong bóng ở mũi có đường kính theo `bubble`; đồng hồ treo tường quay theo `timeLeft`. `warn`: vai thầy khựng, đầu nghiêng. `look`: thầy quay hẳn lại. `mountStage` bỏ qua khung hình khi `document.hidden` và giới hạn mỗi bước ở 100 ms.
- [x] **Bước 5: Viết test cho lớp phủ** (`happy-dom`, giả `mountStage` bằng `vi.mock`): nút thoát gọi `onClose` một lần; `pointercancel` và `visibilitychange` đều nhả tay; nếu `mountStage` ném lỗi thì gọi `onClose`; phần tử hiển thị không có chữ nào ngoài con số; mọi nút có `aria-label`.
- [x] **Bước 6:** Viết `PhimTruong.tsx`. Cả màn hình là vùng chạm (`touch-action: none`). Phím cách thay cho giữ, bốn phím mũi tên thay cho vuốt. Bàn tay mờ minh họa hiện đến khi người chơi giữ và thả đúng một lần. Thắng hay thua ở bản thử này đều chơi lại sau 1,5 giây.
- [x] **Bước 7: Nối vào game.** Thêm overlay `'filmSet'` ngay sau `'fishing'` trong `src/shellUi.ts`, và thêm vào danh sách cờ trong `src/shellUi.test.ts`. Thêm `setFilmSetOpen(open: boolean): void` vào `GameController`, dừng vòng lặp vẽ như `setFishingOpen`. Trong `App.tsx`, thêm `filmSetOpen` ở mọi nơi có `fishingOpen` (điều kiện `onboard`, chỗ đóng tất cả, lúc vẽ), bọc bằng `LazyChunk` với `onDismiss` là hàm đóng. Khi đường dẫn có `?phim-truong` và sảnh đã sẵn sàng thì mở đúng một lần. Thêm nhóm chữ `filmSet: { game, close, left }` vào cả hai ngôn ngữ.
- [x] **Bước 8:** Chạy `npm test`, `npm run build`, `git diff --check` → đều qua.
- [x] **Bước 9:** Mở bản thử ở 390 × 844, chơi thắng một lần và thua một lần, chụp ảnh ba pha của thầy. Commit `feat(phim-truong): a first playable classroom`.
- [x] **Bước 10: DỪNG, đưa chủ dự án chơi thử.** Hỏi một câu: có buồn cười và muốn chơi lại không? Chỉnh nhịp và động tác ở đây đến khi được đồng ý rồi mới sang Task 4.

### Task 4: Lớp học hoàn chỉnh

**Files:** Create `sound.ts`, `sound.test.ts`, `stage/models.ts`, `stage/models.test.ts`, `src/assets/phim-truong/classroom.json`, `src/assets/phim-truong/classroom.glb`, `src/assets/phim-truong/forma/classroom.forma`; Modify `stage/classroomSet.ts`, `stage/classroomSet.hot.ts`, `src/audio.ts`, `src/court.ts`, `scripts/export-forma-models.py`, `scripts/verify-forma-models.mjs`, `docs/ASSETS.md`

**Interfaces — Produces:**
```ts
export type FilmSetSound = 'chalk' | 'chalkStop' | 'look' | 'drop' | 'caught' | 'win' | 'snore' | 'keys' | 'steps' | 'sneeze'
export function createFilmSetPlayer(core: AudioCore): (event: FilmSetSound) => void
export function loadSetModels(scene: Scene, set: 'classroom' | 'museum'): Promise<void>  // thiếu GLB thì giữ khối dự phòng
```
`GameController.filmSetSound` có cùng kiểu với `createFilmSetPlayer(core)`. `PhimTruongProps` thêm `onSound(event: FilmSetSound): void`.

- [x] **Bước 1:** Viết test: mỗi tiếng gọi `core.layer` ít nhất một lần khi có `AudioContext` và không ném lỗi khi chưa có; GLB hỏng thì khối dự phòng vẫn hiện, GLB nạp được thì khối bị ẩn. Chạy → FAIL.
- [x] **Bước 2:** Dựng model Forma: bàn ghế, bảng, đồng hồ, thầy giáo, bộ ria, tóc giả, áo khoác, ổ bánh mì. Làm viền mềm nhẹ, đặt cạnh nhân vật để so. Đăng ký `phim-truong/classroom` trong cả hai script xuất và xác minh, ghi nguồn và dung lượng vào `docs/ASSETS.md`.
- [x] **Bước 3:** Thêm các trò gây cười: tờ giấy dính má, sách cầm ngược khi bật dậy, bạn bên cạnh ngáy, bánh mì lòi ra khi rơi một lớp. Bốn đến sáu thí sinh máy ngủ và thức lệch nhịp nhau. Phấn kêu ở `away`, im ở `warn`.
- [x] **Bước 4:** Khi `reduced` đúng: bỏ rung và nảy, giữ nguyên nhịp. Thêm test: cùng seed thì trạng thái luật giống hệt ở cả hai chế độ.
- [x] **Bước 5:** Chạy `python3 scripts/export-forma-models.py src/assets`, `node scripts/verify-forma-models.mjs`, `npm test`, `npm run build` → đều qua. Commit `feat(phim-truong): the classroom with its models, sounds and gags`.

### Task 5: Bảo tàng

**Files:** Create `rules/museum.ts`, `rules/museum.hot.ts`, `rules/museum.test.ts`, `stage/museumSet.ts`, `stage/museumSet.hot.ts`, `src/assets/phim-truong/museum.json`, `src/assets/phim-truong/museum.glb`, `src/assets/phim-truong/forma/museum.forma`; Modify `stage/stage.test.ts`, `stage/models.ts`, `ui/PhimTruong.tsx`, `scripts/export-forma-models.py`, `scripts/verify-forma-models.mjs`, `docs/ASSETS.md`

**Interfaces**
- Consumes: `Pose` và `makeTouch(true)` (Task 3), `loadSetModels` (Task 4).
- Produces:
```ts
export const museumMs = 45_000, hallLength = 24, walkSpeed = 1.4   // đơn vị mỗi giây
export type Museum = { watch: Watch; disguise: Disguise; status: RoundStatus; timeLeft: number; x: number; pose: Pose | null; walking: boolean; dropped: boolean; statues: readonly { x: number; pose: Pose }[] }
export function makeMuseum(seed: number, layers?: number): Museum
export function strikePose(state: Museum, pose: Pose): void
export function stepMuseum(state: Museum, deltaMs: number, held: boolean): void   // museum.hot.ts
export function nearestStatue(state: Museum): number                             // museum.hot.ts
export function buildMuseumSet(engine: AbstractEngine, state: Museum, look: Appearance | undefined): SetView
```

- [x] **Bước 1: Viết test**
```ts
it('sets a statue every 3 units, and all four poses in every hall', () => { /* seed 1..50: 8 tượng, x = 1.5 + 3i, đủ 4 dáng, hai tượng kề nhau khác dáng */ })
it('is won by a visitor who walks unseen and copies the nearest statue', () => { /* seed 1..50, held khi 'away', tạo dáng 300 ms sau khi 'warn': 'won', layers 3 */ })
it('drops a layer for walking, for the wrong pose and for no pose under the torch', () => { /* ba trường hợp riêng, mỗi trường hợp layers 2 */ })
it('forgets the pose on the next step', () => { /* strikePose rồi giữ một bước: pose là null */ })
it('ignores a pose while walking and after the end', () => { /* pose vẫn null */ })
```
- [x] **Bước 2:** Chạy → FAIL. Viết luật với `level` từ 0.5 đến 1. Chạy → PASS.
- [x] **Bước 3:** Dựng cảnh nhìn ngang hành lang, camera trượt theo `x`. Bốn dáng: `up` giơ hai tay, `down` cúi người, `left` dang tay, `right` co một chân. Bệ của tượng gần nhất hiện bóng mờ của dáng cần làm. `warn`: tiếng chìa khóa và vệt đèn ló ở góc tường. `look`: bảo vệ rọi đèn, dí mũi so ảnh với tượng. Tượng thật thỉnh thoảng hắt hơi. Người chơi phủ bột trắng.
- [x] **Bước 4:** Thêm test sân khấu: bốn dáng cho bốn tư thế khác nhau, không đổi `scaling` của tay; `dispose()` sạch. Thêm bàn tay minh họa vuốt, theo hướng của tượng gần nhất.
- [x] **Bước 5:** Xuất và xác minh model như Task 4, chạy toàn bộ kiểm tra. Chơi thử ở 390 × 844 và chụp ảnh từng dáng. Commit `feat(phim-truong): the museum round`.

### Task 6: Nối thành một buổi diễn

**Files:** Create `rules/show.ts`, `rules/show.test.ts`, `stage/passages.ts`, `stage/passages.hot.ts`; Modify `ui/PhimTruong.tsx`, `ui/PhimTruong.test.tsx`, `stage/stage.test.ts`, `src/App.tsx`

**Interfaces — Produces:**
```ts
export type RoundId = 'classroom' | 'museum'
export type ShowScene = 'intro' | RoundId | 'pit' | 'end'
export type Show = { scene: ShowScene; round: RoundId; layers: number; left: number }
export const filmSetKey = 'badminton-arcade.phim-truong.v1'
export function startShow(): Show                                          // 'intro', 3 lớp, 24 thí sinh
export function afterRound(show: Show, status: RoundStatus, layers: number): Show
export function afterPassage(show: Show): Show
export function rewardFor(round: RoundId, cleared: readonly RoundId[]): number   // 20 lần đầu, sau đó 5
export function readCleared(raw: string | null): readonly RoundId[]
export function buildPassage(engine: AbstractEngine, scene: 'intro' | 'pit' | 'end', look: Appearance | undefined): SetView
```

- [x] **Bước 1: Viết test**
```ts
it('plays intro, classroom, museum, end', () => { /* thắng cả hai: đúng thứ tự; left giảm sau mỗi vòng, luôn >= 1 */ })
it('sends the caught and the late to the pit, then back to the same round with 3 layers', () => { /* cả hai status, cả hai vòng */ })
it('mends one layer after a win', () => { /* thắng lớp học còn 1 lớp: vào bảo tàng với 2 lớp */ })
it('pays 20 xu the first time and 5 after', () => { /* cả hai vòng */ })
it('reads broken saves as nothing cleared', () => {
  for (const raw of [null, '', '{', '7', '{"a":1}', '["lab"]']) expect(readCleared(raw)).toEqual([])
  expect(readCleared('["classroom","lab","classroom"]')).toEqual(['classroom'])
})
```
- [x] **Bước 2:** Chạy → FAIL, viết `show.ts`, chạy → PASS.
- [x] **Bước 3:** Dựng ba đoạn chuyển, mỗi đoạn tối đa 4 giây, chạm để bỏ qua sau 400 ms: mở màn (đi nhầm cửa, bị tròng đồ ngủ, tự viết số), bể bóng (sàn mở, rơi tõm), kết (cả nhóm nhảy quanh ổ bánh mì). Khi `reduced`, cú rơi thay bằng chuyển mờ.
- [x] **Bước 4:** Nối lớp phủ theo `Show`. Gọi `touch.release()` mỗi lần đổi cảnh. Thưởng cộng qua `earnXu` đúng một lần cho mỗi lần qua vòng, kể cả khi thoát ngay sau đó. Thêm test cho hai điều này.
- [x] **Bước 5:** Chạy toàn bộ kiểm tra. Commit `feat(phim-truong): the whole show, from the wrong door to the ball pit`.

### Task 7: Kiểm tra cuối

- [x] **Bước 1:** Chạy `npm test`, `npm run build`, `git diff --check`, `node scripts/verify-forma-models.mjs`; ghi kết quả thật.
- [x] **Bước 2:** Chơi hết buổi diễn ở 390 × 844 và 360 × 640, rồi một cỡ máy tính bằng phím. Thử: tắt tiếng, giảm chuyển động, chặn tải GLB, chuyển tab giữa vòng, thoát giữa vòng rồi đi lại ngoài phố.
- [x] **Bước 3:** Đo thời gian khung hình p95 ở cả hai vòng, ghi rõ đo trên máy nào.
- [x] **Bước 4:** Gửi ảnh và đường dẫn chạy thử cho chủ dự án. Không đẩy lên hay mở PR khi chưa được yêu cầu.

## Chỗ khác với bản thiết kế

- **Bị lộ thì bong bóng xẹp còn một nửa:** thử số trên 1.000 lượt cho thấy nếu không có luật này, cứ ngủ lì không dậy vẫn thắng gần như luôn luôn. Với luật này, ngủ lì luôn bị tóm, còn chơi cẩn thận qua vòng trong khoảng 25 đến 34 giây.
- **Bỏ phần mở khóa bộ ria:** xưởng nhân vật đã có sẵn ria miễn phí, nên phần thưởng này không còn ý nghĩa. Bản thiết kế cho phép bỏ. Thưởng xu vẫn giữ.
- **Menu:** trong lúc chơi không có nút menu, chỉ có nút thoát, nên chỉ cần dừng khi ẩn tab.
