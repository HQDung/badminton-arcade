# Sunset Catch · Kế hoạch nâng cấp cần và phối hợp Charm

**Bản đề xuất ngày 14/12/2026 · Phạm vi Adventure, màn 1–100.** Đã có bản thử nội bộ P0–P6 và một phần nghiệm thu P7. Xem [kết quả đo và phần còn mở](SUNSET-CATCH.md) trước khi dùng các chỉ số đề xuất. Các chỉ số, ngưỡng đo, thời lượng và thứ tự phát hành dưới đây là giả thuyết để thử. Mốc thực tế để so sánh nằm ở [luật hiện hành](SUNSET-CATCH.md), [tuyến 17–100](SUNSET-CATCH-ROADMAP.md) và các bài test trong `src/pond.test.ts`.

**Đọc nhanh** · Mục 2–4 mô tả cần, 25 món và 12 cặp. Mục 5 tra theo màn. Mục 6–7 hướng dẫn cân bằng và UI. Mục 8–10 dành cho triển khai, ước lượng và nghiệm thu.

## 1. Trải nghiệm cần đạt

Người chơi vừa thua vì đứt chuỗi ở cú cuối. Họ nhìn thấy nguyên nhân, đổi một Charm lấy khả năng cứu chuỗi, giữ hai món đang phối hợp tốt rồi thử lại ngay. Sau khi thắng boss, họ nhận món mới và thấy cơ hội dùng nó ở vùng kế. Đây là hành vi quan trọng nhất cần quan sát khi chơi thử.

| Mục đích | Dấu hiệu đạt | Dấu hiệu phải sửa |
|---|---|---|
| Thắng boss đáng mong đợi | Trước trận biết món sắp nhận, sau trận hiểu công dụng và thấy cần thay đổi | Người chơi đóng bảng thưởng mà không biết nhận gì |
| Phối đồ có giá trị | Một màn khó có ít nhất hai cách giải bằng những món đã sở hữu, mỗi cách giúp một kiểu sai khác nhau | Một bộ dùng xuyên 10 vùng, hoặc chỉ một bộ mới thắng được |
| Giữ chất arcade một tay | Có thể vào ngay, đổi một món trước khi thả, thử lại bằng một chạm | Phải qua màn hình quản lý mỗi ván hoặc bấm thêm khi câu |
| Giữ kỹ năng và giá trị chơi lại | Có thể qua màn bằng kỹ năng, phối hợp đúng giúp giảm số lần thử và săn sao | Charm tự hoàn thành nhiệm vụ, xóa lỗi để lấy sao hoặc vô hiệu hóa boss |
| Bảo toàn tiến độ | Hồ sơ cũ nhận đúng đồ đã kiếm, Arcade giữ cân bằng riêng | Phải đánh lại boss, mất sao, thay đổi kỷ lục Arcade |

### Những gì đã có và những gì sẽ thêm

- Hiện có 25 vùng × 4 màn, 25 cúp và 300 sao. Adventure khởi tạo cần tre ở `pondRun`. Arcade có lựa chọn cần riêng. Từ màn 17 có 10 dụng cụ nhặt trong nước. Giữ thứ tự màn, tên boss, nhiệm vụ đặc biệt, cúp, luật mở màn và toàn bộ tuyến Arcade.
- Mỗi lần đầu thắng một boss nhận **một Charm cố định** có model riêng. Đồng thời tăng một bậc cường hóa cần tự động. Mọi phần thưởng đều suy ra được từ sao boss. Không thêm tiền, nguyên liệu, xác suất rơi, nâng trùng, độ bền hay phí đổi đồ.
- Ba lớp có vai trò riêng. **Cần** mạnh dần ngay cả khi để trống slot. **Charm** thay đổi chiến thuật giữa các màn. **Dụng cụ dưới nước** vẫn phải móc đúng lúc để hoàn thành nhiệm vụ.
- Giữ nhịp bốn màn. Màn đầu cho tận hưởng nâng cấp, màn hai dạy dụng cụ, màn ba buộc cân nhắc cách phối hợp, màn bốn thử kỹ năng boss và trao thưởng. Độ khó cố định theo màn, không tăng ngầm theo đồ đã đeo.
- Phạm vi bản đầu loại trừ chế tạo, cửa hàng, nâng cấp từng bản sao, thay đổi bảng điểm Arcade, nhiệm vụ ngày mới và hệ thống thu thập dữ liệu từ xa.

## 2. Tiến trình, phần thưởng và số slot

| Sau khi thắng | Slot dùng từ màn kế | Bậc ngoại hình | Dấu hiệu dễ nhận trên điện thoại |
|---|---:|---|---|
| Chưa thắng boss | 0 | Bamboo Rod | Cần tre gốc |
| Màn 4 · 1 cúp | 1 | Reinforced Rod | Quấn dây đỏ, vảy vàng ở cán |
| Màn 12 · 3 cúp | 2 | Giữ Reinforced | Thêm khoen Charm thứ hai |
| Màn 20 · 5 cúp | 2 | Ocean Rod | Máy cuốn vỏ sò, thân xanh biển |
| Màn 24 · 6 cúp | 3 | Giữ Ocean | Thêm khoen Charm thứ ba |
| Màn 40 · 10 cúp | 3 | Elemental Rod | Lõi băng và đường nhiệt |
| Màn 60 · 15 cúp | 3 | Celestial Rod | Khoen sao và dây sáng |
| Màn 80 · 20 cúp | 3 | Abyssal Rod | Ngạnh đen tím, lõi phát quang |
| Màn 100 · 25 cúp | 3 | Legendary Rod | Thân rồng vàng, vệt sóng khi thả |

- Gọi B là số boss khác nhau đã đạt ít nhất 1 sao. Thử mức tăng vĩnh viễn **+0,4% tốc độ thu cá thường mỗi cúp**, tối đa +10%. Mốc B = 5/10/15/20/25 cho +2/4/6/8/10%. Hiển thị tổng và phần thay đổi, ví dụ `Reel speed +1.6% → +2.0%`. Cảm giác mạnh tức thì chủ yếu đến từ Charm. Nếu mức tăng lẻ khó nhận thấy, thử gom thành +2% ở mỗi mốc 5 cúp.
- Slot dựa trên hồ sơ, giữ nguyên khi quay lại màn cũ. Thắng boss lần đầu với 3 sao mở cả Charm và bản mạ vàng trong một lần. Lần đầu nâng boss từ 1–2 lên 3 sao chỉ mở lớp mạ. Không tăng sức mạnh, không nhận lại vật phẩm. Tô màu trên cùng model, giữ hình dáng dễ phân biệt.
- Nếu vừa mở slot, tự gắn món mới và cho phép tháo ngay. Nếu slot đầy hoặc người chơi chủ động để trống, chỉ cho xem trước thay thế. Không tự phá một cặp đang hoạt động. Trường hợp mở slot khi không có cúp mới chỉ xảy ra khi nạp hồ sơ cũ, dùng quy tắc ở mục 8.
- Sau boss cuối, cho xem cần hoàn chỉnh và gợi ý màn ít sao nhất qua Star Hunt. Nếu đủ 300 sao, mở bộ sưu tập hoàn chỉnh với nút Replay. Charm cuối có tác dụng khi chơi lại, không nằm trong bất kỳ điều kiện qua màn 100 nào.

## 3. Danh mục 25 Charm

Số C01–C25 là mã tham chiếu ổn định trong kế hoạch, không hiển thị trong UI. Giữ ID khi thay tên hoặc chỉnh chỉ số. “Cá” trong cột hiệu ứng là cá thường hợp lệ được kéo lên, bao gồm ảnh sứa hợp lệ, loại trừ boss, rác, mồi nhử, dụng cụ và mục tiêu gây phạt. “Một lần” tính trong toàn ván, kể cả khi boss thoát và mắc lại. Mỗi hàng là một phương án thử đầu tiên.

| ID · màn | Boss → tên vật phẩm | Hiệu ứng khi đeo | Dấu hiệu / dịp dùng |
|---|---|---|---|
| C01 · 4 | Giant Koi → Golden Scale | +8% bán kính móc cá, giữ nguyên tâm Perfect | Vảy vàng, bắt cá nhỏ ở 5 |
| C02 · 8 | Giant Grouper → Heavy Reel | +12% tốc độ thu cá | Cuộn dây đồng, cá nhanh ở 9 |
| C03 · 12 | River Beast → Beast Tendon | Thêm 50 ms để nhả khi vào đỏ | Gân bện, đổi nhịp ở 16 |
| C04 · 16 | Disco Shark → Disco Crystal | +10% bán kính vùng Perfect | Lăng kính, thử ngay từ 17 và săn Perfect ở 23 |
| C05 · 20 | Mud King → Mud Shell | Lần đầu dính lon hoặc lốp, thu rác nhanh gấp đôi | Vỏ bùn, giảm thời gian mắc rác từ 21 |
| C06 · 24 | Crown Wrasse → Royal Crown | Mỗi 3 Perfect cộng thêm 2 giây, tối đa 2 lần | Vương miện, thu thập ảnh ở 25 |
| C07 · 28 | Moon Jelly → Moon Core | Giảm 15% tốc độ quét ở lần ngắm sau Perfect và lần ngắm đầu mỗi pha móc lại boss | Lõi trăng, chọn đúng cá ở 31 |
| C08 · 32 | Leaf Dragon → Dragon Thread | Giữ combo khi thu hụt lần đầu với combo > 0 | Sợi lá, thử ở 34 rồi 39 |
| C09 · 36 | Thunder Catfish → Thunder Reel | Mỗi 3 cá, lần thu cá kế tiếp nhanh hơn 35% | Cuộn sét, bắt 5 cá ở 37 |
| C10 · 40 | Glacier Halibut → Frost Gem | Một lần khi còn ≤5 giây và còn thời gian, tạm dừng đếm ngược 2 giây | Đá băng, cứu lượt sát giờ ở 41 |
| C11 · 44 | Ember Lobster → Ember Coil | +18% tốc độ thu cá từ combo 2 trở lên, tính trước khi kéo | Lò xo cam, giữ nhịp ở 45–47 |
| C12 · 48 | Twin Carp → Twin Mirror | Sau một Perfect, +8% bán kính Perfect cho lần thả tiếp theo | Gương đôi, chuỗi chính xác ở 51 |
| C13 · 52 | Anchor Crab → Anchor Claw | Giảm yêu cầu giữ xanh mỗi nhịp 40 ms khi đấu boss có thanh lực | Càng neo, nhịp ngắn ở 56 |
| C14 · 56 | Sailfin → Sail Feather | Thêm 900 ms vào hạn móc lại boss | Lông buồm, dành cho 68, 76, 92, 100 và săn sao |
| C15 · 60 | Lantern Maw → Lantern Eye | +12% bán kính móc cá ở nửa dưới vùng nước, chốt theo làn gốc | Mắt đèn, làn sâu ở 61 |
| C16 · 64 | Polar Sturgeon → Polar Spool | Sau mỗi 2 nhịp sạch của boss, cộng 1 giây, tối đa 2 lần | Cuộn cực quang, boss nhiều pha ở 68 |
| C17 · 68 | Celestial Ray → Star Compass | +10% bán kính móc cá ở hai rìa, ngoài 60% bề ngang trung tâm | La bàn sao, đổi bờ ở 71 |
| C18 · 72 | Bamboo Catfish → Reed Knot | Thu dây trống nhanh hơn 30% khi hụt hoặc gọi về | Nút tre, sửa sai khi chọn cặp ở 74 |
| C19 · 76 | Lunar Koi → Crescent Pearl | Sau khi móc dụng cụ, +12% bán kính móc cá ở lần thả tiếp | Ngọc khuyết, cứu cá ở 78 |
| C20 · 80 | Wreck Guardian → Salvage Bell | Bom đầu tiên không được khiên chặn chỉ trừ 2 giây thay vì 4 | Chuông xác tàu, bảo vệ ở 81–82 |
| C21 · 84 | Crystal Eel → Prism Spine | +12% bán kính Perfect khi cá đổi hướng trong 500 ms vừa qua | Gai pha lê, canh lúc cá quay đầu ở 91 |
| C22 · 88 | Thunder Marlin → Storm Fin | Thu cá nhanh hơn 20% khi còn dưới 10 giây | Vây sét, nước rút từ 89 |
| C23 · 92 | Coral Emperor → Coral Crest | +10% bán kính móc ở lần quăng lại boss trong pha rehook | Mào san hô, pha sóng ở 100 |
| C24 · 96 | Abyss Kraken → Abyss Ink | Sau mốc nhịp sạch 2 và 4, thêm 30 ms để nhả ở nhịp kế tiếp | Giọt mực, nhịp tăng tốc ở 100 |
| C25 · 100 | Golden Leviathan → Sun Relic | Khi chơi lại, Perfect đầu tiên hoặc nhịp sạch đầu tiên cộng 2 giây, một lần | Mặt trời, hỗ trợ Star Hunt |

**Điều chỉnh so với brainstorm.** Moon Core làm chậm quét cần thay vì đổi tốc độ bơi, để không lệch pha chớp, dòng chảy và dự đoán. Mud Shell tác động lên thời gian thu rác vì lon và lốp vốn gây chậm khi thu. C03 bắt đầu ở 50 ms để còn khoảng phạt ở các pha đỏ ngắn. C14 và C23 cần gắn nhãn `Rehook bosses` và liên kết đến boss cũ có thể thử ngay, ví dụ 48 và 68. Nếu người chơi thấy các món này quá kén màn, thử thêm lợi ích nhỏ cho cú móc boss đầu tiên trước khi tăng chỉ số chính.

## 4. Cộng hưởng và giới hạn sức mạnh

Ba slot cho 2.300 bộ ba khi đã có đủ 25 món. Chỉ một số cặp có hiệu ứng đặc biệt. Mỗi món thuộc tối đa một cặp trong bản đầu, do đó một bộ ba kích hoạt tối đa một cộng hưởng, không cần chọn ưu tiên. Món thứ ba dành cho kiểu sai người chơi muốn sửa. Hiển thị trước công thức và tác dụng khi đã có một nửa cặp, kể cả khi chưa có nửa còn lại.

| Mở sau màn | Cặp | Tên UI | Lợi ích thêm ngoài hai món |
|---|---|---|---|
| 12 | C01 + C03 | Dragon Grip | +8% bán kính móc boss ở cú bắt đầu giao tranh và khi móc lại |
| 24 | C04 + C06 | Perfect Harmony | Lần thưởng đầu của Crown tăng từ 2 lên 3 giây |
| 32 | C05 + C08 | Unbreakable | Giữ chuỗi khi mắc lon/lốp lần đầu nếu còn lượt cứu của Thread và combo > 0, tiêu lượt đó |
| 36 | C02 + C09 | Overdrive | Lượt tăng tốc của Thunder Reel áp dụng cho hai cá kế thay vì một |
| 40 | C07 + C10 | Frozen Time | Perfect đầu tiên trong 10 giây cuối +1 giây, tối đa một lần |
| 48 | C11 + C12 | Twin Flame | Perfect khi combo trước cú bắt ≥2 cho lần thu cá kế +15% |
| 64 | C13 + C16 | Steady Anchor | Nhịp xanh đầu của trận giảm thêm 30 ms yêu cầu giữ |
| 72 | C17 + C18 | Second Cast | Sau cú hụt ở rìa, lượt ngắm kế chậm hơn 12% |
| 80 | C19 + C20 | Safe Passage | Sau khi nhặt dụng cụ, lượt thu cá kế +20%, một lần mỗi ván |
| 88 | C21 + C22 | Flash Prism | Perfect khi cá vừa quay đầu trong 10 giây cuối cộng 1 giây, một lần |
| 92 | C14 + C23 | Return Tide | Lần ngắm đầu trong pha móc lại chậm hơn 12%, mất khi thả |
| 96 | C15 + C24 | Deep Signal | Lần đầu móc boss ở nửa dưới vùng nước cộng 1 giây |

C25 là món tự do cho slot thứ ba. Không cần đeo đủ ba món để kích hoạt một cặp. Cặp đầu có thể thử ở boss 16, cặp đầu dành cho cá thường ở màn 25. Ở màn 13–15 hiển thị đánh đổi giữa C01 + C02 dùng cho cá và Dragon Grip dùng cho boss. Nhãn `Boss only` ngăn hiểu nhầm rằng tên cộng hưởng luôn đồng nghĩa hiệu quả hơn.

### Quy tắc tính chung

1. **Hồ sơ → bộ đã chọn → hiệu ứng cố định → kích hoạt theo sự kiện → giới hạn → tín hiệu trên màn hình.** Chốt cấu hình trước cú thả đầu tiên. Chỉ đổi trang bị khi chưa chơi hoặc bắt đầu lại. Cùng seed và chuỗi input phải cho cùng kết quả bất kể thứ tự slot.
2. **Hình học.** Cộng phần trăm theo bán kính cơ sở, trần +20% cho cá và +12% cho boss từ Charm. Bán kính Perfect tách riêng, trần +20% và không vượt phạm vi móc. Giữ riêng phần thưởng Magnet và hỗ trợ móc lại sẵn có. C01 không ngầm nới Perfect. Nhắm thử, vòng xanh, va chạm thực và bố cục sau resize dùng cùng phép tính. Với C17/C21 dự báo tại thời điểm va chạm, thử biên chéo và đổi hướng, không dựa vào khung hình vẽ cuối.
3. **Tốc độ.** Cộng phần trăm từ cần và Charm, trần +50% khi thu cá thường. Frenzy hiện có ×2 trong 5 giây lấy hệ số lớn hơn, không nhân chồng. Không làm Frenzy yếu đi. Boost giới hạn số lượt chỉ trừ khi thực sự áp dụng, làm mới thay vì tích lũy. Tốc độ quét giảm tối đa 20% so với nhịp của chính màn, không nhảy góc khi bật/tắt. Tốc độ thả của Sinker giữ nguyên.
4. **Thời gian.** Tổng thưởng và đóng băng từ Charm tối đa 5 giây mỗi ván, tính phần cộng hưởng trong cùng hạn mức. Perfect gốc +1 giây, rương, đồng hồ và phạt bom giữ luật riêng. C10 chỉ dừng đồng hồ mục tiêu trong thời gian chơi thực, vẫn chạy chuyển động, thời hạn dụng cụ, móc lại, cảnh báo và nhịp boss. Pause, ẩn tab và bảng chuẩn bị dừng mọi bộ đếm chơi. Hết giờ không hồi sinh ván. Không thay ngưỡng sao tính từ thời lượng gốc. Đo riêng số sao tăng do cộng thời gian.
5. **Sự kiện.** Chốt điều kiện theo vị trí cá, hướng, dụng cụ, pha và thời gian lúc chạm móc. Trao tiến độ và thưởng bắt cá một lần khi kéo lên. Món hiệu lực “lần thả kế” hết sau một lần thả kể cả hụt. “Lần thu cá kế” không mất khi móc dụng cụ. Không tạo chuỗi thưởng tự kích hoạt từ giây thưởng. Đếm lượt C16/C24 theo mốc nhịp sạch cao nhất đã đạt trong ván để không lặp thưởng khi Anchor Crab lấy mất nhịp hoặc boss thoát.
6. **Phạt và cứu chuỗi.** Shield chặn trước C20. Lucky Knot ưu tiên trước C08, một lỗi chỉ dùng tối đa một lượt cứu. Màn 34 vẫn phải nhặt Knot để tính tiến độ. Không lưu tiến độ nhiệm vụ thay cho Knot. Bảo vệ combo không xóa lỗi, không bảo vệ sai thứ tự, không tính thêm cá. Giữ mốc chuỗi đầu ở 67. Tiêu C05 và C08 cùng lúc chỉ khi mỗi món xử lý một hậu quả riêng của cùng lần mắc rác. Kiểm thử nhánh này độc lập.
7. **Boss.** Trần gia hạn nhả +80 ms và giữ ít nhất 80 ms có thể bị phạt trước khi hết pha đỏ. Không giảm cửa sổ gốc nếu pha quá ngắn. Giảm lực yêu cầu tối đa 70 ms ở boss có thanh lực, giữ yêu cầu tổng lực tương thích với thanh hiển thị. Giữ số nhịp sạch, xử lý giáp, nhiệt, đóng băng, trượt, giới hạn nhịp sai, đổi bờ và hạn móc lại. Không cho giữ liên tục để thắng. C14 chỉ kéo dài hạn móc lại một lần mỗi pha.
8. **Tín hiệu.** Khi hiệu ứng bị giới hạn, xem trước giá trị thực và lý do. Món không có điều kiện kích hoạt trong màn có nhãn `Inactive here`, vẫn có thể mang để giữ bộ hiện tại. Không gợi ý cặp nếu hiệu ứng chính không dùng được. Mọi giá trị lấy từ một danh mục chung cho gameplay, UI và test.

## 5. Thiết kế thử thách trên toàn tuyến

Bảng dưới là kế hoạch thử theo đúng thứ tự vùng. Các số trong cột bộ A/B là ID Charm rút gọn. Dấu “/” tách hai chiến thuật cho màn trọng tâm. Mọi bộ chỉ dùng đồ đã lấy **trước** khi vào vùng lần đầu. Cột cuối gợi ý riêng cho boss. Đầu game chưa đủ đồ nên mục tiêu là dạy thao tác và đánh đổi. Bảng nhiệm vụ chi tiết đang chạy xem [roadmap](SUNSET-CATCH-ROADMAP.md).

| Vùng · màn | Mở đầu → dụng cụ/kỹ năng → bài kiểm tra | Bộ A / B cho bài kiểm tra và cách thắng | Boss và cách xử lý |
|---|---|---|---|
| Lotus Pond 1–4 | Cá sọc → tránh bom → chuỗi 3 | Chưa có đồ. Dạy thu sớm và hậu quả của hụt | 4 Giant Koi, hai nhịp sạch, rơi 01 |
| Sunset Sea 5–8 | Cá vàng → 2 Perfect → 6 cá | 01 / để trống. Nhìn rõ phạm vi móc ở 5, phân biệt Perfect ở 6 | 8 Giant Grouper, ba nhịp, tránh lốp |
| Wild River 9–12 | Cá nóc nhanh → chuỗi 3 → cá vàng ngược dòng | 01 / 02. Bắt chắc hoặc thu nhanh lấy thêm lượt | 12 River Beast, đổi nhịp, mở slot 2 |
| Night Bay 13–16 | 3 Perfect → 6 cá → chuỗi 4 | 01+02 cho cá. So với 01+03 trước boss để dạy đổi bộ | 16 Disco Shark, thử Dragon Grip |
| Mangrove Creek 17–20 | Thòi lòi → Bait Bell → chuỗi 4 | 01+02 / 02+04. Dễ móc hoặc săn Perfect thêm giờ | 20 Mud King, 01+03, học móc lại |
| Coral Steps 21–24 | Cá hề → Reef Lens → 3 Perfect | 02+04 / 01+04. Thêm lượt hoặc bắt chắc. Thử 04+05 khi dính lon ở 21–22 | 24 Crown Wrasse, 01+03, phá giáp, mở slot 3 |
| Jelly Cove 25–28 | Chụp ảnh → Glow Float → chuỗi 4 | 01+02+04 / 02+04+06. Chắc tay hoặc tích thời gian | 28 Moon Jelly, 01+03, đọc khoảng nghỉ |
| Kelp Forest 29–32 | Cá ngựa → 4 cá với 3 ghim → 3 Perfect đúng loài | 02+04+07 / 01+02+04. Làm chậm ngắm hoặc mở rộng móc, có rủi ro vướng cá sọc. Thử cả 30 | 32 Leaf Dragon, 01+03, đọc đổi nhịp |
| Rain Canal 33–36 | Cá trê → Lucky Knot → ba đợt chớp | 01+02+07 / 02+04+06. Đón đúng cửa sổ hoặc chờ thêm đợt. 34 thử 05+08 | 36 Thunder Catfish, 01+03, giữ nhịp nhanh |
| Ice Inlet 37–40 | Bắt 5 cá → mở 2 cửa → chuỗi 4 | 01+02+09 / 01+04+08. Bắt lại nhanh hoặc cứu chuỗi | 40 Glacier Halibut, 01+03, giữ liên tục lúc xanh |
| Steam Springs 41–44 | Tôm nhảy → Sinker → 3 Perfect | 02+04+07 / 04+07+10. Canh đỉnh hoặc kéo dài cuối ván | 44 Ember Lobster, 03+10, còn phải nhả để hạ nhiệt |
| Mirror Lake 45–48 | Cá thật → Echo Pearl → chuỗi 4 | 01+05+08 / 02+09+11. Chống rác hoặc dồn tốc sau khi chọn đúng | 48 Twin Carp, 01+03+10, móc lại bóng thật |
| Shipwreck Sound 49–52 | Cua → Rust Key → 3 Perfect | 02+04+12 / 04+05+07. Chuỗi Perfect hoặc chịu được lốp | 52 Anchor Crab, 01+03+10, tránh mất nhịp sạch |
| Wind Strait 53–56 | Cá bay → Wind Flag → chuỗi 5 | 01+05+08 / 01+04+06. Bảo toàn chuỗi hoặc tận dụng Perfect để thêm giờ | 56 Sailfin, 03+10+13, móc lại đúng điểm đáp |
| Midnight Trench 57–60 | Cá đèn → ảnh sâu → 4 Perfect tránh sứa | 04+07+12 / 02+04+06. Ngắm kỹ hoặc tăng số lượt, tránh nới phạm vi vô ích | 60 Lantern Maw, 03+10+13, nhận biết chớp đôi |
| Aurora Shelf 61–64 | Cá hồi → Current Pin → chuỗi 4 | 01+08+15 / 02+09+11. Chọn làn sâu hoặc tận dụng khoảng đứng nước ở 62 | 64 Polar Sturgeon, 03+10+13, tránh tuột lực |
| Starfall Isle 65–68 | Cá sao → Perfect với Pearl → hai chuỗi 3 | 01+05+08 / 02+09+11. Cứu chuỗi sau mốc hoặc tăng tốc sau cá thứ ba | 68 Celestial Ray, 03+13+16 / 03+10+14 |
| Bamboo Marsh 69–72 | Cá trong lau → Bait Bell → đổi bờ 4 lần | 01+07+17 / 02+04+06. Móc ở rìa hoặc mua thời gian chờ làn | 72 Bamboo Catfish, 03+13+16 / 01+03+10 |
| Moonlit Lake 73–76 | Chọn cá thật → 2 cặp → 4 cá có dấu trăng | 02+09+18 / 01+04+07. Thu nhanh trong cửa sổ 74 hoặc chọn kỹ ở 75 | 76 Lunar Koi, 03+13+16 / 03+10+14 |
| Shipwreck Cove 77–80 | Cá lặn → cứu cá → đúng thứ tự I, II | 02+07+18 / 02+04+06. Sửa cú hụt hoặc chờ cá nổi. Thử 19 ở 78 | 80 Wreck Guardian, 03+13+16 / 01+03+10 |
| Crystal Cavern 81–84 | Cá đổi hướng → mở hai bên → 4 Perfect | 04+06+12 / 04+07+20. Thêm giờ hoặc giảm phạt bom. 82 thử 02+19+20 | 84 Crystal Eel, 03+13+16 / 01+03+10 |
| Storm Coast 85–88 | Dòng đổi hướng → ghim lúc đỉnh → 2 cá mỗi chiều | 01+07+18 / 02+09+15. Sửa sai nhanh hoặc bắt nhiều trong cùng chiều | 88 Thunder Marlin, 03+13+16 / 01+03+10 |
| Coral Kingdom 89–92 | Cá quạt → Reef Lens → 4 Perfect | 04+07+12 / 04+21+22. Giữ nhịp hoặc tận dụng lúc quay đầu | 92 Coral Emperor, 03+10+14 / 03+13+16 |
| Abyssal Trench 93–96 | Mực sáng → Glow Float → chuỗi 4 | 01+05+08 / 02+09+22. Cứu chuỗi hoặc dồn tốc khi mực sáng | 96 Abyss Kraken, 03+13+16 / 01+03+10 |
| Sunset Horizon 97–100 | Cá nhảy → 2 lên, 2 xuống → 5 Perfect | 04+06+12 / 02+04+07. Tích giờ hoặc duy trì nhịp. Thử 19+20 ở 98 | 100 Golden Leviathan, 03+13+16 / 03+14+23 / 10+13+24 |

**Hai cách đấu boss.** Màn 28–44 ưu tiên dạy nhịp vì mới có ít món tác động trực tiếp lên boss. Ở 28 có thể thêm C05 để giảm thời gian mắc lốp. Từ 48 bắt đầu thử hai bộ đủ ba slot, cùng hỗ trợ nhả và thời gian nhưng khác nhau ở cú móc đầu (01+03+10) hoặc ngắm khi móc lại (03+07+10). Ở 52 so 03+10 với 01+03+10 vì C13 chỉ rơi sau trận này. Từ 56–64 so 03+10+13 với 01+03+10, riêng 56 có thêm 03+07+13. Bộ đầu giúp giữ đủ lực, bộ sau giúp vào giao tranh sớm. Giai đoạn sau 68 nên tăng dần số lựa chọn theo từng pha. Không thêm vật phẩm vào màn boss chỉ để tạo đất dùng Charm.

### Ba màn mẫu dùng để chốt cảm giác trước khi mở rộng

**55 · Chuỗi 5 cá bay.** Giữ cơ chế điểm đáp và thời lượng gốc 55 giây cho lần đo đầu. So 01+05+08 với 02+09+11 trên cùng chuỗi hụt ở lượt 4, dính lốp và chơi sạch. Bộ phòng thủ giữ được chuỗi đúng một lần nhưng vẫn ghi lỗi. Bộ tốc độ phải tiết kiệm được thời gian trước cá thứ năm. Nếu cả hai quá dễ, thử 52 giây, sau đó mới thử 50 giây. Không đồng thời tăng tốc cá. Gợi ý sau thua phân biệt hụt gần cuối với thiếu thời gian.

**74 · Hai cặp dưới ánh trăng.** Mỗi lần soi kéo dài 9,5 giây. 02+09+18 tận dụng thời gian giữa hai lần thả, 01+04+07 ưu tiên độ chính xác. Cá thứ hai phải khác cá đầu và chạm móc trước khi hết soi. C06/C10 có thể cho thêm lượt tìm ngọc nhưng không kéo dài 9,5 giây. Thử giảm riêng cửa sổ xuống 9 giây nếu người chơi hầu như không bao giờ bỏ lỡ cặp. Không để việc thu dây đúng lúc hết hiệu ứng làm mất cá đã móc hợp lệ.

**100 · Golden Leviathan.** 37 giây, 6 nhịp, giáp → móc lại → nước rút. 03+13+16 hỗ trợ lực và thời gian, 03+14+23 dành cho người thường hụt khi móc lại, 10+13+24 cho người chậm ở cuối. Đo lỗi riêng từng pha. Thử 3 tình huống giữ thiếu 30 ms so với ngưỡng gốc, móc lại trễ 600 ms và nhả chậm hơn ngưỡng phạt gốc 20 ms ở nhịp thứ năm. Mỗi bộ phải cứu được lỗi tương ứng. Giữ xuyên đỏ, bỏ qua móc lại hoặc sai nhiều nhịp vẫn thua. Không giảm thời gian trước khi biết tỷ lệ thua ở từng pha.

## 6. Cân bằng bằng dữ liệu

### 6.1 Chốt đường cơ sở trước khi chỉnh độ khó

- Xuất bảng cho 100 màn từ dữ liệu thật sau mọi ngoại lệ trong `voyage.ts`. Mỗi dòng ghi ID, loại mục tiêu, chỉ tiêu, số giây, chướng ngại, dụng cụ, số nhịp, pha đặc biệt, ngưỡng sao và danh sách Charm hợp lệ tại lượt chơi đầu. Giữ bảng kết quả mỗi vòng thử cùng phiên bản cấu hình, seed, nhịp input và kích thước nước.
- So sánh theo cặp trên cùng seed, cùng bố cục, cùng quy tắc ra quyết định. Chạy lần lượt bản hiện hành, bản mới tắt tính năng, cần đúng bậc chưa đeo Charm, bộ mang từ vùng trước, bộ A, bộ B và bộ tối đa khi săn sao. Tách riêng tác động của tăng sức mạnh và thay đổi đề bài.
- Đo số lần thắng, số sao, thời gian dư trung vị khi thắng, số lần thả, sai mục tiêu, hụt, đứt chuỗi, thiệt hại do rác, số lần hiệu ứng cứu được lỗi, lỗi theo pha boss. Ghi cả số lần hiệu ứng bật nhưng không còn tác dụng vì màn vừa kết thúc. So sánh thời gian dư chỉ trên các cặp cùng thắng.
- Chạy hai kiểu mô phỏng. Kiểu thứ nhất dùng người chơi lý tưởng và độ trễ cố định như test cũ. Kiểu thứ hai thêm lỗi có seed, như gọi về sớm ở chuỗi 4, nhả trễ hoặc chờ sai đợt. Với hiệu ứng thay đổi nhịp ngắm, dùng cùng chiến lược phản ứng theo tín hiệu mới, tránh phát lại mù tọa độ và thời điểm của bản cũ.
- Các màn trọng tâm cho vòng đầu gồm 5, 9, 13, 16, 23, 25, 30, 34, 39, 43, 47, 55, 59, 67, 68, 74, 79, 82, 87, 91, 92, 98, 99, 100. Sau khi ổn định mới chạy phủ cả tuyến.

### 6.2 Cách chọn thay đổi

| Quan sát | Thử trước | Giới hạn cần giữ |
|---|---|---|
| Màn đầu quá dễ nhưng người chơi nhận rõ món mới | Giữ nguyên để tạo khoảng nghỉ | Không tăng độ khó cả vùng theo số cúp |
| Màn đếm cá quá dễ với mọi bộ | Giảm 2 giây hoặc tăng 1 cá nếu còn đủ chu kỳ hồi | Chỉ thay một biến mỗi vòng, đối chiếu cả ngưỡng 2–3 sao |
| Chuỗi dài dễ vỡ do một lỗi | Thử giảm chướng ngại gần đường thả trước | Không coi cứu combo là một cú bắt thành công |
| Thử thách đạt Perfect bị kẹt | Kiểm tra độ khớp vòng xanh và va chạm, sau đó thử ±5% tốc độ ngắm | Không nới cả cá lẫn vật cản |
| Nhiệm vụ dụng cụ bị bỏ qua | Kiểm tra đúng điều kiện tại lúc chạm và thứ tự ghi tiến độ | Không để Charm tự sinh dụng cụ, thêm ghim hay đánh dấu cá |
| Boss quá dễ vì giữ xuyên đỏ | Sửa giới hạn nhả theo từng nhịp và phản hồi HUD | Giữ nhịp dự phòng và mốc pha gốc trước khi thử siết giờ |
| Một bộ thống trị | Gỡ riêng cộng hưởng, đo lại từng món, xem có nhiều màn cùng kiểu áp lực | Đa dạng hóa đề bài trước khi giảm sức mạnh toàn bộ vật phẩm |
| Hai bộ đều không giúp | Xác định lỗi chủ đạo, cho hiệu ứng kích hoạt sớm hơn hoặc đổi gợi ý | Không tăng áp lực chỉ để ép trang bị |

**Mục tiêu chơi thử với người thật.** Theo dõi tỷ lệ qua ngay lần đầu ở màn sau nâng cấp 90–95%, màn thường 70–80%, thử thách 50–65%, boss 35–50%, boss cuối 20–30%. Bốn màn hướng dẫn xem riêng. Đây là khoảng định hướng, không dùng làm ngưỡng cho bot, không suy ra tỷ lệ người thật từ 20 hoặc 60 seed.

**Tiêu chí thử nghiệm cho chiều sâu chiến thuật.** Từ vùng 7, mỗi màn thứ ba cần hai phương án hợp lệ. Áp dụng cùng yêu cầu cho boss từ vùng 12 khi đã có đủ món để lựa chọn. Với từng phương án phải chỉ ra một lỗi cụ thể được giảm, và đo trên nhóm tình huống phù hợp. Mục tiêu ban đầu là tăng ≥10 điểm phần trăm tỷ lệ qua hoặc tiết kiệm ≥2 giây trung vị so với bộ trung tính cùng bậc. Bộ trung tính là bộ dùng ở vùng trước, ghi rõ ID trước khi đo. Nếu đã gần 100% thắng, ưu tiên số lỗi và thời gian dư. Nếu một bộ đứng đầu trên hơn nửa số màn trọng tâm thuộc ít nhất ba loại thử thách, xem lại bộ đó. Không ép hai bộ cho kết quả bằng nhau.

**Chơi thử có quan sát.** Vòng đầu mời 5–8 người gồm người mới và người quen arcade, thử tự nhận đồ ở 4–5, tự đổi bộ ở 12–16 và xử lý một thất bại ở 55 hoặc 74 bằng hồ sơ mẫu. Đổi thứ tự hai bộ giữa người chơi để giảm hiệu ứng luyện tập. Ghi số người hiểu công dụng, thời gian đổi bộ, nguyên nhân thua họ tự mô tả và hành động tiếp theo. Nếu ít hơn 4/5 người tự hiểu cách thay một món, sửa UI trước khi chỉnh chỉ số. Vòng rộng hơn báo cả số lượt, người chơi riêng biệt và độ bất định cho từng nhóm màn. Nhóm nhỏ dùng để phát hiện vấn đề, chưa đủ để chốt tỷ lệ thắng của 100 màn.

## 7. Luồng chơi và giao diện

### Trước lượt chơi

- **Home và Map.** Giữ Play/Continue đi thẳng vào màn. Hiện bậc cần, ba vị trí đeo nhỏ và nút `Charms` sau khi có món đầu tiên. Trên ô boss cho xem bóng vật phẩm, tên và một dòng công dụng. Khi đã sở hữu, thay bằng dấu đã nhận và trạng thái mạ vàng. Không tiết lộ cả 25 món dưới dạng danh sách lúc mới vào.
- **Chuẩn bị ngay trên mặt nước.** Trước lần chạm đầu, hiển thị duy nhất mục tiêu chính, tối đa hai nguy cơ và hàng trang bị có thể chạm. Ví dụ màn 55 dùng `Catch 5 in a row`, `Flying fish`, `Bombs`. Chạm nước để câu ngay. Chạm slot mở bảng dưới, thả tay không được làm phát sinh cú quăng.
- **Bảng Charm.** Trên cùng là ba slot, nhãn cộng hưởng và thay đổi dự kiến. Bên dưới là các món đang có, nhóm theo bắt cá, Perfect, chuỗi, thời gian và boss. Chọn slot → chọn món → xem hiệu ứng mất/nhận → `Equip`. Có `Remove`, `Cancel`, `Undo`. Không đóng bảng khi chỉ đang xem thử. Slot khóa ghi màn mở. Chỉ cần một bộ lưu chung trong bản đầu. Có thể thử preset sau nếu chi phí đổi bộ trở thành điểm nghẽn.
- **Gợi ý có lý do.** Màn chỉ cung cấp thông tin về nguy cơ và lợi ích, không tự xếp bộ tối ưu. Khi chọn một món, tô sáng món ghép còn lại nếu có. Sau hai lần thua liên tiếp cùng màn, gợi ý tối đa một thay đổi dựa vào lỗi lặp lại. Ví dụ `Lost your streak twice? Try Dragon Thread.` hoặc `Late release? Try Beast Tendon.` Nếu chưa có món, đã đeo hoặc không áp dụng, đưa mẹo thao tác. Cho phép bỏ qua và Retry ngay.

### Trong và sau lượt chơi

- Không mở túi khi đang câu. HUD hiện một tín hiệu ngắn khi có tác dụng rõ như `Streak saved`, `Overdrive ×2`, `+2s`. Lỗi boss và cảnh báo nhả ưu tiên cao hơn Charm. Dùng biểu tượng kèm chữ, không dựa riêng vào màu. Pause chỉ cho xem bộ hiện tại, nếu muốn đổi phải chọn `Restart & Edit` và xác nhận bỏ lượt.
- **Thắng boss lần đầu.** Chốt tiến độ trước khi chạy hiệu ứng. Trong 0–0,6 giây boss nhảy lên, 0,6–1,5 giây model Charm xoay, 1,5–2,3 giây gắn vào cần nếu còn slot hoặc vào bộ sưu tập nếu đầy. Hiện công dụng, chênh lệch chỉ số, mốc slot/cần mới và cúp trên một bảng. Nút `Next Stage` luôn sẵn sàng, nút phụ `Try Charm` mở bảng ở màn sau. Màn 100 chuyển đến Star Hunt hoặc Replay. Chế độ giảm chuyển động hiện kết quả tĩnh. Không tự thay món khi đầy.
- **Thắng lại.** Hiện sao tốt nhất, chỉ phát hiệu ứng mạ vàng lần đầu đạt 3 sao. **Thua.** Hiện tiến độ thực, nguyên nhân chính, `Try Again` và `Change Charms`. Reset bộ đếm thất bại khi đổi màn hoặc thắng. Giữ bộ đeo qua Retry. Không lưu bộ tạm đang xem.
- **Journal.** Thêm trang `Charms` liên kết từ cúp, số đã nhận /25, số mạ vàng /25, cặp đã mở /12, hiệu ứng, nguồn rơi và nút đi tới boss nếu đã mở. Không thêm nhiệm vụ vào Daily.
- **Khả năng truy cập.** Thiết kế trước ở 390×844 DPR 2, kiểm tra 360×640 và máy tính. Vùng chạm ≥44 CSS px, tránh safe area, không che đường quăng. Hỗ trợ Space/Enter, Escape, focus trở về nút gọi, nhãn đọc màn hình và thông báo thưởng một lần. Bảng dài cuộn nội bộ, khóa tương tác xuyên lớp và không để Space thả cần khi nút đang focus.

## 8. Thiết kế kỹ thuật

### Dữ liệu và trách nhiệm

| Tệp/nhóm đề xuất trong `src/` | Công việc | Điều kiện hoàn thành |
|---|---|---|
| `fishingCharms.ts` mới | Danh mục ID, boss nguồn, tên UI, model, tham số, quan hệ cộng hưởng. Hàm thuần suy ra quyền sở hữu, bậc cần, slot, hiệu ứng, so sánh bộ và phần thưởng | 25 ID duy nhất, 25 boss khớp dữ liệu màn, 12 cặp, không phụ thuộc DOM/Babylon |
| `fishingSave.ts`, `fishingSave.test.ts` | Mở rộng save v1 với trường tùy chọn `adventureLoadout`, dùng chung web và YouTube | Khôi phục hồ sơ cũ, giữ lựa chọn hợp lệ, không ảnh hưởng `setup.rod` |
| `fishing.ts`, `pond.hot.ts`, `voyage.ts` | Cho `pondRun` nhận cấu hình tùy chọn đã tính, khởi tạo biến cho lượt chơi. Khai báo thay đổi độ khó theo stage ID, lưu được cấu hình gốc để so sánh | Lời gọi cũ mặc định trung tính. Tắt tính năng khôi phục đúng màn gốc và gợi ý cũ |
| `fishingCharms.hot.ts` mới, `fishing.hot.ts` | Giá trị số/bit đã tính sẵn cho hình học, tốc độ, hạn giờ, đầu lượt thả, chạm, kéo về, hụt, rác, bom, nhịp sạch, nhả trễ và móc lại | Không cấp phát trong hàm nóng. Không tra danh mục hoặc tạo chuỗi UI từng frame. Đường chạy Arcade giữ nguyên |
| `voyage.hot.ts`, `voyageBoss.hot.ts` | Tái sử dụng điều kiện dụng cụ và mục tiêu, phân biệt thời hạn nhiệm vụ và đồng hồ màn. Dùng cùng ngưỡng lực, thời điểm nhả và gia hạn cho mô phỏng, thanh lực, preview | Không đổi thời điểm ghi nhận nhiệm vụ, nhịp có seed và quy tắc từng boss |
| `SunsetCatch.tsx`, `FishingMenu.tsx`, `FishingCharms.tsx` mới, `fishing.css` | Dùng chung một đường tạo lượt Adventure lúc khởi động, Continue, Map, Next, Retry, Star Hunt. Bảng trang bị, phần thưởng, Journal, hướng dẫn | Đổi trước cú thả giữ seed đang xem, không reset màn để chọn seed. Chỉ cập nhật React khi có sự kiện hoặc thay đổi HUD |
| `lagoon.ts`, `lagoon.hot.ts`, `fishingArt.hot.ts`, lớp art mới nếu cần | Hiển thị cần, khoen, Charm, hoạt ảnh thưởng và fallback. Giữ tọa độ đầu cần tại rodX/rodY qua mọi tỉ lệ | Đồng bộ móc, dây, hiệu ứng mất cần và thu hồi. Cần cũ không vẽ chồng cần mới |
| `pond.test.ts`, `fishing.test.ts`, `voyageMissions.test.ts`, `voyageBoss.test.ts`, test Charm mới | Kiểm thử luật gốc, tương tác, mô phỏng từng bộ và đối chiếu baseline | Có báo cáo từng stage, seed và bộ khi lỗi. Không nới ngưỡng hồi quy để lấy kết quả xanh |

**Thứ tự cập nhật trong một bước mô phỏng.** Dùng bước thời gian hiện có. Xử lý input → tính góc, hiệu ứng đang hiệu lực và thời gian → giải va chạm, chốt điều kiện tại chạm → cập nhật thu dây hoặc nhịp boss → ghi nhận cá/lỗi/mốc thưởng → kiểm tra kết thúc theo thứ tự của luật gốc → phát thông báo khi có thay đổi. Tách thời gian chịu đóng băng của màn khỏi các hiệu lực khác vốn dùng elapsed, kể cả Frenzy. Xử lý bước đi qua mốc 5 giây và khoảng đóng băng còn dư, không cộng dư một frame. Giữ luật cá chạm trước giờ có thể kéo về, boss phải hoàn thành trước hạn.

### Lưu, khôi phục và phát thưởng đúng một lần

1. Dùng `pond[bossStage - 1] >= 1` để mở, `=== 3` để mạ vàng. Tính B từ từng ô boss thật, không suy theo màn xa nhất. Trường mới lưu tối đa ba ID hoặc null theo vị trí. Không lưu thêm số bậc, chủ sở hữu, cờ đã nhận hay tổng chỉ số có thể mâu thuẫn.
2. Khi đọc save cũ thiếu trường mới, tự điền tối đa các slot đã mở bằng những món sớm nhất đủ điều kiện, theo thứ tự ưu tiên 01, 02, 04 rồi ID tăng dần. Nếu trường đã tồn tại, bảo toàn cả slot chủ động bỏ trống. Bỏ ID lạ, đồ chưa có, trùng sau lần đầu hoặc ngoài slot, giữ dữ liệu còn lại. Hiện một bảng tổng hợp nếu cần, không phát 25 hoạt ảnh. Không ghi trước khi load thành công.
3. Khi ván kết thúc, đọc snapshot mới nhất của store, tính sao tốt nhất bằng max, so trước/sau để phát hiện boss mới, mạ mới và bậc mới. Gộp journal, pond và loadout đã xử lý trong cùng lần `fishingStore.update`. React nhận kết quả đã tính, không dùng state cũ để cấp lại. Chặn xử lý lặp cùng run khi resume hoặc effect chạy lại.
4. Khi ghi thất bại giữ dirty để thử lại qua flush, hiện `Save pending` và cho phép thử lại. Không hứa dữ liệu đã lưu bền khi adapter chưa xác nhận. Test trường hợp đóng sau khi lưu nhưng trước khi hết animation, ghi chậm rồi đổi bộ, tải lại sau lỗi và hai lượt cập nhật liên tiếp. Khi tắt thử nghiệm vẫn giữ trường mới trong bộ đọc/ghi.
5. Tách cờ nội bộ cho trang bị và bảng chỉnh độ khó. Cấm bật độ khó mới khi trang bị bị tắt. Có thể tắt riêng từng cộng hưởng bằng tham số khi thử. Khi quay lui ưu tiên tắt cấu hình độ khó, giữ đồ và sao. Không triển khai hai bản save song song.

### Forma 3D và hiển thị

- Theo [checklist Forma](../src/assets/fishing/README.md), làm gói riêng cho 25 Charm và 6 biến thể cần nâng cấp, giữ cần tre gốc. Mỗi đợt đưa vào game phải có nguồn `.forma`, spec JSON, GLB xuất, bảng ánh xạ runtime, kiểm thử hình học và fallback cùng thay đổi. Đăng ký gói mới trong script export/verify. Không đổi thứ tự ô cũ.
- Thử trước một cần và bốn Charm ở kích thước thật. So phương án ghép model qua lớp riêng với mở rộng atlas hiện tại. Ưu tiên lớp trang bị riêng cập nhật khi đổi đồ, tránh chiếm bốn ô dùng lại cho cá, boss, dụng cụ và sứa. Dùng model làm nguồn chính khi chơi và trên bảng thưởng. UI được dùng thumbnail dựng từ model. Đảm bảo cả ba Charm nhận ra được khi xem bộ, khi câu giữ điểm gắn gọn ở cán.
- Đo trước khi quyết định tải cả gói hay chia theo vùng. Tải khi gần boss đầu hoặc khi hồ sơ đã có đồ, không chặn thả câu, không nạp cho Arcade thuần. Xử lý chuyển màn khi đang tải, mất context, lỗi GLB, thiếu WebGL và dọn tài nguyên lúc thoát. Có Babylon procedural khi model chưa sẵn sàng và Canvas khi thiếu WebGL. Giảm chuyển động tắt xoay, vệt sáng và rung trang trí.
- Ghi số byte, tam giác, vật liệu, nguồn và quyền sử dụng vào [ASSETS.md](ASSETS.md). Kiểm tra thứ tự ô, SHA-256, bounding box, điểm gắn, đối chiếu ID và việc không trùng ô khi nhiều đối tượng cùng hiện. Tuân thủ [HOT-PATH.md](HOT-PATH.md) và đọc `src/hot.test.ts` trước khi sửa vòng lặp.

## 9. Thứ tự triển khai và điều kiện chuyển bước

Ước lượng sơ bộ theo ngày công của một người đã quen repo, có tự dựng Forma. Chưa bao gồm chờ người chơi thử hoặc thời gian duyệt. Đo lại sau lát cắt đầu tiên. Mỗi bước giữ build chạy được, chỉ bật nội bộ đến khi đủ nội dung. Không đẩy bản có 100 màn nhưng chỉ trả thưởng ở vài vùng cho người chơi thật.

| Bước | Phụ thuộc | Ngày công dự tính | Đầu ra và điều kiện chuyển bước |
|---|---|---:|---|
| P0 · Đường cơ sở | — | 1–2 | Chạy test và lưu kết quả theo seed, bảng 100 màn, chụp UI gốc, đo p95. Chốt cách đo khi đổi bộ |
| P1 · Nền dữ liệu | P0 | 2–3 | Quyền sở hữu, slot, cấu hình, ghi nhận thưởng, save cũ, cô lập Arcade, công tắc tắt. Cùng seed khi tắt cho kết quả cũ |
| P2 · Lát cắt 1–16 | P1 | 4–6 | C01–04, Dragon Grip, Reinforced Rod, trao thưởng, đổi đồ, Retry, mạ vàng. Thử xuyên 4→5, 8→9, 12→13, 15→16 và tải lại |
| P3 · Kiểm chứng phối hợp | P2 | 4–6 | C05–09, Ocean Rod, slot 3, Harmony, Unbreakable, Overdrive, bảng compare, bộ hồ sơ thử màn 25, 34, 39, 55. Đo hai cách thắng 55 trước khi sản xuất toàn bộ |
| P4 · Vùng 10–16 | P3 đạt | 5–7 | Hoàn thiện 37–64, C10–16, hai bậc cần, thời gian, chuỗi, nhiệt, lực, móc lại. Xác minh 40, 44, 48, 52, 55, 59, 64 |
| P5 · Vùng 17–25 | P4 | 6–9 | C17–25, hai bậc cần cuối, đủ 12 cặp, nhiệm vụ đặc biệt, boss cuối, Star Hunt, bộ sưu tập, 25 bản mạ |
| P6 · Cân bằng và hoàn thiện | P5 | 4–7 | Tinh chỉnh từng vòng, kiểm tra 100 màn và save, gợi ý sau thua, âm thanh, accessibility, tài nguyên, hiệu năng, cập nhật tài liệu và danh sách rủi ro |
| P7 · Nghiệm thu | P6 | 2–3 | Kiểm tra trình duyệt, máy thật, build web/YouTube, thử tắt tính năng và khôi phục. Báo cáo kết quả quan sát trước quyết định phát hành |

**Tổng dự kiến 28–43 ngày công.** Mốc quyết định đầu sau P2, khoảng 7–11 ngày công. Mốc quyết định chính sau P3, khoảng 11–17 ngày công. P2 kiểm tra việc nhận thưởng. P3 kiểm tra người chơi có chủ động đổi đồ khi gặp khó. Nếu P3 thất bại, ưu tiên sửa nguyên nhân thua, tác dụng Charm và cách thể hiện lợi ích trước khi mở rộng sản xuất. Nếu cần giảm phạm vi, hoãn hiệu ứng trang trí và preset. Giữ save tương thích, phản hồi kích hoạt, thử thách có nhiều lời giải và fallback.

## 10. Danh sách nghiệm thu

### Luật và mô phỏng

- [ ] Đối chiếu 25 màn boss với 25 ID, đủ 12 cặp, không trùng món trong bộ. Kiểm tra 2.300 bộ ba ở tầng tính hiệu ứng thuần cộng các bộ 0–2 món, hoán vị slot, trần chỉ số, trạng thái tắt và dữ liệu lỗi. Không cần mô phỏng toàn ván cho mọi tổ hợp.
- [ ] Không gợi ý món từ tương lai. Mỗi bộ A/B từ vùng 7 cho thử thách và từ vùng 12 cho boss hợp lệ, có lợi trước khi hết màn. Kiểm thử ví dụ hụt ở chuỗi 4, sai cá, hụt trống, mắc lốp, nhặt khiên rồi dính bom, dụng cụ/Charm cùng kích hoạt. C07/C12 không tạo vòng tự thưởng. So ngắm với móc thực ở mép, đổi hướng và resize.
- [ ] Chạy lại tuyến chuẩn trên 20 seed mỗi màn với hai bố cục xen kẽ, thắng từng seed và đạt 3 sao ít nhất một seed mỗi màn. Giữ test trễ 60 seed mỗi màn, quan sát 80 ms, trễ quăng 120 ms, đổi giữ 160 ms, tối thiểu 30/60 thắng **từng màn**. Chạy cả cấu hình cũ và cấu hình mới không đeo Charm. Không bỏ test khi có bộ đề xuất mạnh hơn.
- [ ] Chạy riêng bộ đúng tiến độ, hướng A/B và Star Hunt. Kiểm tra 30 không thừa ghim, 34 không nhân cứu, 35 không tính hai cá một đợt, 58–59 đúng làn và sứa, 67 giữ chuỗi đầu, 71 đúng bờ, 74 đúng cặp, 78–79 đúng thứ tự, 82 đúng cửa, 86–87 đúng dòng, 98 đúng pha lên/xuống.
- [ ] Kiểm tra nhả, giữ, hiển thị thanh lực tại ngưỡng ±10 ms, nóng tối đa, hụt móc lại, hết hạn và bước frame dài. Giữ 7 boss móc lại ở 20, 48, 56, 68, 76, 92, 100. Thử C10 khi qua 5 giây, bom trừ hết thời gian, pause, đổi tab. Thử giới hạn thưởng khi Perfect trùng lần cuối.
- [ ] Không tác động chế độ Arcade với cùng seed và input trên cả ba cần. Không đổi khóa lưu, album, ảnh, kỷ lục, phần thưởng Festival, Daily và thông báo về quảng trường. Hồ sơ 0, 4, 16, 24, 64, 68, 96, 100 màn, đủ 300 sao, thiếu ô, lỗi ID, ghi chậm, lỗi adapter, mở lại và rollback.

### UI, tài nguyên và phát hành

- [ ] Dùng tab thử riêng của Codex iab rồi đóng sau kiểm tra. Thử cả hai cỡ điện thoại, bàn phím, dọc/ngang, chạm nhanh hai lần, mở bảng rồi trở lại, ở nền rồi quay lại, bàn tay che vùng dưới, giảm chuyển động và phóng to chữ. Xác nhận không mất cú thả đầu, thời gian hay focus.
- [ ] Đo trên cùng thiết bị trước/sau ít nhất 120 frame mỗi cảnh, lặp 3 lần ở lúc nhắm, đủ ba Charm, thưởng boss, đổi vùng. Ghi p50, p95, max, thời gian tải và bộ nhớ sau nhiều lần Retry. Điều tra nếu p95 tăng quá 10% so với gốc, kiểm tra log WebGL và mạng. Báo riêng phần đã xác minh ở Safari iOS và Android thật.
- [ ] Thử GLB thành công, trễ, lỗi, thiếu WebGL, tải lại và đổi cảnh khi đang tải. Kiểm tra đủ 25 vật phẩm và 6 cần nâng cấp bằng model chính lẫn fallback. Mọi mục trong game dùng tiếng Anh.
- [ ] Sau thay đổi cuối chạy các lệnh dưới đây và ghi kết quả thực. Cập nhật hai tài liệu Sunset Catch, thông số cuối, nguồn asset, kết quả mô phỏng, ghi chú chơi thử, giới hạn còn lại và hướng dẫn quay lui. Chỉ phát hành khi được cho phép.

```sh
python3 scripts/export-forma-models.py src/assets
node scripts/verify-forma-models.mjs
npm test
npm run build
npm run build:fishing
npm run build:youtube
git diff --check
```

**Quyết định khi nghiệm thu.** Dừng phát hành nếu mất hồ sơ, có màn bị khóa bởi một món chưa thể nhận, dự đoán và va chạm không khớp, có thể bỏ qua cơ chế bắt buộc, Arcade sai khác hoặc thiếu model/fallback. Nếu người chơi không thấy lý do đổi bộ, giữ nhánh thử ở P3 để chỉnh lại thiết kế. Chỉ kết luận về tác động tới lượt chơi tiếp, săn sao hay quay lại khi đã quan sát được dữ liệu thực.
