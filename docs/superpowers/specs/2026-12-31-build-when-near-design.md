# Đến gần mới dựng: số đo và kế hoạch

Trạng thái: đề xuất, chưa được duyệt, chưa làm. Nối tiếp PR 204 (nén dữ liệu hình khối).

## Mục tiêu

Giảm bộ nhớ để điện thoại không đóng trang, mà người chơi không thấy vật hiện ra đột ngột, không giật hơn và không mất chi tiết nào.

## Số đo

Chrome trên máy tính, màn hình 390 x 844, DPR 3, bản build thật có PR 204. Chưa đo trên điện thoại thật.

**Mỗi khu nặng bao nhiêu** (một bản; hiện giữ hai bản, một ở RAM và một ở GPU):

| Khu | Một bản | Dựng lúc nào |
| --- | ---: | --- |
| Thành phố | 129 MB | lúc vào game |
| Nghĩa trang | 37 MB | lúc vào game, một mạch 0,9 đến 1,1 giây |
| Safari | 25 MB | ngay sau khi vào game, cho mọi người |

**Map zombie không bao giờ được gỡ.** RAM (heap và mảng) cộng GPU buffer: đứng ở quảng trường 560 MB, sau map đầu 747 MB, sau đủ 11 map 1086 MB. Trung bình mỗi map thêm khoảng 34 MB.

**Safari dựng sẵn so với đến gần mới dựng** (bắt đầu khi x < -60), CPU chậm 4 lần, mỗi cách 3 lượt:

| | Dựng sẵn | Đến gần mới dựng |
| --- | ---: | ---: |
| Bộ nhớ khi đứng yên | 580, 584, 583 MB | 534, 531, 529 MB |
| Khung hình trên 100 ms, lúc mới vào | 65, 46, 63 | 35, 38, 39 |
| Khung hình trên 100 ms, trên đường tới safari | 28, 18, 27 | 42, 45, 46 |
| Đảo dựng xong trước khi tới nơi | có sẵn | 3,9, 4,4 và 4,0 giây |

Vậy cách đơn giản bớt khoảng 50 MB và vào game mượt hơn, nhưng **đường tới safari giật hơn**. Mẫu động vật cũng chưa tải xong khi tới quầy vé. Phải chia việc nhỏ hơn thì mới dùng được.

## Các cách đã cân nhắc

1. **Gỡ thứ không còn dùng, dựng trước theo đường đi cho hai đảo xa** (đề xuất). Hai đảo có biển ngăn cách nên có thời gian dựng trước.
2. **Chia cả thành phố thành ô, đến ô nào dựng ô đó.** Không chọn: từ quảng trường nhìn thấy gần hết thành phố, nên vật sẽ hiện ra trước mắt và mỗi bước đi đều phải dựng.
3. **Bớt chi tiết trên điện thoại.** Không chọn: trái quy tắc giữ nguyên hình.

## Các bước, mỗi bước một PR

1. **Map zombie: chỉ giữ map đang chơi và map kế tiếp.** Gỡ map cũ khi màn hình đang ở map khác. Bớt tới khoảng 270 MB cho người chơi lâu. Không đổi gì trước mắt người chơi.
2. **Bỏ bản sao ở RAM của hình đã lên GPU.** Trần lý thuyết là khoảng 230 MB lúc đứng yên; phần thật sẽ ít hơn, vì nhìn xuyên, hình xa và va chạm còn đọc lại một số hình. Khi máy lấy lại GPU thì phải dựng lại hoặc tải lại trang, nên bước này cần thử kỹ.
3. **Safari: dựng khi chọn đi safari trên bản đồ hoặc khi tới gần.** Chia việc thành miếng tối đa 4 ms mỗi khung hình, và tải mẫu động vật trước. Bớt khoảng 50 MB.
4. **Nghĩa trang: tách phần dựng một mạch 1 giây thành miếng nhỏ, rồi dựng khi tới gần.** Đảo này nhìn thấy từ phố, nên phải giữ sẵn hình xa của nó. Bớt tối đa khoảng 73 MB, trừ đi hình xa.

Nên làm bước 1 trước: bớt nhiều nhất cho người chơi zombie và ít rủi ro nhất.

## Điều kiện để một bước được gộp

- Đo trước và sau, mỗi bên ít nhất 3 lượt, CPU chậm 4 lần.
- Số khung hình trên 100 ms trên đường đi không nhiều hơn bản cũ.
- Đảo dựng xong ít nhất 3 giây trước khi tới nơi. Nếu đi nhanh hơn thế, người chơi đợi ở quầy vé chứ không thấy đảo trống.
- Ảnh so từng điểm, ngày và đêm, không khác bản cũ ngoài người đang đi.
- Thử trên ít nhất một iPhone và một máy Android thật.
