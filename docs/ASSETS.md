# Nguồn asset ngoài

Tất cả asset dưới đây là CC0 1.0 (không bắt buộc ghi công, vẫn ghi lại để truy vết). Ngày xác minh là ngày đọc file giấy phép đi kèm bản tải về.

| Tên | URL | Giấy phép | Xác minh | Dùng ở đâu |
|---|---|---|---|---|
| Quaternius – Ultimate Modular Men (`Casual_2.gltf`) | https://quaternius.com/packs/ultimatemodularcharacters.html | CC0 1.0 (`men-License.txt` trong gói) | 2026-12-01 | `public/assets/athletes/casual2.glb.gz` – VĐV áo cam |
| Quaternius – Universal Base Characters (Standard, `Superhero_Male_FullBody`) | https://quaternius.itch.io/universal-base-characters | CC0 1.0 (`License_Standard.txt` trong gói) | 2026-12-01 | Chỉ thử nghiệm, không đưa vào repo (xem bên dưới) |
| Grab3D – Badminton Racket | https://grab3d.com/models/sports/badminton-racket/ | CC0 1.0 Universal (`LICENSE.txt` trong gói OBJ) | 2026-12-01 | `public/assets/racket.glb.gz` – vợt |

## Ghi chú

- **Casual_2**: trang quaternius.com dẫn tới Google Drive (bị giới hạn tải khi lấy). File thực tế lấy từ bản sao GitHub `osman-1002/3D-3rd-Person-Godot-Game-With-GenAI-Integration`, kèm `men-License.txt` ghi CC0 1.0. Nên đối chiếu lại với bản tải từ trang gốc.
- **Universal Base Characters**: đã thử trong cảnh, loại vì thân hình giải phẫu thực tế, không có áo, lệch phong cách và nặng (texture 2048², ~213 KB gzip sau khi rút gọn). Không có trong repo.
- **Grab3D racket**: trang ghi nguồn gốc "procedural (no AI-generated geometry or textures, AI-assisted code)". Giấy phép CC0 không đổi.

## Xử lý đã áp dụng (script nằm ngoài repo)

- Casual_2: bỏ animation, đổi màu LightBrown → `#d95132` (áo), Skin → `#b77957`, bỏ UV/vertex color, quantize. 353 KB (117 KB gzip).
- Vợt: giữ khung, lưới, cán; bỏ cầu đi kèm; texture 256 px JPEG; quantize; thêm node `face` ở tâm mặt lưới (0.452 m từ tay cầm). 115 KB (65 KB gzip), ≤150 KB. Chạy lên cảnh với tỉ lệ ×1.35 để đầu vợt đọc được ở khung dọc.
- Số áo "7" vẽ bằng canvas lúc chạy, không phải asset.

## Đóng gói và byte (đã đo)

- Hai file lưu dạng `.glb.gz` (gzip -9); `rigged.ts` giải nén bằng `DecompressionStream` nên host tĩnh nào cũng nhận đúng số byte này. Chỉ tải khi chọn «Đi dạo», không nằm trong đường tải nút chơi.
- Trên đường truyền (Chrome CDP, vite preview): casual2 117,937 B (gốc 353,056 B); vợt 65,573 B (gốc 114,948 B); chunk `rigged` JS 47,151 B gzip.
- Thử cắt tóc/mắt Casual_2 (gzip -9): đủ 119,606 B → bỏ mắt 118,868 B → bỏ tóc 104,162 B → bỏ cả hai 103,355 B. Bỏ tóc chỉ tiết kiệm ~15 KB gzip (66 KB thô) và làm đầu trọc; không đáng kể nên **giữ nguyên, không cắt**.
