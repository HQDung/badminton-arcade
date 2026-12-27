# Ngôi nhà giữ cổng: thiết kế

Trạng thái: chủ dự án đã duyệt ngày 26/12/2026, cùng bản mẫu. Nguồn bản mẫu ở `2026-12-26-zombie-house-sample/` (thêm đuôi `.txt` để không lẫn vào mã của game). Trang đã đóng gói nặng 13 MB nên không đưa vào Git.
Tài liệu này thay mục 5, 6 và 7 của `2026-12-26-zombie-door-design.md`. Các mục khác của tài liệu đó (thu phục, Sổ bạn, vùng, khi thua) vẫn dùng, trừ chỗ ghi khác dưới đây.

**[Chủ]** là điều chủ dự án đã nói ngày 26/12/2026. **[Đề xuất]** là điều tôi tự chọn, có thể sửa.

## 1. Ý định

Thế giới bên kia phải là một nơi để *sống và đi lại*, không phải một bàn chơi nhìn từ trên xuống. Người chơi có một ngôi nhà ở đó, đặt bạn bè quanh nhà để giữ cổng, rồi tự mình ra ngoài đánh cùng **[Chủ]**.

**Làm sai nếu**
- Góc nhìn, cần điều khiển hay các nút khác với lúc đi trong thành phố.
- Người chơi phải bắn hay điều khiển từng bạn.
- Cổng trông như đồ chơi.
- Thú bị đau, hoặc zombie máu me.

## 2. Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **A. Dựng ngay trong cảnh thành phố, như đảo safari (chọn)** | Dùng lại nguyên cách đi, camera, HUD, hiệu ứng nhìn xuyên; bước qua cổng không phải chờ tải | Phải tắt hẳn bên này khi ở bên kia để máy không vẽ cả hai |
| B. Cảnh 3D riêng, như trận giữ cửa hiện tại | Nhẹ, tách biệt | Viết lại phần đi bộ và camera; dễ lệch so với thành phố |
| C. Giữ trận nhìn từ trên, chỉ đổi hình | Ít việc nhất | Trái điều chủ dự án yêu cầu |

## 3. Cổng và cầu

- Cổng cao khoảng 7 m (cửa cũ khoảng 3 m) **[Chủ: to hơn; số là Đề xuất]**: hai trụ đá cũ, vòm đá, hai cánh sắt tối màu mở sẵn, dây leo khô, hai đèn lồng. Không màu san hô, không hình tròn trịa kiểu đồ chơi **[Chủ: không quá hoạt hình trẻ con]**.
- Trong vòm thấy phố bên kia mờ trong sương. Đèn sáng khi có level chờ.
- Bước qua là đổi khung cảnh, vẫn góc nhìn sau lưng và di chuyển như hiện tại **[Chủ]**. Không có màn hình tải hay nút xác nhận **[Đề xuất]**. Đi ngược lại qua cổng thì về thành phố.
- Cổng ở cuối một cây cầu riêng, gần song song với cầu câu cá (`x = -71`) **[Chủ]**. Vị trí thử đầu tiên: rời bờ nam ở `x = -47`, từ sân sau hai tiệm, sàn cổng quanh `z = -30` **[Đề xuất]**. Phải xem tận nơi trong game rồi mới chốt. **Cập nhật 27/12/2026:** nhánh chính dời đảo nghĩa trang về đúng chỗ đó và quay cầu câu cá sang phía đông, nên cổng chuyển sang `x = -140`, chỗ cầu nghĩa trang cũ, nay là vùng nước trống.
- Cầu nhánh cũ ở `x = -32.9` gỡ bỏ. Kệ Sổ bạn và các chậu cây dời sang sàn mới.
- Cổng là một điểm đến trên bản đồ thành phố, có hình, có đường đi tới, và có trên radar **[Chủ]**. Tên hiện: "Cổng Bên Kia" / "The Other Gate" **[Đề xuất]**.

## 4. Ngôi nhà bên kia

- Nhà đứng ngay trước cổng **[Chủ: nhà bảo vệ cổng]**. Cổng nằm ở sân sau. Zombie phải qua nhà hoặc vòng qua hai bên hông mới tới được cổng.
- Nhà một tầng kiểu nhà phố ven biển: hiên trước, phòng khách, phòng trong có giường, cửa sau. Vào được bên trong; mái giữ nguyên và camera theo luật phòng có mái như mọi nhà khác trong game.
- Khi người chơi đứng trước nhà nhìn ra phố, camera nằm ngay trên nhà: cả nhà, gồm mái, tường và cửa sổ, mờ đi cùng lúc.
- Tường rào thấp bao sân, có ba lối vào: giữa, trái, phải.
- Trong nhà có **[Đề xuất]**: giường (chỗ tỉnh lại), bàn bản đồ, kệ Sổ bạn. Không có chuông: đợt bắt đầu bằng nút Bắt đầu **[Chủ]**.
- **[Chủ, 2026-12-26]** Bước xuyên qua cổng là vào thẳng level hiện tại (level cao nhất đang mở), không hỏi gì. Bản đồ level chỉ hiện khi bấm nút của nó.
- **[Chủ, 2026-12-26]** Khung cổng để rỗng, trời và biển phía sau vẫn thấy rõ; chỉ có bóng căn nhà bên kia hiện lên rất nhạt, nhoè và lay động như ảo ảnh. Không có người trong đó. Nhìn từ sau thì rỗng hẳn.
- Vùng sáng đèn quanh nhà ấm và rõ; ra xa thì tối và nhiều sương.

## 5. Vòng chơi

1. Bước qua cổng. Bên kia yên tĩnh, không có zombie nào.
2. Đi quanh nhà, đặt bạn bè ở nơi muốn. Không giới hạn thời gian.
3. Bấm nút Bắt đầu. Góc nhìn quay ra phố một nhịp, zombie bắt đầu kéo đến **[Chủ: tôi bấm bắt đầu; quay góc nhìn là Đề xuất]**.
4. Bạn bè tự đánh. Người chơi đi lại, đánh giáp lá cà, đặt thêm bạn.
5. Hết đợt thì yên tĩnh trở lại. Đợt sau chỉ tới khi bấm Bắt đầu lần nữa **[Đề xuất]**.
6. Qua hết các đợt của level thì thắng: sao, Xu và khu phố quanh đó sáng đèn dần như thiết kế cũ.

## 6. Đặt bạn bè

- Đặt được ở sân, trong nhà, ngoài hiên và sát ngoài rào **[Chủ: xung quanh và trong nhà]**. Cách nhau ít nhất 1,2 m, tối đa 12 bạn, giữ luật đã chốt trước đây.
- Bấm nút "bạn" rồi chọn hình một bạn. Bạn đó hiện mờ ngay trước mặt, có vòng tròn dưới chân cho biết đặt được hay không và tầm đánh tới đâu. Đi tới chỗ muốn đặt, bấm nút để đặt xuống **[Đề xuất]**. Nhờ vậy không cần nhìn từ trên xuống, và vẫn dùng một tay.
- Đứng cạnh một bạn đã đặt thì nút đổi thành "nhấc lên" để dời chỗ. Dời không mất gì.
- Không có màn chọn đội. Mọi bạn từ 1 tim đều dùng được, mỗi bạn đặt một lần **[Đề xuất]**.
- Mỗi level cho sẵn một lượng ánh sáng; mỗi bạn tốn 25 đến 100. Zombie tan ra thì rơi giọt sáng, nằm nửa giây rồi tự bay về người chơi dù ở đâu **[Chủ]**. Giọt ra nhiều: mỗi zombie ngã rơi một giọt, sen sinh mỗi 4, 5 rồi 6 giây ở level 1, 2, 3; càng khó càng chậm **[Chủ]**, số là đề xuất. Nhấc bạn lên được hoàn đủ.

## 7. Bạn bè tự đánh [Chủ]

- Mỗi bạn có tầm quanh mình và tự đánh zombie gần mình nhất trong tầm **[Chủ]**. Người chơi không điều khiển.
- Mỗi bạn vẫn có skill riêng, không trùng **[Chủ]**, tim 2 và 3 làm skill mạnh hơn. Skill tự nổ khi hồi xong và có zombie trong tầm.
- Đổi cách tính của 77 skill, không đổi ý nghĩa: "một làn" thành một vòng tròn quanh bạn đó, có số mét rõ ràng **[Chủ]**; "một ô" thành vòng tròn 1,5 m; "ô bên cạnh" thành các bạn trong 2,5 m. Danh sách viết lại nằm trong kế hoạch.
- Bạn trúng 3 đòn thì ngồi ngủ, không bị thương, và dậy ở đợt sau.

## 8. Người chơi

- Đi lại tự do trong nhà, ngoài sân và ra phố **[Chủ]**. Tốc độ như trong thành phố.
- Đánh giáp lá cà **[Chủ]** bằng cây vợt đang cầm **[Đề xuất]**: một nút tròn, vung nửa vòng trước mặt trong 1,6 m, đẩy lùi zombie. Zombie thường cần 3 cú.
- Trúng 3 đòn thì ngã, tỉnh lại trên giường sau 4 giây, không mất gì **[Đề xuất]**. Sức tự hồi khi đứng trong nhà.
- Ngoài phố có các ổ zombie; phá ổ thì đợt sau bớt một hướng tới. Phần này thay chuyến đi có dầu đèn, và làm ở chặng sau **[Đề xuất]**.

## 9. Thắng và thua

- Cổng có 3 đèn. Mỗi zombie chui được vào cổng làm tắt một đèn. Tắt cả ba là thua.
- Còn 3, 2, 1 đèn được 3, 2, 1 sao. Thưởng Xu như cũ.
- Khi thua: phim zombie tràn vào thành phố, người bị cắn và cách chữa giữ nguyên.

## 10. Giữ, bỏ, viết lại

| Giữ | Bỏ | Viết lại |
|---|---|---|
| Vườn cây công viên, tim, Sổ bạn, 77 bạn, phim khi thua, chữa người, mô hình cây và zombie, bản lưu sao | Ná, ba làn, bản đồ level nhìn từ trên, màn chọn đội, cửa san hô, cầu nhánh cũ | Luật trận (`gameplay/`), cảnh trận, màn hình trận, cách tính skill |

## 11. Kỹ thuật

- Luật nằm trong file thuần, có hạt giống ngẫu nhiên, không cấp phát trong từng khung hình. Đường đi của zombie: các điểm mốc quanh nhà, tránh nhau bằng khoảng cách; không dùng thư viện tìm đường.
- Thế giới bên kia là một nhóm riêng trong cảnh sảnh, dựng khi người chơi tới gần cầu, tắt hẳn khi ở thành phố. Ở bên kia thì tắt thành phố.
- Ánh sáng và sương đổi như đảo safari đang làm.
- Số zombie cùng lúc tối đa 14. Đo thời gian khung hình trước và sau.
- Nhà vào danh sách phòng có mái; mọi vật mới vào hiệu ứng nhìn xuyên. Không viết luật camera riêng.

## 12. Thứ tự làm

1. Cổng, cầu, bản đồ, đi qua lại hai bên.
2. Nhà và phố quanh nhà, đi vào ra được.
3. Đặt bạn, nút Bắt đầu, bạn tự đánh, vung vợt: level 1 đến 3 với sáu cây công viên.
4. Gỡ trận cũ, chuyển bản lưu, xem lại toàn bộ trong game.
5. Sau đó mới tới thú, ma, cây safari và các vùng còn lại.

## 13. Để người làm tự chọn

Kiểu mái, đồ đạc trong nhà, dáng dây leo, số giọt sáng, tốc độ zombie, miễn giữ các con số ở trên và `docs/LOOK.md`.

## 14. Đổi theo yêu cầu mới của chủ dự án (2026-12-26)

Phần này thay cho mục 3, 4, 5 và 9 ở những chỗ khác nhau.

- **[Chủ]** Lòng vòm trong suốt hẳn, không còn lớp sương mờ. Khi bước qua, phần ngoài vòm vẫn là thế giới này, cảnh bên kia chỉ hiện ra bên trong lòng vòm. Chỉ khi góc nhìn cũng đi qua vòm thì cả màn hình mới là thế giới bên kia. Chiều về cũng vậy.
- **[Chủ]** Nhà đồ sộ hơn, to và cao hơn, dễ di chuyển hơn, có sân vườn rộng; càng rộng càng tốt.
- **[Chủ]** Zombie tiến vào chiếm nhiều khu, có nhiều nơi phải giữ.

Các con số dưới đây là **[Đề xuất]**:

- Nhà 34 × 20 m, cao khoảng 13 m: khối giữa là sảnh cao, hai cánh mỗi bên hai phòng. Cửa rộng 3 m. Trần sảnh 7,4 m, trần cánh 4,9 m. Chỉ đi lại ở tầng trệt.
- Khu đất 60 × 62 m có tường bao, cổng vườn phía trước và hai bên. Vườn trước có đài phun nước cạn, hai vườn bên, sân sau dẫn tới cổng đá.
- Sáu khu có đèn riêng: vườn trước, vườn trái, vườn phải, sảnh, cánh trái, cánh phải. Zombie đi ngang sẽ dập đèn (ba nhát). Đèn tắt là khu bị chiếm: cả khu tối đi, bạn bè ở đó ngủ gật, và zombie đang chờ sẽ chui lên ngay tại khu ấy thay vì đi từ ngoài phố.
- Đứng cạnh đèn đã tắt 1,2 giây, không có zombie trong 3 m, là thắp lại được. Không có nút riêng.
- Hết đợt, đèn nào cũng sáng lại. Mỗi khu còn sáng lúc hết đợt cho thêm 10 ánh sáng.
- Thua vẫn là khi cả ba đèn của cổng đá tắt; sao vẫn tính theo đèn cổng.
- Có năm đường tới cổng: qua sảnh, qua cánh trái, qua cánh phải, vòng vườn trái, vòng vườn phải. Level 1 dùng ba đường, từ level 2 dùng cả năm.
- Khu còn sáng hay đã mất thấy ngay trên radar, không cần chữ.
- **Nhìn là biết [Chủ]:** cổng phải giữ có vòng đỏ và khiên nổi (cùng khiên trên bản đồ, bản đồ tròn và cạnh ba vòm đèn); zombie lọt cổng thì viền màn hình đỏ, khiên chớp và một hàng mũi tên chạy về cổng. Lúc yên, chuông có vòng vàng lan ra. Trong đợt, lối chúng vào có dấu đỏ và góc trên ghi số còn lại. Mỗi bạn có vòng chấm đầy dần theo thời gian hồi, xanh là sẵn sàng, xám là ngủ; bảng Bạn bè ghi tầm và giây hồi.
- **Chạy trên bản đồ [Chủ]:** bấm một nơi hoặc một con zombie rồi bấm mũi tên là chạy tới, nhanh 3,5 lần; chạy theo con đó tới khi sát hoặc nó ngã. Chạm cần điều khiển thì thôi.
- **Bày trước, rồi bấm Bắt đầu [Chủ]:** level cho sẵn nhiều ánh sáng, càng khó càng ít (600, 500, 450; số là đề xuất). Đặt bao nhiêu bạn cũng được, chỉ cần đủ sáng và còn chỗ (vòng đỏ dưới chân là chỗ không đặt được). Nút Bắt đầu nằm ngay trên màn hình, chuông vẫn dùng được. Sau đợt đầu, đợt sau tự tới sau 15 giây nghỉ (đếm trên nút, bấm để tới ngay); đang bê bạn hay đang ngã thì chờ.
- **Một loại tiền ở mỗi thế giới [Chủ]:** bên zombie, góc trên phải và trang menu hiện giọt nắng thay cho xu; về thành phố thì hiện xu lại.
- **Chạy và bản đồ gọn [Chủ]:** trong thế giới zombie nhân vật chạy (nhanh 2,2 lần đi bộ; bấm trên bản đồ thì 3,5 lần). Bản đồ chỉ giữ đường, tường, nhà, cổng, chuông, các khu, bạn đã đặt và đầu zombie.
- **Ba làn [Chủ, thay bố cục 5 lối và 6 khu cũ]:** ba làn thẳng từ phố qua ba gian nhà tới cổng đá; level 1 mở làn giữa, level 2 thêm làn trái, level 3 đủ ba làn. Hai cửa ở mỗi vách nối ba gian. Nhà thu gọn (30 × 16 m), trần cao (6,4 và 7,4 m), sân trước dài 32 m. Mỗi làn là một khu có đèn ở đầu làn cạnh cổng; zombie luôn đi từ phố vào, kể cả làn đã bị chiếm. Chỗ nào ở trên nói khác thì theo mục này. Bản mẫu duyệt: `2026-12-27-zombie-house-layout-prototype.html`, phương án B.
- **Đánh gần như liên tục [Chủ]:** hồi chiêu dưa 0,8 giây, chuối 1, chôm chôm 1,2, ớt 2 (lửa cháy liền), sầu riêng 2,6 (dài hơn 2 giây làm choáng để zombie còn đi được); sen giữ 4, 5, 6 giây.
- **Vòng tầm đánh [Chủ]:** bạn đặt tự do nên tầm của mọi skill là một vòng tròn quanh bạn đó. Thứ ném đi tự nhắm con gần bạn đó nhất; chuối trúng rồi bay tiếp sang con kế bên, 2, 3 hoặc 4 con theo tim, xong bay về. Dưa hấu 7 m, chôm chôm 6 m, chuối 5 m, ớt 3 m, sầu riêng 2, 3 hoặc 4 m theo tim; sen chỉ làm ánh sáng. Lửa khó nhắm theo đường nên ớt đốt cả vòng quanh nó. Vòng hiện trên đất lúc đang đặt, và lúc đứng cạnh một bạn khi yên **[Số là đề xuất]**.
- **Bản đồ khu nhà [Chủ]:** mở từ radar hoặc menu, dùng như bản đồ thành phố: chạm một nơi, thấy đường, bấm mũi tên là đi. Thấy khu nào sáng, khu nào đã mất, bạn đứng đâu, zombie ở đâu; lúc yên có ngôi sao ở chuông. Bản đồ thành phố cách một chạm.
- Bước ra khỏi cổng giữa đợt thì chỉ bỏ đợt đó; level, các đợt đã giữ và bạn bè vẫn còn khi quay lại.
