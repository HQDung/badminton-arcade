# Sunset Catch · Adventure 17–100

Bản ngày 14/12/2026 có 25 vùng, mỗi vùng 4 màn, 300 sao và 25 cúp. [16 màn đầu và luật sao](SUNSET-CATCH.md). Tên, thời lượng và mục tiêu chạy thực tế nằm trong `src/voyage.ts`. Giữ nguyên thứ tự màn và sao tốt nhất trong hồ sơ v1.

## Tuyến chơi

| Vùng | Mở đầu | Vật phẩm | Thử thách | Boss |
|---|---|---|---|---|
| Mangrove Creek | 17 · 4 cá thòi lòi | 18 · Dụ 2 cá | 19 · Chuỗi 4 | 20 · Mud King, móc lại |
| Coral Steps | 21 · 4 cá hề | 22 · 3 cá với kính | 23 · 3 Perfect | 24 · Crown Wrasse, giáp |
| Jelly Cove | 25 · 6 ảnh | 26 · 4 ảnh có đèn | 27 · Chuỗi 4 ảnh | 28 · Moon Jelly, nghỉ biến thiên |
| Kelp Forest | 29 · 5 cá ngựa | 30 · 4 cá với 3 ghim | 31 · 3 Perfect, tránh cá sọc | 32 · Leaf Dragon, đổi nhịp |
| Rain Canal | 33 · 5 cá trê | 34 · Chuỗi 4 với nút dây | 35 · 3 cá, tối đa 1 cá mỗi đợt chớp | 36 · Thunder Catfish, tăng tốc |
| Ice Inlet | 37 · 5 cá tuyết | 38 · Mở 2 cửa | 39 · Chuỗi 4 | 40 · Glacier Halibut, giữ liên tục |
| Steam Springs | 41 · 6 tôm | 42 · 3 cú móc nhanh | 43 · 3 Perfect lúc nhảy | 44 · Ember Lobster, nhiệt |
| Mirror Lake | 45 · 6 cá thật | 46 · 3 cá khi soi | 47 · Chuỗi 4 | 48 · Twin Carp, móc lại cá có bóng |
| Shipwreck Sound | 49 · 6 cua | 50 · Mở 2 rương | 51 · 3 Perfect | 52 · Anchor Crab, kẹp dây |
| Wind Strait | 53 · 6 cá bay | 54 · 4 cá với cờ | 55 · Chuỗi 5 | 56 · Sailfin, móc lại khi đáp |
| Midnight Trench | 57 · 7 cá | 58 · 3 cá sâu có đèn | 59 · 4 Perfect, tránh sứa | 60 · Lantern Maw, chớp đôi |
| Aurora Shelf | 61 · 7 cá hồi | 62 · 4 cá khi ghim | 63 · Chuỗi 4 | 64 · Polar Sturgeon, tuột dây |
| Starfall Isle | 65 · 8 cá | 66 · 4 Perfect khi soi | 67 · Hai chuỗi 3, giữ chặng đầu | 68 · Celestial Ray, giáp và nước rút |
| Bamboo Marsh | 69 · 8 cá | 70 · Dụ 3 cá | 71 · 4 cá xen kẽ hai bờ | 72 · Bamboo Catfish, dài ngắn |
| Moonlit Lake | 73 · 8 cá thật | 74 · 2 cặp, mỗi cặp trong một lần soi | 75 · 4 cá có dấu trăng | 76 · Lunar Koi, nguyệt thực |
| Shipwreck Cove | 77 · 6 cá lặn | 78 · Mở rương rồi cứu cá, hai lần | 79 · 2 cặp theo thứ tự I rồi II | 80 · Wreck Guardian, vỡ vỏ sau hai nhịp |
| Crystal Cavern | 81 · 8 cá | 82 · Bắt ngoài cửa đang mở, mỗi bên 1 cá | 83 · 4 Perfect | 84 · Crystal Eel, nhịp ba dài |
| Storm Coast | 85 · 8 cá | 86 · Ghim lúc dòng mạnh rồi bắt cá, hai lần | 87 · 2 cá mỗi chiều | 88 · Thunder Marlin, nước rút |
| Coral Kingdom | 89 · 7 cá | 90 · 4 cá với kính | 91 · 4 Perfect | 92 · Coral Emperor, móc lại ở bờ đối diện |
| Abyssal Trench | 93 · 6 mực | 94 · 4 lượt có đèn | 95 · Chuỗi 4 | 96 · Abyss Kraken, chớp đôi |
| Sunset Horizon | 97 · 8 cá | 98 · Móc nhanh 2 lần lên và 2 lần xuống | 99 · 5 Perfect | 100 · Golden Leviathan, 6 nhịp qua 3 pha |

## Luật nhiệm vụ

Chốt điều kiện tại thời điểm móc chạm cá, cộng tiến độ lúc kéo về. Hiệu ứng hết hạn trên đường về không hủy cú bắt. Màn 74 soi 9,5 giây ở bản gốc và 9 giây khi bật thử nghiệm [Charm](SUNSET-CATCH.md) cùng bảng chỉnh độ khó. Màn 82 mở cửa 12 giây. Màn 78 giữ cá đánh dấu đến khi cứu xong mới cho chìa tiếp theo. Màn 86 cần độ lớn dòng ít nhất 0,7 khi nhặt ghim. Màn 98 tính đỉnh cú nhảy vào pha xuống.

## 10 vật phẩm

Nhặt bằng móc, tự kích hoạt, không thêm nút. Màn bắt buộc dùng vật phẩm cho xuất hiện ngay và thường hồi sau 2,6 giây khi ngắm. Màn 74 và 86 ẩn vật phẩm trong lúc đang dùng, cho xuất hiện lại sau khi hoàn thành một cặp hoặc một lượt ghim thành công, hoặc khi hết hiệu lực. Hiệu ứng cùng loại chỉ làm mới thời hạn. Không áp dụng lên boss.

| Vật phẩm | Hiệu ứng |
|---|---|
| Bait Bell | Dụ hai cá gần nhất ra làn trống trong 4 giây |
| Reef Lens | Hiện đường viền cá sau vật cản trong 5 giây |
| Glow Float | Chiếu sáng quanh móc trong 2 lượt quăng |
| Current Pin | Dừng dòng chảy trong 4 giây, cá vẫn tự bơi |
| Lucky Knot | Giữ chuỗi khi hụt một lần, vẫn ghi nhận hụt khi tính sao |
| Thaw Orb | Mở cửa băng gần nhất trong 6 giây |
| Sinker | Tăng tốc móc 30% trong lần quăng tiếp theo, cập nhật cả đường ngắm |
| Echo Pearl | Xóa ảnh giả trong 5 giây |
| Rust Key | Mở rương khóa gần nhất, mỗi rương chỉ tính một lần |
| Wind Flag | Hiện hướng gió và điểm đáp trong 2 lần quăng |
