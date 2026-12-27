# Rạp Xiếc, bước 2: Đêm 2 "Khéo tay"

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Qua cả ba trò Đêm 1 thì giá đồ thứ hai sáng lên, với ba trò: Đi dây, Quay đĩa trên que, Mũ ảo thuật.

**Architecture:** Không đổi khung `show.ts`; mỗi trò là một `Act` thuần cộng một cặp `acts/<tên>.ts` + `.hot.ts`. Khái niệm "đêm" nằm trong `circusSave.ts`; cánh gà có một giá cho mỗi đêm và máy quay trượt giữa hai giá. Điểm chạm trên màn hình được đổi ra mét của sân khấu cho những trò cần chạm đúng vật.

**Tech Stack:** TypeScript 6, Babylon.js 9, React 19, Vitest 5, Forma.

**Spec:** `docs/superpowers/specs/2026-12-26-circus-design.md`, mục "Đêm 2" và "Khung chung".

## Global Constraints

- Nhánh `feat/circus-night-1`, **chung PR 122 với Đêm 1** (chủ dự án chọn ngày 2026-12-26); tiêu đề và mô tả PR **tiếng Anh toàn bộ**, nói đủ cả hai đêm. Không gộp PR nào.
- Không sửa `src/App.tsx`, `src/court.ts`, thành phố hay file của `feat/zombie-door`. Chỉ `src/games/circus/`, `src/assets/circus/`, hai file i18n, script mô hình, hai danh sách kiểm tra và tài liệu.
- Hình đã duyệt giữ nguyên: sân khấu, đèn, khán giả, ba trò Đêm 1.
- 15 giây học (3 bóng), 30 giây dồn (tới 9), khoảng 10 giây nín thở. Trò giữ thăng bằng: 5 giây không rơi là một bóng. Trượt 3 lần một đoạn: rộng thêm 30%.
- Giá chưa mở thì đèn tắt; giá của đêm chưa làm thì không xuất hiện.
- `docs/LOOK.md`: người là khối liền vuông, vật có hình thật, không khung, không chữ trên màn. Đạo cụ mới có nguồn Forma, bản mịn trong `soft/` và hình thay thế. Mã mỗi khung hình ở `*.hot.ts`. Không dùng tên "Bình Minh". Không nháy quá 3 lần mỗi giây.
- Bàn phím: mũi tên và phím cách; riêng Quay đĩa cần chuột (đã ghi trong thiết kế).

## Review Focus

- Lưu cũ chỉ có Đêm 1 phải mở đúng Đêm 2; không mất sao, không trả Xu lần đầu hai lần.
- Vuốt loạn qua lại, giữ yên, hay không chạm gì không được qua Đi dây và Quay đĩa.
- Màn ngang và màn dọc: chạm đúng chiếc mũ hay chiếc đĩa đang thấy.
- Nhấc ngón tay giữa trò Đi dây thì cây sào về giữa, không kẹt nghiêng.
- Đổi giá trong lúc máy quay còn đang trượt, hoặc bấm bộ đồ của giá chưa mở.

### Task 1: Đêm và phần lưu

**Files:** Modify `save/circusSave.ts`, `save/circusSave.test.ts`.

**Produces:** `nights: readonly (readonly ActId[])[]` = `[['juggling','plates','chairs'],['rope','spinning','hats']]`; `actIds = nights.flat()`; `nightsOpen(save): number` (1 khi mới chơi, 2 khi đủ ba trò Đêm 1, không bao giờ quá `nights.length`); `nextNight(save): number` = giá nên đứng trước: đêm đã mở đầu tiên còn trò chưa qua, hết thì 0.

- [ ] Test: `nightsOpen` với lưu rỗng, 2/3, 3/3, đủ 6; lưu cũ đọc lại nguyên vẹn. Chạy, thấy trượt; viết; chạy, thấy qua; commit.

### Task 2: Luật Đi dây

**Files:** Create `gameplay/rope.ts`, `rope.test.ts`; modify `robot.test.ts`.

**Produces:** `createRope(seed): Rope`; `Rope = Act & { clock; part; tilt; pole; push; walked; events: Gust[]; held; zone; lost }`, `Gust = { kind: 'wind' | 'balloon'; side: -1 | 1; from; at; until }`.

`tilt' = 0.9·tilt + rung + gió + 3.2·pole`, rơi khi `|tilt| ≥ 1`. `pole` theo ngón tay, về 0 khi nhấc. Gió báo trước 0,9 giây. Mỗi 5 giây một bóng. Nín thở: vùng sáng hẹp từ 0,5 xuống 0,24 trong 4 giây ở trong vùng; ra ngoài thì thời gian tụt lại.

- [ ] Test: không chạm gì thì rơi trong 15 giây; giữ hết một bên thì rơi trong 3 giây; nhấc tay thì sào về giữa; người chơi trễ 0,1 giây qua cả trò trong 30–90 giây với 5 seed; `ease` làm rơi chậm hơn; nín thở cần đúng 4 giây trong vùng và vùng hẹp dần. Trượt, viết, qua, commit.

### Task 3: Luật Quay đĩa trên que

**Files:** Create `gameplay/spinning.ts`, `spinning.test.ts`; modify `robot.test.ts`.

**Produces:** `createSpinning(seed): Spinning`; `slots = 7`; `slotX(slot)` = `(slot-3)/3`; `Spinning = Act & { clock; part; plates: { slot; spin; life; wild }[]; stroke: number[]; saved; touched; lost }`; `wobbleAt = 0.4`.

3 đĩa khi học, 4→6 khi dồn, 7 khi nín thở. Một lần vuốt chỉ xoay một đĩa: đĩa gần giữa đường vuốt nhất, khi vuốt được 0,1. Vuốt đĩa còn quay nhanh (> 0,6) làm nó lắc mạnh 1,2 giây; chạm lại lúc đó thì văng. Học: mỗi đĩa cứu được là một bóng và không bị lắc mạnh; dồn: ba đĩa một bóng. Nín thở: cả 7 cùng lắc sau 2,2 giây, một đường liền qua cả 7 trước khi rơi (3,2 giây).

- [ ] Test: để yên thì rơi; vuốt loạn không qua nổi đoạn dồn trong 60 giây; vuốt một chiếc không đụng chiếc bên cạnh; nín thở nhấc tay giữa chừng phải vuốt lại từ đầu; người chơi trễ 0,1 giây qua cả trò. Trượt, viết, qua, commit.

### Task 4: Luật Mũ ảo thuật

**Files:** Create `gameplay/hats.ts`, `hats.test.ts`; modify `robot.test.ts`, `gameplay/show.ts` (`Input.kind` thêm `'key'`).

**Produces:** `createHats(seed): Hats`; `Hats = Act & { clock; part; stage: 'show' | 'swap' | 'choose' | 'reveal'; since; at: number[]; flower; swap: { a; b; from; until; flying } | null; aim; chosen }`; `hatX(act, hat)`, `hatNear(act, hat)` (trước hay sau khi đi vòng), `slotAt(n, slot)`.

3 mũ khi học, tới 5 khi dồn; mỗi lần đoán đúng một bóng; đổi chỗ 0,7 → 0,42 giây một lần, `ease` làm chậm lại. Nín thở: 4 mũ bay lên đổi chỗ cùng lúc 3 lượt rồi hạ xuống, chọn một lần.

- [ ] Test: hoa luôn ở dưới đúng chiếc mũ sau mọi lần đổi; chạm lúc đang đổi không tính; chạm ra ngoài hàng mũ không tính; đoán sai là trượt; phím chọn và phím cách dùng được; người chơi biết theo dõi qua cả trò không trượt. Trượt, viết, qua, commit.

### Task 5: Đạo cụ và quần áo

**Files:** Modify `rendering/props.ts`, `models.ts`, `propSizes.ts`, `acts/view.ts`, `scripts/verify-forma-models.mjs`, `src/lookRules.test.ts`; create `src/assets/circus/{pole,balloon,stick,spinner,tophat,flower,scarf}` (forma, json, glb, soft).

- [ ] `props.test.ts` trượt vì thiếu file; viết hình; chạy `make-circus-forma.mjs`, `soft/circus.mjs`, `verify-forma-models.mjs`; qua; xem gần từng món; commit.

### Task 6: Ba trò trên sân khấu

**Files:** Create `rendering/acts/{rope,spinning,hats}.ts` + `.hot.ts`; modify `circus.ts`, `stage.ts` (`metresAt(x)`), `sound.ts`, `ui/CircusOverlay.tsx`, i18n hai thứ tiếng.

**Produces:** `ActView.half?: number`: số mét ứng với `x = 1` của luật; có nó thì `circus.ts` đổi điểm chạm sang mét trước khi đưa cho luật.

- [ ] Test: chạm giữa chiếc mũ thấy trên màn dọc và ngang đều chọn đúng chiếc đó; `lift` gửi `'up'`; cả 6 trò mở được và dọn sạch. Trượt, viết, qua; xem từng trò lúc học, dồn, nín thở, trượt, thắng; commit từng trò.

### Task 7: Giá đồ thứ hai

**Files:** Modify `rendering/wings.ts`, `wings.hot.ts`, `stage.ts/.hot.ts`, `circus.ts` (`turn(way)`, `Seen.night/open`), `ui/CircusOverlay.tsx`, `circus.css`, i18n.

- [ ] Test: lưu rỗng thì giá 2 tối và nút của nó bị khóa; đủ Đêm 1 thì vào là đứng trước giá 2; qua trò cuối của Đêm 1 rồi về cánh gà thì tự trượt sang giá 2; mũi tên đổi giá; chọn bộ đồ của giá khóa không làm gì. Trượt, viết, qua; xem hình; commit.

### Task 8: Chơi thật, tài liệu, kiểm tra, cập nhật PR 122

- [ ] Chơi cả ba trò từ phố tới lúc nhận thưởng: dọc, ngang, rộng; có một lần trượt; ngày và đêm. So với hình đã duyệt.
- [ ] `docs/LOOK.md`, `docs/ASSETS.md`; `npm test`, `npm run build`, `git diff --check`, `node scripts/verify-forma-models.mjs`; thử gộp với `origin/feat/zombie-door`.
- [ ] Tự duyệt toàn nhánh; đẩy lên PR 122; viết lại tiêu đề và mô tả tiếng Anh cho cả hai đêm; cập nhật memory.
