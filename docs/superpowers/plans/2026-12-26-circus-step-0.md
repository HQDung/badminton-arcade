# Rạp Xiếc, bước 0: kế hoạch làm hình mẫu chơi thử

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Một trang HTML mở là chơi được: đứng trước lều, chạm cửa, bước ra sân khấu, chơi trọn trò Đu bay, để chủ dự án duyệt hình và cảm giác vỡ òa.

**Architecture:** Hình mẫu nằm riêng trong thư mục tài liệu, dùng lại hình khối, ánh sáng, âm thanh và thân người chơi của game qua `import`, không sửa gì trong `src/`. Luật trò Đu bay là file thuần có test, sau này chuyển thẳng vào game. Vite gói mọi thứ thành một file HTML.

**Tech Stack:** TypeScript 6, Babylon.js 9 (`@babylonjs/core/...`), Vite 8, Vitest 5. Không thêm thư viện.

**Spec:** [thiết kế](../specs/2026-12-26-circus-design.md), chủ yếu mục 5, 6 (Đu bay), 7, 8, 9.

## Global Constraints

- Làm trong worktree mới `.claude/worktrees/circus`, nhánh `feat/circus`, cắt từ `origin/main`. Thiết kế và kế hoạch này nằm ở đó. Không đụng thư mục chính đang có việc khác chưa commit.
- Không sửa file nào trong `src/`. Chủ dự án đã bảo mở PR riêng cho rạp xiếc (26/12/2026); không merge.
- Không trùng với nhánh `feat/zombie-door` (PR 118): không sửa file nào nhánh đó sửa hay thêm.
- Đọc `docs/LOOK.md` trước khi vẽ. Người là "khối liền"; lều, đạo cụ, ghế là hình thật và mịn. Mọi vật liệu qua `geometry.paint`, một ánh sáng chung.
- Không chữ trên màn hình, trừ nhãn cho trình đọc màn hình. Không khung viền. Nút chạm từ 44 px. Màn chính `390 × 844`.
- Không dùng tên "Bình Minh". Không có thú.
- Đèn chuyển màu mượt, không nháy quá 3 lần mỗi giây. Có `prefers-reduced-motion` thì chùm sáng đứng yên, pháo giấy còn một phần tư.
- Mọi gợi ý cần để chơi phải nhìn thấy được, không chỉ nghe.
- Commit từng task, có dòng `Co-Authored-By` theo quy định của phiên.

## Review Focus

1. Chuyển sang app khác giữa cú bay rồi quay lại: người diễn đứng yên chờ, không rơi vì thời gian nhảy cóc (Task 1).
2. Ngón tay bị hệ thống huỷ giữa lúc giữ: không tính là thả, không bay (Task 1).
3. Không chạm gì: người diễn đu nhẹ mãi, không rơi (Task 1).
4. Chạm nhanh liên tục: không bay, không rơi (Task 1).
5. Màn hình ngang hoặc rất hẹp: vẫn thấy đủ cả hai thanh đu (Task 3).

## File Structure

Tất cả nằm trong `docs/superpowers/specs/2026-12-26-circus-sample/`:

| File | Việc |
|---|---|
| `trapeze.ts`, `trapeze.test.ts` | Luật thuần của trò Đu bay |
| `kit.ts` | Hình từng vật: lều, sân khấu, màn nhung, ghế, thanh đu, lưới, bóng đèn, đồ diễn |
| `stage.ts`, `stage.hot.ts` | Cảnh, đèn, khán giả, pháo giấy; phần `.hot` ghi ma trận mỗi khung hình, không cấp phát |
| `performer.ts` | Người diễn và bạn diễn: thân, đồ, tư thế |
| `frame.ts`, `frame.test.ts` | Tính khoảng cách camera theo tỉ lệ màn hình |
| `sound.ts` | Trống dồn, "ồ", vỗ tay theo nhịp, vỡ òa |
| `main.ts`, `index.html` | Ngón tay, bàn phím, tạm dừng, nối các phần |
| `vite.sample.ts` | Gói thành `../2026-12-26-circus-prototype.html` |

---

### Task 1: Luật trò Đu bay

**Files:** Create `trapeze.ts`. Test `trapeze.test.ts`.

**Interfaces — Produces:**

```ts
export type Section = 'learn' | 'rush' | 'breath'
export type Phase = 'swing' | 'flight' | 'somersault' | 'fall' | 'won'
export type Beat = 'good' | 'near' | 'fall' | 'hush' | 'won'
export type Trapeze = {
  section: Section; phase: Phase
  /** Giây kể từ khi vào `phase`. */ at: number
  /** Thanh đang bám: -1 trái, 1 phải. */ side: -1 | 1
  held: boolean
  /** 0 tới 1. */ swing: number
  bulbs: number; falls: number; fallsHere: number
  /** Việc vừa xảy ra; `beats` tăng mỗi lần để người đọc không bỏ sót. */
  beat: Beat | null; beats: number
}
export const flightTime = 0.7, somersaultTime = 1.3, fallTime = 2.4, longestStep = 0.05
export function createTrapeze(): Trapeze
export function press(t: Trapeze): void
export function release(t: Trapeze): void
export function cancel(t: Trapeze): void
export function step(t: Trapeze, seconds: number): void
/** Giây cho một vòng đu qua lại. */
export function periodOf(t: Trapeze): number
/** Góc dây, radian; dương là nghiêng về phía thanh kia. */
export function angleOf(t: Trapeze): number
/** Độ rộng nhịp đúng, giây. */
export function windowOf(t: Trapeze): number
/** Giây lệch khỏi điểm thả đẹp nhất gần nhất; âm là sớm. */
export function offBeat(t: Trapeze): number
export function starsOf(falls: number): 1 | 2 | 3
```

**Luật:**
- Góc là `(0.25 + 0.75 * swing) * 0.95 * cos(2π * at / periodOf)`. Điểm thả đẹp là khi `at` là bội số nguyên của chu kỳ, từ 1 trở lên.
- `swing` tăng đều từ 0 lên 1 trong 1,5 giây khi giữ; không giữ thì giảm từ 1 về 0 trong 1 giây. Nhấn được ở mọi lúc, kể cả đang bay.
- Chu kỳ: `learn` 2,6; `rush` là 2,4 giảm 0,12 sau mỗi bóng sáng trong đoạn; `breath` 2,6.
- Thả khi `swing < 0.8`: vẫn bám, không bay. Thả khi đủ đà: lệch tối đa nửa nhịp là `good`, tối đa một nhịp là `near`, xa hơn là `fall`.
- `good` thắp 1 bóng. `near` vẫn sang được thanh kia nhưng không thắp. Cả hai vào `flight`, hết 0,7 giây thì bám thanh kia, `side` đổi dấu, `swing` còn 0,35.
- `learn` xong khi có 3 bóng, `rush` xong khi có 9 bóng. Đoạn chỉ đổi khi đã bám thanh kế. Vào `breath` thì báo `hush`.
- Ở `breath`, thả đúng hoặc suýt đúng thì vào `somersault`. Chạm lần nữa khi hai tay gặp nhau, ở giây 1,3: lệch tối đa một nhịp là `won` và bóng thứ 10 sáng; chạm sai hoặc không chạm tới giây `1,3 + nhịp` là `fall`.
- `fall` dài 2,4 giây rồi về `swing` ở thanh trái. Bóng đã sáng giữ nguyên, tốc độ về đầu đoạn. Đây là cách hiểu câu "diễn lại từ đầu đoạn" cùng câu "bóng đã sáng không tắt" trong thiết kế.
- Nhịp là 0,32 giây; từ lần trượt thứ 3 trong cùng một đoạn là 0,416.

- [ ] **Step 1: Viết test**

```ts
import { expect, it } from 'vitest'
import { angleOf, cancel, createTrapeze, offBeat, periodOf, press, release, starsOf, step, windowOf, type Trapeze } from './trapeze'

const run = (t: Trapeze, seconds: number) => { for (let i = 0; i < Math.round(seconds * 100); i++) step(t, 0.01) }
/** Giữ tới điểm đẹp thứ nhất rồi thả lệch đi `late` giây. */
const jump = (t: Trapeze, late = 0) => { press(t); run(t, periodOf(t) - t.at + late); release(t) }
const land = (t: Trapeze) => run(t, 0.72)
const toBreath = () => { const t = createTrapeze(); while (t.section !== 'breath') { jump(t); land(t) } return t }

it('lights a bulb for a jump on the beat and changes bars', () => {
  const t = createTrapeze(), from = t.side
  jump(t)
  expect(t).toMatchObject({ beat: 'good', bulbs: 1, phase: 'flight' })
  land(t)
  expect(t).toMatchObject({ phase: 'swing', side: -from })
})
it('lets a near jump across without a bulb, and drops a far one', () => {
  const near = createTrapeze(); jump(near, 0.24)
  expect(near).toMatchObject({ beat: 'near', bulbs: 0, phase: 'flight' })
  const far = createTrapeze(); jump(far, 0.5)
  expect(far).toMatchObject({ beat: 'fall', falls: 1, phase: 'fall' })
})
it('hushes at nine bulbs and bursts at the tenth', () => {
  const t = toBreath()
  expect(t).toMatchObject({ bulbs: 9, beat: 'hush' })
  run(t, 1.3); jump(t); run(t, 1.3); press(t)
  expect(t).toMatchObject({ phase: 'won', beat: 'won', bulbs: 10, falls: 0 })
})
it('falls from the somersault when nobody takes the hand, and keeps the nine bulbs', () => {
  const t = toBreath()
  run(t, 1.3); jump(t); run(t, 1.7)
  expect(t).toMatchObject({ phase: 'fall', bulbs: 9 })
  run(t, 2.5)
  expect(t).toMatchObject({ phase: 'swing', section: 'breath' })
})
it('widens the beat after three falls in one part', () => {
  const t = createTrapeze()
  expect(windowOf(t)).toBeCloseTo(0.32)
  for (let i = 0; i < 3; i++) { jump(t, 0.6); run(t, 2.5) }
  expect(windowOf(t)).toBeCloseTo(0.416)
})
it('never falls when nobody touches it, or when it is tapped fast', () => {
  const still = createTrapeze(); run(still, 60)
  expect(still).toMatchObject({ phase: 'swing', falls: 0 })
  const tapped = createTrapeze()
  for (let i = 0; i < 100; i++) { press(tapped); run(tapped, 0.05); release(tapped); run(tapped, 0.05) }
  expect(tapped).toMatchObject({ phase: 'swing', falls: 0, bulbs: 0 })
})
it('does not jump when the touch is taken away by the phone', () => {
  const t = createTrapeze(); press(t); run(t, 2); cancel(t)
  expect(t).toMatchObject({ phase: 'swing', held: false, falls: 0 })
})
it('moves on by a twentieth of a second at most after a long pause', () => {
  const t = createTrapeze(); jump(t); const before = t.at
  step(t, 30)
  expect(t.at - before).toBeCloseTo(0.05)
})
it('can be finished by a hand that is a tenth of a second late', () => {
  const t = createTrapeze(); let seconds = 0
  while (t.phase !== 'won' && seconds < 90) {
    if (t.phase === 'swing') { if (!t.held) press(t); if (t.swing >= 0.8 && t.at > periodOf(t) / 2 && offBeat(t) >= 0.1 && offBeat(t) < 0.12) release(t) }
    if (t.phase === 'somersault' && t.at >= 1.4) press(t)
    step(t, 0.01); seconds += 0.01
  }
  expect(t).toMatchObject({ phase: 'won', falls: 0 })
})
it('counts stars and swings towards the other bar at the beat', () => {
  expect([0, 1, 2, 3, 9].map(starsOf)).toEqual([3, 2, 2, 1, 1])
  const t = createTrapeze(); press(t); run(t, 2.6)
  expect(angleOf(t)).toBeGreaterThan(0.9)
})
```

- [ ] **Step 2: Chạy, phải hỏng.** `npx vitest run docs/superpowers/specs/2026-12-26-circus-sample/trapeze.test.ts` → FAIL, không tìm thấy `./trapeze`.
- [ ] **Step 3: Viết `trapeze.ts`** theo giao diện và luật trên.
- [ ] **Step 4: Chạy lại** cùng lệnh → 10 test PASS.
- [ ] **Step 5: Commit** `feat(circus): the rules of the trapeze act, for the sample`

---

### Task 2: Lều, sân khấu và khán giả

**Files:** Create `kit.ts`, `stage.ts`, `stage.hot.ts`, `main.ts`, `index.html`, `vite.sample.ts`.

**Interfaces — Consumes:** từ `src/`: `makeGeometry`, `flatWorld`, `fanPieces`, `Piece`, `spun`/`bar`/`pebble` (`itemShapes`; `bar` là `tube`, `spun` là `turned`, `pebble` là `egg` được đổi tên khi xuất), `sheetData`, `standSeat`.

**Produces:**

```ts
// stage.ts
export type Mood = 'watch' | 'clap' | 'hush' | 'burst'
export type Stage = {
  scene: Scene
  showTent(): void
  /** Màn nhung mở; xong thì gọi `done`. */ showRing(done: () => void): void
  setMood(mood: Mood): void
  gasp(): void
  setBulbs(lit: number): void
  /** Tâm vệt sáng đi theo người diễn. */ follow(x: number, y: number): void
  /** Vật được giữ sáng khi cả rạp tối. */ keepLit(meshes: readonly AbstractMesh[]): void
  render(seconds: number): void
}
export function makeStage(engine: Engine, calm: boolean): Stage
```

**Hình và số:**
- **Lều:** tròn, đường kính 12 m, vách cao 3,2 m, nóc nhọn cao 8 m võng nhẹ như vải căng, 16 múi xen kẽ san hô `#c8503f` và kem `#f6ead2`, diềm lượn, cờ trên nóc, cửa màn nhung `#8f2f3a`, hai dây bóng đèn. Nền là buổi tối.
- **Sân khấu:** vòng tròn đường kính 9 m, gờ tròn bọc nhung đỏ viền vàng `#e7b04e`, sàn cát ấm, màn nhung phía sau, vòm có **10 bóng đèn** cách đều, vải lều sọc phía trên.
- **Khán giả:** 200 người trên 5 hàng ghế vòng cung sau sân khấu, cùng cỡ `0.62` như sân vận động. 6 dáng, mỗi dáng một bộ bản sao cho thân và một bộ cho mỗi tay.
- **Trạng thái:** `watch` lắc nhẹ; `clap` hai tay chạm nhau theo nhịp 2 lần mỗi giây; `hush` đứng im, người đổ tới trước 8 độ; `burst` bật dậy 0,25 m lệch nhau tới 0,4 giây, hai tay giơ cao. `gasp` giật lùi 0,3 giây. Chuyển trạng thái mượt trong 0,35 giây.
- **Đèn:** 6 chùm sáng hình nón trong suốt màu hồng `#ff7fa8`, xanh ngọc `#5fe0d0`, vàng `#ffd45c`, quét chậm. `hush`: ánh sáng chung xuống 0,28 và chỉ còn một vệt trắng. `burst`: bừng lên 1 trong 0,25 giây.
- **Giữ người diễn sáng khi rạp tối:** `keepLit` đặt vật vào nhóm vẽ 1; đổi cường độ hai đèn trong `scene.onBeforeRenderingGroupObservable`, và gọi `setRenderingAutoClearDepthStencil(1, false)` để vật phía trước vẫn che đúng.
- **Pháo giấy:** 240 mảnh cong nhỏ bay từ hai bên, rơi trong 4 giây.

- [ ] **Step 1: Viết `vite.sample.ts`.** Cấu hình Vite gói `main.ts` thành một đoạn script nằm trong HTML; một plugin nhỏ đổi `*.glb?url&no-inline` thành `data:` URL. Lệnh `npx vite build --config docs/superpowers/specs/2026-12-26-circus-sample/vite.sample.ts` tạo đúng một file `docs/superpowers/specs/2026-12-26-circus-prototype.html`, không gọi mạng.
- [ ] **Step 2: Dựng `kit.ts`, `stage.ts`, `stage.hot.ts`.** `main.ts` đọc `?look=tent|watch|clap|hush|burst` để mở thẳng từng trạng thái khi kiểm tra.
- [ ] **Step 3: Kiểm tra kiểu và cấp phát.** `npx tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler --allowImportingTsExtensions --skipLibCheck --types vite/client docs/superpowers/specs/2026-12-26-circus-sample/main.ts` → không lỗi. Đọc `stage.hot.ts`: trong hàm không có `new`, `{}`, `[]`, `=>`, chuỗi mẫu hay `...`.
- [ ] **Step 4: Chụp 5 trạng thái ở `390 × 844`, DPR 2**, và chụp gần lều, ghế, một khán giả, bóng đèn. Đối chiếu mục 7 của `docs/LOOK.md`; sửa mọi mặt gãy, khe hở, mảnh lơ lửng trước khi đi tiếp.
- [ ] **Step 5: Commit** `feat(circus): the tent, the ring and the crowd of the sample`

---

### Task 3: Người diễn và trò chơi

**Files:** Create `performer.ts`, `frame.ts`, `frame.test.ts`. Modify `main.ts`, `index.html`, `kit.ts`.

**Interfaces — Consumes:** `Trapeze` và các hàm của Task 1; `Stage` của Task 2; từ `src/`: `loadTun`, `TunRig`, `buildFittedAppearance`, `customLook`, `readAppearance`, `poseTunSkin`.

**Produces:**

```ts
// frame.ts: camera nhìn ngang, thấy đủ `width` × `height` mét
export const actWidth = 6.4, actHeight = 6.8
export function distanceFor(aspect: number, fov: number, width?: number, height?: number): number
// performer.ts
export type Performer = { meshes: AbstractMesh[]; pose(t: Trapeze): void; at: Vector3 }
export function makePerformer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, look: Appearance, partner?: boolean): Promise<Performer>
```

**Hình và số:**
- Hai thanh đu treo ở `x = ±1,6`, điểm treo cao 6 m, dây dài 2,2 m. Lưới căng cao 0,9 m. Người bay theo cung nối bàn tay ở lúc thả với bàn tay ở lúc bám.
- Người diễn là chính thân người chơi: gọi `loadTun` với một đối tượng chỉ có `awaitModel` và `mountTun` để nhận bộ khung, rồi `buildFittedAppearance`. Đồ diễn: áo ba lỗ và quần ôm màu xanh ngọc `#2f9c95`, đai và băng tay vàng, thêm vạch lấp lánh trên ngực. Hai tay thẳng lên thanh, **không kéo dài tay**. Chân co khi lấy đà, duỗi khi ở điểm đẹp.
- Bạn diễn dùng cùng thân, đồ màu hồng `#d9577e`, treo gối trên thanh kia, đưa hai tay ra trong `somersault`.
- **Gợi ý nhìn thấy được:** thanh đu sáng dần khi tới gần điểm đẹp, sáng nhất đúng lúc cần thả. Hai bàn tay sáng lên khi sắp gặp nhau. Trong `learn`, bàn tay trắng làm mẫu giữ rồi thả một lần.
- **Trượt:** rơi xuống lưới, nảy ba lần nhỏ dần, đứng dậy cúi chào, rồi leo lại. Không có vẻ đau.

- [ ] **Step 1: Viết `frame.test.ts`**

```ts
import { expect, it } from 'vitest'
import { actHeight, actWidth, distanceFor } from './frame'

it.each([[390, 844], [320, 900], [844, 390], [1440, 900]])('shows both bars and the net at %i × %i', (w, h) => {
  const fov = 0.8, far = distanceFor(w / h, fov), tall = 2 * far * Math.tan(fov / 2)
  expect(tall).toBeGreaterThanOrEqual(actHeight - 1e-6)
  expect(tall * w / h).toBeGreaterThanOrEqual(actWidth - 1e-6)
})
```

- [ ] **Step 2: Chạy, phải hỏng** vì chưa có `./frame`. Viết `distanceFor`: khoảng cách lớn hơn trong hai khoảng cách vừa chiều cao và vừa chiều rộng. Chạy lại → 4 test PASS.
- [ ] **Step 3: Viết `performer.ts`,** thêm đồ diễn, thanh đu và lưới vào `kit.ts`.
- [ ] **Step 4: Nối trong `main.ts`.** Lều → chạm cửa → màn nhung → trò. `pointerdown` gọi `press`, `pointerup` gọi `release`, `pointercancel` và `blur` gọi `cancel`; phím cách như ngón tay, bỏ qua phím lặp. Trang bị ẩn thì ngừng vẽ và gọi `cancel`. `beats` đổi thì gọi `setMood`, `gasp`, `setBulbs`. Nút quay lại 48 px về cảnh lều.
- [ ] **Step 5: Chụp và xem** lúc đu, bay, lộn vòng, nắm tay, rơi, cúi chào; mỗi lúc nhìn trước và nghiêng. Vai không gãy, tay không xuyên đầu, bàn tay chạm đúng thanh. Xem với người chơi mặc định và một nhân vật nữ vóc cao.
- [ ] **Step 6: Chạy** `npx vitest run docs/superpowers/specs/2026-12-26-circus-sample` và lệnh `tsc` ở Task 2 → PASS, không lỗi. **Commit** `feat(circus): the trapeze act can be played in the sample`

---

### Task 4: Vỡ òa, âm thanh và bàn giao

**Files:** Create `sound.ts`. Modify `main.ts`, `stage.ts`, `index.html`.

**Interfaces — Consumes:** `createAudioCore(): AudioCore` từ `src/audioEngine.ts` (`unlock`, `layer`, `crowd`, `cheer`, `setMuted`, `getContext`).

**Produces:**

```ts
export type Sound = { unlock(): void; setMuted(on: boolean): void; mood(mood: Mood): void; gasp(): void; tumble(): void; step(seconds: number): void }
export function makeSound(): Sound
```

- **Âm thanh:** `watch` xì xào khẽ; `clap` vỗ theo nhịp trùng với tay khán giả; `hush` im rồi trống dồn nhanh và to dần; `burst` trống lớn, ba nốt kèn đi lên, `cheer(at, 24)` lặp 3 lần trong 4 giây. `tumble` có tiếng lưới nảy và tràng vỗ tay động viên.
- **Cú vỡ òa, tính từ lúc `won`:** 0 giây tất cả đứng hình 0,12 giây; sau đó đèn bừng, bóng thứ 10 sáng, tiếng reo, khán giả bật dậy, pháo giấy; camera lùi 12% trong 0,8 giây. Giây 2,5: hai người diễn cúi chào, sao hiện trên vòm. Giây 4: hiện một nút san hô 64 px có mũi tên vòng để diễn lại.
- Nút âm thanh 48 px cạnh nút quay lại. Tiếng bị chặn hay tắt thì trò vẫn chạy bình thường.

- [ ] **Step 1: Viết `sound.ts`,** nối cú vỡ òa và nút diễn lại.
- [ ] **Step 2: Chơi trọn vẹn trong trình duyệt** ở `390 × 844`: một lần không trượt (3 sao), một lần cố ý trượt 3 lần (1 sao), một lần tắt tiếng, một lần bật giảm chuyển động. Bảng lỗi của trình duyệt phải trống.
- [ ] **Step 3: Đo** thời gian khung hình p95 ở `clap` và `burst`, ghi rõ là đo trên máy này chứ không phải điện thoại.
- [ ] **Step 4: Chạy** `npm test`, `npm run build`, `git diff --check`; ghi đúng kết quả thấy được.
- [ ] **Step 5: Commit** cả file HTML: `docs(circus): the playable sample of the trapeze act`
- [ ] **Step 6: Gửi chủ dự án** file HTML để chơi, kèm ảnh lều, lúc nín thở và lúc vỡ òa. Hỏi duyệt hình và cảm giác. Nói rõ phần chưa có: cánh gà, 11 trò kia, thưởng, lều trong thành phố.

Dừng ở đây. Kế hoạch cho bước 1 chỉ viết sau khi hình mẫu được duyệt.
