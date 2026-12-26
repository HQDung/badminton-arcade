# Cửa Bên Kia: thiết kế

Trạng thái: hướng thiết kế đã duyệt ngày 26/12/2026 trên bản mẫu; tài liệu này chờ duyệt.
Bản mẫu: `docs/superpowers/specs/2026-12-26-zombie-door-prototype.html`. Hình ảnh và bố cục màn hình theo bản mẫu; nếu chữ và số ở hai nơi khác nhau, tài liệu này đúng hơn.

Ký hiệu: **[Chủ]** là điều chủ dự án đã nói. **[Đề xuất]** là điều tôi tự chọn, có thể sửa. Phần không có ký hiệu nằm trong bản mẫu đã duyệt.

## 1. Ý định

Một cánh cửa cạnh cầu dẫn sang bản sao tối của thành phố, đầy zombie. Người chơi giữ cửa bằng ná bắn quả và cây trồng làm rào, rồi rời cửa đi đánh zombie cùng thú và ma đã làm thân ở thế giới thật **[Chủ]**.

Lý do: nối các nơi trong game lại với nhau. Việc làm ở công viên, safari và nghĩa trang giúp được ở thế giới bên kia, và ngược lại cho người chơi lý do quay về các nơi đó.

## 2. Mục tiêu và giới hạn

**Mục tiêu**
- Chơi được bằng một tay, màn dọc 390 × 844, mỗi level khoảng 3 đến 5 phút **[Đề xuất]**.
- Mỗi cây, thú, ma có một skill riêng, không trùng **[Chủ]**.
- Luôn biết mình đã có ai, còn thiếu ai, và tìm ở đâu **[Chủ]**.

**Không làm**
- Không chơi online, không mua skill bằng Xu, không ép chơi mỗi ngày.
- Không thay cách chơi, HUD hay điều khiển đang có ở công viên, safari và nghĩa trang.

**Làm sai nếu**
- Thú bị đánh, bị nhốt hoặc bị đau.
- Ma cần nghi thức để gọi. Ma tự tới khi người chơi đi gần.
- Màn hình nhiều chữ hoặc hộp có viền.
- Zombie máu me, hoặc hình giống Doraemon, Angry Birds hay Plants vs. Zombies.
- Có lúc người chơi kẹt vì thiếu đúng một cây hay một bạn.

## 3. Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Ná và cây chung một luật, chạy trong cảnh 3D riêng (chọn)** | Một thứ để học; thành phố không nặng thêm; giống cách sân cầu đang mở | Có một lần chuyển cảnh qua cửa |
| B. Hai game tách nhau: một màn bắn ná, một màn trồng cây | Dễ làm từng phần | Người chơi học hai game, hai phần không giúp nhau |
| C. Zombie chạy ngay trong thành phố đang có | Không chuyển cảnh | Nặng máy, phá sự yên bình của thành phố, đụng nhiều phần khác |

Cách A đã có trong bản mẫu được duyệt. Việc đặt nó ở một cảnh riêng là **[Đề xuất]**.

## 4. Vòng chơi

1. Bước qua cửa, chọn level, chọn đội.
2. Giữ cửa qua các đợt zombie.
3. Giữa hai đợt, rời cửa đi phá ổ cùng các bạn.
4. Về thành phố, làm thân thêm cây, thú, ma, rồi quay lại level khó hơn.

Đội gồm tối đa 4 cây và 3 bạn. Chưa đủ thì vẫn vào được với số đang có **[Đề xuất]**.

Tên game: **Cửa Bên Kia**. Tên mới không dùng chữ "Bình Minh".

## 5. Cánh cửa

- Đứng ở đầu cầu phía thành phố, trên bến `cityLanding`, phía nam lối đi `festivalZ`. Điểm thử đầu tiên là `(-38.2, 27.0)` **[Đề xuất]**. Cửa không được chắn lối cầu (`z 28.9..31.5`), đèn đường, trụ nước hay trạm xe. Phải xem tận nơi trong game rồi mới chốt.
- Vòm màu san hô. Đèn trên vòm sáng khi có zombie đang tới.
- Mỗi cây đã theo bạn có một chậu nhỏ quanh cửa; hết chỗ thì hiện sáu cây dùng gần nhất **[Đề xuất]**.
- Có một giá sách nhỏ cạnh cửa để mở Sổ bạn.
- Cửa tham gia hiệu ứng nhìn xuyên (`adoptThings`) và không đẩy camera.

**Lần đầu qua cửa [Đề xuất].** Người chơi chưa có cây nào, nên level 1 cho mượn một cây dưa hấu và đủ quả để bắn. Xong level 1, cửa chỉ đường ra công viên. Từ lúc đó tim mới hiện ở công viên, safari và nghĩa trang. Trước đó ba nơi này y như bây giờ.

## 6. Giữ cửa

- Ba làn, nhìn từ sau lưng người chơi. Cửa có 3 đèn; mỗi zombie lọt qua làm tắt 1 đèn. Tắt cả ba là thua.
- **Bắn:** kéo quả ở ná về sau rồi thả. Có vệt chấm báo đường bay.
- **Đặt bạn:** chọn một bạn, kéo tới chỗ muốn đặt rồi thả. Đặt ở đâu trên bãi cũng được, không theo hàng hay ô đất (chủ dự án chốt 2026-12-26), vì thú và ma cũng đặt như cây. Mỗi bạn cách nhau ít nhất 1,2 m, tối đa 12 bạn **[Đề xuất]**. Chỉ cây mới có ụ đất dưới gốc.
- **Zombie** đi theo làn; thấy bạn đứng chắn gần làn thì rẽ tới đó. Đứng giữa hai làn thì chắn được cả hai.
- **Cây công viên** trồng xuống thì chắn làn và cho quả vào ná, trừ Sen. **Cây safari** chắn và làm phép. **Dừa** làm được cả hai. **Sen** sinh ánh sáng.
- **Ánh sáng** là thứ dùng để trồng. Một giọt nhặt được bằng 25 sáng **[Đề xuất]**. Cửa tự nhả một giọt mỗi 8 giây, Sen nhả thêm mỗi 10 giây **[Đề xuất]**, nên không có Sen vẫn chơi được.
- Giá trồng: chuối 25, dưa hấu 50, ớt 75, sầu riêng 75. Các cây khác từ 25 đến 100, đặt khi cân bằng **[Đề xuất]**.
- **Sao:** còn 3 đèn được 3 sao, còn 2 đèn được 2 sao, còn 1 đèn được 1 sao.
- **Thưởng [Đề xuất]:** lần đầu thắng được 10, 15 hoặc 20 Xu theo số sao. Chơi lại được 5 Xu. Bản mẫu hiện 15 Xu ở 2 sao. Không có hạt giống trong phần thưởng.

**Khi thua [Chủ, 2026-12-26]:** không mất Xu, bạn bè hay tim.
- Có một đoạn cảnh tự chạy, người chơi chỉ ngồi xem: zombie tràn qua cửa vào thành phố, cắn cả người lẫn thú vật và biến họ thành zombie. Có nút bỏ qua **[Đề xuất]**.
- Chỉ vài khu trên bản đồ bị chiếm; không bao giờ là cả bản đồ.
- Mỗi lần tràn vào đều bốc ngẫu nhiên: khu nào, ai bị cắn (người hay thú) và bao nhiêu con. Không cố định danh sách hay số lượng. Bốc xong thì lưu lại, mở lại game vẫn đúng những người đó **[Đề xuất]**.
- Game chỉ cho người chơi cách hóa giải: lại gần và ném quả vào người hoặc thú bị cắn, họ trở lại như cũ.
- Hóa giải chỉ để thành phố bình thường lại. Nó không tính là qua level, không cho sao hay Xu.
- Không hóa giải thì dân khu đó vẫn mang dạng zombie, kể cả khi mở lại game, cho đến khi thắng level đã thua.
- Zombie trong thành phố không đánh người chơi, không cản đường, và không làm mất nút nói chuyện hay cửa hàng của khu đó **[Đề xuất]**.

## 7. Ra ngoài phá ổ

- Mở giữa hai đợt. Đi bằng cần điều khiển như trong thành phố; tối đa 3 bạn đi cùng.
- **Dầu đèn** là thời gian ở ngoài: 60 giây **[Đề xuất]**. Hết dầu thì tự về cửa, không bị phạt.
- Trong lúc đó cây vẫn giữ cửa. Đợt kế tiếp chỉ tới khi bạn về hoặc hết dầu **[Đề xuất]**.
- Chạm hình một bạn để dùng skill. Mỗi skill hồi trong 12 giây **[Đề xuất]**. Skill có tác dụng lên cửa, như ngưng giờ hay chữa cây, có hiệu lực ngay ở cửa.
- **Sức của người chơi [Đề xuất]:** chịu được 3 đòn, hiện bằng ba chấm sáng quanh đèn. Hết sức thì về cửa. Không dùng hình trái tim, vì tim chỉ để đo độ thân.
- **Bạn mệt [Đề xuất]:** một bạn trúng 3 đòn thì về nhà nghỉ. Thú về safari, ma về nghĩa trang. Chơi xong một trò bất kỳ trong thành phố là tất cả khoẻ lại. Bạn mệt không mất tim.
- **Phá ổ:** cần một bạn đi cùng. Bạn nào cũng phá được bằng skill hoặc đòn thường; đúng bạn thì nhanh hơn. Nhờ vậy không ai bị kẹt **[Đề xuất]**.

Zombie là người bị cỏ dại mọc trên đầu. Trúng đòn thì cỏ rụng và tan thành lá.

## 8. Các level

Mỗi vùng là bản sao của một nơi có thật. Phá ổ cuối vùng thì vùng đó sáng đèn lại.

| Level | Vùng | Zombie mới | Học được gì |
|---|---|---|---|
| 1–4 | Quảng trường | Thường, và một loại mới ở level 3 | Bắn, trồng cây, phá ổ đầu tiên ở level 4 |
| 5–8 | Phố phở | Nón lá, đội xô | Nón đỡ quả rơi từ trên; xô phải lấy đi hoặc đốt |
| 9–12 | Công viên | Chạy nhanh | Có làn nước, trồng trên Sen |
| 13–16 | Nghĩa trang | Ẩn trong tối | Chỉ thấy zombie trong vùng đèn |
| 17–20 | Safari khô | Con to, ổ biết đi, trùm | Phối hợp cây, thú và ma |

**Không để ai bị kẹt [Đề xuất]:**
- Xô rơi sau nhiều đòn thường, không bắt buộc có Khỉ hay Ớt.
- Level có nước mà đội chưa có Sen thì bản đồ chỉ đường ra ao sen trước khi vào.
- Khi phá ổ ở làn nước, luôn có một lối cầu đi vòng, dài hơn. Bạn đưa qua nước được thì đi thẳng.
- Không có level nào đòi ma hoặc thú hiếm.

## 9. Thu phục

**Luật chung [Chủ]:** 1 tim là mang đi dùng được. Tim 2 và 3 chỉ làm skill mạnh hơn, không đổi sang skill khác. Tim đã có không bao giờ mất.

**Cách đếm [Đề xuất]:**
- *Một trò* là một lượt chơi có kết thúc trong thành phố: đánh cầu, đua xe, câu cá, thả diều hoặc trò ở quầy chơi. Bỏ giữa chừng thì không tính.
- *Một chuyến* safari là từ lúc vào cổng tới lúc ra cổng.

### 9.1 Cây trong công viên [Chủ: cây thu phục nằm ở công viên]

Dùng đúng bãi thả diều `cityKitePark` (25,2 × 29,2 m). Giữ nguyên Bin, Ông Tư, bốn cây xanh và chỗ thả diều. Thêm cổng lá ở lối vào phía đông, vòng đường đá, vòi bơm có bình tưới, ghế, ao sen và năm luống cây.

| Cây | Tâm luống `(x, z)` | Điều nó thích (tim 3) |
|---|---|---|
| Dưa hấu | `(-151.0, 1.4)` | Xoay mình cho nó sưởi nắng đều hai bên. |
| Ớt | `(-145.8, 14.4)` | Nhờ Bin thả diều thấp xuống quạt mát. |
| Sầu riêng | `(-166.6, 16.8)` | Đứng cạnh nó 5 giây, dù nặng mùi. |
| Chuối | `(-160.6, 23.1)` | Chống cọc đỡ buồng chuối nặng. |
| Chôm chôm | `(-152.6, 23.1)` | Vuốt cho bộ lông hết rối. |
| Sen | `(-159.6, 0.6)` | Vớt lá rụng quanh gốc. |

Vòi bơm đặt ở `(-154.8, 4.1)`. Các vị trí suy ra từ `cityKitePark`, không ghi cứng. Luống, ao và vòi có vật cản; đường đi tới Bin và Ông Tư phải còn thông. Cập nhật bản đồ thành phố và ra-đa góc màn hình (`src/cityGround.ts`).

1. **1 tim:** lại gần, cây mở mắt; chạm để rung, hạt rơi.
2. **2 tim:** lấy nước ở vòi bơm rồi tưới.
3. **3 tim:** chơi xong một trò bất kỳ, quay lại làm điều cây thích. Hình trên đầu cây cho biết đó là gì.

Cây ở yên trong công viên; người chơi mang hạt đi. Đây không phải vườn rau cũ (`vuon-rau`) và không đưa vườn đó trở lại.

### 9.2 Cây cỏ trong safari [Chủ]

Có 18 loại ở 9 vùng (bảng ở mục 11). Mỗi loại có **một cây mẹ** to nhất, có mặt, đứng gần giữa vùng và cách đường xe từ 8 đến 25 m **[Đề xuất]**. 17 loại đang mọc sẵn trên đảo; riêng Dừa cần xem có dùng lại được cây `cau` ở bãi biển hay phải dựng mới.

Chỉ làm được khi đã xuống xe.
1. **1 tim:** nhặt hạt ở gốc cây mẹ.
2. **2 tim:** ném đồ ăn gần gốc để gọi một con thú tới giúp. Thú hiền nào ở vùng đó cũng giúp được **[Đề xuất]**. Nếu bạn đã thân với một con thú của vùng, nó tự tới, không cần đồ ăn **[Đề xuất]**.
3. **3 tim:** chuyến sau quay lại nhặt hạt vàng.

### 9.3 Thú hiền: chỉ khi xuống xe [Chủ]

1. **1 tim:** ném đồ ăn, nó tới ăn.
2. **2 tim:** đứng yên để nó lại gần, rồi vuốt.
3. **3 tim:** xem trò riêng của nó.

Ngồi trên xe thì không hiện tim; ngắm và cho ăn vẫn như bây giờ. Món ăn theo luật đang có: thú dữ chỉ ăn cá; cánh cụt và hồng hạc ăn cả cá lẫn quả; các con khác ăn quả. Thú hiếm mỗi chuyến được tối đa một tim.

### 9.4 Thú dữ: cũng phải xuống xe [Chủ]

Chín con: sư tử, tê giác, cá sấu, hổ, hổ trắng, gấu trắng, gấu nâu, rồng Komodo, báo tuyết.
1. **1 tim:** nó đuổi tới thì ném cá, nó dừng lại ăn.
2. **2 tim:** nó lăn ngửa khoảng 4 giây; lại gần gãi bụng.
3. **3 tim:** nó đi vòng quanh; đi chậm cùng nó, đừng chạy.

Hụt thì nó hất người chơi lên trời rồi bỏ đi, không đau, tim đã có vẫn giữ. Ngựa vằn bơm hơi giúp có thêm thời gian. Hổ trắng, báo tuyết và rồng Komodo là thú hiếm, mỗi lần gặp được một tim.

Nhịp safari không đổi: mỗi lúc một cuộc săn, và yên 25 giây sau khi vào cổng. Hiện thú dữ không vuốt được (`petTarget` bỏ qua chúng), nên gãi bụng là phần làm mới, chỉ mở trong lúc nó lăn ngửa.

### 9.5 Ma

1. **1 tim:** ma tự tới và trêu; ở lại xem hết trò.
2. **2 tim:** ở lại xem trò thứ hai.
3. **3 tim:** xem hết trò thứ ba, nó cúi chào.

Khớp với luật đang có: mỗi con diễn 3 trò (`spiritTricks`) rồi đi. Chạy xa thì nó tan như thường. Ma hiền có thể cho đủ 3 tim trong một lần gặp; ma hay giật mình cho mỗi lần gặp một tim.

## 10. Sổ bạn [Chủ: một nơi xem lại đã và chưa thu phục]

- Mở từ menu, từ màn chọn đội, hoặc giá sách cạnh cửa. Trước lần đầu qua cửa thì chưa hiện.
- Trên cùng là tổng số và thanh tiến độ. Bộ lọc: Tất cả, Đã có, Còn thiếu. Dưới cùng là ba thẻ Cây, Thú, Ma, mỗi thẻ đếm riêng.
- **Đã có:** đủ màu, tim, skill ở ba mức và cách lên tim tiếp theo.
- **Chưa có:** bóng đen, tên là "? ? ?", kèm nơi tìm. Tên và skill được giấu.
- **Chỉ đường:** đóng sổ và dẫn tới nơi đó bằng cách dẫn đường đang có của bản đồ. Với safari, dẫn tới cổng đảo rồi đánh dấu vùng cần tới **[Đề xuất]**.
- Sổ ma và album safari cũ giữ nguyên, vì chúng ghi ai đã *gặp*. Người đã gặp từ trước không được tặng tim **[Đề xuất]**.

## 11. 77 skill

Ba cột cuối là sức ở 1, 2 và 3 tim. Mọi con số là **[Đề xuất]**, sẽ chỉnh khi chơi thử.

### Cây (24)

| Cây | Nơi | Skill | Tác dụng | 1 tim | 2 tim | 3 tim |
|---|---|---|---|---|---|---|
| Dưa hấu | Công viên | **Vỡ ba** | Vỡ thành ba miếng, văng sang cả ba làn. | 3 miếng | 5 miếng | 7 miếng |
| Ớt | Công viên | **Vệt lửa** | Cháy dọc một làn trong 3 giây. | 3 giây | 4 giây | 5 giây |
| Sầu riêng | Công viên | **Mùi choáng** | Zombie quanh đó đứng bịt mũi. | ngay quanh đó | rộng gấp đôi | thêm cả làn |
| Chuối | Công viên | **Bay vòng** | Trúng lúc bay đi, trúng thêm lúc bay về. | trúng 1 con mỗi lượt | 2 con | 3 con |
| Chôm chôm | Công viên | **Dính chùm** | Dính ba con lại, đánh một con đau cả ba. | dính 3 con | 4 con | 5 con |
| Sen | Công viên | **Nhả sáng** | Sinh giọt sáng để trồng cây khác. | 1 giọt | 2 giọt | 3 giọt |
| Cây keo | Đồng cỏ | **Tán dù** | Che các bạn đứng quanh nó, đồ zombie ném không tới. | che 2 bạn | 4 bạn | 6 bạn |
| Cỏ savan | Đồng cỏ | **Che mắt** | Zombie không thấy cây đứng sau nó. | che 1 cây | 2 cây | cả làn |
| Baobab | Đồng cỏ | **Bụng nước** | Giữ ánh sáng, đầy thì trào ra gấp đôi. | giữ 50 sáng | 100 sáng | 150 sáng |
| Hoa đồng | Đồng hoa | **Gọi ong** | Bầy ong bám theo một zombie. | ong bám 3 giây | 5 giây | 7 giây |
| Oải hương | Đồng hoa | **Thơm dịu** | Zombie đi ngang mà quên phá cây. | 2 con đi qua | 4 con | 6 con |
| Anh đào | Đồng hoa | **Gió hoa** | Cây bên cạnh ra quả nhanh hơn. | 1 cây bên cạnh | 2 cây | 4 cây |
| Xương rồng | Sa mạc | **Gai đâm** | Con nào chạm vào thì tự đau. | đau nhẹ | đau vừa | đau mạnh |
| Cỏ lăn | Sa mạc | **Cuốn ngang** | Lăn từ làn này sang làn kia. | qua 2 làn | qua 3 làn | đi rồi về |
| Cây sậy | Đầm lầy | **Tiếng sáo** | Gọi zombie làn bên sang làn của nó. | gọi 1 con | 2 con | 3 con |
| Cây đước | Đầm lầy | **Rễ khoá** | Giữ chân con đầu tiên chạm vào. | giữ 4 giây | 6 giây | 8 giây |
| Cổ thụ | Rừng rậm | **Thân chắn** | Rào cao nhất, chặn được cả con to. | đỡ 10 đòn | 15 đòn | 20 đòn |
| Dương xỉ | Rừng rậm | **Cuộn lá** | Gói một con, ném về cuối làn. | 1 con thường | cả con đội xô | cả con to |
| Tre | Rừng rậm | **Mọc lại** | Rào gãy tự mọc lại một lần. | mọc lại 1 lần | 2 lần | 3 lần |
| Cây rêu | Rừng rậm | **Thả dây** | Nhấc bổng một con, treo trên cành. | treo 1 con | 2 con | 3 con |
| Nấm đêm | Rừng đêm | **Đèn nấm** | Chiếu sáng làn tối, lộ zombie đang ẩn. | sáng 1 làn | 2 làn | 3 làn |
| Thông tuyết | Núi tuyết | **Mưa kim** | Bắn lá kim xuyên qua mấy con liền. | xuyên 2 con | 3 con | 4 con |
| Dừa | Bãi biển | **Lăn thẳng** | Quả lăn hết làn, hất ngã từng con. | ngã 3 con | 5 con | cả làn |
| Cây than | Núi lửa | **Nổ than** | Bị phá thì nổ, hất văng mọi con quanh đó. | nổ nhỏ | nổ vừa | nổ lớn |

Với Baobab, số ghi là sáng giữ được, không phải số giọt. Với Sen và Heo vòi, số ghi là số giọt, mỗi giọt 25 sáng.

### Thú (35)

| Thú | Nơi | Skill | Tác dụng | 1 tim | 2 tim | 3 tim |
|---|---|---|---|---|---|---|
| Voi | Đồng cỏ | **Vòi rồng** | Phun nước đẩy lùi một hàng zombie. | lùi 1 hàng | 2 hàng | 3 hàng |
| Hươu cao cổ | Đồng cỏ | **Ngó xa** | Chỉ chỗ mọi ổ đang giấu. | lộ 1 ổ | 2 ổ | mọi ổ |
| Ngựa vằn | Đồng cỏ | **Hoa mắt** | Zombie nhìn vằn rồi đi ngược đường. | 2 con | 4 con | 6 con |
| Đà điểu | Đồng cỏ | **Cõng chạy** | Bạn cưỡi, chạy nhanh gấp đôi. | 5 giây | 7 giây | 9 giây |
| Sư tử | Đồng cỏ, dữ | **Gầm** | Zombie gần đó bỏ chạy. | gần | xa hơn | cả màn hình |
| Tê giác | Đồng cỏ, dữ | **Húc xuyên** | Phá thủng tường và vỏ ổ. | tường mỏng | tường dày | vỏ ổ trùm |
| Hà mã | Đầm lầy | **Nuốt rồi nhổ** | Ngậm một con, bắn nó vào đám khác. | 1 con | 2 con | 3 con |
| Hồng hạc | Bãi biển | **Nhảy mẫu** | Zombie nhảy theo tại chỗ. | 3 giây | 4 giây | 5 giây |
| Cá sấu | Đầm lầy, dữ | **Kéo chân** | Lôi một con xuống nước, mất hút. | con thường | cả con đội xô | cả con to |
| Khỉ | Rừng rậm | **Trộm mũ** | Lấy nón, xô và giáp của zombie. | 1 món | 2 món | 3 món |
| Hổ | Rừng rậm, dữ | **Vồ xa** | Nhảy từ mái nhà vào con xa nhất. | con thường | cả con đội xô | cả con to |
| Heo vòi | Rừng rậm | **Đánh hơi** | Tìm giọt sáng chôn dưới đất. | 1 giọt | 2 giọt | 3 giọt |
| Gấu trúc | Rừng rậm | **Ngồi lì** | Bịt một lối, không con nào qua. | 5 giây | 8 giây | 11 giây |
| Nai | Đồng hoa | **Nhảy rào** | Đưa bạn qua tường và hố. | 1 lần | 2 lần | 3 lần |
| Cánh cụt | Núi tuyết | **Đường trượt** | Rải băng, zombie trượt ngã. | vệt ngắn | vệt dài | cả làn |
| Gấu trắng | Núi tuyết, dữ | **Cầu tuyết** | Đóng băng một con to. | 3 giây | 5 giây | 7 giây |
| Dê núi | Núi tuyết | **Hất lên mái** | Húc một con mắc kẹt trên mái. | 1 con | 2 con | 3 con |
| Gấu nâu | Núi tuyết, dữ | **Ôm chặt** | Giữ trùm đứng yên 5 giây. | 5 giây | 7 giây | 9 giây |
| Lạc đà | Sa mạc | **Nhổ** | Dính mắt, zombie đánh hụt. | 1 con | 3 con | 5 con |
| Cầy meerkat | Sa mạc | **Đứng gác** | Báo trước đợt sau tới từ làn nào. | báo 1 đợt | 2 đợt | 3 đợt |
| Trâu | Đầm lầy | **Cày đất** | Trồng trên đất nó cày thì tốn ít ánh sáng hơn. **[Đề xuất, đổi vì không còn ô đất]** | bớt 10 | bớt 20 | bớt 30 |
| Cừu | Đồng hoa | **Đếm cừu** | Cả nhóm lăn ra ngủ. | 3 giây | 5 giây | 7 giây |
| Sao la | Rừng rậm | **Dấu chân lành** | Hồi sức cho bạn. | nửa nấc sức | 1 nấc | 2 nấc |
| Voọc | Rừng rậm | **Tặng quả** | Ném cho bạn một quả bất kỳ. | 1 quả | 2 quả | 3 quả |
| Tê tê | Rừng đêm | **Cuộn khiên** | Đỡ thay bạn một đòn. | 1 đòn | 2 đòn | 3 đòn |
| Gấu trúc đỏ | Rừng rậm | **Giơ tay** | Zombie giơ tay theo, rơi đồ đang cầm. | 2 con | 4 con | 6 con |
| Hổ trắng | Núi tuyết, dữ | **Ba nhịp** | Vồ liền ba con đứng gần nhau. | 3 con | 4 con | 5 con |
| Công | Đồng hoa | **Xoè đuôi** | Zombie đứng ngắm, quên mất cửa. | 3 giây | 5 giây | 7 giây |
| Chuột túi | Sa mạc | **Đấm liên hoàn** | Đấm một con tới khi nó ngã. | 3 đấm | 5 đấm | 7 đấm |
| Rùa biển | Bãi biển | **Đào hố** | Zombie đi qua là sụp hố. | 1 hố | 2 hố | 3 hố |
| Hải cẩu | Bãi biển | **Vỗ tay** | Bạn đồng hành hồi skill nhanh gấp đôi. | 5 giây | 7 giây | 9 giây |
| Rồng Komodo | Núi lửa, dữ | **Quật đuôi** | Quét ngã một vòng quanh mình. | vòng nhỏ | vòng vừa | vòng lớn |
| Rùa khổng lồ | Núi lửa | **Vườn trên mai** | Chở một cây đi theo, cây vẫn bắn. | chở 1 cây | 2 cây | 3 cây |
| Okapi | Rừng đêm | **Lẩn bóng** | Cả đội tàng hình 4 giây. | 4 giây | 6 giây | 8 giây |
| Báo tuyết | Núi tuyết, dữ | **Rình** | Hạ một con mà không đánh thức con khác. | 1 con | 2 con | 3 con |

Sao la hồi **sức** (số đòn chịu được), không phải tim thân thiết. Bản mẫu còn ghi "hồi tim".

### Ma (18)

| Ma | Nơi | Skill | Tác dụng | 1 tim | 2 tim | 3 tim |
|---|---|---|---|---|---|---|
| Phồng | Nghĩa trang | **Cao vọt** | Zombie ngước nhìn, đòn kế tiếp đau gấp đôi. | 1 con | 2 con | 3 con |
| Dính | Nghĩa trang | **Cầm lái** | Ngồi lên đầu một zombie, lái nó đi. | 4 giây | 6 giây | 8 giây |
| Nhái | Nghĩa trang | **Bắn lại** | Bắn thêm một quả y hệt quả vừa bắn. | thêm 1 quả | 2 quả | 3 quả |
| Lưỡi | Nghĩa trang | **Với xa** | Liếm đồ rơi ở xa về cho bạn. | gần | xa hơn | cả màn hình |
| Chũi | Nghĩa trang | **Đường hầm** | Đưa cả đội về cửa ngay. | 1 lần mỗi chuyến | 2 lần | 3 lần |
| Đèn | Nghĩa trang | **Thêm dầu** | Đèn sáng lâu hơn, đi săn được lâu hơn. | thêm 10 giây | 20 giây | 30 giây |
| Ông Lái Đò | Nghĩa trang | **Sang sông** | Chở cả đội qua nước. | 1 lần | 2 lần | 3 lần |
| Người Gác Chuông | Nghĩa trang | **Ngưng giờ** | Đợt sau tới chậm 10 giây. | 10 giây | 15 giây | 20 giây |
| Người Giấy | Nghĩa trang | **Thế thân** | Zombie đuổi theo hình giấy. | 1 hình | 2 hình | 3 hình |
| Nón Cao | Nghĩa trang | **Tắt đèn** | Zombie mò mẫm, lạc sang làn khác. | 1 làn | 2 làn | 3 làn |
| Người Dưới Giếng | Nghĩa trang | **Ngập làn** | Nước dâng, cả làn đi chậm nửa. | 3 giây | 5 giây | 7 giây |
| Đom Đóm Người | Nghĩa trang | **Dẫn đường** | Quả tự bay tới con có đốm sáng. | 1 con | 2 con | 3 con |
| Áo Trắng | Nghĩa trang | **Xuyên tường** | Đánh thẳng vào trong ổ. | trúng 1 đòn | 2 đòn | 3 đòn |
| Bóng Mình | Nghĩa trang | **Đổi chỗ** | Bạn nhảy về chỗ để lại bóng. | gần | xa hơn | bất kỳ đâu |
| Em Trốn Tìm | Nghĩa trang | **Năm, mười** | Zombie nhắm mắt đếm, đứng im. | 5 giây | 7 giây | 10 giây |
| Bà Hàng Nhang | Nghĩa trang | **Khói lành** | Chữa mọi cây đang héo. | 1 cây | 3 cây | mọi cây |
| Thầy Đồ | Nghĩa trang | **Nét tường** | Bạn vẽ một nét, nét thành tường. | nét ngắn | nét vừa | nét dài |
| Đám Rước Đèn | Nghĩa trang | **Gọi hội** | Gọi lại một bạn đang nghỉ. | 1 bạn | 2 bạn | 3 bạn |

## 12. Phần kỹ thuật

- **Luật thuần, không Babylon hay DOM:** danh mục bạn và skill, tim, trận giữ cửa, chuyến phá ổ, level. Dùng thời gian và hạt ngẫu nhiên truyền vào để test chạy lặp lại được.
- **Cảnh 3D riêng**, chỉ tải khi bước qua cửa. Code chạy mỗi khung hình nằm trong `*.hot.ts`, không cấp phát.
- **Lưu máy:** `badminton-arcade.friends` (mã bạn, số tim, ai đang nghỉ) và `badminton-arcade.door` (level, sao). Dữ liệu hỏng thì bỏ phần hỏng, giữ phần còn đọc được. Mã có tiền tố `plant:`, `animal:`, `ghost:` để không trùng nhau. Xu dùng ví đang có.
- **Chữ:** nằm trong `src/i18n.ts` (tiếng Anh, mặc định) và `src/i18n.vi.ts`. Tên và skill tiếng Việt lấy từ mục 11; bản tiếng Anh do người làm soạn, chủ dự án xem lại.
- **Hình:** theo `docs/LOOK.md`. Zombie là người nên là khối liền vuông cạnh tròn; cây, quả, ná, cửa và ổ là hình thật, mịn. Mỗi sinh vật và vật phẩm mới có nguồn Forma, bản mịn trong `soft/` và hình dự phòng.
- **Giao diện:** không khung viền; popup nền mận toàn màn hình; một nút san hô.
- **Tiếp cận:** tôn trọng giảm chuyển động và tắt tiếng; nút chạm từ 44 px.

## 13. Kiểm tra

- Test: đủ 77 mục, tên skill không trùng, mỗi mục có đủ ba mức sức và nơi tìm.
- Test: tim chỉ tăng, tối đa 3; không lên tim khi ngồi trên xe; không lên tim trước lần đầu qua cửa.
- Test: từng level thắng được với chỉ các cây công viên và một thú thường. Đây là cách bảo đảm không ai bị kẹt.
- Test: đường đi trong công viên thông, và mọi cặp địa điểm trong thành phố vẫn đi được.
- `npm test`, `npm run build`, `git diff --check`; có Forma thì thêm `node scripts/verify-forma-models.mjs`.
- Xem tận nơi trong game, ngày và đêm, 390 × 844 và 360 × 640, đặt cạnh bản mẫu. Đo thời gian khung hình p95 trước và sau khi thêm cửa và công viên.

## 14. Thứ tự làm

Phần này lớn, nên chia bốn chặng, mỗi chặng chơi được và có kế hoạch riêng **[Đề xuất]**.

1. **Cửa, công viên, Sổ bạn:** cánh cửa, level 1–3, sáu cây công viên, sổ có đủ 77 chỗ. Thú, ma và cây safari là bóng đen, chưa có nút Chỉ đường cho tới chặng của chúng.
2. **Thú, ma và ra ngoài:** thu phục thú và ma, chọn đội, phá ổ, level 4–8.
3. **Cây safari:** 18 cây mẹ, level 9–16.
4. **Kết thúc:** level 17–20, trùm, zombie lạc sang quảng trường, cân bằng toàn bộ.

## 15. Để người làm tự chọn

Tên file, cấu trúc module, đường bay của quả, nhịp từng đợt zombie, âm thanh, cách diễn từng skill và giá trồng của các cây chưa ghi. Giữ đúng các luật ở trên và hình trong bản mẫu.
