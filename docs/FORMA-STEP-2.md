# Forma bước 2 · Kiến trúc sân đấu đơn

Sáu module chỉ dùng trong cảnh trận. Sảnh tiếp tục dùng phần kiến trúc Babylon của nó. Các GLB chỉ được yêu cầu khi bắt đầu trận. Trong lúc chờ, sân dùng hình dự phòng bằng Babylon. Sau khi nạp và chuẩn bị vật liệu, cảnh gom các module đã tải thành hai lô theo vật liệu rồi thay hình dự phòng tương ứng. Nếu một GLB lỗi, họ đó giữ hình dự phòng và các họ còn lại vẫn thay được.

## Mẫu và điểm đặt

Nguồn Forma và GLB nằm trong `src/assets/court/architecture/`. Kích thước và điểm đặt theo hệ tay phải của Babylon, đơn vị mét. Kích thước theo rộng × cao × sâu, vị trí theo (x, y, z). Các công thức đặt lặp nằm ở `src/venue.ts` và `src/gym.ts`.

| Mẫu | Kích thước khi đặt và số lượng | Điểm đặt | Byte GLB | Tam giác/mẫu | Vật liệu |
|---|---|---|---:|---:|---|
| Ghế khán giả | 0,33 × 0,34 × 0,39, 128 ghế | 96 ghế ở 6 cụm sau sân × 4 hàng × 4 ghế. 32 ghế bên hông ở 2 hàng giữa mỗi bên, quay vào sân. Mặt ghế cao hơn điểm neo 0,065 m. | 11.036 | 92 | Xanh xám |
| Bậc khán đài | Sau 1,94 × (0,55–2,41) × 0,73, 24 bậc. Hông 0,81 × (0,58–2,14) × 14,8, 8 bậc. | Đáy y=0. Sau sân z=-9,6−0,71×hàng. Bên hông x=±(5,15+0,80×hàng), z=-1,4. | 4.100 | 28 | Xanh xám |
| Rào biên | 0,12 × 0,31 × 14,6, 2 thanh | (±4,54, 0,15, -0,75). | 7.572 | 60 | Thép than |
| Vỏ đèn | 2,5 × 0,13 × 0,32, 8 vỏ nhà thi đấu. 0,42 × 0,08 × 0,54, 18 vỏ trên sân. | Nhà thi đấu x=±5,922, y=5,90, bốn trục z từ -11,8 theo bước 5,8. Trên sân x=±3,85, y=6,135, ba cụm z=-6/0/6, mỗi cụm lệch z=-0,66/0/0,66. | 16.216 | 140 | Thép than |
| Giàn treo | 18,8 × 0,23 × 0,23, 4 giàn mái. 0,47 × 0,22 × 1,94, 6 giàn sân. | Mái x=0, y=8,43 cùng bốn trục z của đèn nhà thi đấu. Sân x=±3,85, y=6,2, z=-6/0/6. | 17.944 | 156 | Thép than |
| Khung biển | 4,52 × 1,075 × 0,12, 1 khung | (0, 4,35, -13,862), hõm hướng +z. Mặt chữ ở z=-13,82. | 5.852 | 44 | Thép than |

Tổng 62.720 B cho 6 tệp, 18.036 tam giác sau khi lặp đủ module. Mỗi GLB có một vật liệu PBR và không có texture ảnh. Giữ ghế trọng tài Orson từ bước 1. Hai ghế biên tiếp tục dùng khối Babylon vì chúng dùng chung nút bật/tắt với trọng tài biên và mặt ghế đã khớp tư thế báo cờ. Đèn, chụp khuếch tán phát sáng, dải LED dẫn lối, mặt chữ, lưới/vạch, vị trí và chuyển động của khán giả vẫn do Babylon quản lý. Chân ghế khán giả ăn vào mặt bậc tối thiểu 0,01 m ngay cả ở hàng có điểm neo cao nhất để giữ chân ghế nối với bậc.

## Kết quả trên cùng chuỗi Kiki

Chụp 390 × 844 CSS px, DPR 2, canvas 349 × 726, chất lượng đầy đủ có khán giả. Ảnh 09 chụp riêng ở 1280 × 820 để xem ghế và bậc hông. Ảnh 10 kiểm tra 320 × 568, đủ hai nút đánh và không tràn ngang. Candidate thường ở cổng 4195 cũng đi từ sảnh vào trận tại 320 × 568, nhận đủ 9 GLB HTTP 200 và chuyển sang quả kế. Đối chiếu ở seed 73129 với cùng góc và mốc thời gian. Cầu qua phía phải lưới ở 12.142 ms trong cả hai bản. Xem ảnh 03 và 04. Vạch, lưới, cầu và chữ sân còn rõ. Khán giả trùng vị trí ghế ở tư thế ngồi và Orson vẫn ở mặt ghế. Kiểm tra hình ở góc chơi và góc rộng, chưa duyệt từng ghế ở góc cận. Cảnh bước 2 tái lập 3–3 hổ phách, kết thúc 3–4, mở pha hay và đấu lại về 0–0. Đấu lại không phát sinh thêm yêu cầu GLB.

| Phép đo | Bước 1 | Bước 2 |
|---|---:|---:|
| GLB sân yêu cầu trước khi vào trận | 0 | 0 |
| GLB sân tải lúc bắt đầu | 3 tệp, 106.808 B | 9 tệp, 169.528 B |
| Từ bấm Vào sân đến nhận xong GLB cuối, một mẫu HTTP 200 loopback cho mỗi bản | 30,9 ms | 51,5 ms |
| Lệnh vẽ WebGL/khung ở 2.420 ms sau vào trận, chất lượng đầy đủ | 155 | 156 |
| Lệnh vẽ WebGL/khung ở 12.142 ms | 155 | 156 |

Bước 2 thêm 62.720 B GLB và một lệnh vẽ/khung (+0,65%). Mốc mạng là từ bấm vào đến nhận đủ dữ liệu, chưa gồm giải mã, gom lô, biên dịch shader hay thời điểm sẵn sàng tương tác. Chưa đo p95 desktop đáng tin cậy vì trình duyệt nhúng phân phối khung hình không ổn định, chưa đo tải qua mạng thật, cache ấm có kiểm soát hoặc điện thoại thật.

- 404 cả sáu GLB bước 2. Ba GLB bước 1 vẫn trả 200. Vẫn vào trận và đánh đúng chuỗi đến ảnh cầu qua lưới. Sân dự phòng dùng 161 lệnh vẽ/khung. Xem ảnh 06 và 07.
- 404 riêng ghế. Ghế dự phòng hiện và năm họ còn lại tải. Đếm 157 lệnh vẽ/khung. Xem ảnh 08.
- Forma strict đạt cho cả sáu. `npm test` đạt 54/54, `npm run build` đạt và `git diff --check` sạch. Vite vẫn cảnh báo một số khối JS vượt 500 KB.
- SHA-256 `dist/index.html` là `bd198ea075f1b904aef2ca97743a8742272c65afcb83949a3bde552af0fc8b8e`. Giữ candidate bước 1 tại chỗ. Candidate bước 2 có SHA-256 `b0493a92419178107653d33011363f46769861e52a8678651621b4512dea1ca1` cho `index.html`.

## Tái lập

Chạy từ checkout `/Users/dunghuynh/Desktop/badminton-arcade`. Nếu build lại, chọn thư mục trống riêng để Vite không giữ chunk băm cũ.

```sh
for name in spectator-seat terrace perimeter-rail light-housing truss sign-frame; do
  npx -y forma-3d@0.4.2 eval --strict --out "src/assets/court/architecture/$name.glb" \
    "src/assets/court/architecture/forma/$name.forma"
done
npm test
npm run build -- --outDir /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-2/candidate-rebuild
```

Để chạy candidate với đồng hồ thật:

```sh
cd /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-2
python3 -m http.server 4195 --bind 127.0.0.1 --directory candidate
```

Hồ sơ QA, ảnh, `qa-server.py` và `qa.js` nằm cạnh candidate bước 2. Chạy `python3 qa-server.py` ngay tại đó để bật 4191 (bước 1), 4192 (bước 2), 4193 (404 cả 6), 4194 (404 riêng ghế). Máy chủ chèn đồng hồ QA vào phản hồi HTML và không thay tệp candidate. Trong mỗi tab, đợi nhà thi đấu sẵn sàng, chọn viewport nêu trên rồi chạy:

```js
qa.walk()
// Đợi nút Vào sân xuất hiện.
qa.enter()
// Đợi qa.resources() có 3 mục ở 4191 hoặc 9 mục ở ba cổng còn lại.
qa.start()
// Đợi các nút Đánh xuất hiện.
qa.at(2420)
Array.from({ length: 12 }, () => qa.frame())
qa.at(5050); qa.hit('trái')
qa.at(7495); qa.key('ArrowRight'); qa.at(8045)
qa.at(11915); qa.hit('phải'); qa.at(12142)
qa.at(14360); qa.key('ArrowLeft'); qa.at(14910)
qa.at(18000); qa.hit('phải'); qa.at(37075)
qa.at(45000)
```
