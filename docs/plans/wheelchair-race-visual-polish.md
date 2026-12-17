# Wheelchair Race · Kế hoạch hoàn thiện đồ họa Bình Minh Grand Prix

Đề xuất ngày 16/12/2026 trên `main` tại `e9f062b`. Chưa đổi game. Phạm vi gồm hình ảnh trong một vòng đua, HUD và khoảnh khắc về đích. Giữ nguyên tuyến đường, nhịp lái, tốc độ, va chạm, AI và luật thưởng.

**Ưu tiên đầu tiên là để người chơi nhìn thấy lối đi trước khi cần đánh lái.** Giữ chất voxel của phố Bình Minh, sắc cam lúc hoàng hôn, đường đua trên cao và cú lao xuống biển. Dành độ tương phản mạnh nhất cho xe, chướng ngại và hướng cua. Cảnh xa cần dịu hơn mặt đường.

## 1. Đánh giá bản hiện tại

Đã chạy một vòng từ sảnh đến hạng 3, thử đua lại và tạm dừng trên trình duyệt Codex bằng bàn phím. Khung chính 390 × 844, có đổi sang 360 × 640 và 844 × 390 trong vòng đua. Mốc dưới đây tính từ đường đua trong [grandPrix.ts](../../src/grandPrix.ts), làm tròn theo mét. Đây là vị trí để chụp đối chiếu, không phải các chặng tính điểm.

| Đoạn | Điều thấy khi chơi | Điều cần giữ hoặc cải thiện |
|---|---|---|
| Xuất phát, −6 đến 0 m | Số áo đọc rõ. Hai đối thủ dồn về một bên trong góc nhìn, mũ giống nhau. HUD hiện hạng 1 lúc đếm ngược rồi hạng 3. | Giữ số áo, tách màu mũ và vai. Chưa hiện thứ hạng trước khi chạy. |
| Cầu phố, 52–172 m | Các khối đá trông như bậc đường. Khi xe dừng sát đá, lưng tay đua che một phần vật cản. | Nhận ra vật cản và khoảng trống từ xa, kể cả khi tắt hiệu ứng. |
| Cua và đỉnh xoắn, 232–362 m | Thấy nhiều đường nối đen ngang sàn, ray xanh lốm đốm và đứt nhịp. Các tầng cầu sáng gần ngang nhau. | Liền mạch mép đường đang chạy. Giảm chi tiết ở mặt dưới và tầng xa. |
| Đoạn nghiêng và lộn vòng, khoảng 375–526 m | Có khung hình trời và núi chiếm phần lớn màn hình. Đá giữa đường ở 472 m trùng đoạn mặt đường nghiêng khoảng 129°. | Giữ cú lộn vòng đặc trưng. Cho thấy lối ra và đá sớm hơn, cả khi giữ boost. |
| Lao xuống biển, khoảng 550 m | Bọt trắng lớn che đường và một phần xe. Biển tên sân hiện chữ ngược khi nhìn từ biển. | Giữ cảm giác xuyên qua mặt nước, chừa khoảng nhìn ở giữa. |
| Đáy biển, khoảng 550–722 m | Chuyển từ cam sang xanh rất rõ. Nền cát có sọc sáng đều, thấy mặt dưới công trình. Bọt dồn trước số áo khi kẹt đá. | Giữ cá, phế tích và sương xanh. Tách lớp gần, trung cảnh và nền xa. |
| Trở về sân, 722–749 m | Dễ lẫn vạch sân với đường về đích. Bảng kết quả làm mờ cảnh ngay và lặp số Xu, thời gian. | Một đích rõ ràng, một nhịp ăn mừng ngắn, kết quả dễ đọc. |

Đã có bánh xe quay, bóng tiếp xúc, vòng nhận diện, viền cua, đèn, cổng đích, FOV riêng, hiệu ứng boost, confetti, tạm dừng và kỷ lục. Không làm lại các mục đã triển khai trong [kế hoạch cũ](menu-ux-race-graphics.md). Vòng hiện tại dài 749,27 m, gồm 451 đoạn sàn, 11 đá, 50 Xu, trong đó 12 Xu dưới nước.

## 2. Hướng mỹ thuật

| Thành phần | Hướng xử lý đề xuất |
|---|---|
| Người chơi và đối thủ | Xanh chanh dành cho xe số 1 và boost, đỏ san hô cho số 2, xanh lam cho số 3. Lặp màu ở mũ, vai, vành bánh và dấu tiến độ. Giữ số áo trắng và chữ số đậm để nhận diện khi khó phân biệt màu. |
| Đường đua | Mặt nhựa xám xanh mờ, mép trắng ngà liền nét, lan can sẫm với đoạn phản quang ngắn. Cụm mũi tên lớn phía ngoài cua. Giảm họa tiết nhỏ lặp lại. |
| Vật cản và Xu | Đá góc cạnh, chân tối, mặt sáng, dấu cảnh báo cam trắng. Xu vàng có vành và mặt dập nổi tương ứng biểu tượng ví. Hình dáng vẫn phân biệt được khi xem ảnh xám. |
| Bối cảnh | Sân có cờ ca-rô và mái che, cầu phố có mái ngói và ánh đèn ấm, đỉnh xoắn mở ra biển, dưới nước dùng xanh sâu và san hô theo cụm. Giữ trống hướng nhìn phía trước. |

## 3. Thứ tự triển khai và tiêu chí nghiệm thu

Ước lượng theo ngày công cho một người, gồm lập trình và tinh chỉnh. Các con số về tầm nhìn và thời gian hiệu ứng bên dưới là mục tiêu thử nghiệm.

### P0 · Nhìn rõ đường và tránh được đá

**A. Chụp bộ ảnh đối chiếu và đo bản gốc · 0,5 ngày**

- Dùng bảy đoạn ở bảng trên. Ghi thêm khung trước va chạm, lúc đứng yên và khi thoát kẹt. Chụp cùng vị trí, tốc độ, góc lái và mức chất lượng ở hai bản.
- Đo p50, p95 và thời gian khung hình lớn nhất, số draw call, số đỉnh và thời gian dựng cảnh. Tách chi phí mở sảnh khỏi chi phí đang đua vì cả hai dùng chung thành phố.

**B. Vật liệu, đá và mép đường · 1–1,5 ngày**

- [blockStyle.ts](../../src/blockStyle.ts) suy họa tiết từ màu. Đã kiểm tra cả nền, làn và hai tầng đá đều nhận `stone`, ray xanh nhận `leaves`. Truyền rõ `pat` vào `block` trong [city.ts](../../src/city.ts) cho riêng đường đua. Thử `plain` trước cho làn, vạch và ray. Giữ vân đá cho chướng ngại. Không sửa bộ chọn chung toàn thành phố.
- Phá dáng hai hộp vuông xếp chồng của đá bằng các mặt vát voxel, thêm chân tối và vạch cảnh báo sát chân. Dấu báo trước nằm về phía bị chắn. Khi xe mắc kẹt, nhấn sáng cạnh còn trống, không tự lái. Đá giữa đường cho phép cả hai hướng.
- Kiểm tra riêng giới hạn va chạm `rockBlocks` và bề rộng xe. Không vẽ mũi tên vào khoảng trống mà xe không đi lọt. Trên đoạn mù, thử dấu cảnh báo từ trước 10–14 m theo độ dài đường.
- **Đạt khi** kiểm đủ 11 đá ở tốc độ thường và boost, người thử xác định đúng phía tránh trước va chạm khoảng 1 giây nhờ đá hoặc dấu báo. Kiểm riêng đá giữa đường tại 232 và 472 m, hai đá dưới nước tại 592 và 652 m.

**C. Camera và hình học ở cua, dốc · 1,5–2 ngày**

- [lobby.ts](../../src/lobby.ts) nhắm theo hướng xe 10 m và độ cao tương đối cố định. Thử trộn điểm ngắm hiện tại với `pointAt` phía trước 6–10 m, tính cả cao độ. Giảm ảnh hưởng của góc đánh lái tức thời lên camera. Giữ giới hạn tránh vật cản, `chaseCamY` và FOV tối đa 1,02 khi thử.
- Tách kiểm tra đoạn nghiêng và lộn vòng. Giữ xe bám mặt đường, làm êm hướng nhìn khi vào và ra đoạn xoắn. Khi giảm chuyển động, bỏ cú nới FOV và giảm dao động phụ. Kiểm tra riêng góc nhìn lúc đảo ngược trước khi giảm góc xoay camera.
- Sàn hiện ghép bằng các hộp dài thêm 0,6 m. Kiểm tra đường nối bằng cách tắt lần lượt họa tiết, bóng và lớp sơn ở bản thử. Nếu vẫn hở hoặc chồng mặt, ghép các cạnh chung ở đoạn lỗi, lấy cùng tiết diện cho làn, vạch và ray. Trải vạch theo mét thay cho chỉ số đoạn dài 1 hoặc 2 m.
- **Đạt khi** thấy hướng thoát cua trước khi phải lái, xe không bị mặt cầu che ở đỉnh dốc, không thấy khe xuyên trời hay vạch nhấp nháy. Khi thoát đua, camera sảnh trở lại bình thường.

**D. Chuyển cảnh xuống biển · 0,5–1 ngày**

- `triggerFoam` có thể đặt 80 hạt ngay trước camera trong 0,45–0,9 giây. Thử dồn bọt vào hai cạnh, thu nhỏ hạt và giảm độ đục, tan trong 0,25–0,4 giây. Dùng chuyển màu và sương để che lúc đổi mặt nước.
- Phát bong bóng từ hai bên bánh, giảm theo tốc độ và ngừng khi đứng yên. Chế độ giảm chuyển động chỉ cần chuyển sắc nhẹ. Sửa mặt sau biển sân bằng tấm lưng hoặc mặt chữ riêng tại sân.
- **Đạt khi** còn thấy xe và hướng đường suốt cú lao, số áo đọc được lúc kẹt, không nhìn thấy chữ ngược. Kiểm tra cả khi tạm dừng, thoát dưới nước và đua lại để phát hiện sương hoặc bọt còn sót.

### P1 · Xe có cá tính và phản hồi rõ

**E. Tay đua và chuyển động · 1–1,5 ngày**

- Trong `makeRacer`, cả ba mũ đang có cùng viền xanh chanh và mặt lưng ghế che áo. Đưa màu đội lên mảng lớn ở gáy và vai. Tách lốp, vành đẩy và trục bằng ba sắc độ. Thu vòng nhận diện thành hai dấu cạnh bánh để không lấn qua ray.
- Tạo khớp vai và khuỷu, hoạt ảnh tay chạm vành, đẩy rồi thu về theo tốc độ. Thân hơi chúi khi tăng tốc, thả lỏng khi dừng. Giữ chiều dài tay cố định, không thay đổi vùng va chạm.
- **Đạt khi** phân biệt ba xe từ phía sau lúc sát nhau và khi xa, nhìn ra động tác đẩy ở tốc độ thường, không xuyên vành, không đẩy tại chỗ khi kẹt.

**F. Tăng tốc, va chạm và nhặt Xu · 1–1,5 ngày**

- Kiểm tra trước khi tăng hạt. [walkway.ts](../../src/walkway.ts) đang tắt hiệu ứng đua cùng bloom. Đối chiếu cả tọa độ mesh gốc ở Y = −80 với ma trận thế giới trong [raceFx.hot.ts](../../src/raceFx.hot.ts). Chưa xác nhận đây là nguyên nhân mất vệt.
- Dùng hai vệt ngắn bám hướng bánh và độ nghiêng mặt đường. Bỏ hạt giữa lưng. Một chớp nhỏ lúc va chạm, dấu phản hồi giữ ở phía bị chặn thay cho bụi lặp liên tục. Dưới nước dùng bọt. Giữ tín hiệu bằng màu và biểu tượng khi tắt bloom.
- Thay khối Xu bằng đồng dày ít cạnh, mặt dập nổi, lóe nhỏ tại vị trí nhặt đồng bộ với ví. Giữ vị trí và điều kiện nhặt. Thử hình ở cả nền trời cam và nền biển xanh.
- **Đạt khi** phân biệt thường, boost, va đá và sát mép khi tắt âm thanh. Vệt không tách khỏi bánh lúc lộn vòng. Thu Xu không để lại hình hoặc phát hiệu ứng lặp.

**G. HUD, xuất phát và về đích · 1–1,5 ngày**

- Trong [RaceHud.tsx](../../src/RaceHud.tsx) và [style.css](../../src/style.css), gom hạng, Xu và tạm dừng vào một hàng trên cùng. Bỏ nhãn vòng cố định. Đổi Quit thành biểu tượng tạm dừng đúng hành vi, giữ vùng chạm 44 px. Đổi thanh boost chỉ có hai mức thành biểu tượng bật/tắt. Tách chấm trùng nhau theo chiều dọc, giữ đúng trục tiến độ.
- Khung ngang 844 × 390 hiện có cảnh báo xuống tới khoảng y = 178 px. Thử HUD gọn ở góc, chừa trục giữa cho cung đường. Khi đếm ngược, để trống hạng, hạ lớp phủ và đồng bộ số với đèn.
- `lineMarker` và cổng đích nằm trước mốc chốt kết quả 13 m. Dùng vạch tại 0 m làm vạch chung, chuyển cổng ca-rô về đó nếu không che camera, đổi cổng cũ thành dấu báo nước rút. Giữ nguyên mốc tính thời gian. Cho thấy xe qua vạch và confetti khoảng 0,6 giây trước bảng kết quả, bỏ chờ khi giảm chuyển động.
- **Đạt khi** đúng một vạch quyết định, không đổi thời gian đua hoặc thứ hạng. Kết quả chỉ hiện mỗi thông tin một lần, nhấn hạng, thời gian và kỷ lục. Đủ chỗ cho cả EN và VI, joystick và vùng an toàn màn hình.

### P2 · Chiều sâu và dấu ấn Bình Minh · 1–2 ngày

- Dùng cụm cờ ca-rô, nhịp đèn và biển số ở sân. Chỉnh phần mái nhìn như các tấm rời từ góc xuất phát. Trên cầu, giữ đường chân trời thoáng, giảm độ sáng các tầng cầu phía xa. Dùng ngọn hải đăng làm mốc trở về.
- Dưới nước, giảm tương phản các sọc sáng lặp trên cát. Gom san hô, cá quanh phế tích, làm mờ mặt dưới công trình bằng lớp nước và sương theo khoảng cách. Không thêm chi tiết vào lối lái.
- **Đạt khi** nhận ra sân, phố, đỉnh xoắn và đáy biển khi che HUD. Không cần đổi bầu trời hoặc ánh sáng chung của sảnh và sân cầu lông.

## 4. Lỗi cần tách khỏi thay đổi hình ảnh

Trong lượt thử, ví tăng từ 20 lên 63 Xu trước khi kết thúc, bảng hạng 3 hiện **1 Xu** và **Prize +6 Xu**, ví khi đua lại là 70. Không dùng số trên bảng làm tổng đã nhặt.

- `stepDrive` gọi `resetCoins()` lúc qua mốc cuối, xóa bộ đếm trước khi `finishRace` đọc kết quả. Đồng tại mốc 0 có thể được nhặt lại ngay trong bước đó.
- [App.tsx](../../src/App.tsx) cộng Xu trực tiếp khi nhặt, rồi cộng `racePrizeFor` vốn đã gồm Xu nhặt được. Chỉ sửa bộ đếm có nguy cơ cộng trùng cả lượt.
- Đề xuất một bản sửa riêng với kiểm thử sổ ví. Giữ mức thưởng hiện tại, mỗi đồng chỉ cộng một lần, về đích chỉ cộng phần thưởng hạng còn thiếu. Thử hoàn thành, bỏ cuộc, qua mốc 0 và đua lại. Đối chiếu số dư trước và sau với tổng hiển thị rồi mới đưa tổng vào HUD mới.

## 5. Ngân sách và nghiệm thu cuối · 0,5–1 ngày

- **Mốc bàn giao** gồm P0 khoảng 3,5–5 ngày công, hết P1 khoảng 6,5–9,5 ngày, toàn bộ kèm P2 và QA khoảng **8–12,5 ngày công**. Chưa tính sửa sổ ví. Nên xem lại ảnh sau P0 trước khi đầu tư thêm mô hình và hiệu ứng.
- **Kỹ thuật** giữ các nhóm tĩnh `fillersMerged` và `raceTrim`, không gộp vật động vào sàn. Logic hình học thuần có unit test. Mã mới chạy mỗi khung nằm trong `*.hot.ts`, dùng bộ nhớ cấp sẵn. Mô hình vật phẩm mới dùng [quy trình Forma](../../src/assets/fishing/README.md), có file nguồn, spec, GLB, ánh xạ, test và hình thay thế khi tải lỗi. Copy mới ở `src/i18n.ts`.
- **QA** chụp trước và sau ở 390 × 844 DPR 2, kiểm tra 360 × 640, 844 × 390 và desktop. Thử cảm ứng thật, bàn phím, giảm chuyển động, mức chất lượng 0–3, Safari iOS và Android. Kiểm tra sảnh sau khi thoát vì cùng dùng cảnh 3D.
- **Hiệu năng** đo ba lượt cùng thiết bị, cùng mức chất lượng và đoạn đường, tối thiểu 120 khung mỗi mẫu. Đề xuất xem lại nếu trung vị p95 tăng hơn 5% hoặc game tự hạ chất lượng sớm hơn. Cắt hạt và trang trí xa trước, giữ dấu tránh đá, hướng cua và nhận diện xe.
- **Kiểm tra mã** chạy `npm test`, `npm run build`, `git diff --check`. Khi đổi Forma, xuất lại bằng `python3 scripts/export-forma-models.py src/assets` rồi chạy `node scripts/verify-forma-models.mjs`.

**Giới hạn đánh giá** đã build thành công và quan sát bản preview bằng trình duyệt Codex. Chưa đo p95, draw call, DPR 2 hay kiểm tra thiết bị thật. Phiên có trang thử khung hình ghi nhận một lỗi console `MutationObserver.observe` chưa xác định nguồn. Khi mở game trực tiếp ở 1280 × 720 trên tab mới, lỗi không lặp lại từ sảnh đến lúc xe bắt đầu chạy.
