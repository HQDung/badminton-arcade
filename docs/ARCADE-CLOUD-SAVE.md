# Bản lưu Arcade giữa các thiết bị

Các khóa trong bảng có tiền tố `badminton-arcade.`. Worker chỉ nhận các khóa liệt kê theo nhóm trong `src/cloudSave/schema.ts`. Nhóm công viên chứa tiền, đồ sở hữu, và vé Safari để khi chọn một bản, phần thưởng và số dư đi cùng nhau. Mỗi nhóm có số phiên bản riêng. Đồng bộ không cộng hoặc nhập hai bảng tiến độ.

| Nhóm | Khóa được đồng bộ |
| --- | --- |
| Hồ sơ | `character.v1`, `clubName`, `goku-character` |
| Công viên | `xu`, `owned`, `onboarded`, `safari-pass`; `quest` và `stamps` chỉ còn để bản lưu cũ vẫn hợp lệ, game không đọc nữa |
| Cầu lông | `best-score`, `best-streak`, `quick-play-best-streak` |
| Đua xe | `gp-progress`, `gp-ghost`, `gp-ghosts`, `gp-bests`, `gp-daily`, `gp-parts`, `gp-best` |
| Rạp xiếc | `circus` |
| Nghĩa trang | `ghosts-met` |
| Safari | `safari-met` |
| Arcade | `five.v1`, `skyline.v1` |

| Phân loại | Khóa |
| --- | --- |
| Cài đặt thiết bị | `locale`, `movement`, `mute`, `reduce-motion`, `soft-frights`, `controls.v1`, `grip`, `grip-quest` (cũ), `gp-prefs` |
| Gợi ý trên máy | `desktopHint`, `raceHint`, `hideGestures`, `fishing-practice`, `rodGuide.<id>` theo ID cần câu |
| Sunset Catch | `fishing-save`, `fishing-cloud`, các khóa cũ `fishing-{best,records,festival,photos,curios,setup}`. Giữ luồng Sunset riêng để tránh hai máy chủ cùng ghi. Bản YouTube dùng bộ lưu trữ của YouTube. |
| Bí mật và bản sao cục bộ | `arcade-cloud.v1`, `arcade-cloud-pending.v1`, `arcade-cloud-backups.v1`, `arcade-cloud-restore.v1` |
| Chỉ trong phiên | Vị trí đang đi, trận đang chơi và kết nối phòng. Sau khi nạp hồ sơ, game mở lại từ điểm vào công viên mặc định. |

## QA cục bộ

1. Chạy `npm run build`. Tạo một thư mục tạm mới. Dùng đúng thư mục đó cho cả `npx wrangler d1 migrations apply FISHING_DB --local --persist-to <thư-mục-tạm>` và `npx wrangler dev --local --persist-to <thư-mục-tạm>`. Mở địa chỉ localhost của Wrangler trong hai hồ sơ trình duyệt tách biệt, với dữ liệu thử.
2. Máy A lưu tên và ngoại hình trong Studio, chơi để có tiến độ, rồi mở **Chơi trên thiết bị khác** và kiểm tra bản lưu. Máy B mở cùng địa chỉ qua mã sáu số. QR chỉ chứa đường dẫn cùng mã ngắn. Đối chiếu mã xác nhận ở hai máy trước khi duyệt trên A.
3. Trên B, chọn **Sao lưu và nạp hồ sơ**. Kiểm tra tiến độ sau khi tải lại và bản sao của máy B. Chọn **Lưu trực tuyến từ máy này**. A vẫn chơi được nhưng không ghi lên máy chủ cho đến khi tiếp quản.
4. Ngắt mạng A và tạo tiến độ cục bộ, trong khi B lưu một bản mới của cùng nhóm. Kết nối lại, mở Studio, chọn một trong hai bản. Kiểm tra tiền và đồ đi cùng bản đã chọn. Thử mã cũ, để mã mới hết hạn, khôi phục bằng khóa và gỡ quyền thiết bị.
5. Mở bản Sunset Catch và YouTube riêng. Bản theo trình duyệt tiếp tục dùng mục cloud Sunset Catch hiện có. Bản YouTube tiếp tục dùng API lưu của nền tảng.

Studio hiển thị trạng thái lần kiểm tra gần nhất. Trong trang công viên đang hiển thị, ứng dụng thử lại mỗi 15 giây và khi có mạng hoặc lấy lại cửa sổ. Nếu máy đích đầy dung lượng, sao lưu có thể thất bại và cần dọn bộ nhớ trước khi nạp. Tệp sao lưu tải xuống chỉ có trạng thái game; khóa khôi phục không có trong tệp.

### Hồi quy sau QA

- Bản trên máy chủ mới hơn sẽ được chờ đến lần mở lại công viên nếu bản trên máy vẫn giống mốc đã đồng bộ. Có thể nạp ngay từ Studio khi đang ở ngoài trận. Nếu máy thay đổi trong lúc chờ, bản mới không được tự nạp. Khi cả hai bản khác mốc chung, Studio cho chọn và hiển thị xu cùng số món đồ của từng bản.
- Khóa `arcade-cloud-incoming.v1` chỉ lưu trên thiết bị và giữ các nhóm đang chờ nạp. Studio kiểm tra đã đồng bộ trước khi tạo mã và trước khi duyệt. Worker yêu cầu mã thuộc đúng lượt giữ quyền ghi. Polling phía máy đích chờ trạng thái duyệt bằng thông tin xác thực riêng của yêu cầu, rồi mới đọc hồ sơ.
- Xem nhóm sẽ thay đổi và xác nhận trước khi nạp hồ sơ khác, kể cả nhóm chưa từng lưu trên máy chủ. Studio giữ tối đa ba lô sao lưu cục bộ và cho phục hồi từng phía thành hồ sơ mới. Bản xuất chỉ chứa dữ liệu tiến độ. Thử thiếu dung lượng giữa lần ghi, tải lại để hoàn tác và thử lại.
- Hồ sơ khôi phục bằng khóa giữ khóa đã nhập để dùng lại. Thiết bị ghép bằng QR hoặc mã ngắn cần khóa do chủ hồ sơ giữ. Thiết bị đã bị gỡ quyền có trạng thái riêng.
- QA giao diện ở 390×844 và 1250×720, gồm mở liên kết ghép ở tab công viên đang chạy, đóng trang ghép, cuộn đến khóa khôi phục và kiểm tra viền nút. Thử đổi quyền ghi khi QR còn hạn, yêu cầu ghép không còn hiệu lực.
