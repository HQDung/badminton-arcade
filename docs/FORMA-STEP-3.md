# Forma bước 3 · Sảnh và lối vào

Lối vào dùng khung kính và tay vịn thép màu than, ghế chân bản và chậu cây màu đất nung. Cổng sân đấu đơn giữ dải xanh chanh và mặt chữ hiện có. Kích thước lối qua, kính trong suốt, bản đồ va chạm, vùng chạm, góc camera và trình tự vào trận tiếp tục do code hiện có quản lý.

Bốn GLB lối vào bắt đầu tải sau khung hình đầu tiên người chơi điều khiển được ở sân trước. GLB cổng sân đấu đơn chỉ yêu cầu khi người chơi sang sảnh. Hình Babylon hiện từ đầu và được thay sau khi GLB tương ứng nạp và vật liệu sẵn sàng. Những họ nạp thành công trong mỗi khu được gom theo vật liệu. GLB lỗi giữ hình Babylon riêng của họ đó.

## Mẫu và điểm đặt

Điểm đặt theo (x, y, z) của Babylon tay phải. Kích thước rộng × cao × sâu, đơn vị mét. Forma dùng Z hướng lên và GLB dùng Y hướng lên. Tất cả GLB dùng một vật liệu và không có texture ảnh.

| Mẫu | Kích thước và hướng | Vị trí, số lần dùng | Byte | Tam giác/mẫu | Vật liệu |
|---|---|---|---:|---:|---|
| `entry-mullion` | Module 1 × 1 × 1 với trục dài local Y. Xoay Z 90° cho thanh dọc X, thêm xoay Y 90° cho thanh dọc Z. | 28 thanh ở mặt kính, hai lá cửa mở và hai thanh ngang đầu cửa. Y tối đa 6,09 ở đường ngang, z quanh 19,45. Bảy tay vịn ở mép sân và lối hông, y=1,16 hoặc 1,20. Các kích cỡ theo kích thước thanh Babylon cũ. | 4.112 | 28 | Thép than |
| `club-planter` | 1 × 0,48 × 1 trước kéo tỉ lệ. Khi đặt 1,85 × 0,48 × 2,39 và 2,35 × 0,48 × 1,43. Đáy y=0, miệng trên. | (-6,48, 0, 25,25) và (8,7, 0, 27). | 5.832 | 44 | Đất nung |
| `club-bench` | 2,2 × 0,88 × 0,57, sâu 0,58 khi đặt. Xoay Y 180°, lưng +Z. | (±7,85, 0, 28,1) và (10,08, 0, 23,05). | 22.256 | 196 | Đất nung |
| `sign-frame` từ bước 2 | 4,52 × 1,075 × 0,12 trước kéo tỉ lệ. Hõm về +Z. | Mái (0, 3,93, 24,77), 5,5 × 0,70 × 0,24. Thành tích (-7,75, 1,21, 22,69), 1,73 × 0,65 × 0,074. Pha hay (10,08, 1,72, 22,13), 2,28 × 1,19 × 0,074. | 5.852 | 44 | Thép than |
| `singles-gate` | 2,75 × 2,44 × 0,22. Rộng lọt lòng 2,42, dưới thanh ngang 2,00. Mặt chữ hướng +Z. | (0, 0, 6,7), một cổng. | 11.032 | 92 | Thép than |

Các mẫu mới lưu ở `src/assets/club/forma/` và `src/assets/club/`. Khung biển tái sử dụng nguồn và GLB từ `src/assets/court/architecture/`. Tổng 49.084 B GLB và 1.880 tam giác sau khi lặp đủ 44 vị trí ở hai khu.

- Bệ lan can và trụ lặp, đất, bồn hoa thấp, ghế băng và ghế đôn gọn trong sảnh vẫn dùng khối Babylon đã gom để giữ kích thước và giảm tệp tải. Ghế ngoài trời Forma thay ghế CC0 mà bước 2 từng tải.
- Thân biển thành tích, biển pha hay và đường đi vẫn ở vị trí cũ. Khung tạo viền quanh mặt chữ Babylon. Các vùng tương tác tiếp tục dùng logic cũ. Biển mái là mốc nhìn tới cửa. Mặt chữ “Sân đấu đơn” là đích chạm hiện có của cổng.
- Hai quầy, đèn/cây trang trí đã có, mái, giấy dán, kính, lưới/vạch và sân trận giữ cách triển khai hiện có.

## Đối chiếu trước và sau

Ảnh 01–10 là năm cặp bước 2 và 3, viewport 390 × 844 CSS px, DPR 2, canvas 349 × 726, chất lượng đầy đủ. Các cặp lần lượt là lối vào (0, 0, 32), quầy nước ép (-3,68, 0, 24,72), quầy đan vợt (3,33, 0, 24,104), sảnh sau lưng (0, 0, 10,3) và sảnh ở góc xoay. Hành lang lát sáng và cửa mở vẫn thấy giữa hai quầy. Ở góc gần từng quầy, mép chữ biển lớn bị cắt như ở bước 2, nhưng cửa vào và đường lát vẫn nhìn được.

Đã chạm cửa từ giữa sân trước và bên quầy đan vợt. Zinnia đi qua cửa tới (0, 0, 10,3). Chạm chữ cổng ở góc sau lưng (188, 359) và góc xoay (226, 362) đều đưa Zinnia đến (0, 0, 7,18). Chọn **Vào sân** khởi động đoạn bước qua vạch vào trận như cũ. Kiểm chuỗi Kiki seed 73129 tới 12.142 ms, tỉ số 1–0 và thấy cầu qua mép phải lưới, 156 lệnh vẽ ở mốc này. Xem ảnh 11.

Ở 320 × 568 DPR 2, kéo camera rồi chạm cửa và cổng thành công, nút **Vào sân** nằm trong khung và trang không tràn ngang. Xem ảnh 13. Candidate thường trên cổng 4205 cũng vào Kiki 0–0 từ thao tác chạm cửa và bấm **Vào sân** ở khung hẹp với đồng hồ thật.

| Phép đo đồng điều kiện | Bước 2 | Bước 3 |
|---|---:|---:|
| Thân phản hồi cùng origin nhận trước lúc UI đi dạo xuất hiện, trung vị 3 lượt | 4.074.129 B | 4.077.670 B |
| Từ điều hướng đến UI đi dạo xuất hiện, trung vị 3 lượt | 773 ms | 680 ms |
| GLB trang trí đã tải đủ ở sân trước | 4 tệp, 70.084 B | 7 tệp, 95.664 B |
| GLB thêm khi qua cửa vào sảnh | 0 | 1 tệp, 11.032 B |
| Lệnh vẽ/khung ở lối vào | 87 | 90 |
| Lệnh vẽ/khung gần quầy nước ép / đan vợt | 67 / 67 | 70 / 70 |
| Lệnh vẽ/khung trong sảnh góc sau lưng | 38 | 41 |

Các lượt thời gian chạy trên cùng trình duyệt nhúng, đồng hồ thật, localhost, HTTP không nén, `no-store`. Mốc UI đi dạo là lúc ứng dụng chuyển khỏi màn chờ sang sẵn sàng điều khiển, không phải lúc tất cả trang trí hiện. Mẫu thô bước 2 là 846/773/626 ms và bước 3 là 680/731/621 ms. Một lượt bước 2 có sẵn 70.084 B GLB tại mốc trên. Các lượt bước 3 đều 0 B GLB tại mốc đó. Sai khác thời gian chỉ để tham chiếu, chưa xác nhận cải thiện. Đếm lệnh vẽ từ 12 render WebGL cùng vị trí/khung hình và giữ nguyên tư thế. Chưa đo cache ấm có kiểm soát, mạng người dùng, điện thoại thật hoặc p95 khung hình.

- **Mạng chậm 2,5 giây mỗi GLB bước 3.** Đi từ sân trước qua cửa và thấy nút Vào sân khi cả hai khu còn dùng hình dự phòng. Bốn GLB sân trước bắt đầu ở 1.173 ms và GLB cổng bắt đầu ở 1.905 ms sau điều hướng trong lượt đo này. Tất cả đổi hình sau khi nhận HTTP 200 và biên dịch vật liệu.
- **404 cả năm tệp dùng ở bước 3.** Vẫn hiện cửa, khung và biển/cổng dự phòng. Xoay camera ở sân trước rồi chạm cửa, chạm cổng được đến (0, 0, 7,18). Kiểm đến cổng trong chế độ lỗi. Ảnh 12.
- **Kiểm build.** Forma strict đạt cho 4 mẫu mới. `npm test` đạt 54/54. `npm run build` và `git diff --check` đạt. Cảnh báo chunk trên 500 KB của Vite vẫn xuất hiện.
- Giữ `dist/index.html` với SHA-256 `bd198ea075f1b904aef2ca97743a8742272c65afcb83949a3bde552af0fc8b8e` và hai candidate cũ. SHA-256 `index.html` của candidate bước 3 là `d693872f2fd92d1385f44090f95718064076119a6dd5065603dff756f03b43b6`.

## Tái lập

Từ `/Users/dunghuynh/Desktop/badminton-arcade`:

```sh
for name in entry-mullion club-planter club-bench singles-gate; do
  npx -y forma-3d@0.4.2 eval --strict --out "src/assets/club/$name.glb" \
    "src/assets/club/forma/$name.forma"
done
npm test
npm run build -- --outDir /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-3/candidate-rebuild
```

Ảnh và script QA cùng nằm ở `/Users/dunghuynh/OpenBot/Shared/badminton-forma-step-3`. Từ đó:

```sh
python3 -m http.server 4205 --bind 127.0.0.1 --directory candidate
python3 qa-server.py
```

Chạy hai lệnh máy chủ ở hai terminal riêng. 4205 chạy candidate nguyên bản. Máy chủ QA phục vụ 4201 (bước 2), 4202 (bước 3), 4203 (404), 4204 (trễ 2,5 giây). Phản hồi QA thêm đồng hồ mô phỏng và đọc tọa độ camera/người chơi. Tệp candidate trên đĩa giữ nguyên. Thêm `?clock=real` để đo `qa.init()` với đồng hồ thật.

1. Ở bản QA, đợi CLB hiện. Gọi `qa.frame(16)` rồi đợi `qa.assets()` đủ 4 GLB ở 4201 hoặc 7 ở 4202. Gọi `qa.advance(240)` để chụp sân trước. Dùng `qa.drawSample()` để đếm 12 khung cùng vị trí.
2. Gọi `qa.moveAxis('z',26.65)`, `qa.moveAxis('x',-3.68)`, `qa.moveAxis('z',24.72)`, `qa.advance(650)` để tới quầy nước. Sang quầy vợt theo `qa.moveAxis('x',3.33)`, `qa.moveAxis('z',24.1)`, `qa.advance(650)`.
3. Chạm thật tại tọa độ `qa.state().door` rồi gọi `qa.advance(7200)`. Chờ GLB cổng ở 4202, chạm `qa.state().portal` và gọi `qa.advance(1600)`. Để chụp cặp góc xoay, lùi về z=10,3 bằng `qa.moveAxis('z',10.3)`, gọi `qa.advance(450)`, kéo canvas từ (240, 530) đến (198, 526) rồi gọi `qa.advance(420)`. Chạm chữ ở tọa độ `qa.state().portal` mới.
4. Bấm **Vào sân** và đợi GLB bảng điểm, rồi gọi `qa.start()`. Gọi `qa.at(5050)`, `qa.hit('trái')`, `qa.at(7495)`, `qa.key('ArrowRight')`, `qa.at(8045)`, `qa.at(11915)`, `qa.hit('phải')` và `qa.at(12142)`.
