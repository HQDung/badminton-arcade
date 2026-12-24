# Phim Trường: thiết kế

Trạng thái: **chủ dự án đã duyệt 2026-12-24** · Ngày: 2026-12-24 · Tên "Phim Trường" là tên tạm.

Ký hiệu: **[Chủ dự án]** là điều đã được nói ra. **[Đề xuất]** là lựa chọn của người viết, sửa được.

## 1. Ý định

Một khu mới và một trò chơi mới lấy **tiếng cười** làm chính. Người chơi là kẻ giả mạo lọt vào một phim trường, phải giả vờ ở từng bối cảnh để không bị lộ.

## 2. Đã quyết

- [Chủ dự án] Khu mới, trò mới, hài hước.
- [Chủ dự án] Hai trò gốc: **Giả Tượng** (bảo tàng) và **Ngủ Gật Trong Lớp**.
- [Chủ dự án] Theo hướng Squid Game: nhiều vòng, khó dần, mỗi vòng có UI riêng.
- [Chủ dự án] Kẻ giả mạo lọt vào phim trường, và **kẻ đó là người chơi**.
- [Chủ dự án] Không chọn chỗ theo lô trống hiện có; thành phố sẽ được mở rộng sau.
- [Chủ dự án, từ các việc trước] Rất ít chữ trên màn hình; giữ nguyên HUD và cách điều khiển ngoài phố; không dùng tên "Bình Minh".

## 3. Mục tiêu và giới hạn

**Mục tiêu**
- Hiểu cách chơi trong vài giây mà không cần đọc.
- Chơi bằng một ngón, màn hình dọc 390 × 844.
- Lúc bị lộ cũng buồn cười, để người chơi muốn thử lại ngay.

**Không làm trong bản đầu**
- Chơi online, mùa 2 trở đi, vòng 3 đến 5, cú lật cuối.

**Coi như hỏng nếu**
- Người chơi thấy bị bắt oan vì không có dấu hiệu báo trước.
- Phải đọc hướng dẫn mới chơi được.
- Trông như bản sao Squid Game hay Among Us. Không dùng tên, búp bê, đồng phục, ký hiệu hay hình dáng nhân vật của hai bên đó.
- Bị loại mà có máu me hay chết chóc. Bị tóm thì rơi vào bể bóng.

## 4. Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Một tòa nhà, mỗi vòng là một cảnh riêng** (chọn) | Chỉ cần một chỗ trên map; thêm vòng không đụng thành phố; chỉ tải khi chơi | Từ ngoài phố không thấy các vòng |
| B. Trường, bảo tàng đặt thật trong phố | Thành phố sống động hơn | Mỗi vòng cần một chỗ; đứt nhịp giữa các vòng |
| C. Một đảo chứa mọi phim trường | Hoành tráng | Tốn công nhất, nặng cho điện thoại |

Chủ dự án đã duyệt cách A cùng bản thiết kế này.

## 5. Nhân vật và diễn biến [Đề xuất]

**Anh giao bánh mì** đi nhầm cửa và bị lùa vào nhóm thí sinh. Thí sinh thật có số in trên áo, còn số của anh viết tay xiêu vẹo. Ổ bánh mì giấu trong áo hay lòi ra. Anh giữ ngoại hình người chơi đã chọn, chỉ khoác thêm đồ hóa trang.

| Vòng | Giả làm | Chuyện xảy ra |
|---|---|---|
| Mở màn | Thí sinh | Đi nhầm cửa, bị tròng đồ ngủ vào người |
| 1. Lớp học | Học trò | Ngủ ké, thầy thấy mặt lạ |
| 2. Bảo tàng | Bức tượng | Bảo vệ cầm ảnh truy tìm đi so từng tượng |
| 3. Chào cờ | Học sinh gương mẫu | Ria giả bong dần trong lúc nín cười |
| 4. Bếp khổng lồ | Lọ muối | Đói quá, ăn vụng |
| 5. Chung kết | Đạo diễn | Phim trường đổi liên tục, trộn cả bốn luật |

**Cú lật cuối:** anh bị lột mặt nạ, rồi mọi người cũng tự lột theo. Không ai là thật, đạo diễn là ba đứa nhỏ đứng chồng lên nhau. Cả đoàn chia nhau ổ bánh mì.

Mỗi đoạn chuyển dài tối đa 4 giây, không lời thoại, chạm để bỏ qua.

## 6. Luật chung

- **Giữ** là làm chuyện lén lút, **thả** là giả vờ ngoan.
- **Người canh** có bốn trạng thái: `quay đi → báo trước → nhìn → quay đi`. Chỉ bị lộ trong lúc `nhìn`.
- **Báo trước** luôn có cả hình và tiếng, để tắt tiếng vẫn chơi được.
- **Ân hạn:** trong 150 ms đầu của `nhìn` thì chưa bị tính.
- **Ba lớp hóa trang thay cho mạng:** ria, tóc giả, áo khoác. Mỗi lần bị lộ rơi một lớp, sau đó được an toàn 1,5 giây. Mất lớp thứ ba thì bị tóm.
- Qua một vòng thì được gắn lại một lớp.
- Bị tóm **hoặc hết giờ** thì rơi vào bể bóng, rồi chơi lại **ngay vòng đó** với đủ ba lớp. Không phải làm lại từ đầu.
- **Thí sinh máy** cũng ngủ, cũng tạo dáng và thỉnh thoảng bị tóm. Họ chỉ để gây cười và báo nhịp, không ảnh hưởng thắng thua.
- Nhịp của người canh sinh từ seed cố định, để test được và công bằng.

## 7. Hai vòng của bản đầu

### Vòng 1: Lớp học
- **Hình:** nhìn từ bục giảng xuống, người chơi ở bàn giữa, thầy viết bảng phía trước khung hình.
- **Chơi:** giữ để gục xuống ngủ, thả để bật dậy. Ngủ liền một mạch càng lâu thì bong bóng lớn càng nhanh. Bị lộ thì bong bóng xẹp còn một nửa.
- **Qua vòng:** bong bóng đầy trước khi chuông reo (40 giây).
- **Báo trước:** phấn ngừng kêu, vai thầy khựng lại.
- **Gây cười:** bật dậy với tờ giấy dính trên má, sách cầm ngược, bạn bên cạnh ngáy to.
- **UI:** bong bóng ngủ là thanh tiến độ, đồng hồ treo tường là thời gian.

### Vòng 2: Bảo tàng
- **Hình:** hành lang nhìn từ bên hông, người chơi đi từ trái sang phải.
- **Chơi:** giữ để đi. Thả để dừng, rồi vuốt một trong bốn hướng để tạo dáng: giơ tay, cúi người, dang tay, co một chân.
- **Phân biệt vuốt và giữ:** ngón tay đi quá 24 px trong 200 ms đầu là vuốt. Chỉ bắt đầu đi sau 200 ms đó.
- **Bị lộ khi:** đèn pin chiếu tới mà đang đi, hoặc dáng khác bức tượng gần nhất. Dừng mà chưa tạo dáng cũng tính là khác.
- **Qua vòng:** tới cửa cuối hành lang trước khi hết 45 giây.
- **Báo trước:** tiếng chìa khóa leng keng, vệt đèn pin ló ra ở góc tường.
- **Gây cười:** bảo vệ dí mũi so ảnh với tượng, ổ bánh mì lòi ra, một bức tượng thật hắt hơi.
- **UI:** bóng mờ của dáng cần bắt chước nằm trên bệ tượng; vệt đèn pin là cảnh báo.

### UI chung
```text
┌──────────────────────┐
│ (x)          👥 12   │  nút thoát, số thí sinh còn lại
│                      │
│     cảnh của vòng    │  tiến độ và thời gian là đồ vật
│                      │  trong cảnh
│                      │
│     chạm bất kỳ đâu  │  không có nút chơi riêng
└──────────────────────┘
```
Lần chơi đầu có một bàn tay mờ minh họa giữ, thả và vuốt, rồi biến mất khi người chơi làm đúng. Mô tả bằng chữ chỉ nằm trong `aria-label`.

## 8. Khó dần

| | Báo trước | Người canh nhìn | Quay đi |
|---|---|---|---|
| Đầu vòng 1 | 900 ms | 1,2 giây | 3 đến 5 giây |
| Cuối vòng 2 | 600 ms | 1,8 giây | 2 đến 4 giây |
| Mức khó nhất sau này | 400 ms | 2,5 giây | 1,2 đến 3 giây |

Đây là số khởi điểm, sẽ chỉnh khi chơi thử. Báo trước không bao giờ dưới 400 ms.

Các mùa sau thêm từng trò một: người canh giả vờ quay đi, có hai người canh, bạn bên cạnh phá. Một mùa đổi vai cho người chơi làm bảo vệ đi tìm kẻ giả mạo.

## 9. Ngoài phố

- Một tòa nhà kiểu phim trường, cửa lớn để ngỏ, người khiêng bối cảnh đi ngang.
- Thí sinh bị loại trượt ra từ ống bên hông nhà vào bể bóng.
- Đi tới cửa thì hiện nút như các điểm khác. Bấm mới vào chơi.
- **Vị trí:** chờ phần mở rộng thành phố. Tòa nhà, vật cản, người, đèn và điểm dừng đều tính từ một điểm neo, để dời một lần là xong.
- Trước khi có chỗ chính thức, bản thử mở bằng tham số trên đường dẫn, không hiện trên bản đồ.

## 10. Ràng buộc kỹ thuật

- Mở như trò câu cá: một lớp phủ tải khi cần, thành phố ngừng vẽ trong lúc chơi (`setFishingOpen` trong `src/court.ts` là mẫu).
- Đặt trong `src/games/phim-truong/`. Luật thuần (người canh, lớp hóa trang, từng vòng) không import Babylon hay DOM và có test riêng.
- Mỗi vòng cùng một khuôn: dựng cảnh, cập nhật, dọn cảnh. Mỗi lúc chỉ giữ một cảnh.
- Mã chạy từng khung hình nằm trong `*.hot.ts`, không cấp phát.
- Vật phẩm và nhân vật mới có model Forma kèm bản dự phòng Babylon theo `AGENTS.md`.
- Nhân vật dùng kiểu khối hiện có; không kéo giãn tay.
- Chữ nằm trong `src/i18n.ts` và `src/i18n.vi.ts`. Khóa lưu có tiền tố `badminton-arcade.`.
- Có giảm chuyển động: bỏ rung màn hình và cú rơi nhanh, giữ nguyên nhịp chơi.
- Ẩn tab hoặc mở menu thì đồng hồ và người canh cùng dừng.

## 11. Phần thưởng [Đề xuất]

- Qua vòng lần đầu được 20 xu, các lần sau 5 xu, dùng ví hiện có.

## 12. Thứ tự làm

1. **Bản chơi thử Lớp học** bằng khối đơn giản, để xem có vui không. Nếu không vui thì dừng lại và chỉnh ở đây.
2. Lớp học hoàn chỉnh.
3. Bảo tàng.
4. Mở màn, chuyển vòng, bể bóng, phần thưởng.
5. Tòa nhà ngoài phố, khi đã có vị trí.
6. Vòng 3 đến 5, cú lật cuối, các mùa. Mỗi phần có bản thiết kế riêng.

## 13. Thế nào là xong bản đầu

- Người chưa từng chơi hiểu vòng 1 mà không cần giải thích.
- Chơi hết hai vòng bằng một ngón ở 390 × 844.
- Tắt tiếng vẫn qua được cả hai vòng.
- `npm test`, `npm run build` và `git diff --check` đều qua.

## 14. Để người làm tự quyết

Màu sắc, đồ trang trí, số thí sinh máy hiện cùng lúc, tiếng động cụ thể và động tác phụ, miễn là hợp với nhân vật khối hiện có và chạy mượt trên điện thoại.
