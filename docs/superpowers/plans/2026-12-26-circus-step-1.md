# Rạp Xiếc, bước 1: lều trong phố, cánh gà, khung chung và Đêm 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Từ phố đi vào lều, chọn một trong ba trò của Đêm 1, diễn, nhận sao và Xu, rồi ra lại đúng chỗ.

**Architecture:** Toàn bộ trò nằm trong thư mục mới `src/games/circus/` và chỉ tải khi vào lều. Luật là số thuần: một khung chung (`show.ts`) giữ ba đoạn, bóng đèn, trượt và sao; mỗi trò là một `Act` không biết gì về khung. Hình dùng lại sân khấu, người diễn và âm thanh của hình mẫu đã duyệt. Các file dùng chung chỉ thêm dòng nối, làm sau cùng.

**Tech Stack:** TypeScript 6, Babylon.js 9, React 19, Vitest 5, Forma.

**Spec:** `docs/superpowers/specs/2026-12-26-circus-design.md`; chuẩn hình: `docs/superpowers/specs/2026-12-26-circus-sample/`

## Global Constraints

- **Không trùng `feat/zombie-door` (PR 118).** Không sửa `src/court.ts`, `src/city.ts`, `src/lobby.ts`, `src/hud.css`, `src/plays.ts`, `src/shellUi.ts`, `AGENTS.md`. File chung còn lại chỉ thêm dòng, đặt xa chỗ nhánh đó sửa. `git merge-tree --write-tree HEAD origin/feat/zombie-door` phải không có xung đột; làm tương tự với `origin/feat/casilo-model` và ghi lại kết quả.
- PR mới, riêng, nền là `feat/circus`. Không gộp PR nào.
- Hình đã duyệt ở bước 0 là chuẩn: không đổi lều, sân khấu, đèn, khán giả.
- Dừng thành phố bằng `setFishingOpen` có sẵn; không thêm cách dừng thứ hai.
- `docs/LOOK.md`: người là khối liền vuông, vật có hình thật, không khung, không chữ khi hình nói được. Đạo cụ mới có nguồn Forma, bản mịn trong `soft/` và hình thay thế.
- Mã mỗi khung hình ở `*.hot.ts`, không cấp phát. Không dùng tên "Bình Minh". Không thú diễn.
- Độ rộng nhịp đúng của Đêm 1: 0,45 giây cả hai phía cộng lại. Trượt 3 lần trong một đoạn thì đoạn đó dễ đi 30%.
- Xu: lần đầu 10, 15, 20 theo sao; diễn lại 5. Lưu ở `badminton-arcade.circus`.
- Giá đồ của đêm chưa làm thì chưa xuất hiện.

## Review Focus

- Bấm liên tục thật nhanh không được qua màn.
- Rời tab, có cuộc gọi, xoay máy giữa trò: dừng lại, quay lại có nhịp đếm, không tự trượt.
- Dữ liệu lưu hỏng hoặc từ bản mới hơn: coi như chưa chơi phần đó, không làm hỏng game.
- Bấm "diễn lại" hoặc thoát đúng lúc vừa thắng: chỉ được cộng Xu một lần.
- Vào ra 10 lần: không còn sót cảnh, engine hay bộ nghe phím.

---

### Task 1: Khung chung và phần lưu

**Files:** Create `src/games/circus/gameplay/show.ts`, `show.test.ts`, `src/games/circus/save/circusSave.ts`, `circusSave.test.ts`.

**Produces:**

```ts
export type Part = 'learn' | 'rush' | 'breath'
export type Told = 'good' | 'near' | 'miss' | 'bulb' | 'won'
export type Input = { kind: 'down' | 'up' | 'move'; /** -1 trái, 1 phải */ x: number }
/** Một trò. `ease` là 1 hoặc 1,3. */
export type Act = { begin(part: Part, ease: number, bulbs: number): void; input(i: Input): void; step(seconds: number, tell: (t: Told) => void): void }
export type Show<A extends Act = Act> = { act: A; part: Part; phase: 'play' | 'fall' | 'won'; at: number; bulbs: number; falls: number; fallsHere: number; beat: Told | 'fall' | 'hush' | null; beats: number }
export const fallTime = 2.4, longestStep = 0.05
export function createShow<A extends Act>(act: A): Show<A>
export function stepShow(s: Show, seconds: number): void
export function inputShow(s: Show, i: Input): void
export function starsOf(falls: number): 1 | 2 | 3
// circusSave.ts
export const circusStorageKey = 'badminton-arcade.circus'
export const actIds = ['juggling', 'plates', 'chairs'] as const
export type CircusSave = { stars: Partial<Record<ActId, 1 | 2 | 3>> }
export function readCircus(raw: string | null | undefined): CircusSave
export function writeCircus(save: CircusSave): string
export function finishAct(save: CircusSave, id: ActId, stars: 1 | 2 | 3): { save: CircusSave; xu: number }
```

- [ ] Test: 3 `bulb` sang `rush`; 9 `bulb` sang `breath` và báo `hush`; `won` thắp bóng 10; `miss` thì `fall` 2,4 giây rồi `begin` lại đúng đoạn, bóng đã sáng vẫn sáng; trượt 3 lần thì `begin` nhận 1,3; `input` khi đang ngã không tới trò; bước dài hơn 0,05 giây bị cắt. Lưu: chữ hỏng, mảng, sao 7, trò lạ đều bị bỏ; giữ sao cao nhất; Xu 10/15/20 rồi 5.
- [ ] Chạy, thấy hỏng; viết; chạy, đạt. Commit `feat(circus): the frame every act shares, and its save`.

Ghi chú: thiết kế nói "bóng đã sáng không tắt" và "các đoạn trước vẫn giữ". Ngã trong `rush` lúc 6 bóng thì vẫn giữ 6 bóng sáng và làm tiếp từ bóng thứ 6; `begin` nhận số bóng đang sáng.

### Task 2: Luật ba trò

**Files:** Create `gameplay/juggling.ts`, `plates.ts`, `chairs.ts`, mỗi file một test, và `robot.test.ts`.

**Tung hứng:** đồng hồ tính bằng nhịp. Nhịp `k` rơi về tay `k % 2`; bắt được thì món đó rơi lại sau `n` nhịp. Chạm đúng bên trong khoảng sớm 0,27 đến muộn 0,18 giây là bắt được. Chạm hụt khóa tay đó 0,35 giây. Hai vòng là một bóng. Làm quen 2 bóng, 0,9 giây một nhịp; dồn nhịp 3, 3, 4, 4, 5, 5 món, từ 0,62 xuống 0,5 giây; món thứ tư là giày, thứ năm là gà cao su. Nín thở: 5 món bay lên, rơi về từng món sau 1,6 giây, cách nhau 1,1 đến 0,6 giây, bên trái phải không đều.

**Hứng đĩa:** xe chạy theo ngón tay trong `x` ±2,5 m; tốc độ tối đa 5,2 m/giây khi không có đĩa, 3,4 khi có 15. Đĩa rơi có bóng trên sàn; lệch không quá 0,42 m là hứng được, quá 0,28 là "suýt". Làm quen 3 đĩa cách 3,6 giây, mỗi đĩa một bóng; dồn nhịp 12 đĩa, từ 2,5 xuống 1,7 giây, hai đĩa một bóng. Nín thở: một đĩa bay cung dài 2,3 giây sang mép đối diện.

**Xếp ghế:** ghế đung đưa `x` ±1,3 m, chu kỳ 3 giây xuống 2 giây; chạm thì rơi 0,35 giây. Lệch so với ghế dưới không quá 0,2 m là vững, không quá 0,42 là "suýt" và tháp nghiêng thêm; quá nữa hoặc tổng nghiêng quá 0,7 thì đổ. Đặt vững bớt nghiêng 40%. Một ghế một bóng. Nín thở: tháp lắc rồi đứng yên 0,45 giây, cách nhau 2,6 giây; chạm lúc đứng yên là qua.

- [ ] Test từng trò: chơi đúng thì đủ 10 bóng; sớm và muộn ngay ngoài mép thì hỏng, ngay trong mép thì được; `ease` 1,3 nới mép; bấm loạn 12 lần mỗi giây không qua nổi; mọi đĩa đều với tới được.
- [ ] `robot.test.ts`: người máy trễ 0,1 giây qua cả ba trò với không quá 2 lần trượt, trong 30 đến 90 giây.
- [ ] Commit `feat(circus): the rules of the first night`.

### Task 3: Sân khấu, người diễn, đạo cụ

**Files:** Create `src/games/circus/rendering/{kit,frame,stage,stage.hot,performer,sound,shapes,models}.ts`, `scripts/make-circus-forma.mjs`, `scripts/soft/circus.mjs`, `src/assets/circus/**`. Modify `scripts/export-forma-models.py`, `scripts/verify-forma-models.mjs`, `src/lookRules.test.ts` (danh sách model).

- [ ] Mang `kit`, `stage`, `stage.hot`, `performer`, `sound` từ hình mẫu sang, thêm `dispose()`. Bỏ phần ngoài trời khỏi sân khấu (lều ngoài phố ở Task 5). `sound` nhận `muted` của game.
- [ ] Đạo cụ có Forma: bóng, giày hề, gà cao su, đĩa, xe một bánh, ghế, móc áo. Mỗi món một nhóm bề mặt; test so số tam giác, không số lạ, có hình thay thế.
- [ ] Test `NullEngine`: dựng rồi hủy sân khấu 10 lần, số mesh, vật liệu và hình về 0.
- [ ] Commit `feat(circus): the ring, the performer and the props of the first night`.

### Task 4: Ba màn diễn, cánh gà và màn hình

**Files:** Create `rendering/acts/{juggling,plates,chairs}.ts`, `rendering/wings.ts`, `rendering/circus.ts` (`mountCircus(canvas, options): CircusView`), `ui/CircusOverlay.tsx`, `ui/circus.css`, `ui/circusOverlay.test.tsx`, `index.ts`.

- [ ] Hề: mũi đỏ, mũ quả dưa, yếm chấm bi; bóng rơi trúng đầu thì mũ bật lên. Đạp xe: áo sọc, chân đạp theo bánh. Xếp ghế: áo đuôi tôm ngắn, trèo lên ghế vừa đặt. Vẫn mặt, tóc, da, vóc của người chơi.
- [ ] Cánh gà: một giá đồ có ba bộ treo trên móc; chạm một bộ thì chọn; sao sáng phía trên bộ đã qua.
- [ ] Màn hình: nút quay lại, nút âm thanh, sao, nút san hô diễn tiếp, chữ nhỏ diễn lại, Xu lúc nhận. Bàn phím: mũi tên và phím cách. Rời tab thì dừng, quay lại có ba tiếng trống đếm.
- [ ] Test: thắng thì `onFinish` gọi đúng một lần dù bấm nhanh; Escape về cánh gà rồi mới ra phố; lỗi WebGL thì có đường ra.
- [ ] Commit `feat(circus): the first night can be performed`.

### Task 5: Lều trong thành phố

**Files:** Create `src/circusLayout.ts`, `src/circusTent.ts`, `src/circusLayout.test.ts`, `src/assets/map/rap-xiec.webp`. Modify (chỉ thêm) `src/cityPlan.ts`, `src/walkmap.ts`, `src/cityPlaces.ts`, `src/cityPlaceArt.ts`, `src/cityGround.ts`, `src/cityMap.ts`, `src/walkway.ts` hoặc nơi dựng cảnh không trùng, `src/i18n.ts`, `src/i18n.vi.ts`, `src/App.tsx`, `scripts/map-items/items.ts`.

- [ ] Test: lô 6 rời `free`, số các lô khác giữ nguyên; lều nằm gọn trong lô và không chạm ghế ở `(-75,5; 33,1)`; đứng được trước cửa và nút hiện; mọi chuyến đi trong `streetTrip.test.ts` vẫn qua.
- [ ] Lều vào hiệu ứng nhìn xuyên (`adoptThings`), dựng trong `forTheWorld`, đèn quanh mái sáng ngày và đêm.
- [ ] `App.tsx`: nút "Vào rạp", mở `CircusOverlay`, cộng Xu bằng `earnXu`, lưu, đóng thì về đúng chỗ.
- [ ] Commit `feat(circus): the tent stands on lot 6 and opens`.

### Task 6: Soi, kiểm tra, PR

- [ ] Chạy game thật ở `390 × 844`: đi tới lều, vào, diễn cả ba trò, thắng và trượt, cánh gà, ra. Ngày và đêm, hai vóc dáng. So cạnh hình mẫu.
- [ ] Thêm luật rạp xiếc vào `docs/LOOK.md` nếu có luật mới, ghi `docs/ASSETS.md`.
- [ ] `npm test`, `npm run build`, `git diff --check`, `node scripts/verify-forma-models.mjs`, gộp thử với hai nhánh kia.
- [ ] Đẩy nhánh, mở PR mới. Không gộp.
