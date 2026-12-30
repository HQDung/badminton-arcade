# Nguồn asset ngoài

Trừ khi mục riêng ghi khác (như font giao diện ở cuối trang), asset dưới đây là CC0 1.0 (không bắt buộc ghi công, vẫn ghi lại để truy vết). Ngày xác minh là ngày đối chiếu giấy phép đi kèm bản tải về hoặc trang nguồn.

| Tên | URL | Giấy phép | Xác minh | Dùng ở đâu |
|---|---|---|---|---|
| Quaternius – Ultimate Modular Men (`Casual_2.gltf`) | https://quaternius.com/packs/ultimatemodularcharacters.html | CC0 1.0 (`men-License.txt` trong gói) | 2026-12-01 | Đã gỡ khỏi repo (xem *Đóng gói và byte*) – mẫu so sánh ở sân trước |
| Quaternius – Universal Base Characters (Standard, `Superhero_Male_FullBody`) | https://quaternius.itch.io/universal-base-characters | CC0 1.0 (`License_Standard.txt` trong gói) | 2026-12-01 | Chỉ thử nghiệm, không đưa vào repo (xem bên dưới) |
| ambientCG – Wood Floor 051 | https://ambientcg.com/view?id=WoodFloor051 | CC0 1.0 (trang nguồn) | 2026-12-01 | `src/assets/WoodFloor051.jpg` – sàn gỗ trong nhà |
| Grab3D – Badminton Racket | https://grab3d.com/models/sports/badminton-racket/ | CC0 1.0 Universal (`LICENSE.txt` trong gói OBJ) | 2026-12-01 | Đã gỡ khỏi repo (xem *Đóng gói và byte*) – vợt |
| Quaternius – Ultimate Nature Pack (`BirchTree_1.fbx`) | https://quaternius.com/packs/ultimatenature.html | CC0 1.0 (trang nguồn) | 2026-12-01 | `src/assets/club/birch.glb` – cây bạch dương sân ngoài |
| GamePip – Low Poly Street & City Props Pack (`P02_BenchPark`, `P03_LampModern`, `P26_BikeRack`) | https://gamepip.itch.io/low-poly-street-city-props-pack-30-assets-free-cc0 | CC0 1.0 Universal (`LICENSE.txt` trong ZIP của tác giả) | 2026-12-01 | `src/assets/club/` – ghế, đèn và giá xe |

## Ghi chú

- **Casual_2**: trang quaternius.com dẫn tới Google Drive (bị giới hạn tải khi lấy). File thực tế lấy từ bản sao GitHub `osman-1002/3D-3rd-Person-Godot-Game-With-GenAI-Integration`, kèm `men-License.txt` ghi CC0 1.0. Nên đối chiếu lại với bản tải từ trang gốc.
- **Universal Base Characters**: đã thử trong cảnh, loại vì thân hình giải phẫu thực tế, không có áo, lệch phong cách và nặng (texture 2048², ~213 KB gzip sau khi rút gọn). Không có trong repo.
- **Grab3D racket**: trang ghi nguồn gốc "procedural (no AI-generated geometry or textures, AI-assisted code)". Giấy phép CC0 không đổi.

## Xử lý đã áp dụng (script nằm ngoài repo)

- Casual_2: bỏ animation, đổi màu LightBrown → `#d95132` (áo), Skin → `#b77957`, bỏ UV/vertex color, quantize. 353 KB (117 KB gzip).
- Vợt Grab3D dự phòng: giữ khung, lưới, cán; bỏ cầu đi kèm; texture 256 px JPEG; quantize; thêm node `face` ở tâm mặt lưới (0.452 m từ tay cầm). 115 KB (65 KB gzip), ≤150 KB. Điều chỉnh tỉ lệ theo mẫu Mega Voxel để tâm mặt vợt dự phòng khớp điểm chạm.
- Vợt Mega Voxel: asset gốc Badminton Arcade do Arcade Design và Arcade 3D Artist thực hiện, dùng trong dự án. Nguồn Forma và thông số nằm trong `src/assets/court`. GLB 76.616 byte, 1.296 tam giác, kiểm tra 2026-12-10. Dùng cùng mẫu khi đeo lưng ở quảng trường và khi cầm thi đấu.
- Cầu Vành Hổ Phách: asset gốc Badminton Arcade do Arcade Design và Arcade 3D Artist thực hiện. Nguồn Forma, thông số và GLB đóng gói nằm trong `src/assets/court`. GLB 68.900 byte, 1.130 tam giác, kiểm tra 2026-12-11. Chỉ dùng cho đường cầu đi của Fire Smash.
- Số áo "7" vẽ bằng canvas lúc chạy. Vịt, túi chéo, cán vợt cất trong túi, sân trước, bóng lá và các quầy được dựng bằng hình học Babylon và canvas trong repo. Các quầy, xe đạp và các khối kiến trúc dùng hình học trong repo.

## Đồ trang trí CLB

- Bản FBX tên trùng danh mục tải chính thức của Quaternius. Drive gốc báo hết hạn mức, nên dùng [file FBX trong thư mục sources của bản chuyển Godot](https://github.com/walterpalladino/godot-quaternius-ultimate-stylized-nature/tree/main/ultimate-stylized-nature/sources/FBX). Chuyển bằng Assimp, giảm lưới bằng gltfpack, đổi trục đứng và màu lá/vỏ. Chỉ lấy FBX, dùng màu do dự án đặt.
- Ba model GamePip lấy trực tiếp từ ZIP của tác giả. Thu atlas mỗi model còn 16×8 và đổi màu sang gỗ ấm, xanh xám và vàng đèn. Giữ nguyên hình học.
- Bốn GLB khoảng 67 KB, chỉ được yêu cầu sau khi cảnh đi dạo đã sẵn sàng. Ghế và cây dựng trong repo hiện trước khi có model thay thế.

## So sánh nhân vật sân trước

- Chạy `npm run dev -- --host 127.0.0.1 --port 4177`. Chọn **Đi dạo** trên URL `/?lobbyClose=1` và `/?lobbyAvatar=duck&lobbyClose=1`. Hai tham số chỉ hoạt động ở chế độ dev. Dùng cùng kích thước cửa sổ, kéo sang bên để kiểm tra quai túi và chân, đi cùng một đường để kiểm dáng bước.
- Mẫu người Casual_2 (và `rigged.ts` dùng nó) đã bị gỡ cùng hai file `.glb.gz` bên dưới, nên `?lobbyAvatar=human` không còn. Luồng chính chọn vịt: đầu, chân cam và túi đọc được ở khung dọc; vịt dùng hình học trong repo và dáng đi đơn giản.

## Đóng gói và byte (đã đo)

- Hai file `.glb.gz` (casual2 117,636 B; vợt 65,274 B — sau giải nén 353,056 B và 114,948 B) **đã gỡ khỏi repo** vì máy chủ preview từ chối file `.gz`. Vợt Zinnia Forma (76.616 B) và vịt sảnh dựng bằng hình học vẫn là đường chính; vợt dự phòng dùng hình học trong `athlete.ts`. Khi cần lại bản so sánh, giải nén rồi commit dạng `.glb` thường — `loadGlb` nhận cả hai.
- `loadGlb` vẫn nhận payload gzip nhờ hai byte đầu `1f 8b`, nên một host tự giải nén (hoặc file nén đặt tên khác) không cần sửa code.
- Thử cắt tóc/mắt Casual_2 (gzip -9): đủ 119,606 B → bỏ mắt 118,868 B → bỏ tóc 104,162 B → bỏ cả hai 103,355 B. Bỏ tóc chỉ tiết kiệm ~15 KB gzip (66 KB thô) và làm đầu trọc; không đáng kể nên **giữ nguyên, không cắt**.

### Zinnia, Kiki, Bruno và Orson

Bốn nhân vật do ChibiPup / Plumberry Plains tạo, từ [Plumberry Plains Vol. 2](https://chibipup.itch.io/plumberry-plains-vol-2-even-more-free-animal-friends-for-your-village).
`TERMS.md` đi kèm ZIP cho phép nhúng nhân vật trong bản game đóng gói. Điều khoản cấm chia sẻ asset nguồn, gồm cả bản đã chỉnh sửa.

Tải ZIP từ tác giả, rồi chạy `python3 scripts/prepare-zinnia.py /path/to/plumberry-plains-vol-2.zip` (cần Pillow) trước khi chạy Vite. Giữ ZIP và các module sinh ra ở máy local. Vite nhúng chúng vào từng phần JavaScript của game.

- Zinnia dùng `idle` / `walk` và được nạp ở biên sân. Kiki dùng `walk` / `stick_swing` và được nạp cùng cảnh biên sân. Texture tối đa 512 px.
- Bruno dùng `walk` / `stick_swing` và được nạp khi chọn **Đối thủ tiếp theo**. Kiki và Bruno đều cầm vợt qua `socket_hand_r`.
- Orson dùng dáng `sit` và ra hiệu bằng cánh phía camera. Orson nạp cùng cảnh biên sân, còn hai trọng tài biên dựng bằng hình học Babylon. Texture Bruno và Orson tối đa 256 px.
- Khi thiếu module sinh ra, Zinnia và đối thủ dùng nhân vật dựng bằng Babylon. Ghế cao vẫn còn và hai trọng tài biên vẫn hoạt động.

### Tũn

- Nhân vật gốc của Badminton Arcade. Arcade Design thiết kế, Arcade 3D Artist dựng và bàn giao ngày 2026-12-10. Asset thuộc dự án, không sử dụng nguồn hoặc giấy phép Plumberry.
- Dáng mịn thay bản hộp từ 2026-12-24, giữ màu và trang phục. Hình lấy từ mẫu chủ dự án đã duyệt.
- `src/assets/court/people/tun.glb` nạp khi vào sảnh hoặc trận. Tái tạo bằng `node scripts/build-tun.mjs`, không cần gói ngoài.
- Thân là một bề mặt liền theo 12 xương (`bone_*`, có đầu gối), game đặt xương trong `src/tunSkin.hot.ts`. GLB vẫn chứa khớp tay chân, `socket_hand_r` cho vợt, `eye_L`/`eye_R` để chớp mắt và ba nét mặt dưới node `head`.
- Forma không hòa được các khối thành một bề mặt, nên hình được tính bằng `scripts/smooth-solid.mjs`. `src/assets/court/people/forma/tun.forma` chỉ còn là hình tĩnh của bản hộp cũ.

### Cảnh quảng trường màu phẳng

- `src/assets/club/flat/` có cây, cổng gỗ, đèn đá, bồn hoa, quầy nước và ghế, dựng ngày 2026-12-24 từ mẫu chủ dự án đã chọn. Cách chiếu sáng lấy cảm hứng từ bruno-simon.com, không dùng hình hay mã của trang đó. Asset thuộc dự án, giữ màu gốc của game.
- Vật liệu `flat` và `flat_leaves` được thay bằng ánh sáng hai tông trong `src/flatTone.ts`. `lantern_core` là phần đèn phát sáng.
- `node scripts/pack-flat-props.mjs props.json` rút gọn và đóng gói từ dữ liệu xuất ra ở trang mẫu.
- Các bản Forma cùng tên trong `src/assets/club/` vẫn giữ nguyên để đối chiếu và quay lại khi cần.

### Người và con vật bo tròn

Asset gốc của dự án, dựng ngày 2026-12-24, không dùng nguồn hay giấy phép bên ngoài. Hình được tính bằng mã vì Forma không hòa được các khối thành một bề mặt. Bản Forma cùng tên vẫn giữ nguyên để đối chiếu.

| Thư mục | Nội dung | GLB | Byte | Tạo lại |
| --- | --- | --- | --- | --- |
| `src/assets/safari/soft/` | 35 loài safari | 35 | 2.077.216 | `node scripts/soft/animals.mjs [tên ...]` |
| `src/assets/safari/soft/` | ba xe và năm món ở quầy vé | 4 | 585.792 | `node scripts/soft/things.mjs safari/<tên>` |
| `src/assets/club/soft/` | vịt ở quảng trường | 1 | 90.184 | `node scripts/soft/ducks.mjs` |
| `src/assets/club/soft/` | chó | 1 | 266.472 | `node scripts/soft/dog.mjs` |
| `src/assets/club/soft/` | ninja | 1 | 561.800 | `node scripts/soft/melt.mjs` |
| `src/assets/club/soft/` | quầy, tàu gỗ, kệ xe, chậu cây, cổng nhỏ, túi vợt | 8 | 783.776 | `node scripts/soft/kit.mjs [tên ...]` |
| `src/assets/club/soft/` | thuyền buồm | 1 | 92.164 | `node scripts/soft/things.mjs club/sunset-sailboat` |
| `src/assets/court/soft/` | ghế khán giả, đèn sân, cột treo đồ, vợt | 4 | 150.940 | `node scripts/soft/kit.mjs [tên ...]` |
| `src/assets/court/soft/` | hai quả cầu | 2 | 131.328 | `node scripts/soft/things.mjs court/<tên>` |
| `src/assets/court/people/soft/` | đầu Zinnia, Kiki, Bruno, Orson; thân Kiki và Bruno | 13 | 339.616 | `node scripts/soft/people.mjs` |
| `src/assets/court/people/soft/` | vợt của Kiki và Bruno | 2 | 106.040 | `node scripts/soft/kit.mjs [tên ...]` |
| `src/assets/cemetery/soft/` | hồn ma và linh vật nghĩa trang | 18 | 2.808.788 | `node scripts/soft/spirits.mjs [tên ...]` |
| `src/assets/festival/soft/` | cần thủ, cần cẩu, bếp nướng | 3 | 487.884 | `node scripts/soft/dock.mjs` |
| `src/assets/fishing/soft/` | đồ câu, đầm, chuyến đi biển | 3 | 3.004.920 | `node scripts/soft/fishing.mjs [lagoon\|voyage\|gear]` |
| `src/assets/race/soft/` | xe lăn, mũ và vật phẩm đua | 2 | 1.000.964 | `node scripts/soft/race.mjs [items\|racers]` |
| `src/assets/concert/soft/` | sân khấu | 1 | 812.432 | `node scripts/soft/kit.mjs stage` |
| `src/assets/concert/soft/` | ca sĩ | 1 | 305.520 | `node scripts/soft/melt.mjs` |
| `src/assets/door/soft/` | cây. quả. zombie. cổng. chìa khóa | 10 | 1.389.616 | `node scripts/soft/door.mjs [tên ...]` |

- Mỗi GLB ghi tên script đã tạo ra nó trong `asset.generator`.
- Nghĩa trang giữ nhóm chuyển động, khớp và màu của `src/games/cemetery/rendering/cemeterySpiritParts.ts` và `src/games/cemetery/rendering/cemeteryGhostParts.ts`. Ảnh trong sổ hồn ma `src/assets/cemetery/book/*.webp` (160 × 160) chụp từ chính các model này bằng `scripts/model-pictures/index.html`.
- Tên vật liệu, nhóm chuyển động và vị trí khớp giữ như bản Forma. Thiếu GLB thì khối Babylon ở lại thay chỗ.
- Cư dân, khán giả, cây, nhà và đồ vật nhỏ được dựng lúc chạy từ các hàm số trong `src/*Shapes.ts`; cách dùng ở `docs/LOOK.md`.

### Solo AI rivals

Kiki and Bruno use original Forma pieces by Arcade 3D Artist. The checked-in
sources and GLBs are in `src/assets/court/people/rivals/`. Kiki's head and
torso come from the Shared `characters/kiki-v3` handoff. The remaining Kiki
pieces and the full Bruno kit come from `characters/ai-rivals-staging`, including
Bruno's right-arm cuff. The court mounts the pieces on its existing rigid rig and
keeps procedural geometry enabled until each replacement is ready.

The GLBs are at game scale. When re-exporting with `forma-3d@0.4.2 eval --strict`,
restore the empty root `face` node on each racket. Its translation is
`[0, 0.727, 0]` for Kiki and `[0, 0.734, 0]` for Bruno, measured from the
grip center with +Y along the shaft. Preserve this anchor when editing the hoop.

### Sunset Catch Festival

Arcade 3D Artist dựng bốn cụm nguyên bản cho dự án. Arcade Design duyệt bản motion-v3 ngày 2026-12-12. GLB dùng mét, trục Y lên, giữ nguyên gốc và va chạm của v3. Các khớp có tên và pivot riêng, không có clip dựng sẵn.

Nguồn chuyển động nằm trong `src/assets/festival/forma/motion-v3/`. Để tái xuất, chép thư mục vào vùng tạm, chạy `npx --yes forma-3d@0.4.2 eval --strict --out TEN.glb TEN.forma` cho từng phần rồi chạy `python3 pack.py` trong thư mục tạm. Script ghép các phần theo pivot từ bốn tệp `*-nodes.json`.

| Cụm | Tam giác | Byte | SHA-256 (8 ký tự đầu) |
| --- | ---: | ---: | --- |
| Cổng | 1.458 | 161.356 | `2af7b45d` |
| Nhóm câu | 1.282 | 147.316 | `b49a2ad7` |
| Bếp nướng | 1.294 | 151.264 | `7e0525ec` |
| Xe cẩu | 926 | 106.892 | `03d3b282` |

Từng cụm giữ hình Babylon dự phòng đến khi GLB tương ứng nạp xong. Xe cẩu và va chạm chân xe cùng hiện khi đủ ba loài cá lớn.

### Sunset Catch 2D

Hình gốc của dự án trong `src/assets/fishing/flat/`, thay bộ ảnh ô vuông `v4b/` và `voxel/` cũ:

- `shore.svg`, `sea.svg`, `angler-*.svg` (21 lớp tư thế), `corgi.svg`, `crab.svg`: vẽ bằng `node scripts/soft/shore-art.mjs`. Sửa script rồi chạy lại, không sửa tay từng SVG. `shore.svg` có chín lớp 1280 × 272; lòng bàn tay luôn ở (264, 93), máy cuốn ở (264, 99), mặt cầu ở y 120.
- `fish.webp` (512 × 1728, chín hàng, mỗi hàng hai tư thế): chụp từ chính mẫu 3D dưới nước bằng `scripts/model-pictures/fish.html`; cá voi và cá nóc khổng lồ chưa có mẫu 3D nên vẽ trong cùng script với bến câu. Đổi mẫu cá thì chụp lại.

### Sunset Catch Voxel

Các màn 17–120 dùng 62 model gốc do dự án tự dựng trong [voyage.forma](../src/assets/fishing/forma/voyage.forma), gồm 26 loài, 26 boss và 10 vật phẩm (ô `0..51` từ tuyến 100 màn và ô `52..61` của Pha 5A cho 5 vùng cuối `101–120`). `voyage.glb` có `1.695.400` byte và `32.412` tam giác (`+3.698` tam giác cho ô `52..61`), kiểm tra và duyệt bản `v27` ngày `2026-12-18` (nguồn gốc nội bộ Badminton Arcade do Arcade 3D Artist dựng và Arcade Design duyệt, không dùng tài sản ngoài). Nguồn gồm `16` hàng × `4` cột. Babylon chỉ bật các model của màn hiện tại trong hàng thứ năm của atlas hiển thị. Xem [quy trình bắt buộc](../src/assets/fishing/README.md).

- **5 vùng cuối (`src/assets/fishing/phase5a/`, duyệt `v27` ngày `2026-12-18`):**
  - 5 bộ cảnh tách lớp `volcanic`, `clockwork`, `mirage`, `maelstrom`, `starlight` (`sky.png`, `water.png`: dải màu gốc `v13`; `far.svg`, `underwater.svg`, `bottom.svg`, `effect-0.svg`, `effect-1.svg`: nét cong, vẽ bằng `node scripts/soft/region-art.mjs`).
  - Atlas 2D dự phòng khi lỗi/mất WebGL `fallback.webp` (`256×960` cho 10 ô `52..61` × 2 tư thế, chụp từ mẫu 3D bằng `scripts/model-pictures/regions.html`) và bảng tọa độ mốc `anchors.json` (`1.268` B, nguồn `v16`).

Sunset Catch dùng 16 model gốc của dự án trong `src/assets/fishing/forma/lagoon.forma`. Bản đóng gói `lagoon.glb` có 348.608 byte và 6.340 tam giác, kiểm tra ngày 2026-12-13. Camera trực giao đọc 4 hàng × 4 cột, các tâm cách nhau 4 đơn vị. Tên vật liệu xác định khớp chuyển động trong `src/lagoon.ts`.

Game vẽ sẵn các lớp ảnh bến câu vào canvas khi mở Sunset Catch. Trong `src/assets/fishing/voxel/` chỉ còn mặt nạ buồng lái và ảnh corgi đã duyệt trước đây. Ảnh đã lưu trong album được giữ nguyên.

### Cozy Voxel HUD

Biểu tượng gốc của Badminton Arcade trong `src/assets/activities.svg` gồm quả cầu, tàu và cá. `public/favicon.svg` dùng lại hình quả cầu trên nền xanh đêm. `src/assets/court-cues.svg` chứa bàn tay hướng dẫn vuốt và lửa Fire Smash.
## Skyline Duel — Harbor

Original coastal floor: `src/assets/skyline/forma/harbor.forma`, spec `src/assets/skyline/harbor.json`, packed `harbor.glb` (13,356 bytes, 218 triangles). `src/harbor.ts` projects the front-facing geometry once per game for the two towers. CSS provides a fallback while loading or on failure.

### Sunset Catch · Adventure gear

Ngày 26/12/2026, dựng nội bộ bằng Forma 3D 0.4.2, không dùng tài sản ngoài.
[gear.forma](../src/assets/fishing/forma/gear.forma) → [spec](../src/assets/fishing/gear.json) → [gear.glb](../src/assets/fishing/gear.glb).
2.086.328 byte, 39.566 tam giác, 66 vật liệu, 44 ô. Ô 0–5 chứa Extra Time, Shield, Magnet, Fish Freeze, Turbo Reel và Time Freeze. Ô 6–11 là sáu cần câu cơ bản. Ô 12–24 là đầu móc và tư thế của kẹp, bàn tay, ếch. Ô 25–27 là Pirate Cannon, Seagull Squadron và Pirate Anchor; ô 28–31 và 35 để trống; ô 32–34 là ba cánh hải âu; ô 36–38 là nòng, bệ và lớp trước của pháo. Ô 39–43 dành riêng cho Hover Carpet (đã gỡ cả Human Cannonball lẫn Ocean Backdoor): biểu tượng Hover Carpet (39), thảm phẳng bay/lao (40), thảm võng ôm cá (41), thảm cuộn giũ nước khi hụt (42), tua vàng (43). Bản mềm `src/assets/fishing/soft/gear.glb` có 1.507.740 byte (209.032 tam giác), dựng lại bằng `node scripts/soft/fishing.mjs gear` (nhánh true-shape cho ô 39–43).
Atlas trang bị 512×1536 (12 hàng): Babylon kết xuất ba lượt camera (hàng 0, 5, 10) trên cùng WebGL context; hàng 11 (ô 44–47) dành cho cột sáng UFO, quầng sáng, cá mẫu và ô trống. `gear.json` giữ `reservedEffectCells = [44..47]`. Khi GLB lỗi, Babylon dùng các khối dự phòng (đã phủ thêm ô 39–43). Khi thiếu WebGL, Canvas vẽ cần và biểu tượng vật phẩm. Đã kiểm tra bằng `node scripts/verify-forma-models.mjs` ngày 2026-12-26.

### Wheelchair Race · Kart Items, Obstacles & Racers

Ngày 16/12/2026, dựng nội bộ bằng Forma 3D 0.4.2, không dùng tài sản ngoài.
- [kart-items.forma](../src/assets/race/forma/kart-items.forma) → [spec](../src/assets/race/kart-items.json) → [kart-items.glb](../src/assets/race/kart-items.glb): 177.432 byte, 3.154 tam giác, 13 vật liệu, 14 ô trên lưới 4×4 (`thermos`, `shuttlecock`, `mangoPeel`, `kiteTow`, `bicycleBell`, `xuPouch`, `giftLantern`, `tailwindStrip`, `podium`, `rimGold`, `cushionLotus`, `flagBinhMinh`, `bellBrass`, `obstacle`).
- [kart-racers.forma](../src/assets/race/forma/kart-racers.forma) → [spec](../src/assets/race/kart-racers.json) → [kart-racers.glb](../src/assets/race/kart-racers.glb): 297.816 byte, 5.332 tam giác, 13 vật liệu, 8 ô trên lưới 4×4 (`chairFrame`, `chairWheel`, `elderCap`, `elderNonLa`, `elderBun`, `elderBeret`, `elderBandana`, `elderScarf`). Bản Neon Circuit (23/12/2026) thêm vật liệu `neon` và `energy` vào khung và bánh (ốp bảo vệ hông, cụm năng lượng sau ghế, đèn hậu, vòng neon và đĩa năng lượng bánh, nan turbine, lõi trục) và đặt `surfaceProbes.seatTop` tại [0, 0.54, 0].
- `src/games/wheelchair-race/rendering/racers/raceModels.ts` nạp cả hai GLB theo ô, tách vật liệu `"team"` để nhuộm màu đội/Character Studio theo từng tay đua, và giữ lưới dự phòng Babylon cho mọi vật phẩm/xe/phụ kiện khi tải lỗi.

### Bản đồ thành phố · Vật thể 3D

Ngày 23/12/2026, dựng nội bộ bằng Babylon.js, không dùng tài sản ngoài. 23 ảnh WebP 192 × 192 ở `src/assets/map/`, tổng 156.634 byte (bảy ảnh `over-*` của bản đồ khu nhà bên kia cổng thêm ngày 26/12/2026, 45.674 byte), mỗi nơi trên bản đồ một tiểu cảnh trên cùng một kiểu đế, cùng góc máy và ánh sáng. Nguồn và cách vẽ lại: [scripts/map-items](../scripts/map-items/README.md).

Bản đồ level của game zombie: 9 ảnh WebP ở `src/assets/door/levels/`, tổng 329.122 byte, thêm ngày 27/12/2026, dựng nội bộ từ chính các hình của game, không dùng tài sản ngoài. Nguồn và cách vẽ lại: [scripts/level-map](../scripts/level-map/README.md).

### Đảo nghĩa trang · Đi dạo và bị hù

Ngày 22/12/2026, dựng nội bộ bằng Forma 3D 0.4.2, không dùng tài sản ngoài. Sáu con ma của đảo nghĩa trang; bố cục khối dùng chung ở `src/games/cemetery/rendering/cemeteryGhostParts.ts`. Trong file Forma và GLB, mỗi nhóm cử động đặt cách nhau 2,5 m theo trục x để phép hợp khối không nuốt mặt; khi nạp game ghép lại.
- [phong.forma](../src/assets/cemetery/forma/phong.forma) → [spec](../src/assets/cemetery/phong.json) → [phong.glb](../src/assets/cemetery/phong.glb): 103.500 byte, 1.790 tam giác, 14 vật liệu. Phồng, trắng: vươn cao rồi ngoạm đầu.
- [dinh.forma](../src/assets/cemetery/forma/dinh.forma) → [spec](../src/assets/cemetery/dinh.json) → [dinh.glb](../src/assets/cemetery/dinh.glb): 108.204 byte, 1.872 tam giác, 15 vật liệu. Dính, hồng cam, có nơ: nhảy lên đầu bịt mắt.
- [nhai.forma](../src/assets/cemetery/forma/nhai.forma) → [spec](../src/assets/cemetery/nhai.json) → [nhai.glb](../src/assets/cemetery/nhai.glb): 121.656 byte, 2.138 tam giác, 20 vật liệu. Nhái, tím, băng đô và vợt: bị nhìn thì hoá bia mộ.
- [luoi.forma](../src/assets/cemetery/forma/luoi.forma) → [spec](../src/assets/cemetery/luoi.json) → [luoi.glb](../src/assets/cemetery/luoi.glb): 108.948 byte, 1.872 tam giác, 15 vật liệu. Lưỡi, xanh bạc hà: thè lưỡi liếm.
- [chui.forma](../src/assets/cemetery/forma/chui.forma) → [spec](../src/assets/cemetery/chui.json) → [chui.glb](../src/assets/cemetery/chui.glb): 129.048 byte, 2.228 tam giác, 18 vật liệu. Chũi, vàng, có mầm lá: chui đất rồi đội người chơi lên.
- [den.forma](../src/assets/cemetery/forma/den.forma) → [spec](../src/assets/cemetery/den.json) → [den.glb](../src/assets/cemetery/den.glb): 40.276 byte, 628 tam giác, 11 vật liệu. Đèn, lồng lụa trên cột: giả làm cột đèn rồi tắt, ló mặt.
- `src/games/cemetery/rendering/cemeteryModels.ts` nạp sáu GLB khi người chơi bước vào đảo lần đầu; khi tải lỗi trả về `null` và `src/games/cemetery/rendering/cemeteryStage.ts` giữ thân dựng bằng khối Babylon.
- Cảnh đảo (cổng tam quan, ao sen, mộ, từ đường, cây) sinh bằng mã trong `src/games/cemetery/rendering/cemeteryScenery.ts`, không có file tải thêm.

#### Mười hai vong (sáu ở khu sâu, sáu ở khu trước)

Cùng ngày, cùng công cụ, dựng nội bộ. Bố cục khối ở `src/games/cemetery/rendering/cemeterySpiritParts.ts`; `src/games/cemetery/rendering/cemeterySpiritStage.ts` giữ thân dựng bằng khối khi GLB không tải được. Kiến trúc và tiểu cảnh khu sâu (đình, gác chuông, giếng, rừng tre, bến đò, cây gạo, tháp mộ, cổng mặt trăng, bia rùa, miếu) sinh bằng mã trong `src/games/cemetery/rendering/cemeteryScenery.ts` và `src/games/cemetery/rendering/cemeteryDeepScenery.ts`.
- [do.forma](../src/assets/cemetery/forma/do.forma) → [spec](../src/assets/cemetery/do.json) → [do.glb](../src/assets/cemetery/do.glb): 49.764 byte, 810 tam giác. Ông Lái Đò trên thuyền, nón rộng, sào dài.
- [chuong.forma](../src/assets/cemetery/forma/chuong.forma) → [spec](../src/assets/cemetery/chuong.json) → [chuong.glb](../src/assets/cemetery/chuong.glb): 54.332 byte, 910 tam giác. Người Gác Chuông lùn, vai rộng, ôm chày.
- [giay.forma](../src/assets/cemetery/forma/giay.forma) → [spec](../src/assets/cemetery/giay.json) → [giay.glb](../src/assets/cemetery/giay.glb): 56.736 byte, 964 tam giác. Người Giấy phẳng, tay dang ngang.
- [non.forma](../src/assets/cemetery/forma/non.forma) → [spec](../src/assets/cemetery/non.json) → [non.glb](../src/assets/cemetery/non.glb): 56.248 byte, 928 tam giác. Nón Cao mảnh, cao vống, tay chạm đất.
- [gieng.forma](../src/assets/cemetery/forma/gieng.forma) → [spec](../src/assets/cemetery/gieng.json) → [gieng.glb](../src/assets/cemetery/gieng.glb): 82.296 byte, 1.382 tam giác. Người Dưới Giếng bò bốn chi, tay dài.
- [domdom.forma](../src/assets/cemetery/forma/domdom.forma) → [spec](../src/assets/cemetery/domdom.json) → [domdom.glb](../src/assets/cemetery/domdom.glb): 149.672 byte, 2.512 tam giác. Đom Đóm Người, chỉ gồm các đốm sáng.
- [trang.forma](../src/assets/cemetery/forma/trang.forma) → [spec](../src/assets/cemetery/trang.json) → [trang.glb](../src/assets/cemetery/trang.glb): 92.860 byte, 1.550 tam giác. Áo Trắng, váy dài lê đất, tay áo quá gối.
- [bong.forma](../src/assets/cemetery/forma/bong.forma) → [spec](../src/assets/cemetery/bong.json) → [bong.glb](../src/assets/cemetery/bong.glb): 62.256 byte, 996 tam giác. Bóng Mình, phẳng và tối, cầm vợt.
- [em.forma](../src/assets/cemetery/forma/em.forma) → [spec](../src/assets/cemetery/em.json) → [em.glb](../src/assets/cemetery/em.glb): 86.352 byte, 1.448 tam giác. Em Trốn Tìm nhỏ, đầu to hai búi tóc, cầm chong chóng.
- [nhang.forma](../src/assets/cemetery/forma/nhang.forma) → [spec](../src/assets/cemetery/nhang.json) → [nhang.glb](../src/assets/cemetery/nhang.glb): 85.156 byte, 1.456 tam giác. Bà Hàng Nhang gánh hai thúng nhang.
- [thay.forma](../src/assets/cemetery/forma/thay.forma) → [spec](../src/assets/cemetery/thay.json) → [thay.glb](../src/assets/cemetery/thay.glb): 74.040 byte, 1.258 tam giác. Thầy Đồ ngồi sau bàn viết, cuộn giấy dài.
- [ruoc.forma](../src/assets/cemetery/forma/ruoc.forma) → [spec](../src/assets/cemetery/ruoc.json) → [ruoc.glb](../src/assets/cemetery/ruoc.glb): 102.628 byte, 1.800 tam giác. Đám Rước Đèn, bốn người nối đuôi, đèn cá chép.

### Thư viện nhân vật CLB: Ninja Lead và Chó Vàng

Hai nhân vật gốc của Badminton Arcade, do Arcade 3D Artist dựng bằng Forma và bàn giao ngày 21/12/2026. Asset thuộc dự án, không dùng nguồn hoặc giấy phép bên ngoài. **Hiện chỉ nằm trong thư viện asset, chưa được spawn vào cảnh CLB hay gọi từ `lobby.ts` / `App.tsx`.**

| Nhân vật | Forma | GLB | Byte GLB | Tam giác | Khớp | Kiểm tra |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Ninja Lead | `src/assets/club/forma/ninja-lead.forma` | `src/assets/club/ninja-lead.glb` | 90.780 | 5.412 | 12 | 21/12/2026 |
| Chó Vàng | `src/assets/club/forma/vietnamese-dog.forma` | `src/assets/club/vietnamese-dog.glb` | 64.476 | 3.448 | 19 | 21/12/2026 |

- Spec đi kèm: `src/assets/club/ninja-lead.json` và `src/assets/club/vietnamese-dog.json`, ghi SHA-256 của GLB/Forma, kích thước, bounds, thứ tự node và hierarchy.
- Cả hai GLB dùng vertex color `COLOR_0`, không có texture hay material rời. Hướng mặt mặc định là `+Z`, trục lên `+Y`, gốc đặt ở mặt đất.
- Ninja Lead: `Chassis`, `Steering`, `WheelFront`, `WheelRear`, `SignalLeft`, `SignalRight`, `Skirt`, `Torso`, `Head`, `HoodTail`, `SleeveL`, `SleeveR`.
- Chó Vàng: `Body`, `Neck`, `Head`, `Jaw`, `EarL`, `EarR`, `Tail`, `LegFL`, `LegFR`, `LegBL`, `LegBR`, `ShinFL`, `PawFL`, `ShinFR`, `PawFR`, `ShinBL`, `PawBL`, `ShinBR`, `PawBR`.
- Loader dùng chung: `src/clubCharacterLibrary.ts`, có fallback hình học Babylon khi GLB lỗi hoặc chưa tải xong. Helper chuyển động thuần nằm ở `src/ninjaLeadMotion.ts` và `src/villageDogMotion.ts`; phần cập nhật transform mỗi frame nằm trong `src/clubCharacterRig.hot.ts`.
- `node scripts/verify-forma-models.mjs` chỉ kiểm tra các model tĩnh đã có trong danh sách. Hai model khớp động này được kiểm tra riêng bằng `src/clubCharacterLibrary.test.ts` (SHA-256, byte, hierarchy, NullEngine load và fallback), nên không thêm vào danh sách kiểm tra tĩnh.

### Sân khấu concert chữ T và ca sĩ

Bộ đôi gốc của Badminton Arcade, do Arcade 3D Artist dựng bằng Forma và bàn giao ngày 21/12/2026. Asset thuộc dự án, không dùng nguồn hoặc giấy phép bên ngoài.

| Asset | Forma | GLB | Byte GLB | Tam giác | Khớp |
| --- | --- | --- | ---: | ---: | ---: |
| Ca sĩ | `src/assets/concert/forma/singer.forma` | `src/assets/concert/singer.glb` | 96.728 | 6.012 | 11 |
| Sân khấu chữ T | `src/assets/concert/forma/stage.forma` | `src/assets/concert/stage.glb` | 122.504 | 6.948 | 12 |

- Spec đi kèm: `src/assets/concert/singer.json`, `src/assets/concert/stage.json`, ghi SHA-256, kích thước, bounds, node và hierarchy.
- Cả hai dùng vertex color `COLOR_0`, không texture, không material rời. Hướng mặt `+Z`, trục lên `+Y`.
- Ca sĩ: `Pelvis`, `Torso`, `Head`, `NeckRibbon`, `ArmL`, `ForearmL`, `ArmR`, `ForearmR`, `Mic`, `LegL`, `LegR`.
- `NeckRibbon` gắn cố định vào `Torso` (không còn điều khiển xoay riêng mỗi khung hình), nên dải tóc/khăn đỏ đứng yên cùng thân.
- Bốn chùm đèn của sân khấu bắt đúng từ 4 đèn thật trên giàn `LightRigTop` theo toạ độ local của model sân khấu (cặp trong `x=±0.79, y=7.461`, cặp ngoài `x=±4.06, y=5.988`, mặt kính `z=-3.918`), giữ dáng vòm trong cao ngoài thấp; đầu dưới chùm đèn dừng đúng mặt sàn `y=0.85` và bán kính chùm tại sàn phủ tới các góc main deck và mũi catwalk.
- Sân khấu: `Stage`, `LedCenter`, `LedLeft`, `LedRight`, `LedLower`, `LedHeader`, `DeckTrimLed`, `SpeakerL`, `SpeakerR`, `LightRigL`, `LightRigR`, `LightRigTop`.
- Sân khấu đặt trên lô 14 (`B/N2`, `x=-102.6..-74.6, z=55.2..71.4`) tại `(-88.6, 0, 64.2)`, scale `2.145 × 2.925 × 1.391` (yêu cầu ×1.5 mọi trục; chiều cao đủ ×1.5 lên `22.59 m`, còn chiều ngang/sâu bị giới hạn bởi lô 14: rộng `27.20 m`, sâu `13.60 m`, chừa `0.4 m` sát mép lô và `2.2 m` sân trước catwalk cho khán giả), quay mặt về phía nam. Ca sĩ giữ scale `1×`, đứng trên mặt sàn ở `y=2.4863`, catwalk `z=60.305`.
- Loader và fallback nằm trong `src/games/tuan-tour/rendering/stage.ts`; chuyển động mỗi frame nằm trong `src/games/tuan-tour/rendering/animation.hot.ts`; toán nhịp, đèn và đám đông thuần nằm trong `src/games/tuan-tour/rendering/math.ts`.
- `node scripts/verify-forma-models.mjs` kiểm tra riêng hai GLB khớp động này bằng SHA-256, kích thước, danh sách node, tam giác và bounds.

### Nhạc sân khấu concert

- [thien-ly-oi-j97.mp3](../src/assets/concert/audio/thien-ly-oi-j97.mp3): 729.645 byte, MP3 64 kbps / 48 kHz stereo, clip 30 giây của "Thiên Lý Ơi" (J97). Nguồn: file âm thanh do chủ dự án trực tiếp cung cấp để nhúng vào bản dựng sân khấu concert; quyền nhúng/giấy phép thuộc phạm vi sử dụng nội bộ/chủ dự án cung cấp (không phải CC0 công khai — cần thay bằng nhạc có giấy phép phân phối công khai nếu phát hành thương mại); ngày xác minh: `2026-12-23`.
- [song-gio.mp3](../src/assets/concert/audio/song-gio.mp3): ~673 KB, "Sóng Gió" (J97). Nguồn: file do chủ dự án thêm vào thư mục nhạc sân khấu; giấy phép theo phạm vi chủ dự án cung cấp; ngày xác minh: `2026-12-24`.
- [bac-phan.mp3](../src/assets/concert/audio/bac-phan.mp3): ~266 KB, "Bạc Phận" (J97). Nguồn: file do chủ dự án thêm vào thư mục nhạc sân khấu; giấy phép theo phạm vi chủ dự án cung cấp; ngày xác minh: `2026-12-24`.
- [hong-nhan.mp3](../src/assets/concert/audio/hong-nhan.mp3): ~360 KB, "Hồng Nhan" (J97). Nguồn: file do chủ dự án thêm vào thư mục nhạc sân khấu; giấy phép theo phạm vi chủ dự án cung cấp; ngày xác minh: `2026-12-24`.
- Danh sách phát và công thức giảm âm theo khoảng cách nằm ở `src/games/tuan-tour/audio/playlist.ts`; thứ tự phát hiện tại: "Hồng Nhan" → "Bạc Phận" → "Sóng Gió" → "Thiên Lý Ơi", hết bài tự chuyển bài và quay vòng; bài lỗi/thiếu file được bỏ qua. Đổi thứ tự chỉ cần đổi thứ tự các mục trong `concertPlaylist`.
- Trình phát không gian nằm ở `src/games/tuan-tour/audio/player.ts`: tự phát trong sân ngoài trời, mở khoá bằng thao tác đầu tiên nếu trình duyệt chặn autoplay, giảm dần từ `14 m` (100%) tới `48 m` (im lặng), và tạm dừng khi vào trận hoặc chuyển tab.

### Đảo safari

Asset gốc của Badminton Arcade, dựng bằng Forma ngày 23/12/2026, không dùng nguồn hay giấy phép bên ngoài. Nguồn ở `src/assets/safari/forma/<tên>.forma`, spec ở `src/assets/safari/<tên>.json`, model ở `src/assets/safari/<tên>.glb`.

| Asset | Tên | Byte GLB | Tam giác |
| --- | --- | ---: | ---: |
| Voi | `voi` | 44.152 | 702 |
| Hươu cao cổ | `huou` | 69.220 | 1160 |
| Ngựa vằn | `vang` | 109.124 | 1810 |
| Đà điểu | `dadieu` | 33.428 | 532 |
| Sư tử | `sutu` | 39.816 | 652 |
| Tê giác | `tegiac` | 40.272 | 656 |
| Hà mã | `hama` | 40.128 | 646 |
| Hồng hạc | `honghac` | 27.708 | 442 |
| Cá sấu | `casau` | 41.328 | 646 |
| Khỉ | `khi` | 37.916 | 606 |
| Hổ | `ho` | 101.144 | 1704 |
| Heo vòi | `heovoi` | 39.836 | 648 |
| Gấu trúc | `gautruc` | 46.348 | 762 |
| Nai | `nai` | 47.324 | 766 |
| Chim cánh cụt | `canhcut` | 38.040 | 630 |
| Gấu trắng | `gautrang` | 36.144 | 582 |
| Dê núi | `denui` | 43.656 | 700 |
| Gấu nâu | `gaunau` | 36.600 | 604 |
| Lạc đà | `lacda` | 50.224 | 820 |
| Cầy meerkat | `cay` | 31.640 | 504 |
| Trâu | `trau` | 48.836 | 798 |
| Cừu | `cuu` | 32.216 | 520 |
| Sao la | `saola` | 57.792 | 970 |
| Voọc chà vá | `vooc` | 43.408 | 700 |
| Tê tê | `tete` | 51.964 | 842 |
| Gấu trúc đỏ | `gaudo` | 59.064 | 950 |
| Hổ trắng | `hotrang` | 94.600 | 1556 |
| Công | `cong` | 86.740 | 1456 |
| Chuột túi | `chuottui` | 58.992 | 962 |
| Rùa biển | `ruabien` | 45.956 | 782 |
| Hải cẩu | `haicau` | 49.528 | 816 |
| Rồng Komodo | `rongdat` | 38.512 | 612 |
| Rùa khổng lồ | `ruadat` | 45.784 | 754 |
| Okapi | `okapi` | 153.628 | 2434 |
| Báo tuyết | `baotuyet` | 68.500 | 1132 |
| Xe jeep | `jeep` | 123.284 | 2052 |
| Xe địa hình | `buggy` | 76.504 | 1252 |
| Xe Volt | `volt` | 227.096 | 3904 |
| Đạo cụ: trái cây, cá, còi hơi, ngựa vằn bơm hơi, giày | `goods` | 176.076 | 2970 |

- `node scripts/make-safari-forma.mjs [tên ...]` viết lại Forma, spec và GLB từ các khối trong `src/safariParts.ts`; muốn đổi hình thì sửa file đó. Xuất và kiểm tra chung vẫn dùng `scripts/export-forma-models.py` và `scripts/verify-forma-models.mjs`.
- Tên vật liệu là `<nhóm> <màu>`. Mỗi con vật có ba nhóm (`body`, `one`, `two`: thân và hai cặp chân); voi có thêm `trunk` (một đốt vòi, ghép ba đốt thành vòi) và công có thêm `fan` (đuôi xòe). Các nhóm đặt cách nhau 12 m theo trục x để không mất mặt nào; `src/safariModels.ts` đưa chúng về gốc.
- Thiếu hoặc lỗi model nào thì khối Babylon cùng hình ở lại thay chỗ. Kiểm tra bằng `src/safariModels.test.ts`.
- Ảnh trong quầy vé `src/assets/safari/shop/*.webp` (288 × 180) và ảnh 35 loài trong bộ sưu tập `src/assets/safari/album/*.webp` (160 × 160) chụp từ chính model trong `src/assets/safari/soft/`. Đổi model thì chụp lại bằng trang `scripts/model-pictures/index.html`. Ảnh trên bản đồ thành phố là `src/assets/map/safari.webp`.

### Cửa Bên Kia · Cây, quả và zombie

Ngày 26/12/2026, dựng nội bộ bằng Forma 3D 0.4.2, không dùng tài sản ngoài. Hình gốc của mọi model nằm ở `src/doorShapes.ts`, chuyển từ bản mẫu đã duyệt; `node scripts/make-door-forma.mjs [tên ...]` ghi file Forma, spec và GLB. Các nhóm cử động đặt cách nhau theo trục x (12 m trong bản game nạp). Thiếu file nào thì game dùng chính hình trong code đó.

- [duaHau.forma](../src/assets/door/forma/duaHau.forma) → [spec](../src/assets/door/duaHau.json) → [duaHau.glb](../src/assets/door/duaHau.glb): 203.220 byte, 3.878 tam giác, 13 vật liệu. Dưa hấu.
- [ot.forma](../src/assets/door/forma/ot.forma) → [spec](../src/assets/door/ot.json) → [ot.glb](../src/assets/door/ot.glb): 141.800 byte, 2.460 tam giác, 12 vật liệu. Ớt.
- [sauRieng.forma](../src/assets/door/forma/sauRieng.forma) → [spec](../src/assets/door/sauRieng.json) → [sauRieng.glb](../src/assets/door/sauRieng.glb): 272.300 byte, 5.514 tam giác, 15 vật liệu. Sầu riêng.
- [chuoi.forma](../src/assets/door/forma/chuoi.forma) → [spec](../src/assets/door/chuoi.json) → [chuoi.glb](../src/assets/door/chuoi.glb): 102.396 byte, 1.806 tam giác, 13 vật liệu. Chuối.
- [chomChom.forma](../src/assets/door/forma/chomChom.forma) → [spec](../src/assets/door/chomChom.json) → [chomChom.glb](../src/assets/door/chomChom.glb): 283.400 byte, 5.154 tam giác, 14 vật liệu. Chôm chôm.
- [sen.forma](../src/assets/door/forma/sen.forma) → [spec](../src/assets/door/sen.json) → [sen.glb](../src/assets/door/sen.glb): 139.356 byte, 2.656 tam giác, 11 vật liệu. Sen.
- [zombie.forma](../src/assets/door/forma/zombie.forma) → [spec](../src/assets/door/zombie.json) → [zombie.glb](../src/assets/door/zombie.glb): 544.456 byte, 10.304 tam giác, 34 vật liệu. Zombie thường.
- [zombie-toc.forma](../src/assets/door/forma/zombie-toc.forma) → [spec](../src/assets/door/zombie-toc.json) → [zombie-toc.glb](../src/assets/door/zombie-toc.glb): 544.452 byte, 10.304 tam giác, 34 vật liệu. Zombie áo đỏ sẫm.
- [gate.forma](../src/assets/door/forma/gate.forma) → [spec](../src/assets/door/gate.json) → [gate.glb](../src/assets/door/gate.glb): 488.740 byte, 8.426 tam giác, 12 vật liệu. Cổng đá, dùng cho cả hai bên.
- [key.forma](../src/assets/door/forma/key.forma) → [spec](../src/assets/door/key.json) → [key.glb](../src/assets/door/key.glb): 530.108 byte, 10.062 tam giác. Mảnh chìa khóa, chìa lớn và ổ khóa của cổng.

### Casilô — mô hình Forma 3D và bảng tầng

Casilô là công trình gốc của Badminton Arcade, dựng bằng Forma 3D ngày 25/12/2026; không dùng nguồn hay giấy phép bên ngoài. Mô hình mặt ngoài đã được chủ dự án góp ý và chỉnh lại theo phong cách khu trò chơi cờ bạc mở: toà nhà bốn tầng ốp tường kính trên cả bốn mặt (khung vàng, mullion, cột trụ góc), đèn LED nhấp nháy chạy dọc các tầng, dọc tháp biển hiệu và mái, cùng biển hiệu cờ bạc bằng chữ LED điểm ảnh và ký hiệu: `CASILÔ`, bốn chất bài ♠ ♥ ♦ ♣, `777` kèm xúc xắc, `LUCKY`, `CASINO`. Chủ dự án đã duyệt mô hình và cho phép bắt đầu gameplay Xì dách. Mô hình gồm 16 tệp: mặt ngoài, sảnh, ba tầng trên và 11 khu vực trò chơi được bày đầy đủ (Xì dách, Hold’em đầu người, Tiến lên, cờ vua, Cờ tướng, bowling mười pin thu gọn, bi-a 8 bi, phi tiêu 501, domino, bi-a ô bàn, khúc côn cầu hơi). Trong bảng tầng, sáu khu đã chơi được — **Xì dách**, **Hold’em đầu người** và **Tiến lên miền Nam** ở Tầng 1, cùng **Bowling mười pin**, **Cờ tướng** và **Cờ vua** ở Tầng 2 (nút **Chơi Xì dách / Play Xì dách**, **Chơi Hold’em / Play Hold'em**, **Chơi Tiến lên / Play Tiến lên**, **Chơi Bowling / Play Bowling**, **Chơi Cờ tướng / Play Cờ tướng** và **Chơi Cờ vua / Play Cờ vua** mở bàn; spec `xi-dach.json`, `holdem.json`, `tien-len.json`, `bowling.json`, `xiangqi.json` và `chess.json` ghi `playable: true`); năm khu còn lại vẫn hiển thị **Coming soon / Sắp ra mắt**, không có nút mở phiên chơi.

- Nguồn hình học dùng chung: `src/casiloLayout.ts` (mặt bằng 28 × 14 m = 392 m², bốn tầng cao lần lượt `0`, `4.5`, `8.4`, `12.3 m`, trần `4.2 / 3.6 / 3.6 / 3.6 m`, 11 trạm trò chơi, toạ độ đặt prop, yaw, vùng va chạm và điểm đứng xem).
- `.forma` gốc trong `src/assets/casilo/forma/`, spec JSON `src/assets/casilo/<tên>.json`, GLB `src/assets/casilo/<tên>.glb`. Hệ mét, trục +Y lên, mặt tiền quay −Z (phía nam); thân nhà cục bộ trong `x −14..14`, `z −7..7`, mái kết thúc ở cao độ `16.06 m`, đỉnh tháp biển hiệu `18.7 m`. Cửa vào rộng 3.2 m, cao 2.8 m. Các tệp không có texture; vật liệu có tên riêng và màu trong spec. Bảy vật liệu LED (`ledGold`, `ledAmber`, `ledWhite`, `ledPink`, `ledCyan`, `ledRed`, `ledGreen`) được khai báo cùng màu trong `src/casiloLayout.ts`; `src/casiloLeds.ts` gom các vật liệu LED từ GLB hoặc bản dự phòng và `src/casiloLeds.hot.ts` nhấp nháy màu emissive từng khung hình (không cấp phát; chế độ giảm chuyển động giữ đèn sáng đều).
- `node scripts/make-casilo-forma.mjs` sinh lại cả 16 `.forma`, spec và GLB bằng `npx --yes forma-3d@0.4.2 eval --strict --out` rồi đóng gói bằng `python3 scripts/pack-forma-stall.py`. `node scripts/verify-forma-models.mjs` kiểm tra vật liệu, số tam giác, biên, pháp tuyến và nạp NullEngine từng GLB.

| Tên | GLB (byte) | Tam giác | Khối |
| --- | ---: | ---: | ---: |
| `exterior` | 999.152 | 17.560 | 904 |
| `lobby` | 323.204 | 5.826 | 232 |
| `floor-1` | 131.956 | 2.318 | 92 |
| `floor-2` | 126.496 | 2.152 | 92 |
| `floor-3` | 245.592 | 4.292 | 166 |
| `xi-dach` | 97.768 | 1.794 | 67 |
| `holdem` | 123.964 | 2.312 | 77 |
| `tien-len` | 75.388 | 1.330 | 63 |
| `chess` | 159.992 | 2.930 | 126 |
| `xiangqi` | 242.688 | 4.724 | 96 |
| `bowling` | 196.608 | 3.696 | 112 |
| `pool` | 68.912 | 1.146 | 42 |
| `darts` | 70.392 | 1.224 | 51 |
| `dominoes` | 85.124 | 1.460 | 71 |
| `carrom` | 45.656 | 722 | 40 |
| `air-hockey` | 55.072 | 936 | 31 |

Tổng GLB: 3.047.964 byte, 54.422 tam giác; đo và kiểm tra ngày 26/12/2026.

- Trình xem trong game: `src/casiloPreview.ts` (cảnh Babylon, camera orbit, cắt riêng trần của tầng đang xem) + `src/casiloPreview.hot.ts` (chỉ gọi `scene.render()`, không cấp phát), `src/casiloView.ts` (góc camera và danh sách model), `src/casiloModels.ts` (URL GLB), `src/CasiloOverlay.tsx` + `src/casiloViewer.css` (hộp thoại bảng tầng, điều khiển xoay/zoom, nhãn EN/VI), mở từ tab Phố của Menu.
- Sơ đồ lối vào và chuyển tầng nằm cùng gói model: `src/assets/casilo/floor-transition.svg` (cửa nam → Sảnh Mơ → bảng tầng/thang máy → ba tầng trên, 11 phòng).
- Dự phòng Babylon: `src/casiloFallback.ts` dựng lại toà nhà, từng tầng, phòng, cửa, biển hiệu, mái và 11 trạm bằng khối khi GLB chưa tải xong hoặc lỗi; GLB thay thế khi sẵn sàng. Fallback được thử bằng NullEngine trong `src/casilo.test.ts`, cùng kiểm tra layout, spec và góc nhìn; giao diện được thử trong `src/CasiloOverlay.test.tsx`.
- Vị trí trong thành phố: khu đất riêng 28 × 14 m `x −136.5..−108.5, z 12..26` (tâm `(−122.5, 19)`), đối diện nghĩa trang, đã được chủ dự án chốt (phương án A). Khu đất nằm trọn giữa bốn con đường, không chạm đường nào; hai lô trống 10 và 11 nhường chỗ cho Casilô và rời khỏi danh sách lô trống, các lô còn lại giữ nguyên số. Công trình được đăng ký ở `src/cityPlan.ts` (lô `play` không số), `src/walkmap.ts` (vật rắn, vùng cấm đi, điểm dừng `casilo` trước cửa nam), `src/cityPlaces.ts` + `src/cityPlaceArt.ts` + `src/assets/map/casilo.webp` (bản đồ thành phố), `src/cityGround.ts` (bản đồ và radar góc màn hình), `scripts/map-items/` (mặt đất và mô hình bản đồ), `src/walkway.ts` + `src/casiloCity.ts` (cảnh 3D: GLB mặt ngoài `exterior.glb` thay dự phòng khi tải xong, một đèn marquee trước cửa, toà nhà tham gia hệ lộ xuyên `seeThrough`), `src/App.tsx` + `src/i18n.ts` / `src/i18n.vi.ts` (nút bước vào mở bảng tầng). Kiểm tra bằng `src/casiloCity.test.ts`: khoảng cách tới đường, nhà dân, công viên diều, nghĩa trang và cầu, đường đi bộ tới cửa và các bản đồ.

#### Casilô — Xì dách: luật, phiên 1v1 và bàn chơi

- Luật thuần và bảng chia bài tất định: `src/casiloXiDach.ts` (bộ bài 52 lá, xào theo hạt giống mulberry32, cách tính A = 1 hoặc 11, xì bàng / xì dách / ngũ linh, reducer bất biến cho `bet`, `hit`, `stand`, `nextHand`, lỗi luật có mã, khung nhìn đã lược bỏ theo từng chỗ ngồi, bot chỉ đọc khung nhìn của mình). Luật nhà cái đã chốt: nhà cái rút khi dưới 15 điểm và dừng từ 15 trở lên; xếp hạng xì bàng > xì dách > ngũ linh > tay thường; hòa thì trả cược (chính sách `XI_DACH_POLICY` trong `src/casiloXiDach.ts`, nêu rõ trong khung trợ giúp của bàn và bám theo hằng số này khi đổi luật).
- Chip chơi chỉ nằm trong ván đấu: mỗi bên 100 chip, nhà con cược 5/10/20, bên thắng lấy tiền cược; bên không đủ 5 chip thua ván đấu. Không có phí vào bàn, không lưu số dư, không giao dịch Xu hay trả thưởng. Mỗi ván đấu (kể cả khi đổi ván) đặt lại 100/100.
- Giao thức phiên có phiên bản: `src/multiplayer/casiloProtocol.ts` (v1, `/ws/casilo`, lệnh `casilo_create` / `casilo_join` / `casilo_action` / `casilo_rematch` / `casilo_leave`; mọi khung kiểm tra phiên bản, trò chơi, mã phòng, mã trận, số thứ tự, loại lệnh và mức cược). Máy chủ chỉ gửi khung nhìn đã lược bỏ của từng chỗ ngồi (`casilo_view`), không bao giờ gửi bài đối thủ, tổng điểm đối thủ hay bộ bài còn lại.
- Máy chủ có thẩm quyền: `server/casiloCore.ts` (`CasiloRoomEngine`) giữ bộ bài, xào bài, phát bài, chuyển luật và kết quả; kiểm tra người gửi, phòng, trò chơi, giai đoạn, lượt, nước hợp lệ, mức cược và số thứ tự chống phát lại; giới hạn 2 chỗ, tốc độ gửi, kích thước khung và số phòng; thời gian ân hạn kết nối lại 20 s (hết hạn thì xử thua), tự động dùng nước hợp lệ khi quá hạn lượt, đóng phòng khi bỏ ván quá 2 phút hoặc quá tuổi phòng; đổi ván khi cả hai bên đồng ý và hoán đổi vai nhà con/nhà cái. Định tuyến `/ws/casilo` ở `server/roomManager.ts` (Node) và `worker/index.ts` (Durable Object).
- Khách trình duyệt: `src/multiplayer/casiloClient.ts` (một WebSocket một chỗ ngồi, kết nối lại bằng mã ghế trong thời gian ân hạn, đánh số thứ tự lệnh từ 1 sau mỗi lần kết nối lại).
- Giao diện: `src/XiDachTable.tsx` + `src/xiDachTable.css` (hộp thoại mở phía trên bảng tầng Casilô; bài mình ở dưới, đối thủ ở trên, bài úp khi chưa ngửa; nút cược, rút thêm, dừng, ván tiếp, đổi ván, rời bàn; trợ giúp luật theo đúng chính sách; mọi nút tối thiểu 44 px; nhãn EN/VI trong `src/i18n.ts` và `src/i18n.vi.ts`; chế độ chơi với máy và phòng 1v1 bạn bè).
- Kiểm tra: `src/casiloXiDach.test.ts` (điểm A, xì bàng/xì dách/ngũ linh, luật nhà cái, hòa, cháy, trọn ván, lỗi luật, khung nhìn lược bỏ không chứa bài đối thủ/bộ bài, bot chỉ dùng khung nhìn), `src/multiplayer/casiloProtocol.test.ts`, `server/casiloCore.test.ts` (giả lập đồng hồ: chỗ ngồi, lượt, chống gian lận/phát lại, hết hạn ân hạn, xử thua, quá hạn lượt, phòng bỏ không, hủy), `src/multiplayer/casilo.integration.test.ts` (hai kết nối WebSocket thật qua `/ws/casilo`, chơi trọn ván đấu, đổi ván hoán đổi vai, kết nối lại, xử thua) và `src/XiDachTable.test.tsx`.

#### Casilô — Hold’em đầu người (Heads-up No-Limit Texas Hold’em)

- Luật thuần: `src/casiloHoldem.ts` — bộ bài 52 lá, xào tất định theo hạt giống riêng; hai chỗ ngồi heads-up, mỗi bên 100 chip chơi, cược nhỏ 2 / cược lớn 4; nút (cược nhỏ) đi trước trước khi mở bài, cược lớn đi trước sau khi mở bài; nút xoay vòng mỗi ván. Nước đi `fold / check / call / bet / raise` (tới mức cam kết trong vòng) `/ allIn` và `nextHand`; tố thiểu bằng mức tố trước đó; tất tay ngắn hơn mức tố tối thiểu vẫn hợp lệ nhưng không mở lại vòng tố; phần chip thừa không có người theo được trả lại ngay. Đánh giá tay 5 lá từ 7 lá (mậu thầu → sảnh → thùng → cù lũ → tứ quý → thùng phá sảnh, sảnh A-2-3-4-5 tính cao nhất là 5), so bài bằng hạng rồi kicker; hòa chia bồn (chip lẻ về chỗ cược lớn). Khung nhìn lược bỏ theo chỗ ngồi (chỉ bài riêng và tay mạnh nhất của mình; bài đối thủ và bộ bài không bao giờ gửi đi; chỉ ngửa cả hai bài ở vòng so bài, bỏ bài thì không ngửa). Bot pháp lý `holdemBotChoice` chỉ đọc khung nhìn.
- Giao thức dùng chung phiên bản Casilô v1 (`src/multiplayer/casiloProtocol.ts`): `game: 'holdem'` cho `casilo_create` / `casilo_join`; khung `casilo_joined` / `casilo_view` mang thêm trường `game` và khung nhìn Hold’em riêng (`isHoldemView`); từ vựng lệnh Hold’em tách khỏi Xì dách (gửi lệnh sai trò chơi → `illegal_action`, mã phòng khác trò chơi → `wrong_game`, mức cược sai → `bad_amount`).
- Máy chủ: `server/casiloCore.ts` (`CasiloRoomEngine`) chạy cả hai trò chơi bằng reducer chung — với Hold’em: xào bài của máy chủ mỗi ván, tự động kiểm tra/bỏ bài khi quá hạn lượt (kiểm tra nếu miễn phí, bỏ nếu đang bị cược), tự chia ván kế khi hết thời gian giữa ván, xử thua sau thời gian ân hạn mất kết nối, đổi ván khi cả hai đồng ý (giữ chỗ ngồi, đặt lại 100/100, nút bắt đầu lại từ chỗ 0).
- Giao diện: `src/HoldemTable.tsx` + phần `.he-*` trong `src/casiloTable.css` (hộp thoại chung `casilo-table-dialog`); đối thủ ở trên, năm lá giữa bàn và bồn ở giữa, bài riêng ở dưới; thanh hành động Bỏ / Xem bài / Theo N / thanh trượt mức cược + Cược/Tố tới X / Tất tay / Ván tiếp; vị trí Nút·Cược nhỏ và Cược lớn; tên tay mạnh nhất theo từng ngôn ngữ; trợ giúp luật đọc từ hằng số; nút tối thiểu 44 px; đủ nhãn EN/VI. Bàn ngoại tuyến chạy với máy; bàn 1v1 bạn bè qua mã phòng dùng chung `src/multiplayer/casiloClient.ts`.
- Kiểm tra: `src/casiloHoldem.test.ts` (52 lá + xào, 9 hạng tay, sảnh bánh xe, kicker, chia bồn, thứ tự nút và cược mù, tối thiểu/tối đa tố, tất tay + hoàn chip thừa, tất tay ngắn, lỗi luật, khung nhìn lược bỏ, bot trọn ván), `server/casiloHoldemCore.test.ts` (chỗ ngồi, chia bài, showdown, đổi ván, lệnh gian lận/phát lại, quá hạn lượt tự động, kết nối lại, xử thua, hết hạn phòng, giới hạn tốc độ), phần Hold’em trong `src/multiplayer/casiloProtocol.test.ts`, `src/multiplayer/casilo.integration.test.ts` (hai tab WebSocket thật, riêng tư bài, verdict, đổi ván) và `src/HoldemTable.test.tsx`.

#### Casilô — Tiến lên miền nam (Southern Vietnamese Tiến lên)

- Luật thuần: `src/casiloTienLen.ts` — bộ bài 52 lá, xào tất định theo hạt giống riêng; hai chỗ ngồi mỗi bên 13 lá (26 lá còn lại nằm trong xấp, không quay lại); thứ tự 3 < 4 < … < K < A < 2 (heo cao nhất), cùng số thì ♠ < ♣ < ♦ < ♥. Bộ: lẻ, đôi, sám cô, tứ quý, sảnh từ 3 lá liên tiếp trở lên từ 3 đến A (không có 2, không vòng). Chặn cùng loại cùng số lá và lớn hơn; tứ quý chặt heo lẻ hoặc đôi heo (hoặc tứ quý nhỏ hơn), không gì khác chặt được tứ quý. Bỏ lượt khi đang bị chặn thì người vừa đánh dẫn ván mới; người dẫn không được bỏ lượt. Nước đầu tiên của trận: người giữ 3♠ đi trước và phải đánh bộ có 3♠ (nếu 3♠ rơi vào nửa xấp không chia, luật chia đổi nó vào tay nhà con thứ hai để luôn có người mở). Mỗi bên 100 chip chơi, mỗi ván bên thắng lấy 25 chip của bên thua (chỉ lấy tới mức bên thua còn); bên không còn đủ 25 chip thua ván đấu. Chip chơi chỉ tồn tại trong ván đấu, không lưu số dư, không đổi Xu. Bot chỉ đọc khung nhìn đã che bài của mình.
- Giao thức dùng chung phiên bản Casilô v1 (`src/multiplayer/casiloProtocol.ts`): `game: 'tien-len'` cho `casilo_create` / `casilo_join`; khung `casilo_joined` / `casilo_view` mang trường `game` và khung nhìn Tiến lên riêng (`isTienLenView`); lệnh mới `{ type: 'play', cards }` (1–13 lá không trùng) và `{ type: 'pass' }`, dùng chung `nextHand`; lệnh sai trò chơi → `illegal_action`, mã phòng khác trò chơi → `wrong_game`.
- Máy chủ: `server/casiloCore.ts` (`CasiloRoomEngine`) chạy cả ba trò chơi bằng reducer chung — với Tiến lên: xào bài của máy chủ mỗi ván, tự đánh theo bot hợp lệ khi quá hạn lượt (kể cả tự chia ván kế giữa ván), xử thua sau thời gian ân hạn mất kết nối, đổi ván khi cả hai đồng ý (đặt lại 100/100, ván 1, người giữ 3♠ mở).
- Giao diện: `src/TienLenTable.tsx` + phần `.tl-*` trong `src/casiloTable.css` (hộp thoại chung `casilo-table-dialog`); đối thủ ở trên với 13 lá úp (ngửa ra khi ván kết thúc), bài trên bàn ở giữa, 13 lá của mình ở dưới dạng nút bấm chọn được (44×62 px, `aria-pressed`); nút Đánh (chỉ bật khi bộ đã chọn hợp lệ), Bỏ lượt, Gợi ý, Bỏ chọn, Ván tiếp, Chơi lại, Đổi ván, Rời bàn; trợ giúp luật đọc theo hằng số; nhãn EN/VI trong `src/i18n.ts` và `src/i18n.vi.ts` (`casilo.tienLen`); chế độ ngoại tuyến với máy và phòng 1v1 qua `/ws/casilo` (Node và Cloudflare Worker).
- Kiểm tra: `src/casiloTienLen.test.ts` (xếp thứ tự lá, bộ hợp lệ/không hợp lệ, chặn cùng loại, tứ quý chặt heo, bỏ lượt mở ván, luật mở 3♠, xử ván/trận, khung nhìn lược bỏ, bot trọn trận), `server/casiloTienLenCore.test.ts` (chỗ ngồi, chia 13+13, riêng tư bài, chống lệnh sai lượt/sai trò chơi/phát lại, quá hạn lượt, kết nối lại, xử thua, hết hạn phòng, giới hạn tốc độ), phần Tiến lên trong `src/multiplayer/casiloProtocol.test.ts`, `src/multiplayer/casilo.integration.test.ts` (hai kết nối WebSocket thật, riêng tư bài, trọn trận tới phán quyết máy chủ, đổi ván) và `src/TienLenTable.test.tsx`.

#### Casilô — Bowling mười pin (ten-pin bowling)

- Luật thuần: `src/casiloBowling.ts` — hai chỗ ngồi (`player` = ghế 0, `dealer` = ghế 1) trên một đường bóng, mỗi bên chơi ván mười khung của riêng mình; trong mỗi khung hai bên thay phiên: ghế `player` ném khung trước rồi tới `dealer`, lần lượt khung 1 đến khung 10. Mỗi khung mười pin; khung 1–9 được ném tối đa hai lần (strike khi lần đầu đổ cả 10); khung 10 dựng lại đủ pin sau strike hoặc spare và cho ném lần thứ ba (tối đa 3 lần). Tính điểm cổ điển: strike = 10 cộng hai lần ném kế tiếp, spare = 10 cộng lần ném kế tiếp, khung thường tính đúng số pin đổ; bảng điểm hiện ký hiệu `X`, `/`, `-` và điểm cộng dồn. Mỗi lần ném, người chơi chọn một **kiểu ném**: Thẳng (`straight`), Xoáy (`hook`), Mạnh (`power`); máy chủ giữ **dòng pin bí mật** (giá trị 0..99 từ hạt giống riêng, 96 giá trị mỗi ván đấu); hồ sơ kiểu ném quyết định số pin đổ từ giá trị kế tiếp và số pin còn đứng: tỉ lệ strike khi đủ pin lần lượt 35% / 55% / 45%, tỉ lệ spare khi còn pin 72% / 60% / 67%; ném hỏng luôn để lại ít nhất một pin. Không có bí mật nào rời máy chủ: khung nhìn chỉ có bảng điểm công khai, số pin đang đứng và kết quả đã ném. Chip chơi chỉ tồn tại trong ván đấu: mỗi bên 100 chip, mỗi ván bên điểm cao hơn lấy 25 chip của bên kia (chỉ lấy tới mức bên thua còn), bằng điểm thì hòa (không ai mất chip); bên không còn đủ 25 chip thua ván đấu. Không lưu số dư, không đổi Xu. Bot chỉ đọc khung nhìn của mình: Xoáy khi đủ pin, Thẳng khi còn pin (và xin ván kế giữa hai ván).
- Giao thức dùng chung phiên bản Casilô v1 (`src/multiplayer/casiloProtocol.ts`): `game: 'bowling'` cho `casilo_create` / `casilo_join`; khung `casilo_joined` / `casilo_view` mang trường `game` và khung nhìn Bowling riêng (`isBowlingView`); lệnh mới `{ type: 'roll', delivery }` (một trong ba kiểu ném), dùng chung `nextHand` để xin ván kế giữa hai ván; lệnh sai trò chơi → `illegal_action`, mã phòng khác trò chơi → `wrong_game`.
- Máy chủ: `server/casiloCore.ts` (`CasiloRoomEngine`) chạy cả bốn trò chơi bằng reducer chung — với Bowling: dòng pin của máy chủ mỗi ván (không gửi ra ngoài), tự ném theo bot hợp lệ khi quá hạn lượt (kể cả tự xin ván kế giữa hai ván), xử thua sau thời gian ân hạn mất kết nối, đổi ván khi cả hai đồng ý (đặt lại 100/100, ván 1, người chơi ném khung đầu).
- Giao diện: `src/BowlingTable.tsx` + phần `.bw-*` trong `src/casiloTable.css` (hộp thoại chung `casilo-table-dialog`); đối thủ ở trên với bảng điểm mười khung, đường bóng ở giữa với giàn 10 pin (pin còn đứng sáng) và dòng kết quả lần ném, bảng điểm của mình ở dưới; ba nút kiểu ném (tên kiểu + tỉ lệ strike/spare đọc từ hằng số), nút Ván tiếp, Chơi lại, Đổi ván, Rời bàn; nút tối thiểu 44 px; nhãn EN/VI trong `src/i18n.ts` và `src/i18n.vi.ts` (`casilo.bowling`); chế độ ngoại tuyến với máy và phòng 1v1 qua `/ws/casilo` (Node và Cloudflare Worker).
- Kiểm tra: `src/casiloBowling.test.ts` (hồ sơ kiểu ném và ngưỡng, pin đứng qua strike/spare/hỏng, tính đầy đủ của khung và khung 10, bảng điểm 300/150/khung hở/treo, dòng pin tất định, reducer, hòa, xử ván/trận, khung nhìn lược bỏ không chứa dòng pin, bot trọn trận), `server/casiloBowlingCore.test.ts` (chỗ ngồi, khung nhìn, riêng tư dòng pin, chống lệnh sai lượt/sai kiểu ném/sai trò chơi/phát lại, quá hạn lượt, kết nối lại, xử thua, hết hạn phòng, giới hạn tốc độ), phần Bowling trong `src/multiplayer/casiloProtocol.test.ts`, `src/multiplayer/casilo.integration.test.ts` (hai kết nối WebSocket thật, riêng tư dòng pin, trọn trận tới phán quyết máy chủ, đổi ván) và `src/BowlingTable.test.tsx`.

#### Casilô — Cờ tướng (xiangqi)

- Luật thuần: `src/casiloXiangqi.ts` — bàn 9 cột × 10 hàng; ghế `player` (ghế 0) cầm quân Đỏ ở dưới và đi trước, ghế `dealer` (ghế 1) cầm quân Đen ở trên; hai bên thay phiên mỗi bên một nước. Cung Đỏ ở x 3..5, y 0..2; cung Đen ở x 3..5, y 7..9; sông giữa y 4 và y 5. Quân: tướng (K), sĩ (A), tượng (E), mã (H), xe (R), pháo (C), binh/tốt (P). Xe đi thẳng; mã đi hình chữ L có cản chân; tượng đi chéo hai ô, mắt tượng bị chặn thì không đi, không qua sông; sĩ đi chéo một ô trong cung; tướng đi một ô ngang/dọc trong cung và hai tướng không được đối mặt trên cùng cột trống (coi như bị chiếu); pháo đi như xe nhưng muốn ăn quân phải nhảy qua đúng một quân; binh đi thẳng tới, qua sông được đi ngang thêm, không đi lùi. Bên không còn nước hợp lệ thì thua ván dù đang bị chiếu (chiếu bí) hay không (hết nước đi). Ván có 120 nước không ăn quân và không có binh/tốt tiến lên phía trước thì hòa; ba ván hòa liên tiếp thì ván đấu hòa. Mỗi bên 100 chip chơi; mỗi ván bên thắng lấy 25 chip của bên kia (chỉ tới mức bên thua còn), ván hòa trả cược (không ai mất chip); bên không đủ 25 chip thua ván đấu. Không lưu số dư, không đổi Xu. Bot luật chơi alpha-beta độ sâu 3 trên bàn công khai (tướng 100000, xe 900, pháo 450, mã 400, tượng/sĩ 200, binh 100 cộng thưởng tiến quân), chỉ đọc khung nhìn của mình.
- Giao thức dùng chung phiên bản Casilô v1 (`src/multiplayer/casiloProtocol.ts`): `game: 'xiangqi'` cho `casilo_create` / `casilo_join`; khung `casilo_joined` / `casilo_view` mang trường `game` và khung nhìn Cờ tướng riêng (`isXiangqiView`, gồm bàn 90 ô, nước đi cuối, cờ chiếu, lịch sử hòa); lệnh mới `{ type: 'move', from, to }` với hai ô phải nằm trong bàn, dùng chung `nextHand` để xin ván kế giữa hai ván; lệnh sai trò chơi → `illegal_action`, mã phòng khác trò chơi → `wrong_game`.
- Máy chủ: `server/casiloCore.ts` (`CasiloRoomEngine`) chạy cả năm trò chơi bằng reducer chung — với Cờ tướng: trọng tài từng nước (sai lượt, nước không hợp lệ, tự đưa tướng vào chiếu, phát lại, lệnh trò khác đều bị từ chối), tự đi nước hợp lệ theo bot khi quá hạn lượt, xử thua sau thời gian ân hạn mất kết nối, đổi ván khi cả hai đồng ý (đặt lại 100/100, ván 1, Đỏ đi trước).
- Giao diện: `src/XiangqiTable.tsx` + phần `.xq-*` trong `src/casiloTable.css` (hộp thoại chung `casilo-table-dialog`); bàn 9×10 với 90 nút ô cờ (cao 44 px, rộng ~35 px trên điện thoại 390 px — lưới 9 cột), quân Đỏ/Đen bằng chữ Hán (帥仕相傌俥炮兵 / 將士象馬車砲卒), chọn quân rồi chạm ô hợp lệ đã thắp sáng để đi, nút Gợi ý chọn quân theo nước bot đề xuất và thắp sáng đích đến, nút Bỏ chọn, Ván tiếp, Chơi lại, Đổi ván, Rời bàn; băng báo chiếu tướng, dòng nước đi cuối, bảng kết quả; trợ giúp luật đọc theo hằng số; nhãn EN/VI trong `src/i18n.ts` và `src/i18n.vi.ts` (`casilo.xiangqi`); chế độ ngoại tuyến với máy và phòng 1v1 qua `/ws/casilo` (Node và Cloudflare Worker).
- Kiểm tra: `src/casiloXiangqi.test.ts` (bố cục ban đầu, đi của xe/mã/tượng/sĩ/tướng/pháo/binh, chặn chân mã, mắt tượng, cấm qua sông, pháo nhảy đúng một quân, chiếu từ xe/pháo/mã/binh và hai tướng đối mặt, không tự đưa tướng vào chiếu, chiếu bí, hết nước đi, hòa 120 nước, ba ván hòa, xử ván/trận, khung nhìn, bot trọn trận), `server/casiloXiangqiCore.test.ts` (chỗ ngồi, khung nhìn, chống lệnh sai lượt/sai nước/sai trò chơi/phát lại, quá hạn lượt, kết nối lại, xử thua, hết hạn phòng, giới hạn tốc độ, trận do bot lái tới phán quyết máy chủ, đổi ván), phần Cờ tướng trong `src/multiplayer/casiloProtocol.test.ts`, `src/multiplayer/casilo.integration.test.ts` (hai kết nối WebSocket thật, trọng tài trận đấu, đổi ván) và `src/XiangqiTable.test.tsx`.
#### Casilô — Cờ vua (chess)

- Luật thuần: `src/casiloChess.ts` — bàn 8×8; ghế `player` (ghế 0) cầm quân Trắng ở dưới và đi trước, ghế `dealer` (ghế 1) cầm quân Đen ở trên; hai bên thay phiên mỗi bên một nước. Đủ luật cờ vua chuẩn: vua, hậu, xe, tượng, mã, tốt (tốt đi hai ô từ vị trí đầu, ăn chéo); nhập thành hai bên (vua và xe, đường trống, không bị chiếu, không đi xuyên qua ô bị chiếu); ăn tốt qua đường ngay sau khi tốt địch vừa tiến hai ô; phong quân ở hàng cuối thành Hậu/Xe/Tượng/Mã (lệnh phải nêu rõ quân phong, thiếu thì bị từ chối). Nước đi để vua mình bị chiếu là không hợp lệ. Bị chiếu mà hết nước đi là chiếu bí (thua); không bị chiếu mà hết nước đi là hòa (stalemate). Hòa cả khi 100 nửa nước không ăn quân và không đi tốt (luật 50 nước), khi thế cờ lặp lại ba lần (threefold repetition), hoặc khi không bên nào đủ quân chiếu bí (chỉ còn hai vua, hoặc vua và một mã/tượng với vua). Ba ván hòa liên tiếp thì ván đấu hòa. Mỗi bên 100 chip chơi; mỗi ván bên thắng lấy 25 chip của bên kia (chỉ tới mức bên thua còn), ván hòa trả cược (không ai mất chip); bên không đủ 25 chip thua ván đấu. Không lưu số dư, không đổi Xu. Bot alpha-beta độ sâu 2, sắp nước ăn quân trước, lượng giá theo quân và vị trí trung tâm (hậu 900, xe 500, tượng 330, mã 320, tốt 100 cộng thưởng tiến quân/trung tâm), chỉ đọc bàn công khai trong khung nhìn của mình.
- Giao thức dùng chung phiên bản Casilô v1 (`src/multiplayer/casiloProtocol.ts`): `game: 'chess'` cho `casilo_create` / `casilo_join`; khung `casilo_joined` / `casilo_view` mang trường `game` và khung nhìn Cờ vua riêng (`isChessView`: bàn 64 ô, quyền nhập thành, ô en passant, nước đi cuối, lịch sử hòa); lệnh `{ type: 'move', from, to, promotion? }` với `promotion` tùy chọn (Q/R/B/N), dùng chung `nextHand` giữa hai ván; lệnh sai trò chơi → `illegal_action`, mã phòng khác trò chơi → `wrong_game`.
- Máy chủ: `server/casiloCore.ts` (`CasiloRoomEngine`) chạy cả sáu trò chơi bằng reducer chung — với Cờ vua: trọng tài từng nước (sai lượt, nước không hợp lệ, tự đưa vua vào chiếu, phong quân sai, phát lại, lệnh trò khác đều bị từ chối), tự đi nước hợp lệ theo bot khi quá hạn lượt, xử thua sau thời gian ân hạn mất kết nối, đổi ván khi cả hai đồng ý (đặt lại 100/100, ván 1, Trắng đi trước).
- Giao diện: `src/ChessTable.tsx` + phần `.ch-*` trong `src/casiloTable.css` (hộp thoại chung `casilo-table-dialog`); bàn 8×8 với 64 nút ô cờ (cao 44 px, rộng ~40 px trên điện thoại 390 px), ô sáng/tối phân biệt bằng CSS, quân bằng ký tự cờ vua (♚♛♜♝♞♟) tô trắng/đen, chọn quân rồi chạm ô hợp lệ đã thắp sáng để đi (ô có quân địch hiện vòng bắt), nút Gợi ý chọn quân theo nước bot đề xuất, nút Bỏ chọn, bảng chọn quân phong khi tốt tới hàng cuối, băng báo chiếu vua, dòng nước đi cuối, Ván tiếp, Chơi lại, Đổi ván, Rời bàn; trợ giúp luật đọc theo hằng số; nhãn EN/VI trong `src/i18n.ts` và `src/i18n.vi.ts` (`casilo.chess`); chế độ ngoại tuyến với máy và phòng 1v1 qua `/ws/casilo` (Node và Cloudflare Worker).
- Kiểm tra: `src/casiloChess.test.ts` (bố cục ban đầu, đi của từng quân, chặn đường, nhập thành và mất quyền nhập thành, ăn tốt qua đường, phong quân bốn lựa chọn, chiếu từ các quân, ghim quân, chiếu bí, stalemate, luật 50 nước, lặp thế cờ ba lần, không đủ quân chiếu bí, xử ván/trận, khung nhìn, bot trọn trận), `server/casiloChessCore.test.ts` (chỗ ngồi, khung nhìn, chống lệnh sai lượt/sai nước/sai phong/sai trò chơi/phát lại, quá hạn lượt, kết nối lại, xử thua, hết hạn phòng, giới hạn tốc độ, trận do bot lái tới phán quyết máy chủ, đổi ván), phần Cờ vua trong `src/multiplayer/casiloProtocol.test.ts`, `src/multiplayer/casilo.integration.test.ts` (hai kết nối WebSocket thật, trọng tài trận đấu, đổi ván) và `src/ChessTable.test.tsx`.

## Goku R1

Bản xem riêng, không thuộc danh sách CC0. Dựng hình mới theo ảnh Goku / Ultimate LSW do chủ dự án gửi trong chat, không dùng ảnh làm texture hoặc lưu trong Git. Chưa xác minh giấy phép phân phối bản chuyển thể. Cần xác nhận trước khi đẩy GLB lên repo công khai. Mô hình tĩnh R1 đã được chủ dự án duyệt ngày 2026-12-25; hoạt cảnh biến hình và nút Biến hình trong gameplay chỉ chỉnh khớp trong bản xem/game riêng, không đổi GLB. Vòng sáng vàng là hiệu ứng thủ tục riêng, không nằm trong GLB.

- [Forma](../src/assets/goku/forma/goku.forma) và [bảng màu, pivot và hai dạng](../src/assets/goku/goku.json). Trục Forma +Z lên, −Y trước; GLB +Y lên, +Z trước.
- `node scripts/export-goku.mjs` dùng Forma 0.4.2, ghép hình theo từng khớp, xuất `src/assets/goku/goku.glb` và kiểm tra bằng Babylon NullEngine. Các bước `predev`, `pretest`, `prebuild` tái tạo tệp này trước khi dùng. Không cần Forma phía trình duyệt.
- R1 trong bản xem riêng: 851.744 byte, 7.336 tam giác, 19 khớp cứng, màu đỉnh, không texture hay clip. SHA-256 và ảnh đối chiếu trong [biên bản duyệt](plans/3d-models.md#goku-review-record).

## Rạp xiếc

Asset gốc của Badminton Arcade, dựng bằng Forma ngày 26/12/2026, không dùng nguồn hay giấy phép bên ngoài. Nguồn ở `src/assets/circus/forma/<tên>.forma`, spec ở `src/assets/circus/<tên>.json`. Game nạp bản mịn trong `src/assets/circus/soft/`.

| Đạo cụ | Tên | GLB Forma (byte) | GLB mịn (byte) |
| --- | --- | ---: | ---: |
| Bóng tung hứng | `ball` | 139.600 | 76.044 |
| Ghế gỗ uốn | `chair` | 245.640 | 114.264 |
| Gà cao su | `chicken` | 83.572 | 35.932 |
| Đĩa sứ | `plate` | 193.324 | 106.004 |
| Giày hề | `shoe` | 40.024 | 25.544 |
| Xe một bánh | `unicycle` | 97.116 | 57.080 |
| Bóng bay | `balloon` | 39.252 | 27.340 |
| Đĩa quay cầu vồng (bảy màu) | `spinner` | 517.964 | 320.040 |
| Hoa hồng | `rose` | 180.844 | 49.616 |
| Khăn lụa (năm màu) | `scarf` | 186.472 | 117.116 |
| Mũ chóp cao | `tophat` | 47.720 | 51.424 |
| Que quay đĩa | `stick` | 66.816 | 15.052 |
| Sào giữ thăng bằng | `pole` | 222.872 | 63.516 |
| Đu bay | `trapeze` | 353.420 | 61.304 |
| Bập bênh (ván và chân đế) | `seesaw` | 135.948 | 99.300 |
| Ghế bành | `armchair` | 109.024 | 66.524 |
| Tủ thoát thân | `cabinet` | 104.888 | 85.052 |
| Mô tô | `motorbike` | 127.724 | 65.980 |
| Vòng lắc | `hoop` | 114.544 | 60.008 |
| Bóng cho khỉ | `rollball` | 101.912 | 54.884 |
| Đuốc và ngọn lửa | `torch` | 41.952 | 69.572 |
| Mũ, cổ xếp, thảm và lông vũ của thú | `finery` | 220.320 | 85.704 |
| Gối | `pillow` | 29.844 | 30.752 |
| Vòng quay bóng bay | `dartwheel` | 157.452 | 46.840 |
| Nút hút | `plunger` | 20.652 | 12.884 |
| Đại bác và bệ | `cannon` | 158.556 | 104.356 |
| Bạt nhảy và hồ nước | `jumpcloth` | 213.200 | 85.764 |
| Trống và bóng của hải cẩu | `seaband` | 235.872 | 120.792 |
| Vòng hoa và hoa cài bờm | `crown` | 145.164 | 44.024 |
| Tạ và bàn nâng voi | `barbell` | 267.440 | 125.196 |
| Ổ khóa và chìa | `lock` | 81.772 | 53.980 |
| Lá bài và hình | `card` | 96.204 | 97.408 |
| Gương xoay | `deflector` | 25.880 | 10.836 |
| Quả cầu pha lê | `crystal` | 27.808 | 20.628 |
| Cây thổi bong bóng | `wand` | 101.172 | 22.084 |
| Thỏ | `rabbit` | 79.724 | 45.424 |
| Vòng ném | `quoit` | 74.852 | 17.076 |
| Bồ câu | `dove` | 96.032 | 64.516 |
| Quạ | `raven` | 96.240 | 64.624 |
| Gương ảo thuật | `mirror` | 58.936 | 110.276 |
| Bánh kem, vết kem và đệm cưỡi | `pie` | 362.484 | 115.740 |

Khỉ, voi, chim cánh cụt, hải cẩu, sư tử, đà điểu, hươu cao cổ và gấu trúc trong rạp là mô hình có sẵn của safari (`src/assets/safari/soft/khi.glb`, `voi.glb`, `canhcut.glb`, `haicau.glb`, `sutu.glb`, `dadieu.glb`, `huou.glb`, `gautruc.glb`), chỉ tải khi mở màn của chúng.

- `node scripts/make-circus-forma.mjs [tên ...]` viết lại Forma, spec và GLB từ hình trong `src/games/circus/rendering/props.ts`; bản mịn làm bằng `scripts/soft/circus.mjs`. Kiểm tra chung vẫn dùng `scripts/verify-forma-models.mjs`.
- Thiếu hoặc lỗi model nào thì hình cùng dáng dựng bằng code trong `props.ts` ở lại thay chỗ.
- Lều, khán đài, khán giả và trang phục dựng bằng code, không có tệp model. Âm thanh tổng hợp lúc chạy, không có tệp âm thanh.
- Ảnh trên bản đồ thành phố `src/assets/map/rap-xiec.webp` (192 × 192, 7.898 byte) chụp từ `scripts/map-items`.

### Font giao diện: Baloo 2

- Nguồn: gói npm [`@fontsource-variable/baloo-2`](https://www.npmjs.com/package/@fontsource-variable/baloo-2) 5.3.1, tác giả gốc Ek Type.
- Giấy phép: SIL Open Font License 1.1, không phải CC0. Được nhúng vào sản phẩm, phải kèm giấy phép: `src/assets/fonts/OFL.txt`. Xác minh 2026-12-24.
- Dùng cho toàn bộ HUD và popup (`--w-font` trong `src/hud.css`), hai tệp không chỉnh sửa trong `src/assets/fonts/`:
  - `baloo-2-latin-wght-normal.woff2`: 33.188 byte.
  - `baloo-2-vietnamese-wght-normal.woff2`: 9.888 byte.

## Flappy Bird

Asset gốc của Badminton Arcade, dựng bằng Forma ngày 29/12/2026, không dùng nguồn hay giấy phép bên ngoài. Nguồn ở `src/assets/flappy-bird/forma/`, spec ở `src/assets/flappy-bird/<tên>.json`. Game nạp bản mịn trong `src/assets/flappy-bird/soft/`.

| Model | Bản Forma | Bản mịn |
|---|---|---|
| `bird` | 144.784 byte, 2.718 tam giác | 39.828 byte, 2.224 tam giác |
| `ring` | 59.952 byte, 1.100 tam giác | 23.008 byte, 1.404 tam giác |

- `node scripts/make-flight-forma.mjs` xuất lại GLB và spec từ nguồn Forma, rồi làm bản mịn từ `src/games/flappy-bird/rendering/shapes.ts`. Kiểm tra bằng `node scripts/verify-forma-models.mjs`.
