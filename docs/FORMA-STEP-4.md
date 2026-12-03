# Forma bước 4 · Hai quầy sân trước

Bản quầy nước 4a đã được build và kiểm riêng trước khi sửa quầy căng vợt 4b. Hai bản nằm trong Shared, tại `badminton-forma-step-4/candidate-juice` và `badminton-forma-step-4/candidate`.

## Mẫu và điểm đặt

Tọa độ (x, y, z) theo Babylon tay phải, đơn vị mét. Cả ba mẫu dùng tỷ lệ 1 và góc xoay 0, mặt phục vụ nhìn về +Z trong Babylon. Forma dùng Z hướng lên và mặt phục vụ hướng −Y. Các hộp dưới đây là bao hình GLB. Mái nhô ra phía trên vùng va chạm.

| Tệp | Rộng × cao × sâu | Điểm gốc | Byte GLB | Tam giác | Vật liệu |
|---|---:|---|---:|---:|---|
| `juice-stand.glb` | 2,556 × 3,155 × 1,452 | (−3,68; 0; 22,33) | 214.584 | 3.846 | Gỗ ấm, men xanh, vải kem, sơn san hô, vỏ cam, xanh lá |
| `string-counter.glb` | 2,280 × 2,900 × 1,000 | (3,33; 0; 21,82) | 19.144 | 318 | Khung tím, tấm tím nhạt, gỗ ấm, vải kem |
| `string-machine.glb` | 1,264 × 0,329 × 0,550 | (3,33; 1,03; 21,82) | 21.080 | 374 | Xám máy, men xanh |

Nguồn `.forma` và GLB nằm trong `src/assets/club/forma` và `src/assets/club`. Mỗi mẫu dùng vật liệu màu phẳng, không có ảnh texture. Trình đóng gói bỏ UV không dùng, gộp đỉnh trùng vị trí và pháp tuyến, dùng chỉ số 16 bit và giữ số tam giác. Trình tải gom phần tĩnh theo vật liệu trong từng đợt tải khu. Mô hình quầy nước lớn nhất do mái sọc, chai, thùng đá và khay trái cây có hình riêng.

- **4a, quầy nước.** Thay thân gỗ, trụ và mái vải sọc cùng thùng đá, chai, khay cam. Lát cam và chữ tạo bằng Babylon nên vẫn nhận được quầy ở xa và lúc mạng chậm. Hộp va chạm x = −4,93…−2,43, z = 21,72…22,94. Điểm tiếp cận (−3,68; 23,62).
- **4b, quầy căng vợt.** Tách thân quầy và thân máy thành hai GLB. Cuộn dây tròn tím có lõi và sợi buông thay biểu tượng vợt cũ. Biểu tượng, cuộn dây trưng bày nhỏ và vợt mẫu trên máy vẫn dùng hình đơn giản Babylon trong batch có sẵn. Hộp va chạm x = 2,18…4,48, z = 21,25…22,39. Điểm tiếp cận (3,33; 23,10).
- Dây trên vợt, ngàm trượt và tay quay giữ riêng với máy. Tâm tay quay (4,08; 1,28; 22,07) khớp mặt đầu trục. Đáy ngàm nằm ở y = 1,337 m, ray GLB lên đến y = 1,327 m. Khi dùng QA để gọi hàm `stringAt`, tiến độ 0 / 0,34 / 0,68 / 1 cho 0 / 3 / 6 / 10 sợi, giữ tâm tay quay và dịch ngàm trong lòng ray. Demo nằm sẵn trong Babylon và chưa có nút gọi trên giao diện. Thao tác hiện có tại hai quầy là chạm sàn để đi tới và tránh va chạm. Biển quầy là biển hiển thị. Cửa và cổng có vùng chạm riêng.
- Bản cuối yêu cầu GLB khi người chơi ở ngoài cửa, cách điểm tiếp cận tối đa 6,2 m và lệch ngang khỏi tâm quầy tối đa 3 m. Đi thẳng tới cửa không yêu cầu tệp bước 4. Với quầy căng vợt, bộ tải đợi cả hai yêu cầu kết thúc. Từng phần chỉ bỏ dự phòng sau khi tệp của phần đó tải và vật liệu sẵn sàng. Nếu chỉ thân máy 404, vỏ quầy Forma lên cùng thân máy dự phòng. Mô hình không tham gia picking hay va chạm.

## Kiểm ở hai quầy và lối vào

- **Quầy nước** tại (−3,68; 0; 24,72), camera sau lưng (−3,68; 4,39; 30,752) và camera xoay (−1,921; 4,39; 30,489). Chạm sàn gần quầy đến (−3,667; 0; 23,643). Đi thẳng vào thân quầy dừng ở z = 23,24. Từ góc xoay chạm cửa đến (0; 0; 10,3). Ảnh 01–06.
- **Quầy căng vợt** tại (3,33; 0; 24,104), camera sau lưng (3,33; 4,39; 30,136) và camera xoay (1,571; 4,39; 29,873). Chạm sàn ở góc xoay đến (3,333; 0; 23,078), chạm cửa từ vị trí đó tới (0; 0; 10,3). Lối cửa trống ở hai góc. Ảnh 07–12.
- **Dự phòng.** Bản 4a tải chậm 2,508 s vẫn hiện quầy dự phòng rồi thay thành GLB. 404 riêng quầy nước giữ hình dự phòng và chạm cửa được. Bản cuối tải chậm 2,514 s cho mỗi tệp quầy căng vợt, giữ hai hình dự phòng đến khi sẵn sàng và vẫn đi qua cửa. 404 cả hai tệp giữ hai hình dự phòng. 404 chỉ thân máy giữ đúng thân máy dự phòng. Hàm demo vẫn trả tiến độ bình thường trên thân máy dự phòng.
- **Đường vào sân.** 390 × 844 DPR 2 đi thẳng từ điểm xuất phát qua cửa, chạm cổng đến z = 7,18, vào trận Kiki với bộ phát cầu seed 73129 trong mã. Đã thử hai lần chạm đánh và ghi ảnh kiểm nhanh trận ở 12.142 ms theo đồng hồ QA, HUD 0–1. Ở 320 × 568 DPR 2, thử cả ba tệp quầy 404 sau khi đi qua hai quầy, chạm cửa rồi cổng thành công, nút **Vào sân** vẫn hiện. Bản thường 320 × 568 mở Kiki 0–0 bằng thao tác chạm thật và không yêu cầu tệp quầy. Ảnh 13–14.

## So sánh tải và lệnh vẽ

12 lần render WebGL ở tư thế và camera cố định trên mỗi lượt chụp 390 × 844 DPR 2. Lượt gần từng quầy bản cuối đi tới riêng quầy đó, vì một quầy đã tải trước có thể ảnh hưởng số draw ở quầy còn lại. Lượt khởi đầu chưa tải quầy. Lượt quay về điểm xuất phát sau khi thăm cả hai là 96 lệnh vẽ.

| Phép đo | Bước 3 | 4a | 4b |
|---|---:|---:|---:|
| Byte nhận trước UI đi dạo, trung vị 3 lượt | 4.076.174 | 4.078.434 | 4.077.007 |
| Thời gian tới UI đi dạo, trung vị 3 lượt | 721 ms | 752 ms | 748 ms |
| GLB bước 4 ở điểm xuất phát hoặc đi thẳng vào cửa | 0 | 0 ở điểm xuất phát | 0 |
| Lệnh vẽ ở điểm xuất phát | 90 | 92 | 94 |
| Lệnh vẽ gần quầy nước, sau lưng | 70 | 76 | 77 |
| Lệnh vẽ gần quầy nước, xoay | 70 | 76 | — |
| Lệnh vẽ gần quầy căng vợt, sau lưng | 56 | — | 64 |
| Lệnh vẽ gần quầy căng vợt, xoay | 64 | — | 70 |

Ba mẫu thời gian bằng đồng hồ thật lần lượt là 835/613/721 ms, 766/612/752 ms và 611/748/1.761 ms. Trình duyệt nhúng, localhost, `no-store`, phản hồi không nén. Các lượt đều nhận 0 B GLB trước mốc UI. Byte trước UI dao động theo thứ tự hoàn tất chunk. Các mẫu này chưa xác nhận thay đổi về tốc độ tải. Tổng GLB mới nếu thăm cả hai quầy 254.808 B. Chưa đo điện thoại thật, mạng người dùng, cache ấm kiểm soát hoặc p95 thời gian khung hình.

## Tái lập

Từ checkout:

```sh
for name in juice-stand string-counter string-machine; do
  npx -y forma-3d@0.4.2 eval --strict --out "src/assets/club/$name.glb" \
    "src/assets/club/forma/$name.forma"
  python3 scripts/pack-forma-stall.py "src/assets/club/$name.glb" "src/assets/club/$name.glb"
done
npm test
git diff --check
npm run build -- --outDir /Users/dunghuynh/OpenBot/Shared/badminton-forma-step-4/candidate-rebuild
```

`npm test` đạt 54/54, Forma strict cả ba mẫu đạt và từng bản build đạt. Vite vẫn có cảnh báo chunk lớn hơn 500 KB. SHA-256 của index 4a là `f76c48e000bd8ee41fa3ee67184c4972bef80a9e5e2585b6c35326d704947690`, bước 4 là `108cc3c9aa369d75f55bb70b19e95e976ad35b7db1e0930e12d8e8dfc7bd12e7`. Hash của dist gốc `bd198ea075f1b904aef2ca97743a8742272c65afcb83949a3bde552af0fc8b8e` và index các bản 1–3 khớp mốc.

Từ thư mục Shared `badminton-forma-step-4`, chạy mỗi lệnh máy chủ ở terminal riêng:

```sh
python3 -m http.server 4237 --bind 127.0.0.1 --directory candidate
python3 qa-server.py ../badminton-forma-step-3/candidate 4220 ''
python3 qa-server.py candidate-juice 4235 ''
python3 qa-server.py candidate-juice 4213 '404:juice'
python3 qa-server.py candidate-juice 4214 'slow:juice'
python3 qa-server.py candidate 4231 ''
python3 qa-server.py candidate 4232 '404:strings'
python3 qa-server.py candidate 4233 'slow:strings'
python3 qa-server.py candidate 4234 '404:string-machine'
python3 qa-server.py candidate 4236 '404'
```

Máy chủ QA chèn đồng hồ và phép đo khi phục vụ HTTP. Tệp trong candidate giữ nguyên. Thêm `?clock=real` để đọc `qa.init()` trên đồng hồ thật. Ở chế độ mặc định, đợi giao diện sảnh rồi gọi `qa.advance(180)`. Đợi `qa.state().forma` có terracotta. Để tái lập góc gần từng quầy từ lần tải trang mới, gọi `qa.moveAxis('z',25.4)`, `qa.moveAxis('x',-3.68)` hoặc `qa.moveAxis('x',3.33)`, rồi `qa.moveAxis('z',24.72)` hoặc `qa.moveAxis('z',24.104)` tương ứng. Gọi `qa.advance(240)`, kiểm `qa.assets()` và `qa.state()`, rồi đo `qa.drawSample()`. Kéo từ (201, 620) đến (164, 620) ở quầy trái, hoặc từ (196, 608) đến (233, 608) ở quầy phải rồi gọi `qa.advance(168)`. Chạm thật tại `qa.state().door` và `qa.state().portal`, mỗi lần gọi `qa.advance(6500)` và `qa.advance(2000)` tương ứng. `qa.stringPose(progress)` chỉ dùng trên máy chủ QA để kiểm hình học demo và nên đặt lại về 0 trước khi chụp trạng thái thông thường.
