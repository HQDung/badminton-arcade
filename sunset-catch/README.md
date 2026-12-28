# Sunset Catch

The club and standalone game share the Fishing component, gameplay, model assets and save format. The standalone entry skips the club and multiplayer. Browser progress is scoped to the current origin. YouTube progress uses Playables cloud storage.

Run from the repository root.

| Command | Output |
| --- | --- |
| `npm run build` | Badminton Arcade in `dist/` |
| `npm run build:fishing` | Standalone web game in `sunset-catch/dist/web/` |
| `npm run preview:fishing` | Local HTTP preview of the web build |
| `npm run build:youtube` | Playables candidate in `sunset-catch/dist/youtube/` |

For hosting, serve the contents of the web output over HTTPS. For Playables, package the contents of the YouTube output with `index.html` at the archive root. Use the [Playables SDK test suite](https://developers.google.com/youtube/gaming/playables/reference/getting_started) to validate readiness, audio, pause, resume and saved progress before submission. A local preview cannot verify the host integration.

## Regression checks

- Start a new save, play First cast, land three striped fish, inspect earned stars and unlock Puff patrol.
- Reload, continue into Puff patrol and verify the first stage remains replayable from Map.
- In Arcade, pause during a cast, resume, finish the round and open Journal. Check Daily and the best score.
- Rotate a small display with the map open and verify all four nodes remain reachable.
- In the club, return Home and use Dock to resume walking.

## Device checks

In the standalone web build, append `?frames` to the URL. Cast once and stay in the round for 120 frames. The bottom readout shows median, p95 and maximum browser frame intervals in milliseconds. The next cast starts another sample. Record the device, OS, viewport, stage and motion settings alongside the result. This opt-in overlay is excluded from the Playables build.

Adventure has 30 areas and 120 stages. Completing the original 68 stages unlocks Bamboo Marsh. Test a save upgrade before release and confirm the original stars remain intact. Stage 120 ends with a six-pull boss fight.

### Thử nghiệm kéo gom
- Tạm ẩn Kéo gom trên bản web; mã chế độ chơi vẫn được giữ lại.
- Bấm Bắt đầu, Thả, rồi Thu dây. Chờ lâu hơn để với tới tầng sâu. Kết quả 25 giây ở riêng, không cấp sao hay ghi tiến độ. Có Tạm dừng, Thử lại và Thoát.

### Thử nghiệm quay lại và chia sẻ (web)

- Dùng bản dựng `build:fishing`, mở `?replay=1` để bật. Đổi VI/EN bằng nút ngôn ngữ trong game. Mở **Hằng ngày → Thử thách đàn cá** để chơi 30 giây với cần tre chuẩn. Theo ngày UTC, cả lịch cá và phiên bản luật giống nhau cho mọi người. Điểm tốt nhất tách riêng, ba ngày hoàn thành trong tuần UTC mở khung ảnh.
- Sau kỷ lục cá, chọn **Ghim kỷ lục vào Sổ tay**, rồi mở **Sổ tay → Cá**. Sau khoảnh khắc đủ điều kiện, **Xem thẻ thách đấu** cho xem trước và tải PNG 1080×1920 hoặc sửa lời mời rồi sao chép cùng liên kết. Thẻ từ Adventure mời vào đàn cá hôm nay. Thẻ từ thử thách dẫn về đúng ngày và phiên bản vừa chơi.
- Liên kết sản phẩm có dạng `?challenge=1.20815.9` (phiên bản, ngày UTC dạng số, điểm bạn để so vui). Có thể bỏ điểm. Mã sai hoặc cũ mở thử thách hôm nay kèm lời giải thích. Hai mục thử nghiệm lưu cục bộ dưới khóa riêng. Đóng thẻ hay thoát thử thách không gửi dữ liệu hoặc mở khóa Adventure.
