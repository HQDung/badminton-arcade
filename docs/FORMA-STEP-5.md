# Forma bước 5 · Kiểm tra toàn tuyến

Arcade QA kiểm độc lập bản bước 4 trên Chromium desktop ở 1678 × 980 và trình duyệt OpenBot giả lập 390 × 844, DPR 2. Bản 320 × 568 có kiểm tra cửa, cổng và vào trận từ Engineer. Bộ Forma nằm trong checkout và bản xem thử trên máy này ở `http://127.0.0.1:4237/`.

## Kết quả

- Đi thẳng qua cửa vào sảnh không tải tệp 3D của hai quầy. Ghé từng quầy mới tải phần tương ứng, tổng 254.808 B nếu ghé cả hai. Cửa và cổng vẫn dùng được khi mô hình trả 404 hoặc tải trễ 2,5 giây. Hình dự phòng hiện trong lúc chờ. Lỗi riêng thân máy giữ đúng thân máy dự phòng.
- Lát cam nhận diện quầy nước, cuộn dây nhận diện quầy căng vợt. Engineer kiểm va chạm trái, QA độc lập xác nhận va chạm phải. QA gọi hàm demo ở bốn mốc tiến độ và thấy 0, 3, 6, 10 sợi, tay quay xoay và ngàm trượt. Giao diện hiện cho đi tới quầy và tránh va chạm. Demo dây chưa có nút mở.
- Chuỗi Kiki seed 73129 trên bản cuối đi từ 0–0 tới 3–4. **Đấu lại với Kiki** đưa về 0–0, **Về nhà thi đấu** đưa về sảnh và hiện **Vào sân**. Mốc trước đó kiểm cùng camera và seed cho thấy cầu rõ bên phải lưới, Orson ngồi đúng và bảng chuyển hổ phách ở 3–3. Ảnh đối chiếu cùng góc được lưu theo từng bước. Lượt QA cuối lưu trạng thái và số đo, chưa chụp bộ ảnh mới.
- QA đếm 12 khung ổn định mỗi mốc. Bước 3 → 4 tăng 70 → 77 lệnh vẽ/khung ở quầy trái và 61 → 68 ở quầy phải tại góc QA dùng. Bước 1 → 2 tăng 155 → 156 trong sân, bước 3 vẫn 156. Đo tải của bản cuối dao động giữa các lượt, mẫu 180 khoảng khung hình không thu đủ. Chưa có kết quả đối chiếu đáng tin cho thời gian tải và p95 từ bản gốc đến bản cuối. Chưa đo trên Safari iOS hoặc Chrome Android bằng thiết bị thật.
- Forma strict và build đạt theo từng mốc. `npm test` đạt 54/54, `git diff --check` qua. Build bước 4 có cảnh báo một số khối JS trên 500 KB. Bản thử lưu cục bộ, chưa commit hoặc phát hành.

## Quyết định cho các họ đồ

| Khu | Mẫu Forma | Đồ và hành vi dùng phần triển khai hiện có |
|---|---|---|
| Lối vào và sân trước | Tay vịn, khung kính, ghế ngoài, thân chậu, khung biển mái/thành tích/pha hay | Nền lát, bệ/trụ lan can, kính trong suốt, mặt tiền/mái cong/mái hiên, nền đất, bồn hoa, cây, đèn và giá xe có sẵn, xe đạp, nhà nền, mây, vịt và bóng. Bản đồ đi lại và vùng chạm cửa giữ tọa độ riêng. |
| Sảnh | Khung cổng sân đơn | Ngưỡng, làn dẫn, mặt chữ, tường/trần/cột, sàn, ghế băng, ghế đôn, ghế dọc hông, đèn và biển sảnh. Vùng chạm cổng và nút vào sân do game quản lý. |
| Quầy nước | Thân, mái, chai, thùng đá và khay cam | Lát cam nhận diện, mặt chữ, điểm tới và va chạm. |
| Quầy căng vợt | Thân quầy và vỏ máy | Cuộn dây nhận diện, vợt mẫu, chữ, dây/ngàm/tay quay, điểm tới và va chạm. |
| Sân đấu | Vỏ bảng điểm bo tròn xanh sẫm, ghế Orson, hai trụ lưới, ghế khán giả, bậc, rào, vỏ đèn, giàn treo và khung biển | Mặt bảng điểm và chân bảng, lưới/vạch, thảm/sàn, tường/cột/trần, nguồn sáng/LED, chữ và bóng. Nhân vật, khán giả, trọng tài và ghế biên, vợt, cầu và luật trận vẫn do game quản lý. |

## Đề xuất thử với 5 người mới

Cho từng người mở bản thử trên điện thoại thật và tự chơi một trận. Ghi mẫu điện thoại, trình duyệt và ba quan sát cho từng người.

1. Có lúc nào mất dấu cầu không. Nếu có, ghi pha và vị trí trên màn hình.
2. Sau cú hụt, họ giải thích nguyên nhân bằng lời của mình thế nào. Đối chiếu với phản hồi sớm, muộn hoặc chưa chạm của game.
3. Ở màn kết quả, họ có tự bấm **Đấu lại với Kiki** không. Ghi lựa chọn đầu tiên trước khi gợi ý.

Các mục trên là tiêu chí quan sát. Chưa có dữ liệu từ người chơi.

## Hồ sơ từng mốc

- [Bộ ba thử nghiệm và mốc gốc](FORMA-STEP-1.md)
- [Kiến trúc sân](FORMA-STEP-2.md)
- [Lối vào và sảnh](FORMA-STEP-3.md)
- [Hai quầy, số đo và lệnh tái lập](FORMA-STEP-4.md)
