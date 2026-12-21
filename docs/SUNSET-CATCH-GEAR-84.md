# Sunset Catch · Cần, charm và vật phẩm trong 84 màn Adventure

Đánh giá ngày 15/12/2026 trên checkout 8afb911, gồm các chỉnh sửa cục bộ về nhịp boss. Số màn bên dưới theo [bản đồ đang chơi](../src/adventure.ts). [Bảng từng màn](sunset-catch-gear-84.csv) có cả ID nguồn để đối chiếu code. Các thay đổi thiết kế bên dưới là đề xuất.

**Ưu tiên sửa thông tin và gợi ý trang bị trước khi tăng sức mạnh.** Nâng cần lần đầu thường không rút ngắn nổi một bước mô phỏng. Charm có tác dụng rõ ở màn Perfect, nhưng Auto Equip bỏ sót điều kiện Perfect nằm trong nhiệm vụ dùng ngọc. Dấu cộng dưới nước lại được dùng cho cả quà tùy chọn và dụng cụ bắt buộc.

## 1. Người chơi được gì khi đổi đồ?

Mỗi cấu hình chạy 84 màn × 60 seed. Cột mặc định giả định người chơi mới chỉ nhận phần thưởng, chưa tự đổi đồ. Cột Auto giả định bấm Auto Equip trước mỗi màn.

| Kết quả mô phỏng | Tắt tốc độ cần, ô trống | Chỉ nâng cần | Mặc định | Auto |
|---|---:|---:|---:|---:|
| Qua màn trên 5.040 lượt | 4.642 | 4.632 | 4.738 | 4.788 |
| Ba sao trên 5.040 lượt | 2.001 | 2.012 | 2.213 | 2.231 |
| Qua 10 màn Perfect trên 600 lượt | 469 | 472 | 481 | 529 |
| Qua 10 màn chuỗi trên 600 lượt | 502 | 494 | 536 | 536 |
| Qua 20 màn dụng cụ trên 1.200 lượt | 1.148 | 1.134 | 1.157 | 1.154 |
| Qua 12 boss trên 720 lượt | 708 | 708 | 710 | 709 |

Auto thắng nhiều hơn mặc định ở 19 màn, bằng ở 54 và thấp hơn ở 11. Riêng nhóm Perfect đóng góp 48 trong mức tăng ròng 50 lượt thắng. Kết quả ngang nhau có thể do cả hai đều đã đạt 60/60. Bot chạm lại boss đúng tâm, nên bài này không đo được giá trị của bán kính chạm lớn hơn với ngón tay thật.

### Cần

- Mỗi charm **đã sở hữu** thêm 0,4% tốc độ thu cá thường, tối đa 10%. Tháo charm vẫn giữ phần này. Bậc cần đổi hình theo số món. Chưa có đặc tính riêng cho từng bậc. Tốc độ này không giúp nhịp kéo boss, ảnh sứa hay cú móc dụng cụ.
- Đo riêng 20.188 lần thu cá ngoài Frenzy bằng cách chạy lại đúng trạng thái lúc mắc câu, chỉ tắt phần tăng tốc của cần. Trung vị tiết kiệm 20 ms mỗi cá. Màn 4–6 có 493/691 lần cùng thời lượng, trung vị 0 ms. Từ màn 71 đến 84, trung vị là 30 ms. Mô phỏng tính theo bước 10 ms.
- Thử thay mức đầu +0,4% bằng +4% và +8% trong mô phỏng, giữ Golden Scale, mỗi mức 120 seed/màn. Màn 4 tăng từ 94 lên 97 và 97 lượt thắng. Màn 5 giảm từ 114 xuống 111 và 110. Màn 6 lần lượt 120, 118, 120. Thu nhanh thay đổi thời điểm gặp đàn cá tiếp theo. Chưa có căn cứ tăng đồng loạt.
- **Nên thử** giữ tốc độ nền, cho lần lên bậc đầu một hiệu ứng nhìn thấy được. Ví dụ cú thu cá đầu tiên mỗi màn thường cuộn nhanh kèm vệt sáng, sau đó trở về tốc độ nền. So với bản chỉ hiện tốc độ và phản hồi khi kéo. Giữ trần tốc độ, ưu tiên Frenzy và giữ nguyên yêu cầu boss. Không hứa có lợi ở màn chụp ảnh.

### Charm

[Luật chọn đồ](../src/fishingCharms.ts) dùng cùng một điểm cho độ phù hợp và nhãn hoạt động. Auto cố lấp đầy các ô, cộng điểm cho cặp, ít xét điều kiện hoàn thành hoặc số cá cần bắt. [Luật áp dụng](../src/fishingCharms.hot.ts) lại phụ thuộc sự kiện thực tế.

| Màn | Vấn đề | Đề xuất |
|---|---|---|
| 3 → 4 → 5 | Bảng mở khóa nêu tên Golden Scale. Phần thưởng nêu tốc độ cần. Người chơi phải mở chi tiết để biết +8% bán kính móc cá và không nới Perfect | Sau màn 3 hiện `Golden Scale · Wider fish hook +8%`. Màn 5 nhắc `Green center = Perfect` |
| 7, 28, 35 | Auto đưa cả món có điểm 0 vào bộ. Heavy Reel ở 28 và 35 không có cá thường để thu | Giữ bộ người chơi đã lưu. Đánh dấu ô chưa giúp mục tiêu. Không giới thiệu một món vô dụng để lấp ô |
| 11–13, 15–20 và các màn thường sau đó | Ô mới ở 10 tự gắn Beast Tendon. Nếu chưa đổi đồ, nó nằm trên cần suốt 63 màn không có boss. Cặp Dragon Grip vẫn hiện tên dù chỉ giúp móc boss | Khi nhận, ghi `Boss only · Try at Stage 14`. Tách cặp đã ghép khỏi cặp có tác dụng ở màn này |
| 22–24 | Sứa ghi ảnh ngay khi chạm. Heavy Reel có điểm dương dù bỏ qua thu cá | Dùng nhãn `Instant photos`. Ưu tiên phạm vi hoặc Perfect |
| 30, 48 | Lucky Knot là nhiệm vụ giữ chuỗi nhưng bên trong thuộc nhóm task. Màn 48 có chuỗi 5 cùng rủi ro lốp | Gợi ý Dragon Thread cho hụt, thêm Mud Shell cho lon/lốp. Màn 30 vẫn phải nhặt Knot. Ở 48, bộ chỉ nâng cần thắng 34/60, bộ Auto thắng 45/60, mặc định 46/60 |
| 33, 44 | Mở hai cổng hoặc rương đã đủ. Auto đưa Golden Scale + Heavy Reel + Thunder Reel. Thử ba bộ khác nhau ở mỗi màn đều thắng 120/120, tổng cộng chỉ có 2 cá được kéo lên ở màn 33 và 1 cá ở màn 44 trong 120 lượt Auto mỗi màn | Giữ hai màn làm bài học ngắn. Chỉ dẫn móc hai lần. Ở 44 có thể gợi ý Frost Gem nếu thiếu thời gian |
| 51 → 52 | Glow Float đòi cá sâu ở 51. Lantern Eye giúp móc cá sâu nhưng nhận sau 52 | Gợi ý quay lại 51 săn sao khi nhận Lantern Eye. Không gợi ý ở lượt đầu |
| 58 | Echo Pearl yêu cầu 4 Perfect khi ngọc sáng. Auto chọn bộ thu nhanh vì luật chỉ đọc task | Disco Crystal + Royal Crown + Moon Core nới Perfect, thưởng giờ, làm chậm lượt ngắm sau Perfect. Thắng 49 so với 35 trên 60 seed đầu, 51 so với 40 trên 60 seed kế. Ba sao tăng từ 2 lên 11 trên 120 lượt |
| 68 | Cứu hai cá là đủ, Thunder Reel cần ba cá mới tích lượt | Thử thay Thunder Reel bằng Golden Scale, giữ Heavy Reel và Crescent Pearl. Thắng 108 so với 103 trên 120 lượt |
| 83 | Auto tăng từ 39 lên 52 lượt thắng so với mặc định, cả hai đều 0/60 ba sao | Tách đánh giá qua màn và săn sao. Kiểm tra lỗi và thời gian trước khi đổi ngưỡng |

Từ khi có Thunder Reel, Auto chọn Golden Scale + Heavy Reel + Thunder Reel ở **29/45 màn thường** còn lại. Trong 23 món có thể dùng trước boss cuối, 8 món chưa từng được Auto chọn ở lượt đi đầu. Tần suất chọn chỉ đo hành vi thuật toán.

**Quy tắc nên thử**. Xác định điều kiện ghi điểm, loại mục tiêu, số lần có thể kích hoạt trước khi thắng, loại lỗi gần nhất, rồi mới cộng điểm cặp. Tách ba trạng thái `Helps this goal`, `Situational`, `Inactive here`. Ví dụ Frost Gem vẫn dừng đồng hồ boss dù điểm đề xuất hiện bằng 0. Cho phép giữ bộ cũ và chỉ đổi một ô. Nếu chơi lại, dùng đúng màn đã chọn thay vì màn Continue.

## 2. Dưới nước, khi nào nên bỏ một lượt câu để lấy đồ?

[Hình vẽ hiện tại](../src/fishingArt.hot.ts) gắn dấu cộng cho rương, đồng hồ, nam châm và dụng cụ nhiệm vụ. Khiên thường dùng hình khiên riêng. Bom có tam giác cảnh báo. Vòng ngắm xanh báo Perfect, chưa đảm bảo cú bắt sẽ tăng tiến độ.

### Bốn món tùy chọn trong 10 màn có thưởng từ màn 3 đến 13

So hai cách chơi trên 120 seed mỗi màn, cùng bộ Auto. Một bên chỉ nhắm mục tiêu, bên kia cũng quăng khi thấy cơ hội lấy món thưởng cho đến lần nhặt đầu. Cả hai có thể nhặt nhầm do trễ thao tác. Đây là so sánh chiến thuật, chưa cô lập riêng hiệu ứng vật phẩm.

| Món và màn | Tác dụng thật | Kết quả tiêu biểu và điều nên hiện |
|---|---|---|
| Khiên · 4, 9, 10 | Chặn một bom hoặc một lần bị ủng cướp cần | Màn 4 thắng 94 → 110, số ván chặn được bom 4 → 19. Hiện `Blocks 1 bomb` hoặc `Stops 1 thief` theo màn |
| Đồng hồ · 5, 8, 11 | Thêm 5 giây khi kéo lên | Màn 11 thắng 91 → 101, màn 5 là 114 → 112. Gắn `+5s` cạnh món và nháy đồng hồ lúc cộng |
| Nam châm · 6, 12 | Thêm 22 đơn vị bán kính móc cá cho đúng lần thả tiếp, giữ vùng Perfect | Màn 12 đạt ba sao 103 → 116. Hiện vòng ngoài và `1 wide cast`, tắt khi đã dùng kể cả hụt |
| Rương · 3, 13 | Cộng 5 giây và 200 điểm, không tăng chuỗi. Điểm không quyết định sao Adventure | Màn 3 chỉ nhặt được 10/120 dù có nhắm. Màn 13 thắng 93 → 89. Hiện `+5s` trước điểm. Thử đưa rương ra đường câu dễ thấy hơn trước khi tăng thưởng |

### Mười dụng cụ bắt buộc ở 20 màn

Điều kiện lấy từ [thiết lập màn](../src/voyage.ts) và [luật ghi tiến độ](../src/voyage.hot.ts). Với thời hạn, kiểm tra lúc móc chạm cá. Với số lượt, thả hụt vẫn mất lượt. Phần bên phải là gợi ý UI, giữ một chỉ dẫn ngắn theo bước hiện tại.

| Dụng cụ | Điều kiện qua màn theo số trên bản đồ | Dấu hiệu nên dùng |
|---|---|---|
| Bait Bell | 16 bắt 2, 61 bắt 3 cá bị dụ. Mỗi lần kéo tối đa 2 cá về giữa trong 4 giây | Đánh dấu riêng cá được dụ và đếm ngược |
| Reef Lens | 19 bắt 3, 79 bắt 4 khi kính sáng 5 giây. Kính mở cả vùng bị san hô che | Vẽ rõ vùng vừa mở. Cá hợp lệ ở ngoài vùng đó vẫn được tính |
| Glow Float | 23 chụp 4 ảnh, 51 bắt 3 cá ở độ sâu hợp lệ. Mỗi phao cho 2 lượt | 51 thêm vạch sâu và `Below line · 2 casts` |
| Current Pin | 26 bắt 4 cá với 3 ghim, mỗi ghim 6,5 giây. 54 bắt 4 khi ghim còn hiệu lực 4 giây. 75 ghim lúc dòng mạnh rồi bắt 1 cá, lặp 2 lần | 26 nhắc cần ít nhất 2 cá trong một lần ghim. 75 tách `Wait for gold` và `Pinned · Catch 1` |
| Lucky Knot | 30 đạt chuỗi 4 có nút, tính cả chuỗi đang giữ lúc nhặt. Cứu một lần thu trống, vẫn ghi lỗi | Hiện số lần cứu. Phân biệt Knot với Dragon Thread |
| Thaw Orb | 33 mở cổng 2 lần, cổng mở 6 giây. 72 phải bắt cá ngoài cổng đang mở trong 12 giây, đủ hai phía | 33 hiện số lần mở. 72 chỉ phía và mục tiêu tiếp theo |
| Sinker | 37 bắt 3 cá bằng cú thả nhanh hơn 30%. 82 cần 2 cá đang lên và 2 đang xuống. Mỗi lần nhặt cho 1 cú thả | Giữ mũi tên lên/xuống. Hiện `1 fast cast` |
| Echo Pearl | 40 bắt 3 cá trong ánh sáng 5 giây. 58 cần 4 Perfect trong các đợt sáng 5 giây. 65 cần 2 cặp, mỗi cặp 2 cá khác nhau trong 9 giây khi bật tuning | 58 dùng `Pearl → Perfect ×4` và `Need Perfect` nếu bắt thường. 65 đánh dấu cá thứ hai |
| Rust Key | 44 mở 2 rương. 68 lấy chìa rồi bắt đúng cá đánh dấu, lặp hai lần | Chuyển mục tiêu từ chìa sang cá khi mở rương ở 68 |
| Wind Flag | 47 bắt 4 cá trong những lượt có dự báo. Mỗi cờ cho 2 lượt | Cho thấy vị trí đáp và số lượt còn lại |

**Vật cản**. Bom thường trừ 4 giây và cắt chuỗi. Lon trừ 1 giây, lốp thu chậm, cả hai thường cắt chuỗi. Ủng dẫn tới màn cứu cần. Cá sọc ở 27 là mồi nhử, sứa ở 52 trừ 1,5 giây dù từng là mục tiêu chụp ảnh. Dùng biểu tượng cảnh báo và nêu hậu quả khi ngắm trúng, nhất là lúc một loài đổi vai trò.

## 3. Thứ tự thử nghiệm

1. **Sửa phản hồi sai trước.** [HUD](../src/SunsetCatch.tsx) có thể báo `Chain reset` cùng lúc Dragon Thread cứu chuỗi, hoặc `BOOM! −4s` khi Salvage Bell chỉ trừ 2 giây. Lấy kết quả cuối của sự kiện để hiển thị đúng một thông báo. Ví dụ `Thread saved 4/5` và `Salvage Bell · −2s`. Không xóa lỗi săn sao.
2. **Giúp chọn đồ trước khi thả.** Thử ở 4, 14, 30, 33, 48, 58, 68. Dùng một dòng cho lợi ích gắn với mục tiêu và một nút đổi tùy chọn. Khi kết thúc chỉ nêu lợi ích thực sự xảy ra, như số chuỗi được cứu, giờ cộng hoặc số cá chỉ móc được nhờ vòng rộng. Không quy đổi tốc độ danh nghĩa thành số giây cả màn.
3. **Chỉ đường trên mặt nước.** Quà có dấu cộng, dụng cụ bắt buộc có cùng biểu tượng với mục tiêu, nguy hiểm có dấu chấm than. Khi nhặt, chuyển sang việc kế tiếp, chỉ rõ hạn giờ hoặc lượt. Khi bắt cá mà tiến độ đứng yên, nêu đúng lý do. Giữ một dòng HUD, thêm âm báo tùy cài đặt. Tham khảo [Xbox XAG 109 về mục tiêu và tiến độ](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/109) và [XAG 103 về nhiều kênh tín hiệu](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103).
4. **Chơi thử trước khi chỉnh sức mạnh.** Đảo thứ tự bản hiện tại và bản thử giữa người chơi. Ở 4 hỏi món nào chặn bom, ở 33 quan sát có tiếp tục bắt cá thừa, ở 58 hỏi vì sao một cú không tính và xem họ chọn charm nào. Ghi thời gian đến lần ghi điểm đầu, số cú không được tính và khả năng giải thích tác dụng sau ván. So riêng người mới và người săn sao. Nếu người chơi hiểu mà nâng cần vẫn khó cảm nhận, thử hiệu ứng đầu màn ở mục 1.

## Phương pháp và giới hạn

- Dùng [playDelayed và chooseTarget](../src/pond.test.ts) trên tuyến hiện tại, seed thứ i bằng i × 7.919. Kiểm tra mục tiêu mỗi 80 ms, trễ thả 120 ms, trễ đổi giữ 160 ms trong mô phỏng. Giữ bố cục của bộ test. Lần đầu chạy i từ 1 đến 60. Những so sánh 120 lượt dùng thêm 61–120. Không suy ra tỷ lệ thắng của người thật. Nhịp hiển thị boss trong UI có hệ số riêng.
- Trước từng màn chỉ cấp phần thưởng từ các màn đứng trước. Bộ mặc định đi theo awardCharm, lần lượt tự gắn Golden Scale, Beast Tendon, Royal Crown ở 3, 10, 21. Cấu hình đối chứng giữ tuning và đặt tốc độ cộng thêm bằng 0 với ô trống. Auto chạy lại mỗi màn. Khi tốc độ đổi, hành động sau đó có thể khác dù cùng seed.
- CSV dùng số lượt trên 60. Cột medianReelSavedMs để trống khi không lấy mẫu thu cá. medianTimeLeftAutoMinusRodMs là trung vị chênh lệch thời gian còn lại trên những seed cả hai cùng thắng, gồm thưởng và phạt. autoZeroScore dùng điểm hiện tại của game. designNote là nhận xét thiết kế.
- Đã xem bảng nâng cấp khi chưa mở khóa và bản đồ ở 390 × 844, vào màn đầu và tạm dừng ở 360 × 640 trong trình duyệt Codex. Kết luận về màn sau dựa trên code và mô phỏng. Chưa đo cảm nhận trên điện thoại thật.
