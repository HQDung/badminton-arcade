# Neon Circuit · Phase 8

## Baseline A1

Build tĩnh từ main `2330137` trên macOS, Vite Preview, OpenBot Chromium WebGL2. Các lượt đua dùng autopilot `?neon=trial&cup=0|1|2`. Lượt concept dùng các nút trong `?neon=concept`. Tên PNG ghi kích thước vùng game. Bản PNG của công cụ có thêm 15 px thanh cuộn ở bên phải và được lưu ở tỷ lệ 1 px/CSS px. Trong lượt đua 390×844, canvas thực ghi nhận 780×1688 khi chất lượng đầy đủ.

| Cấu hình | Ảnh tiêu biểu |
| --- | --- |
| 390×844, DPR 2, cup 0 (Dawn) | [Chevron](baseline/trial-cup0-chevron-390x844.png), [helix](baseline/trial-cup0-helix-390x844.png), [loop](baseline/cup0-loop-390x844.png), [cửa đoạn lặn](baseline/cup0-dive-entry-390x844.png), [abyss](baseline/cup0-abyss-390x844.png), [trước vạch đích](baseline/cup0-finish-approach-390x844.png), [podium](baseline/cup0-podium-390x844.png), [kết quả](baseline/cup0-results-390x844.png) |
| 390×844, DPR 2, cup 1 (Lantern Night) | [Flyover](baseline/cup1-flyover-390x844.png) |
| 360×640 và 844×390, DPR 2, cup 1 | [Cua](baseline/cup1-turn-360x640-reduced.png), [dốc](baseline/cup1-ramp-844x390-reduced.png), giảm chuyển động qua thiết lập trình duyệt |
| 1280×800, DPR 1 | [Cup 1 helix](baseline/cup1-helix-1280x800.png), [cup 2 (Sea Breeze) grid](baseline/cup2-grid-1280x800.png), [trước đoạn lượn](baseline/cup2-glide-approach-high-1280x800.png), [abyss sau hạ chất lượng](baseline/cup2-abyss-after-governor-1280x800.png) |
| Concept 390×844, DPR 2 | [High, xe](baseline/concept-chair-high-390x844.png), [Low, abyss, giảm chuyển động](baseline/concept-abyss-low-reduced-390x844.png) |

## Nhịp khung hình

Mỗi mẫu lấy 120 khoảng cách timestamp `requestAnimationFrame` trong vòng đua tại 390×844, DPR 2. Sắp xếp tăng dần rồi lấy chỉ số 60, 114 và 119. Dùng đồng hồ HUD để đặt lại cửa sổ lấy mẫu. Các mẫu lấy trên trình duyệt desktop giả lập kích thước màn hình.

| Cup và cửa sổ đồng hồ HUD | p50 (ms) | p95 (ms) | max (ms) |
| --- | ---: | ---: | ---: |
| 0, đầu lượt tới 0:01.7 | 8.4 | 16.8 | 17.3 |
| 0, tới 0:13.6 | 8.4 | 17.0 | 25.0 |
| 0, 0:18.0–0:19.2 | 8.4 | 16.8 | 18.2 |
| 0, 0:47.9–0:49.1 | 8.4 | 17.3 | 24.3 |
| 1, đầu lượt tới 0:02.3 | 8.4 | 16.8 | 25.0 |

**Bước hạ chất lượng dưới tải thử.** Chạy cup 2 tại 1280×800 DPR 1. Khoảng 0:57 trên HUD, thêm 37 ms công việc CPU trong mỗi callback rAF, kiểm tra kích thước canvas trước khi thêm tải. Quan sát canvas từ 1280×800 xuống 882×551 ở frame 88 của phép thử, sau 4.219 giây, HUD 1:01.4. Đây là phép thử cưỡng tải tái lập theo đoạn và độ trễ trên mỗi frame. Các mẫu bình thường ngắn ở DPR 2 không ghi nhận lần giảm độ nét. Trình duyệt có báo GL_INVALID_OPERATION dưới tải thử (gl.getError() = 1282 ở lần đọc sau đó). Cup 0 trước tải ghi gl.getError() = 0 ở 0:27.2.

**Xác minh build gốc.** `npm run build` đạt. Vite cảnh báo chunk lớn và dynamic import trùng static import. Preview tĩnh ghi 502 từ `/api/arcade/cloud/register` và đôi lần Chromium báo lỗi tải font cache. Đua solo tiếp tục đến kết quả. Các lượt chưa phải đo trên máy thật.

**Bổ sung từ bản build gốc đã lưu.** [Giọt nước ngay khi vào abyss](baseline/cup0-dive-splash-canvas-390x844.png) được lấy từ canvas ở khung đầu HUD báo Underwater, ở mức nét 1,4 px/CSS px. Ảnh canvas hiện lại trong trang để công cụ chụp kịp và không có HUD. [Ảnh trước khi chạm nước](baseline/cup0-immediately-before-dive-390x844.png), [đoạn ray thẳng dưới nước](baseline/cup0-rail-straight-underwater-390x844.png), [bảng kết quả đầy đủ](baseline/cup0-result-sheet-390x844.png). Ba ảnh đầu ghi ở các lượt khác nhau, không dùng để đo từng khung liên tiếp. Bộ mốc trên bao phủ các cấu hình đã liệt kê. Các tổ hợp chéo của mọi viewport, variant, tier và motion chưa được chụp hết.

## Bản thô A2–A6

| Lát | Thay đổi | Bằng chứng |
| --- | --- | --- |
| A2 | Giảm cường độ nắng của cảnh đua Lantern Night và Dawn, dùng lại bầu trời và sương theo variant. | [Lantern Night xuất phát](rough/cup1-grid-390x844.png), [Sea Breeze xuất phát](rough/cup2-start-390x844.png), [quảng trường sau khi rời đua](rough/lobby-after-leave-390x844.png) |
| A3 | Nhuộm màu vật liệu biển hiện có theo variant, trả màu cũ khi về quảng trường. | [Dawn ven biển](rough/cup0-coast-390x844.png), [abyss](rough/cup1-abyss-390x844.png) |
| A4 | Lùi camera đuổi ở màn hình dọc theo tỉ lệ khung, tối đa 32%, giữ giới hạn FOV và camera nhìn sau. | [Chevron dọc](rough/cup1-chevron-390x844.png), test `raceChaseBack` |
| A5 | Giảm phát sáng của cyan và lớp quầng, nâng màu nền đường ở Dawn và Sea Breeze. | [Chevron](rough/cup1-chevron-390x844.png), [Sea Breeze](rough/cup2-start-390x844.png) |
| A6 | Giảm phát sáng ở viền bánh và độ đậm khối năng lượng trên xe hiện có. | [Xe tại vạch xuất phát](rough/cup1-grid-390x844.png), [nhóm đua dưới nước](rough/cup1-abyss-390x844.png) |

- Chạy cup 1 từ xuất phát tới abyss và [bảng kết quả](rough/cup1-results-390x844.png). Trong lượt này đã dùng nút tạm dừng và tiếp tục. Từ bảng kết quả chọn Next cup race để vào cup 2, dùng Esc và Leave the race để trở lại quảng trường. `gl.getError()` trả 0 ở mẫu đầu chặng, kết quả và lần về quảng trường.
- Mẫu thăm dò cup 1, 0:05.1–0:06.2, 780×1688, p50/p95/max 8.3/9.3/15.6 ms. Cửa sổ thời gian khác mẫu đầu lượt ở baseline, nên không dùng để kết luận FPS đã tăng.
- Sau chỉnh mã, `npm test -- --maxWorkers=2 --reporter=dot` đạt 3.218/3.218 test ở 280 tệp. `npm run build` đạt, Vite 773 ms. `git diff --check` sạch. Tổng JS 6.380.197 byte so với 6.379.778 byte ở baseline. Cả hai bản có chunk lớn nhất 990.428 byte.
- Chờ mẫu thiên nhiên và xe của Design. Cần tiếp tục kiểm tra độ rộng đường, kích thước xe, màu quầng khi chạy, thay đổi chất lượng tự nhiên và khung hình trên điện thoại thật. Chưa chơi tay trọn ba chặng Festival Cup. Kết quả QA ở đây giới hạn ở bản thô.
- Ở cùng mốc đồng hồ cup 0 0:47.9, bản thô tới 0:48.9 có p50/p95/max 8.3/9.1/9.3 ms, so với 8.4/17.3/24.3 ms ở baseline tới 0:49.1. Đây là hai lượt đơn, chưa cố định vị trí xe, tiến trình nền và nhịp màn hình đủ để kết luận chênh lệch hiệu năng.
- Concept chạy được với Abyss run, Dawn, Low và Reduce motion. `gl.getError()` trả 0.

## A7 · HUD và kết quả

- Chromium WebGL2, DPR 2, bản build riêng tại cổng 4197. HUD khi chạy: [EN 390×844](a7/hud-en-390x844.png), [EN 360×640](a7/hud-en-360x640.png), [VI 390×844](a7/hud-vi-390x844.png), [VI 360×640](a7/hud-vi-360x640.png).
- Quét iframe bằng markup HUD từ cuộc đua, đủ 296/296 chiều rộng 305–600 px cho mỗi ngôn ngữ. Vùng chạm nhỏ nhất 44 px. Hai cụm trên cùng không chồng nhau, không tràn ngang, bao gồm ở 360, 390, 560 và 561 px. Đây là mẫu HUD đang chạy, chưa bao phủ mọi tổ hợp thông báo.
- So với [HUD A1](baseline/trial-cup0-chevron-390x844.png), radar bỏ nền, nhãn và hai thanh phụ. Xu ở cụm thông số bên phải, vòng boost chuyển sang cụm nút dưới phải. Cảnh báo dùng icon vẽ. Mũi tên radar chỉ hướng của đoạn đường phía trước.
- So với [bảng kết quả A1](baseline/cup0-result-sheet-390x844.png), số liệu nằm trên các hàng không khung, phần thưởng và thưởng ngày vẫn có nhãn riêng, Xu nhặt trên đường xem ở HUD. Kết quả EN ở [360×640](a7/result-en-360x640.png) và [390×844](a7/result-en-390x844.png). Chỉ có một nút hành động chính, nút đóng là 44×44 px ở 360×640. Ảnh Chromium có dải 15 px ở cạnh phải. Chưa thử trên điện thoại thật.
- Kết quả VI ở [390×844](a7/result-vi-390x844.png) và [360×640](a7/result-vi-360x640.png). Ở 360×640, phần nội dung VI cuộn thêm 72 px để xem mô tả cuối. Không tràn ngang. Nút đóng 44×44 px, nút sang chặng 297×64 px.

## A2, A4 và A5 · Cup 1 ở khúc cua trước dốc bay

- [Trước, ảnh QA](a245/before-cup1-27.5.png) và [sau, bản build riêng](a245/after-cup1-27.5.png) đều ở 0:27.5, trial 375×844, DPR 2. Vị trí xe và các đối thủ có thể lệch giữa hai lượt. Phép dò trong cảnh xác định mesh gộp `neon track ruins` chắn camera. Bỏ phần trụ đặc kéo từ mặt đất lên sàn đua ở dốc bay. [10 khung liên tiếp ở 0:26.9–0:27.0](a245/ten-consecutive-frames.png) và [10 mẫu rải qua cua ở 0:27.5–0:29.5](a245/ten-turn-samples.png) đều thấy người lái và viền chỉ hướng.
- Đèn môi trường, nắng và quầng Lantern Night giảm cường độ. Ánh sáng đua được áp dụng trước khi lưu mốc sáng cho cập nhật mỗi khung, tránh mất tông đêm khi cảnh cập nhật. Ray giảm năng lượng cộng sáng và giới hạn lớp viền tham gia hiệu ứng quầng.
- Lõi trắng ray phải đo trên ảnh xuất 1 px/CSS px, lấy đoạn liền dài nhất theo hàng ngang với cả ba kênh RGB ≥250. Trước: 8 px trong x315–374, y470–557. Sau: 0 px trong x324–374, y471–562, vùng bám viền ray phải ở ảnh 0:27.5. Đây là phép đo tại góc QA, chưa bao phủ cả vòng hay thiết bị thật.
- Build riêng đạt. Bốn tệp kiểm tra liên quan chạy sau chỉnh sửa cuối đạt 83/83. Toàn bộ 3.218 test đạt trong lượt khởi chạy trước khi bỏ cặp trụ đỡ cuối. `git diff --check` sạch. [Preview QA trên máy](http://127.0.0.1:4194/?neon=trial&cup=1).

## A3 · Bờ biển Bình Minh (tái dùng `cau`/`mo` và `OceanSunGlint`)

- Tái dùng `floraPieces.cau` và `floraPieces.mo` (bỏ râu rêu) gộp thành 8 cụm ven bờ `westBank`/`eastBank` trong `src/walkway.ts`, chỉ bật khi đang đua, giảm còn 2 cụm khi chất lượng thấp (`coastQuality >= 2`), và đứng yên (`rotation.z = 0`) khi `lite || reduceShipMotion` qua `src/coastalCanopies.hot.ts`.
- Mở rộng `OceanSunGlint` (`src/oceanSunGlint.ts`) với `racePalette` (1–3) và tọa độ đèn bờ `beaconX`/`beaconZ`: giữ xanh than và vệt hổ phách/bạc đứt đoạn chậm ở Lantern Night, dải hồng đào ở Dawn, gợn dịu ở Sea Breeze, tắt `oceanMirror` khi đua và khôi phục nguyên trạng (`racePalette = 0`, `diffuseColor = #ffffff`) khi thoát về quảng trường.
- **Ảnh 390×844 DPR 2:** [Đêm](a3/cup1-night-390x844.png), [Rạng đông](a3/cup0-dawn-390x844.png), [Sáng biển](a3/cup2-seabreeze-390x844.png), [Quảng trường sau thoát đua](a3/plaza-after-leave-390x844.png).
- **Ảnh 844×390 DPR 2 (giảm chuyển động):** [Đêm](a3/cup1-night-844x390-reduced.png), [Rạng đông](a3/cup0-dawn-844x390-reduced.png), [Sáng biển](a3/cup2-seabreeze-844x390-reduced.png).
- **Đo rAF (120 khung, 390×844 DPR 2):** Cup 1 p50/p95/max = 8.3 / 16.8 / 25.1 ms (A1 baseline: 8.4 / 16.8 / 25.0 ms); Cup 2 p50/p95/max = 8.4 / 16.8 / 17.6 ms. `gl.getError() = 0` ở cả đường đua và sau khi thoát về quảng trường.
- **Preview QA:** [http://127.0.0.1:4194/?neon=trial&cup=0](http://127.0.0.1:4194/?neon=trial&cup=0) (`cup=0|1|2`).

## A6 · Tay đua

Tạo hình theo mẫu Artist v9. Mẫu GLB của Artist dùng đối chiếu tỷ lệ. Game dùng sheet Forma trong repo, xuất lại bản thô và bản soft, với xe Babylon dựng sẵn khi mất asset. Sheet soft giảm từ 361.672 xuống 303.372 byte. Khung và một mẫu bánh tái dùng cho sáu tay đua. Hai vòng đẩy bằng kim loại mờ, dải lốp sơn tĩnh quay cùng bánh. Số và danh tính lấy từ dữ liệu tay đua, áo người chơi giữ màu tùy chọn. Mũ và mảng áo thi đấu dùng riêng trên Neon Circuit. Tâm và tỷ lệ xe ở bảng dưới tính trước hệ số gốc 1,12.

| Mốc trên xe | Vị trí m | Ghi chú |
| --- | --- | --- |
| Hai trục sau | (±0,38; 0,335; −0,02) | Trục X, đầu bánh nghiêng vào 12°, bán kính lốp 0,342 |
| Trục trước | (0; 0,244; 1,08) | Trục X, 71,4% kích thước bánh sau |
| Đệm hông, đệm gối | (0; 0,455; −0,035), (0; 0,368; 0,34) | Hông ở sát đệm, chân thu về dưới người |
| Gốc thân, vai khi chưa nghiêng | (0; 0,49; −0,03), (±0,345; 0,81; −0,03) | Hai đốt tay dài 0,23 m, quay từ khớp |
| Giữa biển | (0; 0,56; −0,254) | Nền tối, số sáng, biển đứng theo gốc xe |

- **Ảnh góc đuổi 390×844.** [Đêm](a6/night-turn.png), [đoàn xe rạng đông](a6/dawn-pack.png), [đoàn xe đêm bỏ màu và ẩn chữ số](a6/night-pack-gray-no-numbers.png). Băng ngang trên áo #2 và vạt chéo trên áo #5 là dấu để ghép hai tay đua. Khi đoàn chen nhau, vai #2 vẫn có thể bị người khác che một phần. Chưa có lượt chấm mù độc lập.
- **Biển số.** [Số 1 ở 3,00 m](a6/plate-at-3m.png), góc camera kiểm tra đặt sau xe và hướng vào tâm biển. Các số còn lại xem trong ảnh đoàn xe.
- **Chuyển động.** [10 khung chạy thật](a6/dawn-ten-frames.png), lấy trong 0:03.2–0:04.3. Xe có hai vệt sau bánh. Bộ ảnh được lấy trước khi giảm thêm độ sáng vòng rê trong lần chỉnh cuối, nên chỉ dùng để xem độ ổn định của hình xe và nhịp chuyển động. [Chế độ giảm chuyển động](a6/dawn-reduced-motion.png) chụp trên build cuối, tắt vòng rê, xung boost gần ghế, chớp va chạm và sọc boost ở lề.
- **Dự phòng và kiểm chứng.** Có kiểm hồi quy cho một bánh trước, hai vòng đẩy, dấu camber vào trong, tầm găng khi đẩy/hồi và nạp khung Forma hoặc Babylon dự phòng. Chưa kiểm clipping găng trên mọi góc đánh lái, chưa chơi lại phòng online trên hai máy và chưa thử điện thoại thật.
- **Tiếp xúc bánh.** [Góc 3/4 từ scene thật](a6/dawn-side-contact.png), Cup 0 tại 0:13.0. Đổi đỉnh lưới bánh sang tọa độ gốc xe, đáy hai bánh sau cao 0,76 mm và đáy bánh trước cao 0,32 mm so với y=0. Đây là một mẫu trên xe đang lăn với camera kiểm tra, dùng để thấy bánh trước, càng và gối trên đệm.
- **Build và test.** `npm run build -- --outDir /tmp/arcade-a6-final-preview` đạt. `npm test -- --maxWorkers=2 --reporter=dot` đạt 3.221/3.221 trong 280 file. `node scripts/verify-forma-models.mjs` và `git diff --check` đạt. Preview QA tại `http://127.0.0.1:4199/?neon=trial&cup=0`.
- **Nhịp khung hình.** Build tĩnh, Cup 0, viewport 390×844 DPR 2, 120 khoảng rAF với canvas 780×1688 trong cả cửa sổ 0:18.0–0:19.2. p50/p95/max là **8,4 / 16,7 / 17,3 ms**. A1 cùng cửa sổ là 8,4 / 16,8 / 18,2 ms. Một lượt dev ban đầu chạy song song nhiều bộ test đã hạ canvas xuống 546×1181, không dùng để so với A1.
- Cửa sổ 0:47.9–0:49.1 trên cùng lượt cho 8,4 / 16,7 / 24,9 ms, so với 8,4 / 17,3 / 24,3 ms của A1. Canvas giữ 780×1688 trong cả hai mẫu.
- **Soi độ sáng sau lần chỉnh cuối.** [10 khung đêm, 0:03.2–0:04.2](a6/night-ten-frames-final.png) cho thấy vòng rê vẫn có màu riêng và hai vệt lốp còn đọc được quanh đoàn xe. Đếm trên từng ô 195×163 cho 16–86 pixel có cả R/G/B từ 250 trở lên, tối đa 0,27% ô. Phép đếm gồm biển số và cảnh nền, chưa tách riêng từng hiệu ứng hay đo được mọi tình huống va chạm.

### Bổ sung sau A6 · Cổng, Helix và HUD ngang

- **Cổng Cup 1, 390×844 DPR 2.** [Trước 0:01.6](a6/follow-up/before-gate.png) và [10 khung sau, 0:00.9–0:02.1](a6/follow-up/after-gate-ten-frames.png). Thanh cyan thấp của lớp Neon được bỏ khỏi giữa làn. Trụ hai bên, khung cổng và bảng ca-rô phía trên vẫn hiện. Có test chiếu vị trí đỉnh lưới theo trục ngang của đường để kiểm rằng các trụ không lấn vào làn đua.
- **Helix Cup 1, 390×844 DPR 2.** [Trước](a6/follow-up/before-helix.png) và [sau](a6/follow-up/after-helix.png) tại 0:31.0. Tia từ camera xác định vật lơ lửng là các đốt của diều rồng cũ. Neon bỏ các đốt này, giữ mũi tên dẫn cua. Bản cổ điển vẫn tạo đủ 10 đốt diều.
- **Cup 2 ngang, 844×390 DPR 2.** [Trước](a6/follow-up/before-landscape.png), [sau](a6/follow-up/after-landscape.png) và [gợi ý touch](a6/follow-up/after-landscape-touch-hint.png) tại 0:07.3. Góc ngang ngắn lùi thêm và nhìn xuống nhẹ. Khung bao chiếu của bánh #1 kết thúc ở y=262 px, hai đối thủ sát nhất #5 và #2 ở y=319 và y=355 px. Các đối thủ xa hơn phía sau vẫn có thể ra ngoài mép khung. Số Xu kết thúc ở y=126,70 px, dòng Xu tăng bắt đầu ở y=135,22 px, cách 8,52 px. Hướng dẫn được đưa xuống cạnh phải, ngoài vùng xe chính.
- **Đầu vào.** Trình duyệt nhúng để chế độ mobile vẫn báo `maxTouchPoints=0` và con trỏ hỗ trợ hover. Gửi sự kiện `pointerdown` với `pointerType=touch` vào nút vật phẩm để kiểm đường xử lý trên thiết bị lai. Câu nhắc đổi từ “Nhấn E hoặc Shift để dùng vật phẩm” sang “Chạm nút vật phẩm để dùng”. Chưa xác minh bằng đầu vào cảm ứng phần cứng.
- **WebGL.** Trên Cup 1 có mã 1282 ở lần đọc đầu 0:00.1, sau đó 20 lần đọc tới 0:31.4 đều trả 0. Trên Cup 2 ở 844×390, 1/61 mẫu có mã 1282 tại 0:00.0, 60 mẫu còn lại trả 0. Chromium mô tả lỗi đầu lượt là lệch kiểu sampler/texture. Trong hai lượt, cảnh và HUD tiếp tục vẽ qua các mốc kiểm tra, chưa thấy lỗi hình ảnh kéo dài. Chưa khoanh chính xác lệnh vẽ đầu lượt gây cảnh báo.
- **Kiểm tra cuối.** Build đạt, bộ test đạt 3.221/3.221 trong 280 file, kiểm riêng HUD sau chỉnh giảm chuyển động và `git diff --check` đạt. Preview tĩnh [Cup 2](http://127.0.0.1:4202/?neon=trial&cup=2) đã chạy tới 0:13.2 ở 1688×780 render pixels. Dùng `cup=1` để kiểm cổng và Helix. Ảnh ngang sau sửa giữ vị trí và nội dung dòng cộng Xu của khung mẫu vì dòng này biến mất trong lúc chụp.
