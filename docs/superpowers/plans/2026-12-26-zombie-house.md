# Ngôi nhà giữ cổng: kế hoạch làm

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người chơi đi cầu riêng tới cổng đá, bước qua sang thế giới bên kia với góc nhìn như cũ, đặt bạn bè quanh nhà, rung chuông và giữ cổng ở level 1–3.

**Architecture:** Thế giới bên kia nằm ngay trong cảnh sảnh, ở `x = 400`, dựng dần như đảo safari. Ở bên nào thì chỉ vẽ bên đó. Luật (đường đi, trận) là file thuần có test; cảnh 3D chỉ đọc trạng thái trận; React chỉ nhận một bản tóm tắt khi có gì đổi.

**Tech Stack:** TypeScript 6, Babylon.js 9 (`@babylonjs/core/...`), React 19, Vite 8, Vitest 5, Forma 0.4.2. Không thêm thư viện.

**Spec:** [thiết kế đã duyệt](../specs/2026-12-26-zombie-house-design.md) và bản mẫu đã duyệt `2026-12-26-zombie-house-prototype.html`. Nguồn hình và nhịp của bản mẫu: `docs/superpowers/specs/2026-12-26-zombie-house-sample/` (`kit.ts` là hình từng vật, `main.ts` là bố cục và chuyển động). Chép đúng hình và vị trí từ đó.

## Global Constraints

- Làm trong worktree `.claude/worktrees/zombie-door`, nhánh `feat/zombie-house` (cắt từ `feat/zombie-door`, tức PR 118). Không đụng thư mục chính, không đụng file Goku, không push hay mở PR khi chủ dự án chưa bảo.
- Đọc `AGENTS.md`, `docs/LOOK.md`, `docs/HOT-PATH.md` trước. Code chạy mỗi khung hình nằm trong `*.hot.ts`, không cấp phát.
- Góc nhìn, cần điều khiển, tốc độ đi và HUD thành phố giữ nguyên. Không có góc nhìn từ trên xuống.
- Zombie chỉ đến khi người chơi rung chuông. Bạn bè tự đánh, người chơi không điều khiển.
- Đặt bạn ở đâu cũng được trong vùng đứng, cách nhau 1,2 m, tối đa 12. Không hàng, không ô.
- Người là khối liền, mọi vật khác tròn trịa thật; model mới có nguồn Forma và bản `soft/`. Không gọi `CreateBox`; không tăng số trong `src/look.test.ts`.
- Màn hình: không khung viền, một nút san hô, nút chạm từ 44 px, ít chữ. Chữ nằm trong `src/i18n.ts` và `src/i18n.vi.ts`. Không dùng tên "Bình Minh" cho thứ mới.
- Thú không bao giờ bị thương; zombie tan ra, không máu.
- Chạy test bằng `npm test`; chạy riêng một file thì chạy `node scripts/export-goku.mjs` một lần trước. Không commit `src/assets/goku/goku.glb`, cũng không commit file HTML bản mẫu 13,6 MB.
- Mọi số là điểm bắt đầu để chơi thử; đổi số thì đổi cả test.
- Commit từng task, có dòng `Co-Authored-By` theo quy định của phiên.

## Review Focus

1. Bấm "đi tới" một nơi trong thành phố khi đang ở bên kia, kể cả giữa đợt: về được, không kẹt, không đi xuyên nước (Task 3).
2. Chuyển sang app khác giữa đợt rồi quay lại: không có zombie nào nhảy cóc tới cổng (Task 4).
3. Zombie, bạn và người chơi cùng chen ở cửa nhà: không ai đứng yên mãi, đợt nào cũng kết thúc (Task 4).
4. Bản lưu cũ của PR 118, bản lưu hỏng, bạn đã đặt nhưng không còn tim: vẫn mở được, bỏ phần hỏng (Task 7).
5. Đang bưng bạn thì ngã, bước qua cổng, hoặc mở menu: bạn trở về giỏ, ánh sáng được hoàn đủ (Task 4 và 6).

## Những điều bản thiết kế chưa nói, tôi chọn

- **Bỏ về giữa đợt:** bước qua cổng lúc nào cũng được. Đợt đó dừng, zombie biến mất, lần sau rung lại đúng đợt đó. Không tính là thua.
- **Level 1 cho mượn ba bạn** (Chuối, Dưa hấu, Ớt, mỗi bạn 1 tim), vì trước khi thắng level 1 chưa thu phục được ai. Sau đó, ai chưa có bạn nào biết đánh thì vẫn được mượn Dưa hấu.
- **Nhà nhớ chỗ đã đặt:** bạn bè đứng nguyên chỗ cũ sang level sau và lần ghé sau.
- **Radar ở góc** vẫn ở chỗ cũ; sang bên kia thì vẽ nhà, rào và phố bên đó.

## File Structure

| File | Việc |
|---|---|
| `src/gateLayout.ts` | Cầu, sàn, cổng, kệ, chậu; thay `src/doorPierLayout.ts` |
| `src/gateShapes.ts`, `src/farGate.ts` | Hình cổng và vật trên sàn; dựng cổng ở cả hai bên; thay `src/cityDoor.ts`, `src/doorPier.ts` |
| `src/otherSide.ts` | Luật đi lại bên kia: vùng, vật cản, nhà, đường zombie, bước qua cổng |
| `src/otherShapes.ts` | Hình nhà, rào, đồ đạc, phố, cây khô, chuông |
| `src/games/zombie-door/rendering/otherStage.ts`, `otherStage.hot.ts` | Dựng thế giới bên kia, vẽ zombie, bạn, hiệu ứng |
| `src/games/zombie-door/gameplay/guard.ts`, `guard.hot.ts` | Luật trận giữ nhà; thay `battle.ts`, `battle.hot.ts` |
| `src/games/zombie-door/gameplay/levels.ts` | Đợt, ánh sáng, bạn cho mượn |
| `src/games/zombie-door/ui/GuardHud.tsx`, `LevelTable.tsx`, `guardHud.css` | HUD, khay bạn, bàn bản đồ, kết quả; thay `DoorOverlay.tsx`, `doorOverlay.css` |
| `src/games/zombie-door/save/doorSave.ts` | Thêm chỗ đã đặt |

Sửa: `src/walkmap.ts`, `src/city.ts`, `src/walkway.ts`, `src/folkStage.ts`, `src/lobby.ts`, `src/court.ts`, `src/App.tsx`, `src/GtaRadar.tsx`, `src/shellUi.ts`, `src/cityGround.ts`, `src/cityPlaces.ts`, `src/cityPlaceArt.ts`, `src/doorShapes.ts`, `src/doorModels.ts`, `src/athlete.ts`, `src/friendCopy.*.ts`, `src/i18n*.ts`, `scripts/map-items/*`, `scripts/verify-forma-models.mjs`, `src/lookRules.test.ts`, `AGENTS.md`, `docs/LOOK.md`.

---

### Task 1: Cầu riêng, chỗ đứng của cổng và bản đồ

**Files:** Create `src/gateLayout.ts`, `src/gateLayout.test.ts`. Delete `src/doorPierLayout.ts`. Modify `src/walkmap.ts`, `src/city.ts`, `src/cityDoor.ts`, `src/doorPier.ts`, `src/cityGround.ts`, `src/cityPlaces.ts`, `src/cityPlaceArt.ts`, `src/lobby.ts`, `src/App.tsx`, `src/folkStage.ts`, `src/i18n.ts`, `src/i18n.vi.ts`, `scripts/map-items/{items,grounds}.ts`, `src/assets/map/gate.webp`; các test đang nhắc `cityDoor`, `onDoorPier`.

**Interfaces — Produces:**
```ts
export const farGate: Point            // { x: -47, z: -31.5 }, quay mặt về +z
export const gateBridge: Rect          // x -48.65..-45.35, z -27..-9.2
export const gateDeck: Rect            // x -53.8..-40.2, z -36.4..-26
export const gateArea: Rect            // bao cả hai
export const gateMouth: Point          // { x: -47, z: -8 }, gateEntry { x: -47, z: -27.5 }, gateArrival { x: -47, z: -28.8 }
export const gateShelf: Point; export const gatePots: readonly Point[]  // 6 chậu
export const gateSolids: readonly Rect[]
export const onGatePier: (at: Point) => boolean; export const outOnGatePier: (at: Point) => boolean  // z < -10
export type GateSpot = 'gate' | 'shelf'; export function nearbyGate(at: Point): GateSpot | null
```
`PlaceId` thêm `'gate'`; `placePoint('gate') === gateArrival`.

- [ ] **Step 1: Viết test trong `src/gateLayout.test.ts`**
  - `the bridge runs beside the fishing bridge`: `gateBridge` và `wharfBridge` cùng hướng z, tâm cách nhau từ 20 đến 28 m, `gateArea` không giao `wharfArea`.
  - `nothing else stands on it`: không vật nào của `citySolids` ngoài `gateSolids` giao `gateBridge` hay `gateDeck` (ghế băng ở `x1 = -48.5` là ngoại lệ có thật: nó nằm trên bờ, `z > -9.2`).
  - `the way there stays dry`: `route(startOutside, gateArrival, true)` tới nơi (< 0,3 m) và mọi điểm cách nhau 0,2 m trên đường đều giữ nguyên qua `constrain`; chiều về cũng vậy; từ `fishingSpot` sang `gateArrival` cũng vậy.
  - `the old side bridge is gone`: `constrain({ x: -32.9, z: 18 }, true)` không trả về điểm đó.
  - `one can stand before the gate, the shelf and each pot`.
- [ ] **Step 2: Chạy** `npx vitest run src/gateLayout.test.ts`. Expected: FAIL, thiếu module.
- [ ] **Step 3: Viết `src/gateLayout.ts`** với số ở trên; vật cản của cổng theo `raiseGate` trong `main.ts` (hai trụ ±2,6 nửa rộng 0,8; tường gãy ±3,3..6,2; hai cánh ±2,25). Tới hết task này cửa cũ, kệ và chậu (`cityDoor.ts`, `doorPier.ts`) chỉ đổi sang vị trí mới lấy từ `gateLayout.ts`, nên mỗi commit vẫn build được; nút ở cửa vẫn mở trận cũ. Trong `walkmap.ts` thay mọi chỗ của cầu cũ, kể cả nhánh trong `cityRoute`: vào ra bến bằng `gateMouth`/`gateEntry`, giống cầu câu cá.
- [ ] **Step 4: Bản đồ.** `place('gate', -47, -31.5, [344, 530])`; làn `['gate', 436]`; kéo dài phố dưới thành `[344, 436, 688, 436]`. `cityGround` vẽ hai sàn mới. Màu `gate: '#4d5a63'`. Tên: `The Other Gate` / `Cổng Bên Kia`. `src/streetTrip.test.ts` đã đi thử mọi cặp nơi: nó phải xanh mà không sửa ngưỡng.
- [ ] **Step 5: Hình trên bản đồ.** Thêm `gate()` vào `items.ts` và nền sàn gỗ vào `grounds.ts` theo hình cổng trong `kit.ts`, chụp theo `scripts/map-items/README.md` ra `src/assets/map/gate.webp`.
- [ ] **Step 6: Chạy** `npx vitest run src/gateLayout.test.ts src/walkmap.test.ts src/streetTrip.test.ts src/cityPlaces.test.ts src/robotWalk.test.ts src/folkStage.test.ts`. Expected: PASS. Phim zombie tràn vào vẫn bắt đầu ở cổng mới.
- [ ] **Step 7: Commit** `feat(gate): give the gate its own bridge beside the fishing pier and put it on the map`, kèm thiết kế, kế hoạch và nguồn bản mẫu (không kèm HTML).

### Task 2: Cổng đá và sàn gỗ trong thành phố

**Files:** Create `src/gateShapes.ts`, `src/farGate.ts`, `src/farGate.test.ts`, `src/assets/door/ui/through-city.webp`, `through-other.webp`. Delete `src/cityDoor.ts`, `src/cityDoor.test.ts`, `src/doorPier.ts`. Modify `src/doorShapes.ts`, `src/doorModels.ts`, `src/city.ts`, `src/walkway.ts`, `src/lookRules.test.ts`, `src/look.test.ts`, `scripts/make-door-forma.mjs`, `scripts/soft/door.mjs`, `scripts/verify-forma-models.mjs`.

**Interfaces — Consumes:** `farGate`, `gateBridge`, `gateDeck`, `gateShelf`, `gatePots` (Task 1).
**Produces:**
```ts
export const gateScale = 1.28; export const archHalf: number   // 1.55 * 1.28
export function gatePieces(): Piece[]; export function gateLamp(hex: string): Piece[]; export function archView(): Shape
export function makeGate(scene, geometry, at: Point & { yaw: number }, view: 'city' | 'other'):
  { setLit(on: boolean): void; setLamps(lit: 0 | 1 | 2 | 3): void; face(cameraZ: number): void; meshes: Mesh[] }
export function makeGateDeck(scene, geometry): { setPots(ids: readonly ParkPlantId[]): void; setLit(on: boolean): void }
```
`doorShapes` đổi `door` thành `gate` (nhóm `stone`, `leaves`) và thêm `bell`. `sling` còn tới Task 7.

- [ ] **Step 1: Viết test `src/farGate.test.ts`** (NullEngine):
  - `the gate towers over a person`: cao từ 6,8 đến 7,4 m, lọt lòng rộng ít nhất 3,8 m.
  - `it looks old, not like a toy`: không mảnh nào của `gatePieces()` có màu san hô (`#ff6b4a`, `#ff8a66`), độ bão hoà HSL của đá và sắt dưới 0,2.
  - `the picture in the arch is seen from the front only`: `face(at.z + 5)` bật, `face(at.z - 5)` tắt.
  - `whoever stands at the gate stays in sight`: chuyển hai test nhìn xuyên của `cityDoor.test.ts` sang cổng mới.
- [ ] **Step 2: Chạy** `npx vitest run src/farGate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Chép hình** từ `kit.ts`: `gate`, `gateLights`, `archView`, `deck`, `ropeRail`, `oldLamp`, `shelf`. Dây leo và đèn lồng thuộc cổng. Mọi vật gọi `adoptThings` với hộp riêng cho cổng, từng đèn, kệ và từng chậu.
- [ ] **Step 4: Model.** `node scripts/make-door-forma.mjs gate bell`, `node scripts/soft/door.mjs gate bell`, `node scripts/verify-forma-models.mjs`. Expected: hợp lệ; `gate` dưới 14 000 tam giác, `bell` dưới 3 000. Cập nhật danh sách trong `lookRules.test.ts` và ngưỡng trong `doorModels.test.ts`.
- [ ] **Step 5: Tranh trong vòm** là ảnh tĩnh 512 × 736 chụp từ game đang chạy (lấy vị trí máy ảnh của `takePictures` trong `main.ts`). Lần này chụp `through-city`; `through-other` chụp lại sau Task 3. Ban đêm tranh `city` tối đi theo `nightLevel` bằng `emissiveColor`.
- [ ] **Step 6: Chạy** `npx vitest run src/farGate.test.ts src/doorModels.test.ts src/look.test.ts src/lookRules.test.ts src/cityExpansion.test.ts`. Expected: PASS. Mở game, đứng ở bờ, giữa cầu và trước cổng, ngày và đêm, 390 × 844, so cạnh bản mẫu.
- [ ] **Step 7: Commit** `feat(gate): raise the old stone gate at the end of its bridge`.

### Task 3: Thế giới bên kia: đất, nhà, đi lại, ánh sáng

**Files:** Create `src/otherSide.ts`, `src/otherSide.test.ts`, `src/otherShapes.ts`, `src/games/zombie-door/rendering/otherStage.ts`, `otherStage.test.ts`. Modify `src/walkmap.ts`, `src/walkCamera.hot.ts`, `src/lobby.ts`, `src/GtaRadar.tsx`.

**Interfaces — Produces (`src/otherSide.ts`, thuần):**
```ts
export const otherX = 400; export const onOtherSide = (x: number) => x > 300
export const house: { outer: Rect; rooms: readonly Rect[]; doorways: readonly Rect[]; ceiling: 3.2 }  // x 393.6..406.4, z -19..-9
export const otherGate: Point   // { x: 400, z: 0 }, quay mặt về -z
export const bellAt: Point      // { x: 401.75, z: -21.5 }; bedSide { x: 396.6, z: -11 }; levelTable { x: 396.4, z: -15.4 }; houseShelf { x: 405, z: -16.4 }
export const standGround: Rect  // x 379..421, z -36..-1.6
export const otherSolids: readonly Rect[]
export const ways: readonly (readonly Point[])[]     // ba đường, từ phố tới cổng
export function otherStep(from: Point, x: number, z: number): Point
export function otherRoute(from: Point, to: Point): Point[]
export function insideHouse(x: number, z: number): boolean
export function crossing(from: Point, to: Point): { side: 'other' | 'city'; x: number; z: number } | null
```
`walkStep`, `constrain`, `route`, `walkSurfaceY`, `inRoofedRoom`, `cameraCeiling` hỏi `onOtherSide` trước, như đang hỏi `onSafari`. **Không** thêm vùng này vào `regions.open`: robot dò đường coi vùng rời là lỗi.

**Produces (`otherStage.ts`):** `raiseOtherStage(scene, geometry, pause): Promise<OtherStage | null>`, với `OtherStage = { setEnabled(on: boolean): void; warm(): Promise<void>; step(dt: number, eye: Vector3, x: number, z: number): boolean }`; Task 5 thêm phần trận.

- [ ] **Step 1: Viết test `src/otherSide.test.ts`**
  - `stepping through the gate swaps worlds and keeps the way`: `crossing({-47,-31.4},{-47,-31.6})` cho `side: 'other'`, `x = 400`, `z` từ −0,9 đến −0,6; đi ngược cho `side: 'city'`, `z > farGate.z`; đi ngang ngoài lọt lòng cho `null`; bước qua rồi đứng yên không bị đưa về lại.
  - `the whole house can be walked`: lưới 0,5 m trong hai phòng, trừ đồ đạc, đi được từ cửa trước tới cửa sau qua `otherRoute`.
  - `walls hold`: 200 bước `otherStep` thẳng vào mỗi mặt của bốn tường không lọt qua.
  - `every way in reaches the gate`: mỗi đường trong `ways` cách mọi `otherSolids` ít nhất 0,3 m, kết thúc cách `otherGate` dưới 0,4 m; một đường qua cửa trước và cửa sau của nhà, hai đường vòng hai bên hông.
  - `the camera has a ceiling only indoors`: `inRoofedRoom` đúng trong phòng, sai ở hiên và sân.
- [ ] **Step 2: Chạy** `npx vitest run src/otherSide.test.ts`. Expected: FAIL.
- [ ] **Step 3: Viết `src/otherSide.ts`.** Lấy tường, cửa, rào, đồ đạc và `ways` từ `main.ts` (`lineX`, `stand`, `furnish`, `fence`). Đường đi dùng `avoidSolids` đang có trong `walkmap.ts` (xuất ra, thêm tham số danh sách vật cản).
- [ ] **Step 4: Chép hình** nhà, hiên, đồ đạc, rào, đèn, cây khô, phố và bầu trời sang `otherShapes.ts` và `otherStage.ts`, dựng trong `forTheWorld`, cắt ô bằng `cutIntoCells`, chia nhỏ bằng `yield` như `safariStage.ts`. Nhà vào hiệu ứng nhìn xuyên thành **một** vật, trừ sàn: đứng trước nhà nhìn ra phố thì cả nhà mờ cùng lúc.
- [ ] **Step 5: Nối vào `lobby.ts`.**
  - Bắt đầu dựng khi `z < -2` và `x` trong −62..−30, hoặc khi chuyến đi nhắm tới `gateArrival`. Chưa dựng xong mà đã tới cổng thì cổng chưa cho qua; dựng xong mới mở.
  - Sau mỗi bước đi gọi `crossing`. Khi đổi bên: dời người và camera cùng một khoảng, giữ hướng, `snap = true`, xoá đường đang đi.
  - Bên kia: `camera.maxZ = 160` để thành phố ở cách 350 m rơi hết khỏi khung hình, ẩn trời thành phố bằng `followSky(..., true)`, sương `#476f70` độ dày 0,021, ánh sáng theo `looks.other` của bản mẫu. Về lại thì trả đúng giá trị cũ, kể cả ban đêm. Trong thành phố: `setEnabled(false)`.
  - Nút ở cổng không mở trận cũ nữa; trận cũ nằm im tới Task 7.
  - `travelTo` khi đang ở bên kia: đưa người về `gateArrival` rồi đi tiếp như thường.
- [ ] **Step 6: Radar.** `GtaRadar` nhận `ground` theo bên đang đứng: nhà, rào, phố, cổng từ `otherSide.ts`.
- [ ] **Step 7: Viết test `otherStage.test.ts`**: `nothing of it is drawn in the city` (mọi mesh tắt khi `setEnabled(false)`), `the sky and the fog come back` (vào rồi ra, `fogDensity`, `fogColor`, `camera.maxZ` như trước), `a trip picked over there starts at the gate`.
- [ ] **Step 8: Chạy** `npx vitest run src/otherSide.test.ts src/games/zombie-door src/walkmap.test.ts src/robotWalk.test.ts src/seeThrough.test.ts`. Expected: PASS. Mở game, đi qua lại hai lần bằng cần và WASD, vào hết nhà, chụp cạnh bản mẫu: cổng, sân sau, trong nhà, trước nhà, phố.
- [ ] **Step 9: Chụp `through-other.webp`, commit** `feat(gate): walk through the gate to a house in the other world`.

### Task 4: Luật giữ nhà

**Files:** Create `src/games/zombie-door/gameplay/guard.ts`, `guard.hot.ts`, `guard.test.ts`. Modify `levels.ts`, `levels.test.ts`.

**Interfaces — Consumes:** `ways`, `standGround`, `otherSolids`, `insideHouse`, `bedSide` (Task 3); `heartsOf`, `plantFriend` (`src/friends.ts`).
**Produces:**
```ts
export type Level = { id: number; light: number; gap: number; waves: readonly { size: number; tough: number }[] }
export type Mate = { id: ParkPlantId; hearts: 1 | 2 | 3; lent: boolean }
export type Kept = { id: ParkPlantId; x: number; z: number; yaw: number }
export type Phase = 'calm' | 'wave' | 'won' | 'lost'
export function matesFor(save: FriendsSave, level: number): Mate[]        // levels.ts
export const prices: Record<ParkPlantId, number>                         // levels.ts
export function createGuard(level: Level, mates: readonly Mate[], seed?: number, kept?: readonly Kept[]): Guard
export function ring(g: Guard): boolean                                  // chỉ khi 'calm'
export function canStand(g: Guard, x: number, z: number): boolean
export function pick(g: Guard, id: ParkPlantId): boolean                 // bưng lên; chưa tốn ánh sáng
export function putDown(g: Guard, x: number, z: number, yaw: number): boolean   // đặt bạn đang bưng, trừ ánh sáng
export function lift(g: Guard, index: number): boolean                   // chỉ khi 'calm', hoàn đủ rồi bưng lên
export function drop(g: Guard): void                                     // thôi bưng
export function swing(g: Guard): boolean
export function callOff(g: Guard): void                                  // về 'calm', cùng đợt đó
export function stars(g: Guard): 0 | 1 | 2 | 3
export function keep(g: Guard): Kept[]
export function stepGuard(g: Guard, dt: number): void                    // guard.hot.ts
```
`Guard` có `level, mates, carrying, phase, wave, light, lamps, foes[14], posts[12], shots, fires, drops, me { x, z, yaw, power, down, swing }`, và `news`, một số nguyên gồm các cờ (`rung, hit, bite, knocked, woke, lamp, drop, waveDone`) mà bên đọc tự xoá. Mọi mảng tạo sẵn.

**Số**

| Thứ | Giá trị |
|---|---|
| Zombie `thuong` / `toc` | 3 / 6 máu; 1,3 / 1,0 m/s; cắn mỗi 1,5 s khi gần dưới 0,95 m |
| Level 1 | ánh sáng 150, cách nhau 2,4 s, đợt 4, 6, 8 |
| Level 2 | ánh sáng 150, 2,0 s, đợt 6, 8, 10 |
| Level 3 | ánh sáng 200, 1,7 s, đợt 8 (2 `toc`), 10 (3), 12 (4) |
| Giá | như bản mẫu: Chuối 25, Sen 25, Dưa hấu 50, Chôm chôm 50, Ớt 75, Sầu riêng 75 |
| Giọt sáng | cứ hai zombie tan thì rơi một giọt 25, nhặt khi gần 1,2 m |
| Vung vợt | nghỉ 0,42 s, trúng ở 0,14 s, xa 1,6 m, nửa vòng trước mặt, 1 máu, đẩy 1,1 m |
| Người chơi | 3 sức; trúng xong 1 s không trúng nữa; hết sức thì ngã 4 s rồi dậy ở `bedSide`; trong nhà hồi 1 sức mỗi 2,5 s |
| Bạn | trúng 3 đòn thì ngủ tới hết đợt |

**Skill của sáu cây (tim 1 / 2 / 3), giữ đúng ý nghĩa đã duyệt**

| Bạn | Nhịp | Tác dụng |
|---|---|---|
| Dưa hấu | 2,4 s | ném trong 8 m, vỡ 3 / 5 / 7 miếng văng 2,5 m, mỗi miếng trúng một con |
| Ớt | 6 s | đường lửa dài 8 m, rộng 1,2 m, cháy 3 / 4 / 5 s, 1 máu mỗi giây |
| Sầu riêng | 5 s | mọi con trong 2 / 3 / 4 m đứng bịt mũi 2 s |
| Chuối | 2,6 s | bay thẳng 8 m rồi về, mỗi lượt trúng 1 / 2 / 3 con |
| Chôm chôm | 4 s | dính 3 / 4 / 5 con đứng trong 2,5 m trong 5 s, đánh một con đau cả nhóm |
| Sen | 9 s | nhả 1 / 2 / 3 giọt sáng trong lúc có đợt |

Bạn chọn con gần cổng nhất trong tầm.

- [ ] **Step 1: Viết test `guard.test.ts`**
  - `nobody comes before the bell`: 120 s ở `'calm'`, không zombie nào; `ring` rồi 5 s có ít nhất một; `ring` lần hai trả `false`.
  - `the next wave waits for the bell again`.
  - `friends stand anywhere, apart`: trong phòng, ở hiên, sát ngoài rào đều đặt được; cách 1,1 m không, 1,25 m được; trong tường không; bạn thứ 13 không; cùng một bạn lần hai không.
  - `lifting gives all the light back`; `nobody is lifted during a wave`.
  - Mỗi skill một test, kiểm đủ ba mức tim đúng bảng trên.
  - `the racket hits half a ring in front`: con trước mặt 1,5 m mất 1 máu, con sau lưng không, con 1,7 m không.
  - `three bites put the player to bed`: `down > 0` trong 4 s, sau đó `me` ở `bedSide` với 3 sức, đèn không đổi.
  - `a bitten friend sleeps and wakes with the next calm`.
  - `each zombie through the gate puts out one lamp`; ba con thì `'lost'`; còn 3, 2, 1 đèn được 3, 2, 1 sao.
  - `falling or leaving puts the carried friend back`: đang bưng mà ngã, `callOff` hay `drop` thì `carrying` là `null` và ánh sáng bằng lúc chưa bưng.
  - `leaving calls the wave off`: `callOff` xoá zombie, giữ bạn, đèn trở về như lúc rung, cùng số đợt.
  - `a long pause moves nothing far`: `stepGuard(g, 60)` đi như 0,1 s.
  - `every wave ends`: 20 hạt giống × 3 level, bạn đặt kín cửa trước và cửa sau, người chơi đứng ở cửa: mỗi đợt xong trong 180 s.
  - `level 1 can be held with the lent friends`: ba bạn mượn, người chơi máy đi 4,1 m/s tới con gần cổng nhất và vung vợt: thắng còn ít nhất 2 đèn ở cả 10 hạt giống. `it is lost when nobody does anything`: không bạn, người đứng trong phòng: thua.
  - `kept friends come back while the light lasts`: chỗ hỏng, chỗ trong tường và bạn không còn trong `mates` bị bỏ.
- [ ] **Step 2: Chạy** `npx vitest run src/games/zombie-door/gameplay/guard.test.ts`. Expected: FAIL.
- [ ] **Step 3: Viết `guard.ts` và `guard.hot.ts`.** Zombie đi theo điểm mốc, tách nhau 0,7 m, bị đẩy thì trượt theo `otherSolids` rồi quay lại mốc gần nhất; đuổi người hay bạn khi gần 1,25 m. Dùng bộ ngẫu nhiên có hạt giống của `createBattle`.
- [ ] **Step 4: Chạy** `npx vitest run src/games/zombie-door/gameplay src/hot.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(gate): rules for guarding the house, wave by wave`.

### Task 5: Zombie, bạn bè và vung vợt trong cảnh

**Files:** Create `src/games/zombie-door/rendering/otherStage.hot.ts`. Modify `otherStage.ts`, `otherStage.test.ts`, `src/athlete.ts`, `src/character.test.ts`, `src/lobby.ts`.

**Interfaces — Consumes:** `Guard` (Task 4), `loadDoorModels` (`src/doorModels.ts`).
**Produces:** `OtherStage` thêm `show(g: Guard | null): void` (vẽ cả bạn đang bưng, 1,1 m trước mặt) và `setHeld(levels: number): void` (số level đã giữ được: cứ mỗi level sáng thêm hai đèn phố và vài ô cửa sổ); `lobby.startLevel(level: number, kept: readonly Kept[]): void` tạo trận; `athlete.swing(progress: number)`: vung tay phải từ 0 tới 1, cây vợt trên lưng chuyển sang tay khi ở bên kia.

- [ ] **Step 1: Viết test**
  - `a fight never makes new meshes`: chạy trọn một đợt level 3, số mesh trong cảnh trước và sau bằng nhau.
  - `zombies stand where the rules say`: sau 10 s, mỗi thân cách `foe.x, foe.z` dưới 0,01 m; zombie tắt thì thân tắt.
  - `a carried friend is shown faint, with a ring for its reach`: vòng xanh khi `ok`, đỏ khi không.
  - `streets light up with each level held`: `setHeld(2)` có nhiều đèn sáng hơn `setHeld(0)`, `setHeld(0)` trả về như cũ.
  - `a missing model still shows a shape`.
  - `the racket arm swings and never stretches` (`src/character.test.ts`): `scaling.y` của tay là 1 suốt `swing(0..1)`, tay về chỗ cũ sau đó.
- [ ] **Step 2: Chạy** `npx vitest run src/games/zombie-door/rendering src/character.test.ts`. Expected: FAIL.
- [ ] **Step 3: Viết phần vẽ.** Dáng đi, cắn, tan ra, lửa, miếng dưa, chuối bay về, mùi, dây dính, giọt sáng và ngủ theo `stepZombies`, `stepFriends`, `scatter` của `main.ts`. Tạo sẵn 14 zombie, 12 bạn, 160 hạt. Đèn cổng phía bên kia tắt dần theo `lamps`.
- [ ] **Step 4: Nối vào vòng khung hình của `lobby.ts`:** mỗi khung ghi vị trí và hướng người chơi vào `guard.me`, gọi `stepGuard`, rồi `stage.step`. Bước qua cổng về thành phố thì gọi `callOff`. Chưa ai gọi `startLevel` thì trận là level 1. Khi `me.down`: khoá đi lại, nằm xuống, dậy ở giường. Rung chuông thì góc nhìn quay ra phố 1,6 s; chạm cần là dừng quay ngay.
- [ ] **Step 5: Chạy** `npx vitest run src/games/zombie-door src/character.test.ts src/games/badminton/gameplay/stroke.test.ts src/hot.test.ts`. Expected: PASS. Xem gần trong game: từng bạn đánh, zombie cắn, vung vợt trúng, ngã và dậy.
- [ ] **Step 6: Commit** `feat(gate): zombies, friends that fight by themselves, and a racket swing`.

### Task 6: HUD, khay bạn và các nút

**Files:** Create `src/games/zombie-door/ui/GuardHud.tsx`, `LevelTable.tsx`, `guardHud.css`, `guardHud.test.tsx`. Modify `src/lobby.ts`, `src/court.ts`, `src/App.tsx`, `src/shellUi.ts`, `src/i18n.ts`, `src/i18n.vi.ts`, `src/i18n.test.ts`.

**Interfaces — Produces:**
```ts
export type GuardAct = 'ring' | 'put' | 'lift' | 'swing' | 'table' | 'book'
export type GuardView = { act: GuardAct | null; level: number; wave: number; waves: number; phase: Phase; lamps: number; light: number; power: number
  carrying: ParkPlantId | null; placed: readonly ParkPlantId[]; mates: readonly Mate[] }
// GameController thêm:
onGuard?: (view: GuardView | null) => void          // null khi ở thành phố; chỉ gọi khi có gì đổi
guardDo(act: GuardAct): void; guardPick(id: ParkPlantId): void; guardDrop(): void
startLevel(level: number, kept: readonly Kept[]): void; onKept?: (kept: Kept[]) => void   // mỗi khi đặt hoặc nhấc
```
Thứ tự nút: đang bưng → `put`; yên tĩnh và gần chuông 2,3 m → `ring`; gần bàn → `table`; gần kệ → `book`; yên tĩnh và gần bạn 1,5 m → `lift`; còn lại → `swing`. Phím `E` và dấu cách làm việc của nút.

- [ ] **Step 1: Viết test `guardHud.test.tsx`**
  - `one coral button, and it says what it does`: mỗi `act` một `aria-label`, đúng một nút `data-main`.
  - `the tray shows every friend one has, with its price`: bạn đã đặt và bạn quá giá bị tắt; chọn một bạn thì khay đóng.
  - `the cross puts the friend back`: gọi `guardDrop`.
  - `the table lists levels and their stars`: level chưa mở không bấm được.
  - `nothing of the city's action pill shows over there`.
  - Test CSS: không `border` có màu trong `guardHud.css`, mọi nút từ 44 px.
- [ ] **Step 2: Chạy** `npx vitest run src/games/zombie-door/ui`. Expected: FAIL.
- [ ] **Step 3: Viết HUD.** Đèn cổng, chấm đợt và ánh sáng thành một hàng giữa trên cùng, dưới radar và ví, không che chúng; nút san hô dùng đúng chỗ của `.safari-acts button[data-main]`; nút bạn tròn 60 px ngay trên. Khay và bàn dùng `Sheet`. Icon vẽ lại từ `art` trong `main.ts`. Radar, ví, menu, nhạc giữ nguyên.
- [ ] **Step 4: Nối `App.tsx`.** Mở menu hay khay trong đợt thì trận dừng (`paused` theo `chrome.overlay !== null`). Đang bưng mà mở menu thì gọi `guardDrop`. Tiếng: chuông dùng `'bell'` của `src/audio.ts`, trúng và cắn dùng tiếng đang có.
- [ ] **Step 5: Chữ** (en / vi): Ring the bell / Rung chuông, Swing / Vung vợt, Put down / Đặt xuống, Pick up / Nhấc lên, Put away / Cất lại, Friends / Bạn bè, Pick a level / Chọn level. Xoá các khoá của ná và ba làn ở Task 7.
- [ ] **Step 6: Chạy** `npx vitest run src/games/zombie-door src/shellUi.test.ts src/i18n.test.ts`. Expected: PASS. Trong game ở 390 × 844, 360 × 640 và nằm ngang: chọn, đặt, rung, vung chỉ bằng ngón cái.
- [ ] **Step 7: Commit** `feat(gate): one button, a tray of friends and a table of levels`.

### Task 7: Thắng, thua, bản lưu; gỡ trận cũ

**Files:** Modify `src/games/zombie-door/save/doorSave.ts`, `doorSave.test.ts`, `index.ts`, `src/App.tsx`, `src/lobby.ts`, `src/friendCopy.en.ts`, `src/friendCopy.vi.ts`, `src/friendBook.test.tsx`, `src/doorShapes.ts`, `src/doorModels.ts`, các danh sách model. Delete `gameplay/battle*`, `rendering/battleScene*`, `ui/DoorOverlay.tsx`, `ui/doorOverlay.css`, `ui/doorOverlay.test.tsx`, `src/assets/door/{map.webp,mapSpots.json}`, mọi file `door` và `sling` trong `src/assets/door/`, cùng ảnh không còn ai dùng trong `doorPictures.ts`. Giữ `fruitPictures`: `RaidScreen` còn dùng.

**Interfaces — Produces:** `DoorSave = { stars: number[]; posts: Kept[] }`; `finishLevel` giữ nguyên chữ ký nhưng phải trả về cả `posts` (bản hiện tại dựng lại `{ stars }` nên sẽ làm mất); `RaidScreen` chuyển sang dùng `guardHud.css`.

- [ ] **Step 1: Viết test `doorSave.test.ts`:** bản lưu của PR 118 (`{"stars":[3,1]}`) đọc ra đủ sao và `posts: []`; `posts` có toạ độ không phải số, id lạ hoặc quá 12 thì bỏ phần đó; ghi rồi đọc lại bằng nhau; `finishLevel` giữ nguyên `posts`.
- [ ] **Step 2: Viết test copy:** không chuỗi nào trong hai file bạn còn từ `lane`, `làn`, `row of`, `hàng zombie`, `cả đội`, `whole team`, `chuyến` (so cả từ); 77 cặp `skill` và 77 `effect` vẫn khác nhau từng đôi.
- [ ] **Step 3: Chạy** `npx vitest run src/games/zombie-door/save src/friendBook.test.tsx`. Expected: FAIL.
- [ ] **Step 4: Nối kết quả.**
  - Thắng: sao, Xu, `keepDoor`, `biteAfterWin` như cũ; màn sao có một nút đi tiếp, `setHeld` sáng thêm đèn phố. Level kế tự chọn, bạn đứng nguyên chỗ.
  - Thua: người về `gateArrival`, gọi `loseDoor(level)`, phim và lời chỉ dẫn như cũ; "Thử lại" đưa thẳng về giường, cùng level, yên tĩnh.
  - `posts` lưu mỗi khi `onKept` báo.
- [ ] **Step 5: Sửa chữ skill** đúng bảng này, giữ nguyên các dòng khác:

| Bạn | Tiếng Việt: tác dụng (ba mức) | English: effect (levels) |
|---|---|---|
| duaHau | Vỡ ra, văng vào zombie đứng quanh. (3 miếng, 5 miếng, 7 miếng) | Bursts into pieces that hit whoever stands around. (3, 5, 7 pieces) |
| ot | Cháy một đường thẳng trước mặt. (3, 4, 5 giây) | Sets a straight line in front alight. (3, 4, 5 seconds) |
| sauRieng | giữ nguyên (ngay quanh đó, rộng hơn, rộng nhất) | unchanged (close around, wider, widest) |
| co | giữ nguyên (che 1 cây, 2 cây, 4 cây) | unchanged (hides 1 plant, 2 plants, 4 plants) |
| bui | Lăn ngang trước nhà, cuốn theo zombie. (4 m, 8 m, đi rồi về) | Rolls sideways past the house and sweeps zombies along. (4 m, 8 m, there and back) |
| lau | Gọi zombie ở lối khác sang lối của nó. (1, 2, 3 con) | Calls zombies over from another way in. (1, 2, 3 zombies) |
| duongxi | Gói một con, ném trả ra phố. (giữ nguyên ba mức) | Wraps one up and throws it back to the street. (unchanged) |
| nam | Chiếu sáng góc tối, lộ zombie đang ẩn. (3 m, 5 m, 8 m) | Lights a dark corner and shows who is hiding. (3 m, 5 m, 8 m) |
| dua | Quả lăn thẳng 8 m, hất ngã từng con. (ngã 3 con, 5 con, mọi con trên đường) | A coconut rolls 8 m straight on and knocks them over. (3, 5 zombies, everyone in the way) |
| voi | Phun nước đẩy lùi cả đám. (lùi 2 m, 3 m, 4 m) | Sprays water and pushes a whole bunch back. (2 m, 3 m, 4 m) |
| sutu | giữ nguyên (gần, xa hơn, cả sân) | unchanged (close by, farther, the whole yard) |
| canhcut | giữ nguyên (vệt ngắn, vệt dài, vệt rất dài) | unchanged (a short, long, very long strip) |
| cay | Báo trước đợt sau tới từ lối nào. (giữ nguyên) | Tells you which way in the next wave takes. (unchanged) |
| vooc | Ném một quả vào con gần bạn nhất. (1, 2, 3 quả) | Throws a fruit at the zombie nearest to you. (1, 2, 3 fruits) |
| nhai | Tên skill "Làm lại": lặp lại skill của bạn đứng gần nhất. (1, 2, 3 lần) | "Once more": repeats the skill of the friend nearest to it. (once, twice, 3 times) |
| luoi | giữ nguyên (gần, xa hơn, cả sân) | unchanged (close by, farther, the whole yard) |
| chui | Đưa bạn về nhà ngay. (1, 2, 3 lần mỗi đợt) | Takes you home at once. (once a wave, twice, 3 times) |
| den | Thêm dầu, thắp lại một đèn cổng đã tắt. (1, 2, 3 lần mỗi level) | Adds oil and relights a gate lamp that went out. (once a level, twice, 3 times) |
| do | Chở một bạn sang đúng lối zombie đang vào. (1, 2, 3 lần mỗi đợt) | Ferries one friend to the way in the zombies are taking. (once a wave, twice, 3 times) |
| tre | Hàng tre chặn một lối, gãy thì tự mọc lại. (giữ nguyên) | Bamboo blocks one way in and grows again when broken. (unchanged) |
| non | Zombie mò mẫm rồi húc vào nhau. (3, 5, 7 giây) | Zombies grope about and bump into each other. (3, 5, 7 seconds) |
| gieng | Tên skill "Nước dâng": zombie quanh đó đi chậm nửa. (3, 5, 7 giây) | "Rising water": zombies around it walk at half speed. (3, 5, 7 seconds) |
| domdom | Đồ bạn bè ném tự bay tới con có đốm sáng. (giữ nguyên) | Whatever friends throw flies to the one with a spark. (unchanged) |

- [ ] **Step 6: Gỡ file cũ**, rồi `grep -rnE "battleScene|DoorOverlay|createBattle|sling|doorPier|cityDoor" src scripts` chỉ còn `zinnia-sling`.
- [ ] **Step 7: Chạy** `npm test`, `npm run build`, `git diff --check`, `node scripts/verify-forma-models.mjs`. Expected: tất cả xanh.
- [ ] **Step 8: Commit** `feat(gate): wins, losses and saves for the house, and take the old lane battle out`.

### Task 8: Quy tắc, đo tốc độ, soát lần cuối

**Files:** Modify `AGENTS.md` (mục "The Door"), `docs/LOOK.md`, `docs/ASSETS.md`.

- [ ] **Step 1: Viết lại "The Door"** trong `AGENTS.md`: cổng và cầu ở đâu, thế giới bên kia ở `x = 400` và không vào `regions.open`, chuông mới gọi zombie, bạn tự đánh, đặt ở đâu cũng được, về giữa đợt không thua, bạn mới cần skill không trùng. Thêm cổng vào danh sách nơi trên bản đồ. `docs/LOOK.md`: thế giới bên kia u ám nhưng không máu me; cổng đá cũ, không đồ chơi.
- [ ] **Step 2: Đo** trong cùng một trang, bản dựng production, 390 × 844: thời gian khung hình p95 và số lần vẽ ở quảng trường, bờ nam, trước cổng, trước nhà giữa đợt 12 zombie, và khung hình lúc bước qua cổng; so với `feat/zombie-door`. Mốc: thành phố không chậm hơn quá 3%; đợt đông nhất không chậm hơn chỗ nặng nhất của thành phố; bước qua cổng không khựng quá 100 ms. Không đạt thì gộp mesh và cắt ô trước, không làm mờ hay bỏ chi tiết.
- [ ] **Step 3: Chơi thật trong trình duyệt**, chỉ bằng chạm: bản đồ → cổng → đặt ba bạn mượn → thắng level 1 → công viên thu phục một cây → level 2 → cố ý thua → phim → chữa một người → tải lại trang, bạn còn nguyên chỗ. Làm thêm lượt ngày và đêm, tiếng Anh và tiếng Việt, bật giảm chuyển động.
- [ ] **Step 4: Chụp cạnh bản mẫu** năm chỗ: cổng, trước nhà, trong nhà, zombie kéo đến, khay bạn. Khác ở đâu thì sửa.
- [ ] **Step 5: Soát cả nhánh** từ `feat/zombie-door` tới `HEAD` bằng một người đọc mới, sửa lỗi Critical và Important, chạy lại Step 7 của Task 7.
- [ ] **Step 6: Commit** `docs(gate): write down how the gate, the house and the other side work`.

## Ngoài kế hoạch này

Thú, ma, cây safari ra trận; ổ zombie ngoài phố; level 4 đến 20. Bản thiết kế xếp chúng vào chặng sau.
