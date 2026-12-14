# Sunset Catch

Cập nhật ngày 14/12/2026. Chọn **Fish** ở quảng trường hoặc mở `/?catch=voxel` trên máy phát triển. UI trong game dùng tiếng Anh.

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
- Bom trừ 4 giây. Rương và đồng hồ cộng 5 giây. Khiên chặn một bom hoặc một lần cướp cần. Nam châm tăng phạm vi lần quăng tiếp theo và giữ nguyên vùng Perfect.
- Khi câu trúng ủng, chờ bạch tuộc giật cần rồi chạm 5 lần. Trong 1,8 giây đầu sẽ tránh được mực. Cứu muộn trước 2,5 giây chỉ bị mực. Hết hạn mất thêm 3 giây. Vuốt xóa phần mực dưới ngón tay, mực tự tan sau 4 giây.
- Sau Lotus Pond, cá Prism có thể xuất hiện ở màn thường với xác suất 1/5, thưởng 150 điểm. Mục tiêu vùng tính thành tích tốt nhất trong một ván. Ba nhiệm vụ ngày cộng dồn qua các ván đã kết thúc, đổi theo ngày trên thiết bị.

## Kiến trúc và điểm chỉnh sửa

| Tệp trong `src/` | Trách nhiệm |
|---|---|
| `pond.hot.ts`, `fishing.ts` | Danh sách màn, thời hạn, nhịp boss, mục tiêu, chọn màn gợi ý và khởi tạo đàn cá theo seed |
| `fishing.hot.ts` | Mô phỏng bước cố định 10 ms, dự đoán va chạm, trạng thái cần câu, cứu cần và kết thúc lượt |
| `SunsetCatch.tsx`, `fishing.css`, `audio.ts` | Nhận sự kiện pointer và Space, quản lý vòng đời, HUD, Web Audio và rung. Menu và tạm dừng đóng băng thời gian |
| `lagoon.ts`, `lagoon.hot.ts`, `lagoonShader.ts` | Babylon.js tải động, camera trực giao hệ tay phải. Canvas 512×640 chứa 16 ô gốc và 4 ô dùng lại cho loài, boss, vật phẩm và sứa cản đường. Mỗi ô rộng 128×128. Kênh alpha màu đỉnh mã hóa khớp |
| `pondLight.ts`, `pondArt.hot.ts`, `fishingArt.hot.ts`, `fishingShow.hot.ts` | Ánh sáng WebGL2 256×256, ghép các lớp bằng Canvas 2D. Model và ánh sáng cập nhật tối đa khoảng 30 Hz khi trạng thái ổn định. Dây câu và HUD độc lập với tốc độ này |
| `fishingSave.ts`, `fishingJournal.ts` | Save phiên bản 1 với khóa web `badminton-arcade.fishing-save`, adapter YouTube, nâng dữ liệu 4, 16 hoặc 68 màn lên 100, nhật ký và huy chương |

Khi tải GLB chậm hoặc lỗi, Babylon dựng cá cơ bản và Canvas vẽ các vật thể còn lại. Khi thiếu WebGL, Canvas đảm nhiệm hình ảnh. Các hiệu ứng ánh sáng bổ sung tắt khi giảm chuyển động. Xem [nguồn model](ASSETS.md#sunset-catch-voxel) và [quy tắc vòng lặp](HOT-PATH.md).

Khi sửa Forma, giữ nguyên vị trí ô và tên vật liệu khớp hoặc cập nhật đồng thời ánh xạ và shader. Chạy `python3 scripts/export-forma-models.py src/assets` rồi `node scripts/verify-forma-models.mjs`.

## Kiểm thử và cân bằng

Chạy `npm test -- src/pond.test.ts src/voyageMissions.test.ts src/voyageBoss.test.ts src/lagoon.test.ts src/fishingJournal.test.ts src/fishingSave.test.ts src/fishing.test.ts` để kiểm tra riêng. Trước khi bàn giao chạy `npm test`, `npm run build` và `git diff --check`.

- Mỗi màn chạy 20 seed với hai tỉ lệ chiều cao vùng nước xen kẽ. Bộ kiểm tra độ trễ chạy thêm 60 seed mỗi màn, quan sát mỗi 80 ms, quăng trễ 120 ms và đổi trạng thái giữ cần trễ 160 ms. Ngưỡng hồi quy là tối thiểu 30 lượt thắng trên 60 ở từng màn.
- Kiểm tra trình duyệt ở 390×844 và 360×640 với hồ sơ trống. Thử chạm mặt nước, thu cần, tạm dừng, đổi kích thước, tải lại, cứu cần, vuốt mực, mở Collection và Free Fishing. Đo 120 khung hình trong lượt chơi, ghi p50, p95, max và kiểm tra lỗi GL, console, mạng.
- Trước khi xác nhận phát hành trên điện thoại, cần thử Safari iOS và Android thật, bao gồm mở khóa âm thanh, rung trên thiết bị hỗ trợ, quay lại từ nền và hiệu năng sau nhiều màn. Quan sát người mới chơi màn 3, 10, 15 và các boss để đánh giá độ khó thực tế.

## Thử nghiệm Charm P0–P7 · 14/12/2026

Upgrades hiện ở Home và Adventure mặc định. Thêm `charms=0` để tắt khi đối chiếu. [Thiết kế và checklist](SUNSET-CATCH-CHARMS.md). Có thể thêm `&charmTuning=0` để trả riêng thời gian soi ở 74 về 9,5 giây hoặc `&disablePair=Return%20Tide` để tắt riêng một cộng hưởng theo tên. Tắt Charm giữ sao và lựa chọn cũ trong cùng save.

- Thắng boss từ màn 4 đến 100 lần đầu mở một Charm, thu cá thường nhanh thêm 0,4% mỗi cúp, tối đa 10%. Slot mới ở 4, 12, 24 tự nhận món vừa rơi. Khi đầy, bấm Try Charm và chọn slot thay thế. Mạ vàng khi đạt 3 sao. Reinforced Rod từ 1 cúp, Ocean, Elemental, Celestial, Abyssal và Legendary ở 5, 10, 15, 20, 25 cúp.
- Quyền sở hữu lấy từ sao từng boss. Save v1 cũ chưa có lựa chọn ưu tiên 01, 02, 04. Người đi từ đầu và không đổi đồ nhận 01, 03, 06 ở ba mốc mở slot. Tháo món lưu null. Đổi đồ trước cú quăng giữ seed, kết quả đã chốt chỉ áp dụng đồ mới từ lượt sau. Arcade vẫn dùng cần riêng.
- Dragon Grip áp dụng +8% bán kính cả lúc móc lại. Bản chỉ tăng cú đầu làm lượt thứ 12 trong 20 seed của màn 20 trượt cửa sổ móc lại. Giữ hạn 8,5 giây. Đủ 12 cặp, mỗi bộ tối đa một cặp. Tổng thời gian thêm từ Charm tối đa 5 giây, kể cả Frost Gem. Chỉ dời hạn màn khi đóng băng. Thời hạn dụng cụ, móc lại, nhịp boss và Frenzy vẫn chạy.
- Journal → Trophies → Charms liệt kê món đã có, mạ vàng, các cặp đã mở và nút chơi lại từng boss. Sau màn 100, Star Hunt ưu tiên màn ít sao nhất, đủ 300 sao cho Replay. Hai lần thua cùng nguyên nhân có thể gợi ý một món đã nhận và chưa đeo. Save pending · Retry thử ghi lại bản mới nhất khi adapter báo lỗi.
- Ở màn 74, thử cửa sổ soi 9 giây, thời gian màn giữ 45 giây. Chưa có bằng chứng để giảm thời gian chung. Boss 56 vẫn đáp sau 1 giây khi dùng Sail Feather. Boss 100 vẫn cần 6 nhịp và móc lại. Kiểm thử riêng thiếu lực 30 ms, trễ móc lại khoảng 600 ms và trễ nhả 20 ms ở nhịp 5.

### Đo cân bằng

[Bản gốc 100 màn](sunset-catch-baseline.csv) có 5.590 lượt thắng trên 6.000 lần mô phỏng trễ. Cột pullsOverride trống dùng mặc định 2 nhịp ở boss. Chạy `CHARM_REPORT=1 npm test -- src/pond.test.ts` để in lại bảng gốc và so bộ đồ. Mỗi bộ chạy 60 seed như test trễ. Bảng ghi số lượt thắng và trung vị chênh lệch thời gian dư trên những seed **cả hai cùng thắng**, so với cùng bậc cần để trống slot. Không dùng làm tỷ lệ thắng của người chơi.

[Kết quả 100 màn và 37 phép so sánh A/B](sunset-catch-charms.csv). Khi tắt Charm, cả 100 dòng khớp dữ liệu gốc. Cần đúng bậc, slot trống thắng 5.601/6.000 lượt, thấp nhất 32/60 ở màn 11 so với 38/60 gốc. Bốn màn đầu dùng chung lượt gốc vì chưa có đồ. Tốc độ thu thay đổi thời điểm gặp đàn cá tiếp theo. Cần quan sát màn 11 khi thử với người thật.

Hai bộ cùng vượt ngưỡng tăng ít nhất 6 lượt thắng hoặc dư thêm 2 giây ở 6 trong 37 màn đo, gồm 43, 55, 59, 83, 91, 99. Đây là so với cần trống, chưa so với bộ mang từ vùng trước. Nhiều màn đã sát trần thắng của bot. Ở màn 59, bộ A dư nhiều thời gian hơn trên các lượt cùng thắng nhưng tổng số lượt thắng giảm. Cần kiểm tra thêm tình huống mắc lỗi trước khi chốt độ khó.

| Màn | Cần trống | Bộ A · thắng · chênh lệch | Bộ B · thắng · chênh lệch |
|---|---:|---|---|
| 25 | 60 | 01+02+04 · 60 · +0,07 s | 02+04+06 · 60 · +3,00 s |
| 34 | 60 | 01+05+08 · 60 · 0 s | 02+04+06 · 56 · +1,13 s |
| 39 | 50 | 01+02+09 · 53 · +1,21 s | 01+04+08 · 56 · +0,37 s |
| 55 | 38 | 01+05+08 · 47 · +0,10 s | 01+04+06 · 45 · +3,07 s |
| 59 | 46 | 01+02+09 · 44 · +2,89 s | 04+06+12 · 53 · +3,71 s |
| 74 | 60 | 02+09+18 · 60 · +0,18 s | 01+04+07 · 60 · +0,85 s |
| 91 | 41 | 04+07+12 · 50 · −0,76 s | 04+21+22 · 48 · +0,05 s |
| 100 | 57 | 03+13+16 · 57 · +2,00 s | 03+14+23 · 59 · −0,07 s |

Màn 55 giữ nguyên 55 giây. Bộ tốc độ 02+09+11 chỉ thắng 36/60, dư thêm 1,30 giây. Chọn 01+04+06 làm bộ B vì có cộng hưởng, tăng 7 lượt thắng và giúp săn sao. Thử thêm 01+02+11 thắng 47/60 nhưng không tạo cặp. Ở màn 74 cả hai bộ đều thắng 60/60 với 9,5 và 9 giây. Chưa thể kết luận người chơi có động lực đổi đồ ở màn này. Ở 52 không gợi ý Anchor Claw trước khi đánh bại Anchor Crab.

### Kiểm tra trước phát hành

- Codex iab với hồ sơ mẫu 99 màn và 300 sao, khung 390×844, 360×640 và 844×390. Kiểm tra Journal → Replay 100, đổi Return Tide sang Steady Anchor, thả câu, Pause, Restart, tắt và bật lại vẫn giữ bộ. Đã sửa nút đổi đồ che hướng dẫn ở chiều ngang.
- Ba mẫu 120 khoảng cách giữa các frame của trang chứa game ở 390×844 khi ngắm màn 100. Bật Steady Anchor cho p50/p95/max (ms) lần lượt 8,3/9,3/17,0, 8,3/9,3/9,3 và 8,3/9,3/9,3. Tắt Charm cho 8,3/9,3/9,4 cả ba lần. WebGL2 khả dụng, không thấy lỗi console hay tài nguyên HTTP ≥400 trong mẫu này. Doctor ghi tổng JS 3.779 KiB, lớn nhất glTFLoader 1.151 KiB.
- Chưa nghiệm thu máy thật iOS/Android, người chơi mới, thời gian đổi đồ thực tế, nhận thưởng xuyên trận, chuyển vùng liên tục, bộ nhớ sau nhiều Retry, mất WebGL và tải GLB trễ/lỗi. Hiệu ứng thưởng hiện xoay ảnh dựng từ model, chưa có toàn bộ chuyển động gắn vào cần. Không dùng kết quả mô phỏng để quyết định phát hành tự động.
