# Bất biến ngầm — kiểm kê, chứng minh, phản ví dụ

Mã nguồn dựa vào nhiều điều không viết ra: thứ tự gọi, biên của tham số, quan hệ giữa hai tệp. Tài liệu này kiểm kê chúng, chứng minh tay từng điều, và ghi lại những điều **sai** kèm mốc cụ thể. Điều nào ghi "kiểm" thì có bài trong `src/invariants.test.ts`; chạy `npm test`.

## 0. Cách đọc

- Viết tắt: `c = feed.contact`, `δ = at − c`, `w = timingWindowFor(feed)`, `p = perfectWindowFor(feed)`; `s` là bên đánh, `lane` là làn Zinnia đang đứng.
- "Chứng minh" là lập luận tay trên mã hiện tại, không phải kết quả chạy. "Kiểm" là bài trong `src/invariants.test.ts`; "tay" nghĩa là chỉ chứng minh, không có bài kiểm.
- Ngoài phạm vi chạy máy: các hàm dựng cảnh cần `Scene`/`Engine` (`venue.ts`, `walkway.ts`, `lobby.ts`, `court.ts`, `gym.ts`, `officials.ts`, `courtyard.ts`, `giantShuttle.ts`, `stadiumBowl.ts`, `mountainRange.ts`). Hình học đi lại của chúng nằm trong bảng dữ liệu `walkmap.ts` (dựng từ `stadiumLayout.ts`), và §7 kiểm chính bảng đó. Giao thức và phòng 1vs1 (`src/multiplayer/`, `server/`, `worker/`) có bộ kiểm riêng, không nằm trong bản kiểm kê này.

## 1. Nhịp chạm — `game.ts`

**G1. `p ≤ w` với mọi feed do trò chơi sinh ra.** Chỉ `lessonWindow` và `goodWindow` thu hẹp `w`; `w` là 170, 205, 225, 255, 260 hoặc `max(100, 170 − 7t) ≥ 100`. `p` là 45 hoặc `max(28, 45 − 2t) ≥ 28`, và 45 ≤ 100. Với feed bài tập, `lessonWindow` được đặt nhưng `perfectWindow` thì không, nên `p = 45 ≤ 170 ≤ w`. Kiểm: *sorts every contact instant…*, *narrows windows…*.

**G2. `w < missAt(c) − c = 480`.** Vì `w ≤ 260`. Kiểm: *sorts every contact instant…*.

**G3. Bốn nhãn phủ kín trục thời gian, đúng một nhãn mỗi mốc.** `δ < −w` → `early`; `|δ| ≤ w` → `hit`; `w < δ < 480` → `late`; `δ ≥ 480` → `miss`, mốc hụt ghi ở `c + 480`. Chứng minh: `judge` so `at ≥ missAt(c)` trước, rồi `δ < −w`, rồi `δ > w`; nhờ G2, ba nhánh đầu rời nhau và nằm dưới 480. Kiểm: *sorts every contact instant…* (quét δ từ −620 tới 620 trên cả 20 feed).

**G4. Điểm cú trúng.** `points = 100 − round(40|δ|/w) + 20·[s = target]`, nên bên bị che ∈ [60, 100], bên mục tiêu bằng bên bị che + 20 và ∈ [60, 120]. Chứng minh: `|δ|/w ≤ 1` → phần làm tròn ∈ [0, 40]. Kiểm: *sorts every contact instant…*.

**G5. Đối xứng sớm/muộn.** `judge(feed, c + δ, s)` và `judge(feed, c − δ, s)` cho cùng nhãn và cùng điểm với `|δ| ≤ w`; `isPerfect` cũng đối xứng. Chứng minh: cả hai chỉ dùng `|δ|`. Kiểm: *sorts every contact instant…*.

**G6. `isPerfect` đúng bằng dải hoàn hảo nằm trong dải trúng.** `isPerfect(feed, judge(feed, at, s)) ⇔ |δ| ≤ p`. Chứng minh: `isPerfect` đòi `timing === 'hit'`; nhờ G1, `|δ| ≤ p ⇒ |δ| ≤ w ⇒ hit`; ngược lại `hit` cho `timing` đúng và chỉ còn `|δ| ≤ p`. Kiểm: *sorts every contact instant…* (δ ∈ [−200, 200]).

**G7. Điểm giảm đơn điệu khi lệch xa.** Với `0 ≤ a < b` trong dải trúng, `points(a) ≥ points(b)` cùng bên. Chứng minh: `round` không giảm. Kiểm: *never scores more for a wider offset…*.

**G8. `summarize`.** `corners ≤ hits`, `perfect ≤ hits`, và đúng một nhánh ghi chú được chọn. Điều kiện ngầm: `shots.length ≤ feeds.length`; dài hơn thì `feeds[index]` là `undefined` và `summarize` ném lỗi (C7). Kiểm: *counts corners and perfect hits…*.

**G9. Hình học của `makeFeeds`.** Các feed nối tiếp: `start_{n+1} = end_n`, `start_0 = 0`; feed đầu bay 2300 ms trong 3600 ms, các feed sau bay 1500–1830 ms trong 2900 ms, nên luôn `contact < end`; `originX ∈ [−2.5, 2.5)`, `arc ∈ [2.4, 3.65)`. Chứng minh: LCG một chiều, `flight = 1500 + round(r·330)`. Tay.

## 2. Máy trạng thái rally — `rally.ts`

**R1. `advance` luôn dừng.** Mỗi lần xử lý `drop` chuyển sang lượt giao kế tiếp hoặc kết thúc khi hết mạng. Một lượt chỉ có ba mạng, nên `advance` dừng kể cả khi mốc thời gian vượt qua cả ba lần hụt. Kiểm: *always terminates…*, *never ends the endless rally…*.

**R2. `finished` hấp thụ.** `finished` không có cạnh ra: `advance` trả về chính nó, `resolveSwing` trả `undefined` nên `swing` không đổi trạng thái. Kiểm: *always terminates…* (cùng một tham chiếu qua `toBe`).

**R3. Số học cú trả.** Mỗi cú trả hợp lệ: `points' = points + lastPointsDelta` (điểm cơ bản nhân thưởng góc mở, Fire Smash và hệ số theo chuỗi trước cú trả), `streak' = streak + 1`, `bestStreak' = max(bestStreak, streak')`, `perfectCount' += [perfect]`, `score = {player: points', opponent: 0}`. Kiểm: *adds exactly lastPointsDelta…*.

**R4. Ba cờ loại trừ nhau đúng như chứng minh.** `clutchSave ⇒ ¬perfect`; `openCorner ⇒ perfect ∧ s ≠ cover`; `fireSmash ⇒ perfect`; `clutchSave ⇒ ¬openCorner`; `fireSmash ⇒ ¬clutchSave`; `openCorner ∧ fireSmash` được phép. Chứng minh: từng cờ được định nghĩa bằng `!perfect` hoặc `perfect`, và `openCorner`/`fireSmash` đều có `!clutchSave`. Kiểm: *keeps clutchSave, openCorner and fireSmash…*.

**R5. Bộ đếm Perfect ∈ {0, 1, 2}.** `nextCharge = perfect ? charge + 1 : 0`; nếu `charge = 2` thì `nextCharge = 3` kích hoạt Fire Smash và bộ đếm về 0. Kiểm: *keeps clutchSave…* (gián tiếp qua `fireSmash` và `perfectCharge`).

**R6. Thời lượng bay.** `duration = round(base · scale) ∈ [392, 1180]`, và `until − shot.at = duration + (fireSmash ? 120 + 250 : 0)`. Chứng minh: `base ≥ 740`, `scale ≥ 0.53` → ≥ 392; `base ≤ 1180`, `scale ≤ 1`; Fire Smash hoãn thêm `fireSmashHoldMs + fireSmashExtraFlightMs`. Kiểm: *adds exactly lastPointsDelta…* (trừ phần hoãn trước khi so biên).

**R7. Loạt vô tận.** Cú trả hợp lệ không bao giờ kết thúc điểm: chỉ nhánh `drop` khi hết mạng gọi `finishRun`. Kiểm: *never ends the endless rally…*, *keeps clutchSave…*.

**R8. Kết quả cuối luôn thuộc về đối thủ, và `score.opponent` luôn bằng 0.** `finishRun` là nơi duy nhất tạo `RallyResult` và nó gán `scorer: 'opponent'`; `score` chỉ được gán `{player: points, opponent: 0}`. Hệ quả: điểm của Kiki là trường thừa cho tới khi có nhánh đối thủ ghi điểm. Tay.

**R9. Tất định.** Không `Math.random`, không `Date.now` trong `rally.ts`; `patterns` sinh một lần từ `rallySeed`. Cùng một dãy lệnh cho cùng trạng thái và cùng `review`. Kiểm: *never ends the endless rally…* (so JSON của hai lần chạy).

**R10. Cửa sổ hẹp dần.** `streakTimingWindows` không đổi dưới 10, rồi với `t = streak − 9`: cả hai cửa sổ giảm dần và tiệm cận sàn. Biên độ trên sàn 100/28 được chia lần lượt cho `1 + t/9` và `1 + t/7.5`. Kiểm: *narrows windows…*.

**R11. Tốc độ chạm sàn.** `rallySpeedScale` đơn điệu không tăng, bằng 1 tới stroke 1, và bằng 0.53 từ stroke 10 (`0.93^9 = 0.520 < 0.53`, `0.93^8 = 0.560 > 0.53`). Kiểm: *narrows windows…*.

**R12. Vùng clutch.** `0.82w ≤ |δ| ≤ w`; đối xứng hai phía; ngoài `w` thì không. Kiểm: *narrows windows…*.

**R13. Review.** `returns` đếm mọi cú trả trong lượt chơi, kể cả trước khi mất mạng; `score = {player: points, opponent: 0}`; `bestStreak` khớp; `highlight` chỉ chứa cú mở góc và là cú có stroke lớn nhất (hoà thì gần `contact` hơn). Kiểm: *reports the streak…*.

**R14. Lý do hụt.** `early`/`late`/`position` đúng như `judge` và vị trí; không vung thì `untouched`; `lastBreakReason` bằng lý do của lần hụt chót và lan vào `review` và `result`. Kiểm: *stamps the exact miss reason…*.

**R15. Cửa 285 ms.** Hai cú vung cách nhau dưới 285 ms thì cú sau không đổi trạng thái và không ghi đè `lastSwing`; `swing` trước `readyAt` cũng vậy. Kiểm: *always terminates…*.

**R16. Điểm rơi dự phòng.** `xiEnd ≥ 1.035` nên điểm rơi nằm sau điểm chạm theo trục z, `z ≤ 6.42`, `|x| ≤ 2.42`, `y = 0.026`. Chứng minh: `min` của hai giới hạn z/x lớn hơn 1.035, và giới hạn z dừng đúng ở 6.42. Kiểm: *keeps the prediction floor…*.

**R17. Lịch làn và lịch trả.** Feed 1–3 nhận làn 0, +1, −1; từ feed 4 làn đi theo chu kỳ 9 `(2n + 1) mod 9`; nhánh rẽ sang làn đối diện chỉ dành cho `cross`/`drive` ở feed ≥ 4 (và theo `playerX` nếu đã lệch khỏi tim sân). Tay (chu kỳ); phần làn 0/±1 có trong `rally.test.ts`.

**R18. Cửa sổ bài tập.** Feed 1–3 luôn có `lessonWindow` 255/225/205, nên `judge` dùng chúng chứ không dùng `hitWindow`. Tay.

**R19. Fire Smash.** Cú Fire Smash hoãn đúng `fireSmashHoldMs = 120` ms tại `from`, rồi bay thêm `fireSmashExtraFlightMs = 250` ms: `returnLaunchAt(r) − shot.at = 120`, `until − shot.at = duration + 370`, `returnProgress(r, launch) = 0`, `returnProgress(r, until) = 1`, `rallyShuttle(r, launch) = from`; `returnArc ∈ {5.8, 2.6, 4.8, 2.1}`. Kiểm: *holds the Fire Smash shuttle…*.

**R20. Hướng cầu khổng lồ.** `aimGiantShuttle` cho quaternion đơn vị và xoay trục cork `(0, −1, 0)` thành tiếp tuyến của chính parabol `rallyShuttle`: `dy/dp = (to.y − from.y) + arc·(1 − 2p)`. Kiểm: *holds the Fire Smash shuttle…*.

## 3. Đồng hồ sân — `courtClock.ts`

**K1. `at(t) ≤ t`, và đơn điệu không giảm khi `t` tăng dần.** Chứng minh: `at = min(t, hiddenAt) − hiddenTime`, cả hai số hạng đều đơn điệu. Kiểm: *subtracts hidden time only…*.

**K2. Thời gian ẩn bị loại đúng một lần.** `hiddenTime` chỉ cộng khi chuyển từ ẩn sang hiện, và `hiddenAt ??= now` nuốt các lần ẩn lặp. Kiểm: *subtracts hidden time only…*.

**K3. Liên tục qua mốc ẩn/hiện.** `at(R) = at(H)` khi hiện ở `R`: `R − (H0 + R − H) = H − H0`. Kiểm: *subtracts hidden time only…* (1000 = 1000 quanh mốc 1000/9000).

**K4. `accepts(t) ⇔ đang hiện ∧ t ≥ resumedAt`.** Nên mốc cũ hơn lần hiện cuối bị từ chối dù `at` vẫn hữu hạn. Kiểm: *subtracts hidden time only…* và C1.

## 4. Cử chỉ sân — `courtGesture.ts`

**S1. Đúng một kết cục, và tap ⇔ tổng dịch chuyển < 10 px** (khi `maxTravel` mặc định). Chứng minh: `peak = max(maxTravel, hypot)`; `tap` chỉ khi `peak < 10`; còn lại là swipe hoặc cancel. Kiểm: *returns exactly one outcome…*.

**S2. Swipe đòi đủ ba ngưỡng:** `|dx| ≥ 18`, `|dx| ≥ 0.85|dy|`, `hypot ≥ 24`; hướng bằng dấu của `dx`. Kiểm: *returns exactly one outcome…*.

**S3. `canDragCourtX ⇒ |dx| ≥ 10`.** Kiểm: *returns exactly one outcome…*.

## 5. Cảm giác và bầu không khí — `feel.ts`, `atmosphere.hot.ts`

**F1. Băng đóng băng ∈ [0, 150], không tăng theo thời gian;** bằng 0 khi reduced motion hoặc khi đồng hồ lùi (`now < startedAt`). Kiểm: *bounds near-miss freeze…*.

**F2. Khóa thử lại đơn điệu, mở đúng ở 300 ms.** Kiểm: *bounds near-miss freeze…*.

**F3. Tầng đèn ⇔ áp lực.** `isPressureRimActive(s) ⇔ streakSignTier(s) = 2 ⇔ s ≥ 10`, vì `streakLightTier2 = 10`. Kiểm: *bounds near-miss freeze…* (quét chuỗi 0–40).

**F4. Pháo hoa kỷ lục bắn đúng một lần:** chỉ khi chưa ăn mừng, kỷ lục cũ > 0 và chuỗi mới vượt hẳn. Kiểm: *bounds near-miss freeze…*.

**F5. Dáng đối thủ.** Ngoài `[−560, 90]` thì trung tính; trong cửa sổ, mọi thành phần bị chặn bởi 0.24 (drive) hoặc 0.22 (lift). Kiểm: *bounds near-miss freeze…*.

**A1. Độ đêm.** `nightTargetForStreak ∈ [0, 1]`, bằng 0 với streak < 4, bằng 1 từ 18, đơn điệu trên chuỗi hữu hạn. Kiểm: *bounds the night target…*.

**A2. Bước chuyển không vượt đích:** kết quả nằm giữa `current` và `target`, `|Δ| ≤ max(Δms/5200, 0.0005)`, không đổi dấu, và dừng hẳn khi lệch ≤ 0.0005. Kiểm: *bounds the night target…*.

**A3. Reduced motion nhảy thẳng tới đích; `Δms ≤ 0` giữ nguyên.** Kiểm: *bounds the night target…*.

## 6. Ngoài sân — `outdoor.ts`

**O1. Đèn lồng.** `lanternGlowLevel ∈ [0, 1]`, bằng 0 tới 0.15, bằng 1 từ 0.75, tuyến tính ở giữa (`glow·0.6 + 0.15 = night`). Kiểm: *ramps lanterns monotonically…*.

**O2. Thuyền buồm.** `sailboatX ∈ [−h, h)` với mọi `now` hữu hạn (modulo kép), và tuần hoàn chu kỳ `2h/speed`. Kiểm: *ramps lanterns monotonically…*.

**O3. Khách đi dạo.** Vị trí là tổ hợp lồi của hai đầu đoạn (`portion ∈ [0, 1]`), liên tục với tốc độ `pace`, `moving` và `waiting` không bao giờ cùng đúng, `bounceY ∈ [0, 0.095]`. Kiểm: *keeps visitors on their own path…*.

**O4. Ngụm nước.** `progress ∈ [0, 1]`; khi `active = false` thì `cupLift = 0` và `progress ∈ {0, 1}`; `cupLift ∈ [0, 1.08]` — vượt 1 tới 8 % là cố ý (C4). Kiểm: *overshoots the juice cup…*.

**O5. Intro sảnh.** `eased ∈ [0, 1]`, `eased ≥ progress`, công thức `1 − (1 − p)³`, `active = false ⇒ eased = progress = 1`. Kiểm: *overshoots the juice cup…*.

**O6. Bảng kỷ lục cổng.** `formatGateRecord` làm tròn xuống, chặn âm, in `BEST STREAK · NONE YET` khi 0; `bestStreak` không hữu hạn thì in chuỗi vô hạn (C5). Tay; `outdoor.test.ts` có 0 và 14.

## 7. Hình học sảnh, hành lang, sân — `walkmap.ts`

Bảng dựng từ `stadiumLayout.ts`: `wallZ = stadiumFront = 19.3`, `doorHalf = 1.3`, `gateZ = 7.04`, tam giác trước vát từ `(±12.66, 12.25)` tới `(±1.3, 19.3)`.

**W1. `constrain` luôn trả về điểm nằm trong một hình chữ nhật đi được.** Chứng minh: lần gọi `toRegion` cuối cùng kẹp điểm vào hình gần nhất. Kiểm: *always projects into a walkable rectangle…* (2000 điểm ngẫu nhiên có hạt giống).

**W2. Các điểm đứng chuẩn bị chốt:** `startInside` (đóng), `startOutside`, `singlesGate`, `coastalLookout`, `shipEntry` (mở) là điểm cố định của `constrain`. Kiểm: *always projects into a walkable rectangle…*.

**W3. Tuyến đóng.** `route(…, false) = [to]` (đóng thì không né). Kiểm: *always projects into a walkable rectangle…*.

**W4. Mọi món đồ trong sân đều đứng trên sàn đi được:** tâm mỗi hình trong `solids.open` nằm trong một vùng đi được, kể cả lưới tàu (`shipNet`) và quầy bia ngoài hiên (`terrace`). Kiểm: *stands every prop on walkable floor…*.

**W5. Quầy chỉ cho khách đứng phía trước:** điểm tiếp cận của mỗi quầy có `z > bounds.z1` (ra ngoài hộp mở rộng về phía bắc), đứng tự do, và `nearbyStop` trả về đúng nó. Kiểm: *stands every prop on walkable floor…*.

**W6. Mặt tiền chỉ hở ô cửa.** Trên đường `z = wallZ = 19.3`, với `|x| ≤ 4.9`: điểm đi được **chỉ khi** nằm trong hành lang cửa (`|x| ≤ 1`). Chứng minh: hội trường (`foyer`) kết thúc ở `z = 18.7`; sân trước bắt đầu ở `z = 19.905`; hành lang cửa rộng `±1`; còn các góc vai (`corners`) chỉ mở từ `|x| ≥ 5` và bị `cornerLimit` nâng lên `z ≥ 20.6`, nên không chạm đường mặt tiền trong khoảng này. Kiểm: *opens the facade only at the doorway line…* (quét x từ −4.9 tới 4.9).

**W7. Camera.** `blockers.closed` có đúng một tấm chắn mặt tiền; `blockers.open` không có tấm đó mà dùng tường sân vận động (xoay theo `yaw`), cột và quầy; `doorPane` bịt khe cửa khi `sealed`. `clipCamera ∈ [0, 1]`, bằng 1 khi không vướng, và không tăng khi đoạn dài ra; bịt cửa thì clip ≈ 0.766. Kiểm: *opens the facade only at the doorway line…*, *caps the camera under the canopy…*.

**W8. Trần camera.** Chỉ hữu hạn dưới mái (3.25) hoặc dưới lều (2.55); ngoài ra `Infinity`, và luôn `Infinity` ở chế độ đóng. Kiểm: *caps the camera under the canopy…*.

**W9. Bán kính người chơi lớn hơn lề camera** (0.3 > 0.25), nên người chơi ép sát cột vẫn còn ≥ 0.05 m cho camera, và hệ số lùi 0.002 giữ camera hẳn ra ngoài hộp. Tay (hằng số), kiểm gián tiếp qua `walkmap.test.ts`.

**W10. Tuyến đi.** Mọi tuyến mở tới quầy, hai cánh, ban công, cầu lên tàu và boong tàu đều có ít nhất một điểm dừng và không cắt vật cản. Kiểm: *stands every prop on walkable floor…*; thêm các bài trong `walkmap.test.ts`.

**W11. Cầu lên tàu và boong.** `walkSurfaceY` bằng `dockSurfaceY = 0.062` ở bến và ban công, dâng đơn điệu theo `x` trên cầu (dốc không đổi), bằng `shipDeckY = 1.36` trên boong; mọi điểm trên cầu và trên boong đều đi được (`onShipDeck(shipEntry)` đúng và `shipEntry` là điểm cố định). Chứng minh: cầu nối `gangwayStartX = 23.35` (mép ban công) tới `gangwayEndX = 27.2`, rồi `shipGangway` phủ tới `27.9` — chồng lên `shipDeck.x0 = 27.7` nên không có khe hụt độ cao. Kiểm: *raises the gangway from dock to deck…*.

**C6.** Ghế chờ ở quầy xem lại chồng lên hộp mở rộng của quầy: điểm dịch chuyển vào khe giữa hai hộp (ví dụ `(10.08, 22.5)`) bị đẩy qua đẩy lại và dừng **trong** ghế tại `(10.08, 22.65)`. Khe chỉ rộng 0.41 m, hẹp hơn đường kính người chơi 0.6 m, nên không lọt vào bằng bước đi: mỗi bước ≤ 0.285 m và lượt đẩy luôn đưa về mép gần. Đây là chỗ hở nếu sau này có dữ liệu lưu/tải hoặc dịch chuyển tức thời. Kiểm: *counterexample: a teleported point…*.

## 8. Camera hành lang và cầu khổng lồ — `walkCamera.hot.ts`, `giantShuttle.hot.ts`

**V1. Góc nâng camera.** `walkElevation(base, 0) = base`; với `base ∈ [0, π/2]` và `look ∈ [−1, 1]`, kết quả ∈ `[−π/2, π/2]`, bằng `±π/2` ở `look = ±1`, và đơn điệu theo `look`. Chứng minh: hệ số theo `look > 0` là `π/2 − base > 0`, theo `look < 0` là `π/2 + base > 0`. Ngoài `base ∈ [0, π/2]` thì mất đơn điệu — điều kiện ngầm. Kiểm: *covers the full ±π/2 elevation range…*.

**V2. Clip buồng lái.** `clipShipRig ∈ [0, 1]`, bằng 1 khi đoạn không cắt hộp nào, và không tăng khi đoạn dài ra (cùng hướng). Chứng minh: toạ độ đổi sang hệ `shipMooring`, mỗi hộp cho một khoảng `[enter, exit]`, chỉ `enter > 0` mới cắt. Kiểm: *clips the ship rig…*.

**V3. Cầu khổng lồ.** `aimGiantShuttle` trả quaternion đơn vị, xoay `(0, −1, 0)` thành tiếp tuyến của parabol `rallyShuttle` (R20). Kiểm: *holds the Fire Smash shuttle…*.

## 9. Ngân sách khung hình — `perf.ts`, các tệp `.hot.ts`

**P1. Bộ điều tiết.** `level` chỉ tăng, tối đa 3, mỗi bậc gọi `onLevel` đúng một lần, và chỉ sau 60 khung hình chậm liên tiếp; khung ≤ 0 hoặc > 500 ms bị bỏ qua; EMA nằm trong khoảng các mẫu đã thấy. Chứng minh: `seen` đếm từ lần đặt lại, `slowFrames` đếm 60 lần liên tiếp, `level >= maxLevel` chặn trước khi đo. Kiểm: *steps one level down…*.

**P2. Đường nóng không cấp phát trong thân hàm** — `hot.test.ts` quét mọi `.hot.ts`: `voxelParticles.hot.ts`, `atmosphere.hot.ts`, `walkCamera.hot.ts`, `giantShuttle.hot.ts`, `tunPose.hot.ts`, `shaderFx.hot.ts`, `mooredShip.hot.ts`. P1, P3 và V1–V2 chỉ dùng biến ở phạm vi tệp.

**P3. Hạt voxel.** `y ≥ 0.03` với mọi hạt sống; hạt chết được đỗ với alpha 0 và ma trận ở `y = −10`; số hạt sống bằng số hạt đang bật và chưa quá tuổi thọ; `dt` bị chặn ở 50 ms. Kiểm: *keeps voxel particles above the floor…*.

## 10. Điều khiển, phần thưởng, hiển thị

**J1. Cần điều khiển.** Núm ≤ 48 px; độ lớn ∈ [0, 1]; `active ⇔ magnitude > 0`; phương được giữ nguyên; `|vector| = magnitude`. Kiểm: *keeps the joystick knob…*.

**J2. Chuyển sang thế giới.** `|(dx, dz)| = speed = min(1, |input|)`; input tiến `(0, 1)` cho đúng hướng camera; `heading = atan2(−dx, −dz)` khớp với hướng đã đi. Kiểm: *keeps the joystick knob…*.

**Q1. Grip.** `readGrip` chỉ trả `original` hoặc `lilac`, không bao giờ ném; cài đặt đã lưu thắng dữ liệu cũ; dữ liệu cũ chỉ cấp `lilac` khi `status = 'equipped'`; hỏng/thiếu thì `original`. Kiểm: *keeps the grip on two settings…*.

**Q2. Bảng màu trail.** `trailPaletteForGrip` trả `undefined` khi thiếu hoặc sai hex; ngược lại mọi kênh ∈ [0, 1]. Kiểm: *keeps the grip on two settings…*.

**T1. Bia.** `broken`/`bonus` chỉ đến từ cú trúng đúng lựa chọn; `wrong` từ bên không có trong lựa chọn; `graze` từ bia không thường mà cú đánh không hoàn hảo. Kiểm: *awards targets only…*.

**T2. Huy chương 4 / 7 / 9:** dưới 4 chưa có, 4–6 Bronze, 7–8 Silver, từ 9 Gold; `needed` = ngưỡng kế − số đã vỡ. Kiểm: *awards targets only…*.

**D1. Đường cong hiển thị.** `smoothStep ∈ [0, 1]`, đối xứng (`f(t) + f(1−t) = 1`), `f(0) = 0`, `f(1) = 1`; `cameraBlend ∈ [0, 1]`; `presentationAge ≤ 260` (sai số dấu phẩy động 1e-9, vì `0.1 + 0.9` không tròn) với thời gian thật, và bằng thời gian khi reduced motion. Kiểm: *mirrors smoothStep…*.

**D2. Pha vung.** `load/recover/swing/jump/jumpAtStrike ∈ [0, 1]`; `jump ≤ jumpAtStrike`; ký hiệu `miss` thì `swing = load = jump = 0`. Kiểm: *mirrors smoothStep…*.

## 11. Phản ví dụ

| | Mốc | Kết luận |
|---|---|---|
| **C1** | `at(300) = −100` sau khi ẩn 100…500 | `at` không phải hàm thuần của `t`: thời gian ẩn đã đóng bị trừ cả, kể cả phần sau `t`. Đồng hồ là đồng hồ hiển thị đơn điệu; chỉ gọi với mốc không giảm. `accepts(300) = false` vì mốc cũ hơn lần hiện cuối. |
| **C2** | `resolveCourtGesture(18, 16) = swipe` nhưng `courtSwipeDirection(18)` là `undefined` | Swipe chéo được tính theo tổng quãng đi (24 px), không theo riêng ngang; `courtSwipeDirection` trả lời câu khác (cú giật ngang thuần). Không sửa. |
| **C3** | `nightTargetForStreak(Infinity) = 0` | Chốt `Number.isFinite` coi chuỗi vô hạn là buổi chiều. Không tới được bằng đường chơi (chuỗi bị chặn bởi số cú đánh); nếu sau này có chuỗi vô hạn thật thì đêm sẽ bật ngược về ngày. |
| **C4** | `cupLift = 1.065` tại 30 % ngụm | Vượt 1 tới 8 % là độ nhún cố ý của cốc; đừng dùng `cupLift` làm hệ số trộn bị chặn trên. |
| **C5** | `formatGateRecord(Infinity) = 'BEST STREAK ×Infinity'` | Không tới được; nếu dữ liệu lưu hỏng thì bảng sẽ in "Infinity". |
| **C6** | `constrain({x: 10.08, z: 22.5})` dừng trong ghế chờ ở `z = 22.65` | Xem §7. Không lọt vào bằng bước đi; cần xử lý nếu có dịch chuyển tức thời hoặc tải lại vị trí. |
| **C7** | `summarize(feeds, shots)` ném khi `shots.length > feeds.length` | Điều kiện ngầm; nơi gọi phải ghép đúng cặp feed–shot. |
| **C8** | `stepNightFactor` dừng sớm khi lệch ≤ 0.0005 | Bước nhảy tối đa có thể là 0.0005 dù `Δms/5200` nhỏ hơn; đừng dùng làm bất biến "mỗi bước ≤ Δms/5200" khi `Δms` rất nhỏ. |

## 12. Đối chiếu nhanh

| Tệp | Bất biến | Bài kiểm |
|---|---|---|
| `game.ts` | G1–G8 | *sorts every contact instant…*, *never scores more…*, *counts corners…* |
| `rally.ts` | R1–R20 | *adds exactly lastPointsDelta…*, *keeps clutchSave…*, *never ends the endless rally…*, *always terminates…*, *reports the streak…*, *stamps the exact miss reason…*, *narrows windows…*, *keeps the prediction floor…*, *holds the Fire Smash shuttle…* |
| `courtClock.ts` | K1–K4 | *subtracts hidden time only…*, *counterexample: at(t) is not a pure function…* |
| `courtGesture.ts` | S1–S3 | *returns exactly one outcome…*, *counterexample: a diagonal swipe…* |
| `feel.ts` | F1–F5 | *bounds near-miss freeze…* |
| `atmosphere.hot.ts` | A1–A3 | *bounds the night target…* |
| `outdoor.ts` | O1–O6 | *ramps lanterns monotonically…*, *keeps visitors on their own path…*, *overshoots the juice cup…* |
| `walkmap.ts` | W1–W11 | *always projects into a walkable rectangle…*, *stands every prop…*, *opens the facade…*, *caps the camera…*, *raises the gangway…*, *counterexample: a teleported point…* |
| `walkCamera.hot.ts` | V1–V2 | *covers the full ±π/2 elevation range…*, *clips the ship rig…* |
| `giantShuttle.hot.ts` | V3, R20 | *holds the Fire Smash shuttle…* |
| `perf.ts`, `voxelParticles.hot.ts` | P1–P3 | *steps one level down…*, *keeps voxel particles…* |
| `joystick.ts` | J1–J2 | *keeps the joystick knob…* |
| `grip.ts` | Q1–Q2 | *keeps the grip on two settings…* |
| `targets.ts` | T1–T2 | *awards targets only…* |
| `highlight.ts`, `stroke.ts` | D1–D2 | *mirrors smoothStep…* |

Những điều ghi "tay" không có bài: G9, R8, R17, R18, O6, W9, và các hằng số cảnh (bệ sân, mái, hàng rào, neo tàu). Đó là việc còn lại nếu muốn đóng kín danh sách.
