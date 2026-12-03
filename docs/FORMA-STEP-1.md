# Forma bước 1

Chọn **vỏ bo tròn xanh sẫm**. Hai dáng đều giữ đủ mặt chữ ở camera chơi. Viền xanh có độ tương phản thấp hơn vỏ nâu vát góc, nên mắt dễ tập trung vào chữ vàng và cầu. Chọn theo ảnh 01 và 02 cùng khung 390 × 844, DPR 2, Kiki 0–0 tại 2.420 ms sau khi vào trận. Camera ở (0, 2,72, 14,35) và nhìn tới (0, 1,22, 0).

## Mẫu và điểm đặt

Nguồn `.forma` nằm trong `src/assets/court/forma/`. GLB từ Forma 0.4.2 nằm trong `src/assets/court/`. Cột kích thước dùng thứ tự rộng × cao × sâu của Babylon, tính bằng mét. Forma dựng với Z hướng lên và xuất GLB với Y hướng lên. Cảnh trận Babylon dùng hệ tọa độ tay phải. Mỗi GLB có một mesh và một vật liệu PBR, không có texture ảnh. Số tam giác lấy từ chỉ mục tam giác trong GLB.

| Mẫu | Kích thước | Điểm đặt trong trận (x, y, z) | GLB | Tam giác | Vật liệu |
|---|---|---|---:|---:|---|
| `scoreboard-rounded` | 2,44 × 0,69 × 0,09 | (-3,62, 1,38, -2,70), xoay Y 0,26 rad | 11.044 B | 92 | Sơn bột xanh sẫm |
| `scoreboard-clipped` | 2,44 × 0,69 × 0,09 | Cùng tâm và góc quay | 4.124 B | 28 | Thép sơn nâu |
| `umpire-chair` | 0,60635 × 1,98691 × 0,56 | (3,52, 0, -0,26), tựa lưng về +X | 76.516 B | 698 | Sơn bột xanh sẫm |
| `net-post` | 0,28 × 1,56 × 0,28 | (±3,07, 0, 0), dùng hai lần | 19.248 B | 168 mỗi cột | Sơn bột xanh sẫm |

Ghế giữ mặt ngồi tại đỉnh y=1,695 m. Cột dùng lại nắp sáng của Babylon. Mặt chữ điểm 512 × 128, chân bảng, ánh sáng, bóng, trọng tài, lưới, vạch và luật tiếp tục do Babylon điều khiển. Khi vào trận, nạp một dáng bảng, một ghế và một tệp cột. Mỗi họ đồ thay độc lập sau khi nạp thành công, dự phòng dựng bằng mã vẫn hiện nếu tải lỗi.

## Tái lập

Chạy ở checkout dự án.

```sh
for name in scoreboard-rounded scoreboard-clipped umpire-chair net-post; do
  npx -y forma-3d@0.4.2 eval --strict --out "src/assets/court/$name.glb" "src/assets/court/forma/$name.forma"
done
npm test
npm run build -- --outDir /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-1/candidate
```

Preview cục bộ đang chạy tại [bo tròn](http://127.0.0.1:4189/), [vát góc](http://127.0.0.1:4189/?scoreboardShell=clipped) và [đồ dựng bằng mã trong candidate](http://127.0.0.1:4189/?scoreboardShell=original). Để khởi động lại preview độc lập từ checkout:

```sh
repo="$PWD"
cd /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-1/candidate
"$repo/node_modules/.bin/vite" preview --outDir . --host 127.0.0.1 --port 4189 --strictPort
```

Ảnh QA nằm cạnh thư mục candidate. Giữ W cho tới khi hiện **Vào sân**, rồi bấm nút. Dùng đồng hồ mô phỏng để qua 1.730 ms vào sân, sau đó tính mốc từ đầu trận. Chụp hai dáng ở 2.420 ms. Với Kiki seed 73129, đánh trái ở 5.050 ms. Tại 7.495 ms nhấn phải, cập nhật khung ở 8.045 ms và đánh phải ở 11.915 ms. Chụp lúc 12.142 ms để thấy cầu qua lưới bên phải. Tại 14.360 ms nhấn trái, cập nhật ở 14.910 ms và đánh phải ở 18.000 ms. Bỏ ba quả tiếp, kiểm tra hòa vào 37.075 ms.

## Đã kiểm tra

- Forma strict báo kín, không lỗi cạnh cho cả bốn mẫu. Babylon NullEngine nạp đủ bốn và xác nhận kích thước.
- Ảnh 01–02 cùng góc và nhịp. Orson ngồi đúng mặt ghế trong cả hai ảnh. Ảnh 03 thấy cầu rõ bên phải, tại x≈2,30 m và y≈1,81 m khi qua mặt lưới, cách trục cột phải khoảng 0,77 m. Ảnh 04 hiện 3–3 và mặt bảng chuyển màu hổ phách. Ảnh 05 thử lỗi HTTP 404 của vỏ, thân dựng bằng mã và chữ vẫn hiện, ghế và trụ vẫn tải.
- Browser không yêu cầu GLB sân trước khi vào trận. Bộ mặc định tải 106.808 B GLB. Đếm 12 khung hình WebGL tại mốc ảnh 01 được 155 lệnh vẽ/khung. Bản gốc ở cổng 4173 đo được 154 trong phép đếm này. Mốc QA trước đó ghi 155 và thời gian tải cache ấm 1.236,2 ms. Chưa đo thời gian tải tương đương cho candidate, p95 hoặc điện thoại thật.
- Build đạt, 54/54 test đạt, `git diff --check` sạch. Vite báo một số chunk trên 500 KB. SHA-256 của `dist/index.html` vẫn là `bd198ea075f1b904aef2ca97743a8742272c65afcb83949a3bde552af0fc8b8e`.

## Ước lượng bước 2–5

Bước 1 mất khoảng 9 phút từ lúc kiểm tra checkout đến khi có ảnh và kết quả. Dự toán dưới đây tính thời gian làm việc cho từng nhóm, với một lượt chỉnh sau khi xem ảnh. Giả định mỗi họ đồ lặp dùng chung một mẫu và tái sử dụng cách tải cùng bản dự phòng của bước 1.

- **Bước 2 · Hoàn thiện sân, 30–50 phút.** Ghế, rào, bậc, vỏ đèn, giàn treo và khung biển. Ước lượng dựa trên một mẫu cho mỗi họ và các vị trí hiện có, gồm kiểm góc chơi và tư thế ngồi.
- **Bước 3 · Sảnh và lối vào, 35–60 phút.** Cổng, lan can, ghế, khung kính, chậu cây và khung biển. Giả định dùng lại kích thước lối đi và vùng chạm, có thêm lượt kiểm camera qua cửa và cổng.
- **Bước 4 · Quầy nước rồi quầy căng vợt, 35–65 phút.** Quầy nước 15–25 phút, quầy căng vợt 20–40 phút. Ước lượng giả định chỉ thay phần tĩnh và đồ trưng bày, tách thân máy khỏi dây, tay quay và ngàm đã điều khiển bằng mã.
- **Bước 5 · QA toàn tuyến, 25–45 phút.** Đi từ lối vào qua sảnh và hai quầy tới sân, đối chiếu ảnh, thử tải lỗi và đo trên cùng cấu hình trình duyệt. Tính riêng thời gian chờ thiết bị và đo tải cùng độ ổn định khung hình trên điện thoại thật.
