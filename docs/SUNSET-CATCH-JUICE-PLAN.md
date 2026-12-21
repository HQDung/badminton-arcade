# Sunset Catch: plan nâng cấp đồ họa + cảm giác cá (bản 2026-12-20)

> Trạng thái: **Đang triển khai theo quyết định ở mục 8.** Số đo mực nước tính từ code, chưa đo trên máy thật.

## 0. Đánh giá lại plan cũ

| Hạng mục | Plan "Nhật ký thủy triều" (cũ) | Đánh giá | Hướng mới |
|---|---|---|---|
| Nhân vật | Vẽ lại phẳng, nét đậm | Mất khối, lệch DNA | Giữ sprite hiện tại, thêm khối 3 tông + biểu cảm |
| Môi trường | Ao sen mới, mất hoàng hôn | Lệch | Giữ hoàng hôn, thêm tầng nước + ánh sáng |
| Bản đồ | Hải đồ dạng sơ đồ | Lệch | **Tạm dừng**, không thuộc đợt này |
| Cảm giác câu | Không có | Thiếu trọng tâm | **Trọng tâm mới**: 3 khoảnh khắc + animation cá |

Quyết định đề xuất: dừng mẫu "Nhật ký thủy triều", không tích hợp. Đợt này chỉ làm "juice" (cảm giác đã tay) trên nền voxel sẵn có.

## 1. Hiện trạng đã đọc trong code

- Cảnh câu là canvas 2D 640×520 đơn vị game; cá là model Forma 3D (GLB) render qua Babylon vào canvas phụ 512×640, tối đa 30 khung/giây (`src/lagoon.ts`, `src/lagoon.hot.ts`).
- Quẫy đuôi đã có trong shader (`src/lagoonShader.ts`), nhưng viết cứng theo từng id/bossStyle, chỉ 1 khớp đuôi + vây, chưa có trễ pha nhiều cụm, chưa có 3 trạng thái tách bạch.
- Đã có: `lineLoad(run)` (độ căng 0–1), rung màn khi va chạm 220–300 ms, `rodBody` có tham số uốn, `fishSizes` + số cm theo seed, `audio.ts` có sẵn mẫu lọc âm "muffle".
- Nhân vật câu: sprite pixel 2D trong `src/assets/fishing/voxel/shore.svg` (mũ vành vàng, dải ngọc, tóc nâu, áo ngọc, mặt 3/4), đầu tách riêng (`anglerHead`).
- **Khi lập plan có thay đổi chưa commit** ở `fishingArt.hot.ts`, `tide.hot.ts`, `voyageArt.hot.ts`, `sunsetCatchPolish.test.ts`. Khi bắt đầu triển khai, cả bốn file đều sạch so với HEAD.

## 2. Mực nước: đã ổn chưa?

Công thức (`SunsetCatch.tsx` resize): trời co giãn `skyScale = min(1.95, cao khả dụng / 520)`, phần nước nhận toàn bộ chiều cao còn lại.

| Màn hình | Mặt nước cách đỉnh | Tỉ lệ | Khoảng đầu cần → mặt nước | Nước bị kéo dọc so với ngang |
|---|---|---|---|---|
| 360×640 | ~217 px | 34% | ~43 px | 1,96× (đều với trời) |
| 390×844 | ~230 px | **27%** | **~47 px** | **2,63×** (trời 1,95×) |
| 844×390 | ~152 px | 39% | ~22 px | 0,47× (đều) |

Giả định: canvas phủ hết chiều cao màn hình, HUD trên cao 68 px.

**Kết luận:** công thức đúng về logic (chạm và vẽ dùng chung một phép chiếu), nhưng **trên điện thoại dài (19,5:9 trở lên) mặt nước đang hơi cao**:
- Trời chỉ còn ~160 px dưới HUD, hoàng hôn bị ép.
- Đầu cần cách mặt nước ~47 px, không đủ "khoảng không" để cá vọt lên (cần ~1–1,5 thân cá, khoảng 80–120 px).
- 73% màn là nước, bị kéo dọc 2,6× nên tầng giữa trống.

**Đề xuất:** đặt mặt nước ở **36–40% chiều cao** trên màn dọc (~305–335 px ở 390×844) bằng cách thay giới hạn cố định 1,95 bằng mục tiêu theo tỉ lệ màn. Luật chơi giữ nguyên vì toàn bộ gameplay tính theo đơn vị game. Phần nước còn ~2,2×, vẫn đủ sâu. Cần chạy lại test chạm cá và snapshot.

## 3. Ba khoảnh khắc cảm giác (tham khảo hướng Dave the Diver)

Nguyên tắc: phản hồi chạm ngay lập tức, hiệu ứng theo sau; mọi thứ chạy theo đồng hồ game (`run.motion`) và seed, không ảnh hưởng điểm.

### 3.1 Lưỡi câu chạm cá: hitstop / bite freeze-frame
- Dừng hình 70 ms (cá thường), 110 ms (cá lớn/boss). Viền cá chớp sáng 1 khung.
- Rung camera 2–4 px trong 150 ms, tắt dần (nhẹ hơn rung va chạm hiện có 6 px).
- Cá giật mình: đầu bẻ 30–40° ngược phía lưỡi câu trong 60 ms, bật lại bằng lò xo ~300 ms, rồi vào trạng thái `hooked`.
- **Đã chốt:** hitstop dừng cả đồng hồ game, giữ lại thao tác chạm trong lúc dừng.

### 3.2 Kéo cá nặng: tension-based reel feedback
Một biến độ căng `t = lineLoad(run)` (0–1) điều khiển tất cả:

| Thành phần | t = 0 | t = 1 |
|---|---|---|
| Tần số quẫy đuôi | f_idle × hệ số hook | × thêm theo loài (bảng 4.3) |
| Biên độ quẫy | A_idle × hệ số hook | tối đa theo loài |
| Dây câu | võng, rung 0,5 px | thẳng căng, rung 3 px ở 20–30 Hz, chuyển trắng → hổ phách → đỏ khi t > 0,85 |
| Cần câu | uốn nhẹ | uốn = bendMax × khối lượng chuẩn hóa × (0,4 + 0,6t) |
| Nhân vật | đứng | ngả lưng tới 12°, chau mày, giọt mồ hôi voxel |
| Âm thanh | tiếng guồng thưa | tiếng guồng dày, cao dần |
| Rung máy | không | `navigator.vibrate` ngắn khi t vượt ngưỡng (chỉ Android; iOS Safari không hỗ trợ) |

### 3.3 Cá vọt qua mặt nước: splash voxel + đổi âm
- Phát hiện lúc vị trí cá cắt mặt nước (đã có điểm kiểm tra gần mặt nước trong `fishingArt.hot.ts`).
- Hạt splash: 16–28 khối lập phương (số lượng theo khối lượng cá), vẽ 3 mặt sáng/vừa/tối để có khối, màu nước + bọt trắng, bắn hình nón ±35°, rơi theo trọng lực, chạm nước tạo gợn nhỏ. Bể hạt cố định, không cấp phát mỗi khung.
- Vòng gợn sóng + mặt nước nhấp nhô cục bộ 300 ms.
- Âm thanh: dưới nước lọc thấp ~700 Hz (đục), khi cắt mặt nước mở lên ~12 kHz trong 60–80 ms + tiếng "tõm", sau đó tiếng guồng giòn. Tái dùng mẫu `muffleFilter` trong `audio.ts`.

### 3.4 Popup khối lượng / giá trị
- Khi bắt: "42 cm · ~1,1 kg" và "+250", số chạy lên trong 400 ms, bay lên 36 đơn vị, mờ dần 900 ms.
- Màu theo hạng (thường / hiếm / kỷ lục), huy hiệu "Kỷ lục mới" nếu vượt record.
- Tối đa 3 popup cùng lúc, lệch lên phải, không che dây và cá.
- Khối lượng là **ước tính** từ chiều dài (W = a·L³, hệ số a theo loài), luôn ghi "~".

## 4. Procedural animation cho cá voxel

### 4.1 Cấu trúc
- Mỗi con 3–5 cụm voxel **cứng** (khối không bị méo, giữ chất voxel): `head`, `body`, `tail`, tùy chọn `finDorsal`, `finPectoral`.
- Mỗi cụm có điểm xoay ở mối nối phía trước; chuỗi động học thuận (vị trí cụm sau = cụm trước + xoay tích lũy).
- Trục: Forma bơi +X, mặt nhìn −Y, đứng +Z. "Quẫy theo trục Z màn hình" (về phía/xa camera) tương ứng **xoay quanh trục đứng Forma** để khối đuôi đẩy về phía camera; camera nghiêng ~10–15° để thấy độ dày.

### 4.2 Công thức

```text
θ_i(t) = A_state · w_i · sin(2π · f_state · t − i · φ_lag) + bias_i
head yaw bù = −k_head · θ_body          (đầu giữ hướng khi bơi thường)
fin(t)     = A_fin · sin(2π · f_fin · t + offset_fin)
```

- `w_i` tăng từ đầu tới đuôi theo kiểu bơi: thân linh hoạt [0,1 · 0,35 · 1,0]; cá ngừ thân cứng [0,03 · 0,1 · 1,0]; cá nóc bơi bằng vây [0 · 0,05 · 0,4] + vây lớn.
- Chuyển trạng thái: không trộn tư thế, mà **trượt tham số** (f, A, bias) bằng lò xo tắt hẳn ~120 ms để không giật.

### 4.3 Ba trạng thái

| Trạng thái | Tần số | Biên độ | Đặc điểm |
|---|---|---|---|
| idle swim | f_idle | A_idle | nhấp nhô dọc nhẹ, đầu bù hướng |
| hooked struggle | f_idle × kf(t) | A_idle × ka(t) | đầu chúi ngược hướng dây (pitch = −k · hướng dây), cú giật mạnh ngẫu nhiên theo seed mỗi 250–600 ms, thân lăn nhẹ |
| caught flop | thấp, biên độ lớn | tắt dần ~2 s | cá nằm nghiêng (lăn 90°, sóng quẫy chuyển sang mặt đứng), nảy lên theo xung giảm dần, sau đó thỉnh thoảng giật nhẹ |

Giảm chuyển động (reduced motion): biên độ × 0,4, tắt rung camera, hitstop thay bằng chớp viền.

### 4.4 Bảng tham số theo loài (giá trị khởi điểm, chỉnh bằng mắt)

| Loài | Dài max (cm) | Khối lượng max (ước, kg) | Cụm | f_idle (Hz) | A đuôi idle (°) | Trễ pha (rad/cụm) | Hook ×f | Hook ×A | Nảy flop | Uốn cần |
|---|---|---|---|---|---|---|---|---|---|---|
| minnow | 16 | 0,05 | 3 | 2,4 | 18 | 0,9 | 2,0 | 1,6 | 0,35 | 0,15 |
| puffer | 32 | 1,0 | 4 | 1,2 | 10 | 0,6 | 2,6 | 1,3 | 0,20 | 0,30 |
| gold | 49 | 1,5 | 4 | 1,6 | 16 | 0,85 | 2,2 | 1,8 | 0,30 | 0,40 |
| grouper | 180 | 90 | 5 | 0,8 | 10 | 0,7 | 2,4 | 2,0 | 0,08 | 0,90 |
| tuna | 230 | 180 | 5 | 1,4 | 8 | 0,5 | 2,0 | 1,5 | 0,05 | 1,00 |
| shark | 340 | 300 | 5 | 0,7 | 14 | 1,0 | 1,8 | 1,6 | — | 1,00 |

Chiều dài lấy từ `fishSizes`; khối lượng là giá trị thiết kế, không phải số liệu thật.

Dạng dữ liệu (phác thảo, chưa viết vào repo):

```ts
type FishMotion = {
  segments: Array<'head' | 'body' | 'tail' | 'finDorsal' | 'finPectoral'>
  weights: number[]          // w_i
  idle: { hz: number; ampDeg: number }
  lagRad: number
  hooked: { hzMul: number; ampMul: number; pitchDeg: number; jerkMs: [number, number] }
  flop: { bounce: number; decayMs: number }
  massKgMax: number
  rodBend: number
}
```

### 4.5 Cách lắp vào code hiện có (đề xuất)
1. File thuần TS mới (ví dụ `fishMotion.hot.ts`): bảng loài + máy trạng thái + công thức, có unit test (tất định theo seed, không đổi điểm).
2. `lagoonShader.ts`: bỏ nhánh viết cứng theo id, nhận tham số qua uniform; cụm nhận diện qua tiền tố vật liệu Forma (đã có `tail`, `fin`; thêm `head`, `body`).
3. `voyage.forma`: tách cụm cho loài còn thiếu, xuất lại GLB, cập nhật `voyage.json`, test SHA (theo README Forma).
4. Giữ giới hạn 30 khung/giây của lớp cá; chỉ con đang mắc câu cập nhật mỗi khung.

## 5. Môi trường: tầng nước + ánh sáng (giữ hoàng hôn)
- 3 tầng màu theo độ sâu: mặt (ngọc sáng) → giữa (xanh biển) → đáy (chàm), cá nhuốm màu nước theo độ sâu.
- Tia nắng chéo từ phía mặt trời, trôi chậm, độ mờ thấp; vân sáng caustic nhấp nháy ở ~80 px dưới mặt nước.
- Mép mặt nước: đường sáng kép + nhấp nhô 2–3 px; bọt khí nhỏ.
- Ngân sách: không thêm hơn ~2 ms/khung trên máy tầm trung; có bậc tắt hiệu ứng khi máy chậm.

## 6. Nhân vật bản cải tiến (giữ DNA hiện tại)

| Hạng mục | Hiện tại | Bản cải tiến |
|---|---|---|
| Hình khối | pixel phẳng | mỗi khối 3 tông (đỉnh sáng, mặt vừa, hông tối) như voxel nhìn 3/4 |
| Ánh sáng | đều | viền cam ấm phía mặt trời, hắt ngọc từ nước ở mặt dưới, vành mũ đổ bóng 1 hàng lên mặt |
| Viền | lẫn nền | viền 1 px tím than của bảng màu hoàng hôn |
| Mặt | mắt chấm | mắt 2×2 có điểm sáng, lông mày rời, miệng 3 trạng thái |
| Tay/cần | dính sprite | tay tách lớp: giữ / ghì / quay guồng |
| Thân | đứng | ngả theo độ căng, chân bám sàn |

Giữ nguyên: mũ vành vàng dải ngọc, tóc nâu, áo ngọc, mặt 3/4, mèo phụ họa.

Biểu cảm gắn gameplay: chờ (chớp mắt, lắc nhẹ) · cá cắn (mắt tròn, mũ bật 2 px) · ghì (chau mày, nghiến răng, mồ hôi) · thắng thế (cười) · đứt/hụt (dùng hoạt cảnh ngã hiện có) · bắt được (giơ cá, popup).

Đề xuất làm **sprite 2D phân lớp** (rủi ro thấp, đúng DNA). Model Forma 3D cho người câu để đợt sau nếu cần.

## 7. Lát cắt, người làm, tiêu chí

```mermaid
flowchart LR
  A["0. Chốt WIP + ảnh gốc"] --> B["1. Mực nước"]
  B --> C["2. Hệ animation cá"]
  C --> D["3. Ba khoảnh khắc + popup"]
  D --> E["4. Tầng nước + ánh sáng"]
  F["5. Mẫu nhân vật (song song, ngoài repo)"] --> G["6. Tích hợp nhân vật"]
  E --> G --> H["7. QA tổng"]
```

| # | Việc | Người làm | Tiêu chí chấp nhận |
|---|---|---|---|
| 0 | Chốt thay đổi chưa commit; quay ảnh/video gốc 3 khung màn | Orchestrator + QA | checkout sạch; có bộ ảnh trước |
| 1 | Mực nước 36–40% | Developer | 390×844: mặt nước 305–335 px, đầu cần ≥ 90 px trên mặt nước; test chạm cá đạt; luật không đổi |
| 2 | Hệ animation cá + bảng loài + shader theo uniform + tách cụm Forma | Game Engineer (Forma: Design → 3D Artist) | thêm loài chỉ bằng 1 dòng bảng; 3 trạng thái nhìn phân biệt được ở 390×844; test tất định đạt; ≤ 30 khung/giây lớp cá giữ nguyên |
| 3 | Hitstop, rung, độ căng, splash, đổi âm, popup | Game Engineer | hitstop 70/110 ms đo được; dây/cần/đuôi đổi rõ theo t; splash là khối 3 mặt; âm đục → sáng khi cắt mặt nước; popup không che dây |
| 4 | Tầng nước + ánh sáng | Developer (Design duyệt màu) | đủ 3 tầng, tia nắng, caustic; thêm ≤ 2 ms/khung; tắt được khi máy chậm |
| 5 | Mẫu nhân vật cải tiến | Design → 3D Artist | so sánh trước/sau cùng khung; Design duyệt; **người dùng duyệt** trước khi tích hợp |
| 6 | Tích hợp nhân vật | Developer | biểu cảm đổi đúng trạng thái; tay khớp cần; không che dây/cá |
| 7 | QA tổng | QA | 390×844, 360×640, 844×390; giảm chuyển động; GLB lỗi tải vẫn chơi được; ảnh trước/sau |

Quy tắc: `fishingArt.hot.ts` được nhiều lát chạm vào nên **làm tuần tự**, không giao 2 bot cùng lúc. Không push/deploy khi chưa được duyệt.

## 8. Người dùng đã chốt ngày 2026-12-20
1. Hitstop dừng cả đồng hồ game.
2. Mặt nước mục tiêu ở 38% chiều cao màn dọc, tính từ đỉnh màn hình.
3. Nhân vật dùng sprite 2D phân lớp. Duyệt mẫu trước khi tích hợp theo mục 7.
