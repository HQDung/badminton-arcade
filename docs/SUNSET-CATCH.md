# Sunset Catch

Cập nhật ngày 14/12/2026. Chọn **Fish** ở quảng trường hoặc mở `/?catch=voxel` trên máy phát triển. UI trong game dùng tiếng Anh.

Trong thành phố, game mở từ một chỗ duy nhất: đầu cầu nhỏ của bến câu ở bờ nam, cuối đại lộ (`src/wharfLayout.ts`, `src/fishingWharf.ts`). Bể cá, bảng ảnh, bếp nướng và cần cẩu theo tiến độ câu cá cũng đứng trên bến này.

## Mục tiêu

- Người mới có thể quăng cần bằng một tay và hiểu điều kiện qua màn ngay trên mặt nước. Chỉ hiển thị một mục tiêu chính và thời gian còn lại. Lần chạm đầu tiên bắt đầu tính giờ.
- Người chơi phải canh hướng và dự đoán chuyển động. Mỗi ván Adventure kéo dài 20–55 giây trước khi tính thưởng hoặc phạt. Free Fishing giữ nhịp chơi tự do và các nâng cấp cần câu riêng.
- Sau lần phá đảo đầu, người chơi có thể hoàn thiện 300 sao, sưu tầm 25 cúp boss, cá Prism, 12 mục tiêu vùng và huy chương ngày. Tiến độ được lưu cục bộ. Chưa có dữ liệu về tỷ lệ quay lại thực tế.

## Kế hoạch và tiêu chí nghiệm thu

| Phase | Phần đã triển khai | Cách kiểm tra |
|---|---|---|
| 1. Câu cá | Đàn cá thưa, thu cần sớm, lực kéo, cá né, Perfect +1 giây | Thử thả ngẫu nhiên, canh vòng xanh và thu hụt. Thu hụt làm đứt chuỗi |
| 2. Adventure | 25 vùng, mỗi vùng 3 màn thường và 1 boss, mở tuần tự | Xem mục tiêu trước khi chạm, thử Pause, Next Stage, tải lại và kiểm tra sao |
| 3. Vật phẩm | 16 model Forma gồm cá, boss, vật phẩm và bạch tuộc | Bom có tam giác cảnh báo, vật phẩm thưởng có dấu cộng. Kiểm tra cả khi GLB lỗi |
| 4. Cướp cần | Chạm nhanh, thanh đếm ngược theo thời gian game, mực có thể vuốt | So sánh cứu nhanh, cứu muộn và thất bại. Pause phải dừng thanh đếm |
| 5. Hình ảnh | Model Babylon, ánh sáng mặt nước, khúc xạ, phản chiếu, bọt sau đuôi | Xem chuyển động khi bơi và vùng vẫy, kiểm tra mất WebGL và giảm chuyển động |
| 6. Boss | Nhịp kéo, quỹ đạo và chuyển động riêng | Giữ khi xanh, chuẩn bị lúc vàng, nhả khi đỏ. Giữ xuyên hai lần đỏ làm tuột cá |
| 7. Tiến độ | Huy chương, cúp, cá hiếm, Star hunt | Hoàn tất Adventure rồi thử lại màn ít sao nhất. Kết quả thấp hơn phải giữ kỷ lục |
| 8. Hoàn thiện | Cảnh báo 15/10/5 giây, âm báo riêng, rung nếu thiết bị hỗ trợ, cân bằng độ trễ | Test tự động và trình duyệt. Còn bước xác minh thiết bị thật ở cuối tài liệu |

## Màn 17–100

Xem [danh sách 84 màn và 10 vật phẩm](SUNSET-CATCH-ROADMAP.md). Chọn tên vùng trong Stages để nhảy tới trang bất kỳ. Màn tiếp theo mở khi màn liền trước đạt ít nhất một sao. Collection hiển thị loài mới khi hoàn thành màn đầu của vùng. Các loài này không ghi đè kỷ lục cá trong Free Fishing.

Cấu hình vùng nằm trong `voyage.ts`. Mô phỏng chuyển động và hiệu ứng dùng `voyage.hot.ts`. Babylon nạp `voyage.glb` khi vào vùng mở rộng đầu tiên, dùng lại 52 model Forma qua các màn. `voyageArt.ts` tạo bản dự phòng khi GLB đang tải, gặp lỗi hoặc thiếu WebGL. Xem [quy định Forma](../src/assets/fishing/README.md). `voyageArt.hot.ts` vẽ hoạt ảnh và tín hiệu. Bốn nền gốc được phối màu và thêm chi tiết theo từng vùng.

## Trợ giúp trong Adventure

Tuyến hiện tại có 84 màn. `adventure.ts` ánh xạ số màn hiển thị sang ID gốc để giữ tiến độ cũ. Các bảng vùng và quy tắc bên dưới dùng ID gốc.

Hai màn đầu có Extra Time. Các màn tiếp theo có 2–3 món khác nhau tùy mục tiêu và seed. Món đầu xuất hiện sau 4–6 giây tính từ lần quăng đầu tiên, các món sau cách nhau 5–7 giây theo đồng hồ màn. Mỗi món trôi ở độ sâu khác nhau. Móc trúng để cất vào một trong hai ô, chạm vào ô để dùng. Khi đầy túi, vật phẩm cần chỗ trống sẽ chờ dưới nước. Chơi lại hoặc đổi màn sẽ xóa túi và hiệu ứng.

| Màn hiển thị | Vật phẩm mới | Tác dụng |
|---|---|---|
| 1 | Extra Time | Cộng ngay 5 giây khi câu được, kể cả lúc đầy túi |
| 3 | Shield | Chặn một chướng ngại hoặc giữ chuỗi khi hụt một lần |
| 5 | Magnet | Mở rộng phạm vi móc trong hai lần quăng, giữ nguyên vùng Perfect |
| 8 | Fish Freeze | Giữ cá đứng yên trong 4 giây, làm boss bơi chậm |
| 12 | Turbo Reel | Thu dây nhanh gấp 3 trong 5 giây |
| 15 | Time Freeze | Dừng đồng hồ màn và Frenzy trong 5 giây, vẫn câu được |

Các [dụng cụ nhiệm vụ](SUNSET-CATCH-ROADMAP.md) hoạt động riêng và không chiếm ô. Sáu mẫu cần chỉ thay đổi ngoại hình. Mẫu đầu có sẵn, các mẫu tiếp theo mở khi hoàn thành lần đầu các màn 3, 17, 28, 42 và 52 theo thứ tự tuyến.

## Luật Adventure

| Màn | Vùng | Trọng tâm | Boss | Số nhịp sạch |
|---|---|---|---|---|
| 01–04 | Lotus Pond | Cá sọc, cá nóc, giữ chuỗi | Giant Koi lượn ngang | 2 |
| 05–08 | Sunset Sea | Cá vàng, Perfect, số cá | Giant Grouper lặn sâu | 3 |
| 09–12 | Wild River | Dòng chảy, giữ chuỗi, cá vàng | River Beast đổi hướng | 3 |
| 13–16 | Night Bay | Perfect, số cá, giữ chuỗi | Disco Shark chuyển động theo nhạc | 4 |

- Trong 16 màn đầu, mỗi màn được 1 sao khi đạt mục tiêu, 2 sao khi còn ít nhất 5 giây, 3 sao khi còn ít nhất 12 giây và không bị trượt tay trong cả màn. Cá đã mắc câu trước hạn được kéo lên, boss phải hoàn thành nhịp kéo trước khi hết giờ.
- Boss có thêm một nhịp dự phòng. Ở bốn boss đầu, một nhịp sạch cần kéo ít nhất 200 ms và tránh căng dây quá lâu. Tổng thời gian kéo hữu hiệu phải đạt 575 ms nhân số nhịp yêu cầu.
- Từ màn 17, hai sao yêu cầu còn 25% thời gian gốc, ba sao yêu cầu 55% (48% với boss) và không lỗi. Ngưỡng giây làm tròn lên. Các màn đếm cá từ 49 có thêm đường đạt ba sao khi đủ hai sao và ít nhất 75% số cá yêu cầu được bắt bằng Perfect.
- Boss từ 20 tính lực theo nhịp. Từ màn 68, mức lực yêu cầu chừa ít nhất 290 ms đầu nhịp xanh. Báo vàng 400 ms trước khi thả. Thời gian thả là 700 ms ở màn 4–16, 600 ms ở màn 20–64 và 500 ms từ màn 68. Đầy nhiệt giảm 80 ms. Nhịp đầu Giant Koi chờ người chơi thả tay. Phần thời gian thêm để thả và xem phản hồi không tính vào đồng hồ màn. Màn 52 cho hai nhịp dự phòng vì càng có thể lấy mất một nhịp sạch. Màn 20, 48, 56, 68, 76, 92, 100 yêu cầu quăng lại sau hai nhịp. Màn 20 và 68 cho 8,5 giây để móc lại. Ở 76, 92 và 100, dấu trăng, khe san hô hoặc sóng vàng báo vị trí trước khi cá trồi lên 800 ms. Có 7 giây tính từ khi lặn để móc lại.
- Bom trừ 4 giây nếu chưa kích hoạt Shield.
- Khi câu trúng ủng, chờ bạch tuộc giật cần rồi chạm 5 lần. Trong 1,8 giây đầu sẽ tránh được mực. Cứu muộn trước 2,5 giây chỉ bị mực. Hết hạn mất thêm 3 giây. Vuốt xóa phần mực dưới ngón tay, mực tự tan sau 4 giây.
- Sau Lotus Pond, cá Prism có thể xuất hiện ở màn thường với xác suất 1/5, thưởng 150 điểm. Mục tiêu vùng tính thành tích tốt nhất trong một ván. Ba nhiệm vụ ngày cộng dồn qua các ván đã kết thúc, đổi theo ngày trên thiết bị.

## Kiến trúc và điểm chỉnh sửa

| Tệp trong `src/` | Trách nhiệm |
|---|---|
| `pond.hot.ts`, `fishing.ts` | Danh sách màn, thời hạn, nhịp boss, mục tiêu, chọn màn gợi ý và khởi tạo đàn cá theo seed |
| `fishingPowers.hot.ts`, `fishingRods.ts` | Tác dụng vật phẩm, hai ô trong màn và mốc mở cần |
| `fishing.hot.ts` | Mô phỏng bước cố định 10 ms, dự đoán va chạm, trạng thái cần câu, cứu cần và kết thúc lượt |
| `SunsetCatch.tsx`, `fishing.css`, `audio.ts` | Nhận sự kiện pointer và Space, quản lý vòng đời, HUD, Web Audio và rung. Menu và tạm dừng đóng băng thời gian |
| `lagoon.ts`, `lagoon.hot.ts`, `lagoonShader.ts` | Babylon.js tải động, camera trực giao hệ tay phải. Canvas 512×640 chứa 16 ô gốc và 4 ô dùng lại cho loài, boss, vật phẩm và sứa cản đường. Mỗi ô rộng 128×128. Kênh alpha màu đỉnh mã hóa khớp |
| `pondLight.ts`, `pondArt.hot.ts`, `fishingArt.hot.ts`, `fishingShow.hot.ts` | Ánh sáng WebGL2 256×256, ghép các lớp bằng Canvas 2D. Model và ánh sáng cập nhật tối đa khoảng 30 Hz khi trạng thái ổn định. Dây câu và HUD độc lập với tốc độ này |
| `fishingSave.ts`, `fishingJournal.ts` | Save phiên bản 2 với khóa web `badminton-arcade.fishing-save`, adapter YouTube, nâng dữ liệu 4, 16 hoặc 68 màn lên 100, nhật ký và huy chương |

Khi tải GLB chậm hoặc lỗi, Babylon dựng cá cơ bản và Canvas vẽ các vật thể còn lại. Khi thiếu WebGL, Canvas đảm nhiệm hình ảnh. Các hiệu ứng ánh sáng bổ sung tắt khi giảm chuyển động. Xem [nguồn model](ASSETS.md#sunset-catch-voxel) và [quy tắc vòng lặp](HOT-PATH.md).

Khi sửa Forma, giữ nguyên vị trí ô và tên vật liệu khớp hoặc cập nhật đồng thời ánh xạ và shader. Chạy `python3 scripts/export-forma-models.py src/assets` rồi `node scripts/verify-forma-models.mjs`.

## Kiểm thử và cân bằng

Chạy `npm test -- src/fishingPowers.test.ts src/pond.test.ts src/voyageMissions.test.ts src/voyageBoss.test.ts src/lagoon.test.ts src/fishingJournal.test.ts src/fishingSave.test.ts src/fishing.test.ts` để kiểm tra riêng. Trước khi bàn giao chạy `npm test`, `npm run build` và `git diff --check`.

- Mỗi màn chạy 20 seed với hai tỉ lệ chiều cao vùng nước xen kẽ. Bộ kiểm tra độ trễ chạy thêm 60 seed mỗi màn, quan sát mỗi 80 ms, quăng trễ 120 ms và đổi trạng thái giữ cần trễ 160 ms. Ngưỡng hồi quy là tối thiểu 30 lượt thắng trên 60 ở từng màn.
- Kiểm tra trình duyệt ở 390×844 và 360×640 với hồ sơ trống. Thử chạm mặt nước, thu cần, tạm dừng, đổi kích thước, tải lại, cứu cần, vuốt mực, mở Collection và Free Fishing. Đo 120 khung hình trong lượt chơi, ghi p50, p95, max và kiểm tra lỗi GL, console, mạng.
- Trước khi xác nhận phát hành trên điện thoại, cần thử Safari iOS và Android thật, bao gồm mở khóa âm thanh, rung trên thiết bị hỗ trợ, quay lại từ nền và hiệu năng sau nhiều màn. Quan sát người mới chơi màn 3, 10, 15 và các boss để đánh giá độ khó thực tế.
