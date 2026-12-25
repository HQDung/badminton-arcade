# Casilô — quy trình Forma 3D

Casilô là toà nhà gốc của Badminton Arcade, dựng hoàn toàn bằng Forma 3D và không dùng asset ngoài.

## Nguồn và xuất model

1. Sửa mặt bằng, phòng, trạm và kích thước trong `src/casiloLayout.ts`. Đây là nguồn số duy nhất cho generator, trình xem, fallback và test.
2. Sửa hình khối trong `scripts/make-casilo-forma.mjs` (hoặc `src/casiloFallback.ts` nếu thay đổi hình dự phòng).
3. Chạy từ thư mục gốc repo:

```sh
node scripts/make-casilo-forma.mjs
node scripts/verify-forma-models.mjs
npm test
npm run build
git diff --check
```

Generator ghi lại 16 tệp `.forma` (trong `forma/`), spec `<tên>.json` và GLB `<tên>.glb`, dùng đúng quy trình chính thức `npx --yes forma-3d@0.4.2 eval --strict --out` rồi `python3 scripts/pack-forma-stall.py`. Không sửa tay GLB.

## Quy ước

- Đơn vị mét; trục lên `+Y`; mặt tiền quay `−Z` (nam). Hệ toạ độ Forma: `+X` phải, `+Y` tới trước (thành `+Z` thế giới), `+Z` lên (thành `+Y` thế giới).
- Toà nhà 28 × 14 m (392 m²), bốn tầng: sảnh `y=0`, tầng 1 `y=4.5`, tầng 2 `y=8.4`, tầng 3 `y=12.3`; trần tương ứng `4.2 / 3.6 / 3.6 / 3.6 m`; mái `y=16.06`, đỉnh tháp biển hiệu `y=18.7`.
- Mười một trạm trò chơi nằm trọn trong phòng của mình, không chồng nhau, tất cả `playable: false`. Trưng bày ở tầng 1: Tiến lên, Hold’em đầu người, Xì dách; tầng 2: cờ vua, Cờ tướng, bowling mười pin thu gọn; tầng 3: bi-a 8 bi, phi tiêu 501, domino, bi-a ô bàn, khúc côn cầu hơi.
- Không có texture; mỗi vật liệu có tên duy nhất và màu ghi trong spec. Spec `xi-dach.json` ghi `playable: true` (trạm chơi được đầu tiên); các trạm còn lại `playable: false`. Mặt ngoài ốp tường kính bốn mặt (`glass`, `glassLit`, `glassDeep`) với khung vàng và đèn LED nhấp nháy (`ledGold`, `ledAmber`, `ledWhite`, `ledPink`, `ledCyan`, `ledRed`, `ledGreen`); biển hiệu cờ bạc dùng chữ LED điểm ảnh (CASILÔ, ♠ ♥ ♦ ♣, 777, LUCKY, CASINO) và xúc xắc. `src/casiloLeds.ts` + `src/casiloLeds.hot.ts` điều khiển nhịp nhấp nháy, giữ sáng đều khi giảm chuyển động. Spec ghi `cells`, `bounds`, `triangles`, `materials`, `floor`, `rooms`/`roomBounds`, `station`, `yaw`, `half`, `viewSpot` và `collision`.
- Sơ đồ lối vào và chuyển tầng: `floor-transition.svg` — cửa nam vào Sảnh Mơ, thang máy/bảng tầng nối tới ba tầng trên (mỗi tầng là một cảnh riêng, xem bằng thẻ tầng trong trình xem).

## Nạp và dự phòng

`src/casiloModels.ts` ánh xạ từng id sang URL GLB; `src/casiloPreview.ts` nạp lười theo mặt ngoài/tầng, đặt prop tại `station` theo `yaw`, cắt riêng trần của tầng đang xem (`src/casiloView.ts`). Vòng render nằm ở `src/casiloPreview.hot.ts` (không cấp phát). Khi GLB thiếu, lỗi hoặc đang tải, `src/casiloFallback.ts` giữ nguyên toà nhà, phòng, cửa, biển, mái và trạm bằng khối Babylon.

## Kiểm tra

- `node scripts/verify-forma-models.mjs` — kiểm vật liệu, tam giác, biên, pháp tuyến và nạp NullEngine mọi GLB Casilô.
- `src/casilo.test.ts` — đối chiếu 16 spec với `casiloLayout.ts`, 4 tầng/11 khu vực, góc nhìn, dự phòng NullEngine.
- `src/CasiloOverlay.test.tsx` — bảng tầng EN/VI, mọi phòng đều ghi Coming soon / Sắp ra mắt, không có hành động chơi.
- `src/i18n.test.ts` — không có chuỗi tiếng Anh cứng trong `CasiloOverlay.tsx`.

## Phạm vi giai đoạn này

Mô hình, trình xem 3D, bảng tầng và bàn **Xì dách** đầu tiên. Xì dách (Tầng 1) có bàn chơi với máy (nhà cái tự động) hoặc phòng 1v1 bạn bè qua `/ws/casilo`; luật thuần ở `src/casiloXiDach.ts`, giao thức ở `src/multiplayer/casiloProtocol.ts`, máy chủ ở `server/casiloCore.ts`, giao diện ở `src/XiDachTable.tsx`. Chip chơi chỉ nằm trong ván đấu (mỗi bên 100 chip, cược 5/10/20), không có phí vào bàn, không lưu số dư và không thay đổi số Xu. Mười khu còn lại vẫn chỉ hiển thị **Sắp ra mắt**. Công trình đã được đăng ký trong thành phố tại khu đất 28 × 14 m đối diện nghĩa trang (xem `docs/ASSETS.md`); mặt ngoài và trình xem có đèn LED nhấp nháy theo nhịp riêng, tắt nhấp nháy khi bật giảm chuyển động.
