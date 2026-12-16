# Kế hoạch: làm gọn menu/lobby & polish đồ họa Đua xe lăn

**Trạng thái:** đề xuất, **chưa sửa code** (theo yêu cầu). Đây là tài liệu để chốt hướng trước khi làm.

**Phạm vi:** app shell (lobby/đi bộ, thành phố, menu, cửa vào sân & phòng, Arcade Hub, Đua xe lăn) + đồ họa 3D của Đua xe lăn.

**Không làm trong đợt này:**
- **Sunset Catch** (game bắt cá): `SunsetCatch.tsx`, `FishingMenu.tsx`, `fishing*.ts`, `lagoon*.ts`, `voyage*.ts`, `pond*.ts`, `rod*.ts`, `sunset-catch/`.
- **Phần chơi cầu lông**: `rally.ts`, `stroke.ts`, `feel.ts`, `game.ts`, sân/đối thủ/VFX cầu lông. Chỉ chạm tới `courtMenu` như *cửa vào sảnh* (menu ngoài trận).
- Không đổi luật/cân bằng của đua (`grandPrix.ts`: path, giá thưởng, seed, tốc độ, va chạm), không đổi giá Xu/sản phẩm, không deploy/push.

**Ràng buộc kỹ thuật (theo AGENTS.md):**
- Không thêm dependency (không framer-motion, không icon library).
- Per-frame mới phải nằm trong `*.hot.ts`, zero allocation trong hàm (AST check `src/hot.test.ts`); VFX dùng pool dựng sẵn, scratch vector ở module scope.
- Import Babylon tree-shaken; không thêm post-processing mới (dùng hạ tầng có sẵn: `GlowLayer`, `shadowGen`, `fxState` theo quality).
- UI copy ở `src/i18n.ts` (en + vi, test parity); mobile-first 390×844.
- Kết thúc mỗi phase: `npm test && npm run build && git diff --check`.

**Baseline cần biết trước:**
- Cây đang có thay đổi chưa commit ở `src/App.tsx`, `src/city.ts`, `src/style.css`: đã ẩn bớt chrome lobby khi đua, thêm bánh xe quay + bóng đổ mềm cho tay đua, và dọn một khối CSS trùng. Ảnh `scratchpad/screenshots/current-race-state.jpg` chụp trước thay đổi này (vẫn thấy chồng hoạt động khi đang đua).
  → **Việc đầu tiên của UX-0:** tách/commit phần đang có thành commit riêng (`fix(race): hide lobby chrome during race`) rồi mới làm tiếp, không trộn vào các phase sau.
- Kích thước đã đo trên cây hiện tại: vòng đua `trackLength() = 749.3 m`; **451 slab**; **1.366 mảnh ray/girder**; **11 tảng đá**; **50 đồng** (12 đồng dưới nước); **3 tay đua**. Mặt đường sinh ~**3.400 mesh tạm** (451×4 mảnh + ~226 vạch tim + 1.366 ray/girder) rồi **gộp vào `fillersMerged`** (một mesh duy nhất, 0 draw call thêm); 50 đồng và 3 tay đua (~17 mesh/tay đua) là mesh rời; `city.extra` chứa tay đua/cư dân/xe chè chứ không chứa slab.

---

## 1. Kiểm kê menu/layout hiện tại

Đếm theo bề mặt người chơi thấy, không tính HUD trong trận cầu lông và toàn bộ Sunset Catch.

### 1.1 Lobby / đi bộ ngoài trời

| # | Thành phần | Chỗ | Nguồn |
|---|---|---|---|
| 1 | Joystick ảo 108px | dưới-trái | `App.tsx` `.virtual-joystick` |
| 2 | 3 nút camera ↺ − + (44px) | trên-trái | `App.tsx` `.lobby-zoom` |
| 3 | Ví Xu (pill) → sheet ví | trên-phải | `App.tsx` `.wallet-pill`, `.sheet-overlay` |
| 4 | Nút ⚙ mở Game Menu | trên-phải dưới ví | `App.tsx` `.game-menu-button` |
| 5 | **3 nút dọc Arcade / Actions / Jump** (68px rộng) | trái, top 137 | `ArcadeHub.tsx` `.hub-launch`, `arcadeHub.css` |
| 6 | Club pill → hộp thoại phòng CLB | trái, top 72 | `ClubSession.tsx` `.club-pill`, `.club-dialog` |
| 7 | Banner địa điểm + chấm vùng (2s) | giữa, top 72 | `cityUi.tsx` `.city-place-banner` |
| 8 | Quest chip → tự đi tới | giữa, top 116 | `cityUi.tsx` `.city-quest-chip` |
| 9 | Tiêu đề session (sport/stage) | trái, top 72 | `cityUi.tsx` `.city-session-title` |
| 10 | **Chồng 4 thẻ hoạt động** (Quick Play, Ship Court, Fishing Spot, Wheelchair Race) | phải-dưới, rộng 188px | `App.tsx` `.activities` |
| 11 | Nút ngữ cảnh Enter Court / grip / juice / nursing | phải-dưới | `App.tsx` `.lobby-controls` |
| 12 | Action pill của CityUi (mua/nói/hái/…) | giữa, bottom 132 | `cityUi.tsx` `.city-action-pill` |
| 13 | Hint (desktop) | giữa, bottom | `App.tsx` `.lobby-hint` |
| 14 | Toast / bus / kite / awake pill | nhiều chỗ | `cityUi.tsx` |
| 15 | Game Menu (5 hàng + Resume) | modal | `App.tsx` `.game-menu-overlay` |
| 16 | Club dialog (tạo/vào, tên, mã) | modal | `ClubSession.tsx` |
| 17 | Sheet ví | modal | `App.tsx` `.sheet-overlay` |

### 1.2 Thành phố (CityUi) — 20 stop, 6 vùng

- `walkmap.cityStops` có **20 stop** (`grocery`, `pho`, `cho`, `am-thuc`, `square`, `garden`, `park`, `bus`, `san-khau`, `the-thao`, `vuon-rau`, `nursing`, `race`, `ba-sau`, `ong-tu`, `bin`, `chi-che`, `co-lan`, `chu-bay`, `khu-dan-cu`), 6 vùng (`food`, `shop`, `play`, `nature`, `home`, `sport`).
- **4 shop sheet** (cùng một khung `.city-shop-sheet`): tạp hoá, phở (2 bước: chọn món → bát → ăn), chợ, phố ẩm thực.
- **1 notice board** ở quảng trường: danh sách 8 bước nhiệm vụ + thả diều 1 Xu + **danh sách 3 game Arcade** (lặp lại hub).
- **6 thẻ dialogue NPC** (`ba-sau`, `ong-tu`, `bin`, `chi-che`, `co-lan`, `chu-bay`) + nút Next/Close (+ Give bánh mì).
- **1 nursing card** (bottom-left, không chuẩn sheet).
- **6 hành động tức thời** (garden, park, bus, san-khau, the-thao, vuon-rau) + **2 minigame overlay** (stage, the-thao smash) dùng `.city-fish-overlay`.
- **`khu-dan-cu` không có pill/hành động nào** (chỉ có banner) và không nằm trong quest — điểm chết.
- **`nursing` và `race` không do CityUi lo pill**: nursing dùng nút ở `lobby-controls`, race dùng thẻ trong `.activities`.

### 1.3 Cửa vào sân & phòng (chỉ menu ngoài trận)

- Court mode panel: Play Kiki, Kiki Challenge (chỉ khi đang trên tàu), Play Bruno (khoá + hint), Play 1v1, Back.
- PvP panel: Create Room, Join form (mã 4 ký tự), hộp phòng (mã, Copy invite, trạng thái, Ready, Leave Room).
- `.overlay` loading / preparing / failed / results; PvP countdown; `.score.pvp-hud` trên masthead.

### 1.4 Arcade Hub

- `.hub-launch` (3 nút) + `.hub-notice` (status/target/talk).
- `<dialog class="hub">` các trang:
  - **home**: 4 game (Skyline solo, Skyline 1v1, Five in a Row, Shared city) + Keyboard & controls + Hide rude gestures + Close.
  - **actions**: 7 cử chỉ (Jump, Punch, Slap, Dance, Spin, Push-up, Middle finger) + phím + Stop.
  - **controls**: 5 tab mode (City, Race, Badminton, Skyline, Board) × bảng gán phím, Swap, Restore.
  - **board**: Five in a Row — chọn chế độ (Practice, Resume, Vs computer Black/White, Easy/Normal/Hard), rồi bàn 15×15 + Place/Undo/Zoom/Restart/Modes.
  - **solo** (SkylineRound), **duel/city** (tạo/vào phòng), **match** (Ready/Forfeit + Skyline).
- FiveBoard/SkylineRound còn nhiều chữ tiếng Anh hard-code; chưa nằm trong danh sách `localizedScreens` của `src/i18n.test.ts`.

### 1.5 Đua xe lăn

- `.race-countdown` (3-2-1 phủ toàn màn + blur).
- `.race-hudbar`: text `🏁 Place x/3 · Lap 1/1` + progress 3 chấm + nút Quit.
- `.race-result-overlay .race-result-card`: hạng, Xu, câu mô tả, Play again / Thanks.
- `.race-stick-hint` có CSS nhưng **không được render** (dead CSS).
- Không có pause/settings trong đua; `Esc` = thoát ngay.

**Tổng cộng một màn lobby 390×844 có thể có ~15 control thường trực** (joystick, 3 zoom, ví, ⚙, 3 hub-launch, club pill, quest chip, 4 activities, hint desktop) + banner/toast chồng lên.

---

## 2. Đánh giá: vì sao đang rối

### R1 — Mật độ nút & chồng lấn trên 390×844 (P0)
- **Quest chip vs hub-launch:** `.city-quest-chip` chiếm top 116–160 (cao 44px), kéo gần hết bề ngang (`max-width: calc(100% - 24px)`, bắt đầu x=12); `.hub-launch` bắt đầu top 137, trái 8, rộng 68 → **chồng ~23px** ở góc trái (x 8–76) khi nhãn quest dài. Cùng lúc `.city-place-banner` (top 72, cao ~50) và quest chip (116+) có thể chồng vài px khi vừa vào chỗ mới; khi có club pill, banner bị đẩy xuống 164 nên hết chồng banner–chip, nhưng lại thêm một hàng nữa ở đỉnh.
- **Action pill vs chồng hoạt động:** `.city-action-pill` đặt `bottom: 132px` (cao 48 → vùng 664–712), `.activities` bắt đầu từ `bottom: 14` và cao ~170px (vùng ~660–830), rộng 188px ở phải (x 190–378). Khi pill hiện (đang đứng ở shop/NPC/hoạt động) nó chồng cả hai chiều lên thẻ hoạt động.
- **Awake pill vs ví:** `.city-awake-pill` (`top: 12; right: 12`) trùng đúng chỗ `.coin-hud` (`top: 12; right: 12`) và z-index thấp hơn (5 < 6) → pill "Tỉnh táo" gần như bị che, không đọc được.
- **Masthead / session title / banner:** `.city-session-title` (trái) và `.city-place-banner` (giữa) cùng hiện khi vào `the-thao`/`san-khau`; trên 360px hai cụm này chạm nhau.
- **Cao/thấp:** `.hub-launch` 3 nút (3×44 + gap) kéo dài từ 137 xuống ~280 — một cột menu dọc chiếm cạnh trái suốt lúc đi bộ, cạnh tranh với chính 3D.
- **Landscape ngắn (844×390):** chỉ `.court-mode-panel` có luật landscape; `.hub`, `.activities`, `.lobby-controls`, `.race-hudbar` không có → chồng nhiều hơn.

### R2 — Trùng lối vào & tên gọi (P0)
- **Quick Play** có 2 nơi: thẻ lobby → tự đi tới + vào trận; "Play Kiki" trong court mode sheet. Gần như cùng một hành động nhưng tên khác, vị trí khác, 1 chạm khác.
- **Arcade** có 3 nơi: cột `.hub-launch` "Arcade", mục "Arcade games" trong notice board, và 3 nút game trong hub home (Skyline solo/1v1, Five in a Row) — cùng một danh sách nhưng 3 kiểu trình bày; thêm phím `M`.
- **3 hệ phòng, 3 màn hình phòng khác nhau:** Court 1v1 (mã 4 ký tự, `?room=`), Skyline Duel/Shared City (mã 4 ký tự, `ArcadeHub`), Club room (mã 4–6 ký tự, `?club=`) — mỗi thứ có ô nhập, nút copy, trạng thái, ready/leave riêng. Người chơi không biết "Phòng" nào là gì.
- **Cài đặt bị xé 3 nơi:** Game Menu (movement/sound/effects/fullscreen/language), Arcade Hub → controls (key bindings 5 mode), Arcade Hub → home (hide rude gestures). Không có đường nào từ Game Menu sang bảng gán phím.
- **Tên chồng nghĩa:** "1v1" = sân cầu lông vs Skyline; "Shared city" vs "Club room"; "Arcade" = app name / hub / nút; "Actions" (cử chỉ) vs "Hoạt động" (activities); "Jump" là thực hiện cử chỉ ngay chứ không phải nhảy; "Lap 1/1" là thông tin vô nghĩa.

### R3 — Hệ modal manh mún (P0)
9 kiểu modal cùng tồn tại:

| Bề mặt | Kiểu | Focus trap | Esc | Bấm nền đóng | Radius | Nền |
|---|---|---|---|---|---|---|
| Game Menu | `div.game-menu-overlay` | có (Tab tay) | có | có | 16 | `var(--panel)` navy |
| Club room | `<dialog class=club-dialog>` | native | có | không | 18 | `var(--panel)` navy |
| Hub | `<dialog class=hub>` | native | `back()` | không | 22 | `var(--night)` navy |
| Wallet | `div.overlay.sheet-overlay` | không | không | không | không có CSS riêng (dùng `.panel`) | `var(--panel)` |
| City shop/board | `div.city-sheet-overlay` | không | không | không | 18 18 0 0 | `#132526f5` teal |
| City dialogue | `div.city-dialogue` (`aria-modal=false`) | không | không | không | 16 | `#132526f5` teal |
| Nursing card | `div.nursing-card` | không | không | không | 16 | `#132526f5` teal |
| Minigame overlay | `div.city-fish-overlay` | không | không | không | 16 | `#132526f5` teal |
| Race result | `div.race-result-overlay` | không | không | không | 16 | `#17261df5` xanh rêu |
| Court results / mode | `div.overlay .panel` | không | không | không | 8 | navy |

- z-index không theo thang: 2, 4, 5, 6, 7, 8, 9, 10, 30 + native dialog top-layer; `.arena > .overlay` z30 đè mọi thứ, còn `.city-dialogue` z9 có thể nằm trên `.city-shop-sheet` (z8) hay dưới `.overlay` (z10).
- `sheet-head` / `sheet-close` / `sheet` của sheet ví **không có CSS nào** trong `style.css` (chỉ dựa vào `.overlay .panel`), nên nút ✕ không có cỡ 44px và header không có style; đây là modal duy nhất gần như chưa được style.
- Không có một nguồn trạng thái duy nhất cho overlay: `arcadeController` không loại trừ `walletOpen`, `nursingOpen`, city sheet; `showGameMenu` có công thức riêng; `club-dialog` có `visible` riêng; `menuOpen`/`courtMenu.step` riêng; `gameMenuOpen`/`walletOpen`/`hubOpen`/`fishingOpen`/`raceRunning`/`raceCard` riêng → có thể mở 2 thứ cùng lúc (ví dụ nursing card + hub-launch vẫn bấm được; city sheet vẫn cho joystick đi sau lưng).
- Không có animations/backdrop nhất quán; error/loading/empty mỗi nơi một kiểu; một số sheet không khóa input đi bộ.
- **Chồng 2 lớp thật:** bấm Talk trong shop sheet (grocery/phở) mở `.city-dialogue` (z9) ngay trên `.city-shop-sheet` (z8) đang mở — hai dialog cùng lúc, không cái nào đóng cái kia; bấm Talk trong minigame smash mở dialogue (z9) chồng lên `.city-fish-overlay` (z9).

### R4 — Lobby không có thứ bậc & thiếu wayfinding (P1)
- 15 control thường trực, trong đó "Jump" (cử chỉ) ngang hàng "Wheelchair Race" và "Quick Play"; thế giới 3D bị che ~một phần tư dưới-phải trên điện thoại.
- 20 stop thành phố chỉ được khám phá bằng cách đi ngẫu nhiên: chưa có **Map sheet "Phố Bình Minh"** và **Sổ Bình Minh** đã thiết kế trong `docs/BINH-MINH-CITY.md` §5–6. Quest chip chỉ dẫn tới 1 điểm; `khu-dan-cu` không có hành động; banner chỉ hiện khi đã vào nơi.
- "Notice board" nhồi 3 việc (nhiệm vụ, wish, arcade) → không rõ đâu là mục chính.
- Không có coach mark lần đầu (`badminton-arcade.onboarded` chưa được dùng); người mới thấy 15 nút mà không biết bắt đầu từ đâu.

### R5 — HUD đua xe khó đọc & thiếu phản hồi (P1)
- Quit trong `.race-hudbar` có `padding: 4px 10px`, chữ 12px → cao ~24px, **nhỏ hơn 44px**; nằm sát nút dễ bấm nhầm giữa chuyến đua. `Esc` thoát ngay không hỏi.
- Text 12.5px một dòng nối chuỗi `Place · Lap · Underwater/Rock/Edge`; `Lap 1/1` luôn là 1/1 (vô nghĩa); progress 3 chấm 12px bị nút Quit che/đẩy (`padding-right: 78px`); không có thời gian, tốc độ, boost, best lap dù `RaceResult` đã có `bestLap`.
- Không có hướng dẫn lái trên cảm ứng: `.race-stick-hint` có CSS nhưng không được render; boost là "đẩy cần lên hết" không ai nói; joystick vẫn là joystick đi bộ (không đổi nhãn).
- Countdown phủ blur toàn màn, che mất đường xuất phát; không có đèn xanh/đèn GO trong 3D; 3 chấm dưới số là dư.
- Kết quả chỉ có hạng + Xu; không thời gian/thưởng/kỷ lục; không confetti/ăn mừng ở vạch đích.
- Chưa có pause/settings trong đua (không đổi được âm thanh/ngôn ngữ khi đang đua).

### R6 — Ngôn ngữ thị giác lệch (P1)
- 4–5 họ màu nền panel: navy `--panel #1c2c48`, `--night #151f33`, teal `#132526f5`, `#17261df5`, `#0e1f20`, `#151f33ed`; radius 6/8/10/12/16/18/22; bóng đổ/bevel khác nhau; chữ từ 700→900, 10px→32px không theo thang.
- Icon trộn SVG (`activities.svg`, `icons.tsx`) với emoji (🍜, 🪁, 🏁, 🪨, ×/✕/→/›/✓) → trông thiếu hoàn chỉnh.
- Sheet rộng 345 / 350 / 380 / 420 / 680 / 700; không có drag handle; animation không thống nhất.

### R7 — i18n & nhãn kỹ thuật (P1)
- `FiveBoard.tsx` và `SkylineRound.tsx` viết cứng tiếng Anh ("Five in a Row", "Practice · both colors", "Rival/You", "perfect", "Round 1/20", "lives", "floors", "Modes", "Undo", "Zoom", "Fit board", "Restart", "Drop · Space").
- `i18n.test.ts` chỉ quét `localizedScreens = ['./App.tsx', './ArcadeHub.tsx', './ClubSession.tsx', './ShotReview.tsx', './cityUi.tsx']` → hai file trên chưa được kiểm.
- Page "controls" gọi `text.arcade.modes[...]` (VI: Thành phố / Đua xe / Cầu lông / Skyline / Cờ) và `text.arcade.bindings[name] ?? name` — tên binding lạ sẽ rơi về tiếng Anh; `formatBestTime` trong `grandPrix.ts` viết cứng "Vòng … Tổng …" (chỉ test dùng, nhưng dễ bị lôi ra UI).
- Khi ở ngôn ngữ VI, nửa màn hình tiếng Anh (Five/Skyline/hub) → trải nghiệm "rối" nhất.

### R8 — Accessibility & chuyển động (P1)
- Chỉ hub, club dialog, game menu có quản lý focus/Esc; các sheet còn lại (`city-shop-sheet`, `city-dialogue`, `city-fish-overlay`, `race-result-overlay`, `.overlay .panel`) không focus vào tiêu đề/nút đầu, không trap Tab, không Esc, không trả focus về nút mở.
- `aria-modal` lúc true lúc false; `dialog` dùng native (tốt) nhưng phần lớn modal là `div role=dialog`.
- Motion: đã tôn trọng `data-reduced` ở race/kite/coin/panel, nhưng sheet mới/transition chưa có quy ước chung; `city-kite` 3.2s tự chạy.
- Tap target: `.race-quit` ~24px; các nút close khác đều 44px (tốt), trừ `.sheet-close` của sheet ví (không có CSS).

### R9 — Mobile nhỏ / ngang (P2)
- `.hub` `max-height: 96dvh` nhưng `.hub-inner` không có vùng cuộn; trang controls (5 mode × tới 13 hàng, mỗi hàng 44px) dài hơn màn hình 844 và cần cuộn mượt; `.five-grid` 15×15 trong `hub` có thể chạm đáy.
- `race-hudbar` ở top 60 trên màn 844, ở landscape 390 vẫn 60 + coin/ví; chưa có luật riêng landscape cho race/hub/activities.
- `openSheet` không dừng đi bộ: joystick vẫn đi sau sheet (z thấp hơn nên bị che, nhưng nếu chạm tay vào cạnh sheet thì vẫn di chuyển); `city-dialogue` cũng vậy.

### R10 — Thiếu lý do quay lại & "thu hút" (P2)
- Không onboarding; không bộ sưu tập tem/Sổ Bình Minh; nhiệm vụ chỉ hiện khi đi đúng chỗ; không có "daily" rõ; âm thanh/haptics chưa dùng cho Xu/coin; toast nằm lệch chỗ.

---

## 3. Hướng cải thiện menu/layout

### 3.1 Ba nguyên tắc

1. **Thế giới là menu.** Giữ 3D làm nhân vật chính; trên lobby chỉ có **tối đa 4 control thường trực**: joystick, ví, nút Menu ☰, một pill ngữ cảnh. Những gì không dùng ngay thì vào Menu hoặc ra thế giới.
2. **Một loại sheet, một lúc một cái.** Mọi modal chuyển sang một `<Sheet>` (dựa trên `<dialog>`), có **một stack overlay duy nhất**; mở cái mới thì đóng/cất cái cũ; không mở 2 sheet cùng lúc.
3. **Một ngôn ngữ thị giác.** Dùng token của `docs/UX-CONCEPT.md` (§6): `--bg #101c1e`, `--panel #132526f2`, `--lime #d3f65a` (hành động), `--amber #ffdc79` (Xu/nhiệm vụ), `--cyan #7ad0ff` (nước/sông), `--danger #ff5c52` (thoát), `--text #f4f9e9`, `--muted #a9bbb4`; radius 12/16/999; chữ 26/20/15/13/11; icon SVG, không emoji trong chrome.

### 3.2 Lobby mục tiêu (wireframe)

Điện thoại 390×844:

```
┌─────────────────────────────────┐
│ [● Phòng AB12]         🪙 28  ☰ │  ← chip phòng chỉ hiện khi vào phòng
│                   [🎯 Sổ BM 3/8] │  ← chip nhỏ dưới ví (tùy chọn)
│                                  │
│          (3D Bình Minh)          │
│                                  │
│          [Vào sân →]             │  ← MỘT pill ngữ cảnh, đáy giữa
│   (joystick)                     │
└─────────────────────────────────┘
```

- **Giữ thường trực:** joystick (touch), ví, ☰ Menu, pill ngữ cảnh.
- **Bỏ khỏi thường trực:** chồng 4 thẻ hoạt động, cột `.hub-launch` (Arcade/Actions/Jump), 3 nút zoom (thêm pinch 2 ngón trên canvas — hiện chỉ có wheel desktop — và đưa "Reset camera" vào Menu/Cài đặt), `.lobby-hint` (chuyển thành coach mark lần đầu), nút grip/juice (vào pill ngữ cảnh khi đứng cạnh quầy).
- **Khi đang ở phòng:** chip `● Phòng AB12` ở trên-trái (bấm vào mở sheet Phòng), thay `.club-pill` hiện tại.
- **Banner địa điểm** giữ nhưng 1.6s, ở top dưới ví; tự ẩn khi mở sheet.
- **Toast** một chỗ duy nhất: ngay dưới coin (top-center hoặc top-right dưới ví), 1.8s; bỏ `.city-bus-line`, `.city-awake-pill` (đưa trạng thái "Tỉnh táo" vào pill/túi đồ nhỏ cạnh ví), bỏ `.city-toast` ở bottom 190.
- **Pill ngữ cảnh** ưu tiên:
  1. Đang đứng ở stop/NPC: hành động của stop đó (`Mua`, `Gọi phở`, `Nói chuyện`, `Hái rau`, `Vào hát`, `Đập cầu`…).
  2. Ở cổng/trong sảnh/trên boong: `Vào sân` / `Vào sân trên tàu`.
  3. Có nhiệm vụ: `🎯 <tên ngắn> · <khoảng cách> m` (tự đi tới); bỏ `.city-quest-chip` riêng.
  4. Khi không có gì: `Chơi nhanh · Kiki` (tự đi tới sân rồi vào trận).
  - Khi đang tự đi tới: `Đang tới <đích>… ✕`; chạm joystick hoặc ✕ để hủy.
  - Chỉ **một** `.action-pill` trong DOM: `CityUi` và `App` dùng chung class; khi có stop thì `CityUi` render, khi không có thì `App` render.
- **Desktop:** ẩn joystick; hiện hint một lần đầu rồi thôi; phím `M` mở Menu, `E` tương tác, `Esc` đóng lớp trên cùng.
- **Nút "Quick Play" vẫn 1 chạm** nhờ pill mặc định; vẫn còn lối vào sân trong thế giới (cổng sân) như hiện tại.

### 3.3 Menu ☰: một sheet, 4 tab

Thay `<dialog class=hub>` + game menu + club + bảng gán phím + notice board bằng **một** `MenuSheet`:

| Tab | Nội dung | Ghi chú |
|---|---|---|
| **Chơi** | `Chơi nhanh · Kiki` (primary); `Thử thách Kiki ×N`; `Bruno` (khoá + điều kiện); `Sân 1v1` (phòng); `Sân trên tàu` (khi ở trên tàu/boong); `Vào sân` nếu đang xa | Dùng lại đúng nội dung `court mode` hiện tại, **một** component cho cả cổng sân và Menu; `Quick Play` chỉ còn một tên |
| **Phố** | Map 20 stop chia 6 vùng, khoảng cách, dấu nhiệm vụ; hàng ghim `Sân cầu lông`, `Bình Minh Arcade`; `Bảng tin`; `Sổ Bình Minh` (tùy chọn) | Thực hiện đúng "Map sheet" trong `docs/BINH-MINH-CITY.md` §6; chạm hàng → đóng sheet + tự đi (dùng `walkToCity`/`walkToShip`) |
| **Arcade** | Skyline solo, Skyline 1v1, Five in a Row, Shared City; `Cử chỉ` (gestures) | Trang game render trong cùng khung Sheet, có Back; bỏ `.hub-launch`, "Actions", "Jump" khỏi lobby |
| **Cài đặt** | Di chuyển (Vuốt/Kéo), Âm thanh, Hiệu ứng, Toàn màn hình, Ngôn ngữ, **Gán phím** (5 mode, kể cả Badminton), Ẩn cử chỉ thô, Reset camera | Gộp Game Menu + `controls` + hide-rude từ hub vào một chỗ; giữ nguyên logic `controls.ts` và test |

- Trang **Phố**:
  - Nguồn: `walkmap.cityStops` (20) + `cityZones` + `text.city.stops` + `questSteps`.
  - Thứ tự nhóm cố định: Ăn uống (`pho`, `chi-che`, `am-thuc`), Mua sắm (`grocery`, `cho`), Chơi (`square`, `san-khau`, `bin`, `ong-tu`), Thiên nhiên (`garden`, `park`, `vuon-rau`), Nhà (`nursing`, `ba-sau`, `bus`, `khu-dan-cu`, `co-lan`, `chu-bay`), Thể thao (`race`, `the-thao`).
  - Hàng: chấm vùng, **tên**, khoảng cách (m), dấu ✓/▶ nếu là bước nhiệm vụ; `khu-dan-cu` hiện như điểm dạo ("Khu dân cư · đi ngang") không có CTA giả.
  - Cuộn 1 cột, hàng 56px; tiêu đề nhóm 11px; đóng sheet khi chọn; trạng thái "Đang tới…" hiện ở pill ngữ cảnh.
  - Cần vị trí người chơi: thêm `getPlayerPosition()` (hoặc callback throttled 250ms) từ `lobby`; tính khoảng cách bằng helper thuần mới, chỉ tính khi sheet mở.
- **Bỏ "Arcade games" khỏi notice board** (về tab Arcade); notice board = 8 bước nhiệm vụ + wish (giữ nguyên hành vi/spend Xu).
- **Bỏ "Keyboard & controls" và "Hide rude gestures" khỏi hub home** (về tab Cài đặt).
- **Không đổi:** `courtMenu.ts` (state/step), logic phòng PvP, `cityGame.ts` (trừ helper mới thuần), phần thưởng Xu, `ArcadeHub` trang game.

### 3.4 `<Sheet>` dùng chung

Tạo `src/Sheet.tsx` + CSS `.sheet` (thay 9 kiểu modal):

- **Dựa trên `<dialog>`**: `showModal()` cho top-layer + nền inert + focus tự nhiên; `::backdrop` rgba(8,20,22,.62) + blur 6px nếu hỗ trợ.
- **Hình dạng:** `bottom` (mặc định dưới 720px / coarse pointer; cao tối đa 86dvh, radius 18 18 0 0, có drag handle) và `center` (≥720px hoặc landscape; rộng tối đa 460px, radius 16).
- **Header:** tiêu đề + chỗ trạng thái (Xu/mã phòng) + nút ✕ 44px; nút Back thay ✕ khi là lớp con (Board/Skyline, Phố → về tabs).
- **Cuộn:** phần thân cuộn riêng (`overscroll-behavior: contain`), header/footer cố định.
- **Đóng:** Esc, bấm nền (trừ khi có thay đổi chưa lưu), nút ✕/Back; trả focus về nút mở.
- **Chặn thế giới:** khi sheet mở, `controller.stopLobbyKeys()`/`clearKeys()`, joystick không nhận pointer; race/đua thì pause (xem GP-V2).
- **Motion:** trượt 240ms (bottom), fade+scale 180ms (center); `data-reduced` tắt animation; không có animation nào khác.
- **z-index:** native dialog đứng top-layer; HUD ngoài dialog dùng token `--z-hud: 5`, `--z-pill: 6`, `--z-banner: 7`, `--z-toast: 10` (không còn rải 2–30).
- **Chuyển đổi:** GameMenu → `Sheet center`; wallet → `Sheet bottom`; club → `Sheet center`; court mode/PvP → `Sheet bottom/center`; city shop/board → `Sheet bottom`; nursing → `Sheet bottom`; results/race result → `Sheet center`. **Không đổi sang modal:** dialogue card và 2 minigame overlay (đang không chặn đi bộ) — chỉ style lại bằng cùng token, focus vào nút Next/Go, Esc đóng, tránh modal.
- **Không đổi:** nội dung/flow của từng màn, chỉ thay khung; giữ tất cả aria label hiện có (sửa i18n nếu thiếu).

### 3.5 Tên gọi & copy (thống nhất)

| Chỗ | Hiện tại | Đề xuất EN | Đề xuất VI |
|---|---|---|---|
| Nút mở | Game Menu | Menu | Menu |
| Cột trái | Arcade | (bỏ) | — |
| Cột trái | Actions | Gestures | Cử chỉ |
| Cột trái | Jump | (bỏ; nằm trong Cử chỉ) | — |
| Hoạt động | Quick Play | Quick Play | Chơi nhanh |
| Court sheet | Play Kiki | Quick Play · Kiki | Chơi nhanh · Kiki |
| Court sheet | Play 1v1 | Court 1v1 | Sân 1v1 |
| Hoạt động | Ship Court | Ship Court | Sân trên tàu |
| Nút | Enter Court / Enter Ship Court | Enter Court / Enter Ship Court | Vào sân / Vào sân trên tàu |
| Hoạt động | Fishing Spot | Fishing Spot | Bến câu |
| Hoạt động | Wheelchair Race | Wheelchair Race | Đua xe lăn |
| Hub | Shared city | Shared City | Phố chung |
| Club | Club room | Club Room | Phòng CLB |
| Hub | Skyline · 1v1 | Skyline 1v1 | Skyline 1v1 |
| Hub | Skyline · Solo | Skyline Solo | Skyline một mình |
| Five | Modes | Back to modes | Chọn chế độ |
| Five | Practice · both colors | Practice · both sides | Tập · hai bên |
| Skyline | Rival / You / perfect / lives / floors / Round / Wind | localize hết | Đối thủ / Bạn / hoàn hảo / mạng / tầng / Vòng / Gió |
| Race | `Place x/3 · Lap 1/1` | `Place x/3` (bỏ Lap) | `Hạng x/3` (bỏ Vòng 1/1) |
| Race | Quit | Quit | Thoát |
| Race | Play again / Thanks | Race again / Thank the elders | Đua lại / Cảm ơn các cụ |
| Ví | wallet "xu" | Xu | Xu (giữ) |
| i18n | `formatBestTime` | thay bằng `text.race.best(lap, total)` | `Vòng … · Tổng …` |

- Giữ "1v1", "Xu", "ms" trong `allowedText` của test.
- Thêm `FiveBoard.tsx`, `SkylineRound.tsx`, `MenuSheet.tsx`, `Sheet.tsx`, `RaceHud.tsx` vào `localizedScreens` của `src/i18n.test.ts`; bổ sung key en+vi tương ứng; giữ test parity.
- Không đổi tên trong `walkmap.cityStops`/`npc` (chỉ nhãn hiển thị).

### 3.6 Bảng màu, chữ, chuyển động

- Thay nền panel navy/teal/rêu bằng **2–3 token** (`--panel #132526f2`, `--panel-2 #0e1f20`, `--raised #1b3839`); giữ main window là 3D.
- Primary = lime trên nền tối; Xu/nhiệm vụ = amber; nước/đua dưới nước = cyan; thoát = đỏ chỉ ở viền/nền nhạt, không dùng đỏ cho nút thường.
- Icon chrome = SVG (`icons.tsx`, `activities.svg`); giữ emoji cho 3D/minigame art.
- Type scale: 26/20/15/13/11; label 11px, tracking .08em; số Xu/thời gian/giao diện dùng `tabular-nums`.
- Motion: 120ms nhấn, 240ms sheet, 400ms banner; tất cả tắt khi `data-reduced`; không thêm hiệu ứng ngoài ý.
- **Không** thêm post-processing/font mới; chỉ CSS.

### 3.7 Onboarding & "thu hút"

- **First run:** 2 coach mark (joystick "Kéo để đi", pill "Chạm để vào sân") + 1 sheet chào ngắn (3 thẻ: Chơi / Phố / Arcade), chỉ hiện 1 lần; lưu `badminton-arcade.onboarded = 1`. Không modal giữa sân.
- **Sổ Bình Minh (tùy chọn, cần chốt sản phẩm):** 8 tem (mua, ăn, thăm, đua, hoa, diều, câu, ước); mở từ tab Phố; thưởng khi đủ tem (cần chốt, ví dụ 50 Xu); lưu `badminton-arcade.stamps`; helper thuần trong `cityGame.ts` + test.
- **Thẻ ngày:** tiến độ nhiệm vụ hiện ở pill/tab Phố; khi xong có banner nhỏ + thưởng; không popup chặn.
- **Toast nhất quán** ở trên, gần ví; âm thanh/haptic nhẹ cho Xu (nếu `navigator.vibrate` có và không reduced motion).
- **Chữ** ngắn, đời thường, nhất quán hai ngôn ngữ; tránh thuật ngữ nội bộ ("session", "entry card", "hub").

---

## 4. Đua xe lăn — đánh giá đồ họa

### 4.1 Đang có gì (đã kiểm)

- **Cung đường:** vòng kín **749.3 m**, xuất phát trong arena → phố trên cao → cua gắt/nhà phố → mui trời phía tây → vòng xoắn ốc trên biển → cú thả xuống biển (bank trái/phải, barrel roll) → đáy biển → dốc bãi biển → về arena (đường đến từ phía đông, đích cách mối nối ~13 m). **1 vòng**; 3 tay đua; 50 đồng; 11 tảng đá.
- **Chase camera** (`lobby.ts`): 7 m sau, 3.2 m trên, tránh crest bằng `chaseCamY`, tránh vật cản bằng `clipCamera`, xoay theo roll khi stunt; `raceCamBack ≥ 6`, `raceCamHeight ≥ 3` đang được test giữ.
- **Dưới nước:** sand bed, dốc bãi biển từng bậc, rong/san hô/cá bầy/sứa/cua/rùa/cá đuối, caustics, Snell window, godrays, bọt khí, foam khi lặn, splash, fog + clearColor chuyển dần, chất lượng theo governor.
- **Hạ tầng cảnh có sẵn:** `GlowLayer` chọn lọc trong `walkway.ts`, `shadowGen` + `sunsetKey`, gương mặt nước `oceanMirror`, ripple texture, sky dome gradient + `SunsetHaze` shader, `setEffects(shaderFx(level))`.
- **Luật/điều khiển:** drift theo cua, trượt theo dốc, boost ×1.35, dính mép/dừng đá, NPC tránh đá, thưởng hạng 30/15/5/2, lưu best lap/total.

### 4.2 Những chỗ đọc chưa tốt (xếp hạng)

| # | Vấn đề | Bằng chứng | Hậu quả | Ưu tiên |
|---|---|---|---|---|
| G1 | **Tay đua chìm vào nền đường** | `makeRacer` là ~17 khối nhỏ (12 khối thân + 4 bánh + bóng, thân ~0.42–0.44 rộng, cao ~1.2): thân `#4b5f7d`, xe `#6d6a63`, bánh `charcoal`; mặt đường `#3c4148` + lane `#5b5952`; blob shadow là hộp tối. Ảnh chụp: tay đua ~80–130 px trên ảnh 786×1706, chỉ thấy lưng/hộp tối. | Không đọc được hướng, thân, bánh; khó theo dõi 3 tay đua | **P0** |
| G2 | **FOV bị "phình" khi cầm dọc** | `lobby.frame()`: `camera.fov = max(0.89, 2*atan((0.57+…)/aspect))`; trên 390×844 aspect 0.462 → **~1.78 rad (~102°)** dọc; tại 7 m tay đua chỉ ~40–70 px CSS. | Cảnh bị éo, tay đua bé, không thấy đường phía trước | **P0** |
| G3 | **Mặt đường phẳng, thiếu dấu hiệu** | 451 slab 2 m, lane `#5b5952` trên nền `#3c4148` (tương phản thấp), vạch mép 8 cm, tim vàng cách quãng; không kerb, không chevron, không lưới xuất phát; ray lime cao 0.5 m đọc như tường chắn ngang tầm nhìn. | Đường không "kể" mình đang lên/xuống/cua; rail che cảnh | **P0** |
| G4 | **Không cảm giác tốc độ / boost** | Boost chỉ ×1.35 tốc độ; không đổi FOV, không vệt tốc độ, không bụi, bánh xe tối + nhỏ nên không thấy quay; HUD không có boost/tốc độ. | Chạy nhanh mà trông như đứng yên; boost vô hình | **P0** |
| G5 | **Va đá/mép chỉ có chữ** | `hudState.rock/edge/underwater` → App nối chữ vào cùng một dòng; không particle, không flash, không rung nhẹ, không dấu trên ray/đá. | Không hiểu vì sao bị dừng; cảm giác lỗi | **P1** |
| G6 | **Thiếu sáng/chiều sâu trên cạn** | Không shadow cho tay đua (mới chỉ blob WIP); không AO; ánh sáng 1 nguồn toàn cầu; "voxel sun" là hộp vuông 10.5 m + 2 halo vuông; nền trời gradient đẹp nhưng bị mặt trời vuông chi phối. | Cảnh phẳng, tay đua "dán" lên đường, mặt trời trông như placeholder | **P1** |
| G7 | **Khối lượng hình học & mesh rời** | Mặt đường ~3.400 mesh tạm được gộp vào `fillersMerged` (1 draw call, nhưng mesh gộp gồm cả thành phố + đường đua nên vertex tăng theo từng kerb, build lâu, shadow map phải vẽ lại toàn bộ); 50 đồng là 50 mesh rời ở scene root; 3 tay đua × ~17 mesh trong `city.extra`; đồ vật dưới nước động riêng. | Thêm chi tiết dễ làm tăng vertex/thời gian build; đồng/tay đua là draw call thật; không nên tách khỏi `fillers` | **P2** |
| G8 | **Countdown che mất đường, đích không có dấu ấn** | `.race-countdown` phủ blur toàn màn; finish chỉ là `lineMarker` + 2 đèn; không gantry/confetti; kết quả thiếu thời gian/thưởng/kỷ lục dù `RaceResult` có `bestLap`, `coins`. | Mất cảm giác "sẵn sàng"; kết thúc nhạt | **P2** |
| G9 | **Chưa dùng lợi thế có sẵn của walkway** | `GlowLayer` chỉ gồm đèn/cửa sổ/sun; ray/đèn/đồng/kerb đua chưa được thêm; `shadowGen` chưa có tay đua/đá; `fxState` bật/tắt theo quality. | Tốn công làm mới thay vì tận dụng; khó giữ 60fps | **P2** |

### 4.3 Hướng polish đồ họa (theo phase)

#### GP-V0 — Đo baseline (0.5 ngày)
- Chụp 6 điểm cố định trên vòng: xuất phát (trong arena), cầu phố, cua nhà phố, vòng xoắn ốc, cú thả, đáy biển, dốc bãi biển — ở 390×844 và 844×390, quality 0 và 2.
- Ghi lại: draw call, số mesh, p95 frame time (quality 0/1/2), FOV thực tế, kích thước tay đua trên màn.
- Ghi chú vật thể động cần giữ ngoài `fillers`: tay đua (`makeRacer` đẩy vào `extra`), động vật/rong/cá, đồng (ẩn khi nhặt), đèn ngọn hải đăng; mọi thứ động khác.

#### GP-V1 — "Đọc được tay đua & đường đua" (1–2 ngày)
1. **Tay đua:**
   - `racerMat(hex, glow)` (thêm tham số emissive) cho áo/mũ: áo lime/coral/sky + **emissive 0.18**; mũ trắng + viền lime cho player; tay áo trắng; giày trắng; bib sau lưng trắng **0.34×0.30** có số màu; hub bánh lime/trắng, lốp `#2c3036` thay `charcoal`; giữ front casters.
   - Thêm **vòng lime dưới tay đua** (torus phẳng, đường kính ~1.0, alpha .5, emissive .5) cho player; `CreateTorus` có sẵn import; đặt trong `root` để đi theo.
   - Thay blob shadow hộp bằng **đĩa mềm radial** (DynamicTexture 64×64 gradient, plane) hoặc giữ hộp nhưng giảm alpha; đặt dưới root.
   - `racers[i].scaling.setAll(1.12)` (hoặc scale từng phần) — kiểm tra không đổi va chạm/luật (visual only).
2. **Camera (giữ test):**
   - `raceCamBack: 7 → 6.4` (vẫn ≥ 6); `raceCamHeight` giữ 3.2 (≥ 3); `raceCamClearance` giữ.
   - **FOV đua riêng** trong `lobby.frame()`: khi `raceActive`, dùng `Math.min(walkFov, 1.0)` (hoặc `clamp(…, 0.90, 1.02)`), trả lại `walkFov` khi hết đua. Trên 390×844 zoom thêm ~1.6–1.8×; trên 844×390 giữ 0.89. Kiểm tra không cắt đường ở mọi khúc cua và test `grandPrix.test.ts` vẫn xanh.
   - Không đổi vị trí look-ahead 10 m vội; nếu cần, 8 m + thêm 1.2 m ngẩng lên theo dốc; kiểm tra `chaseCamY`.
3. **Đường:**
   - Tăng tương phản: road `#353a41`, lane `#64635c`, mép kem 0.12 m; tim vàng giữ.
   - **Kerb** ở đoạn cua gắt: dùng `Math.abs(turnDelta(beforeYaw, afterYaw)) > ngưỡng` hoặc `|turn|` từ `pointAt`; khối lime/kem xen kẽ 0.16×0.07×0.45 ở mép, chỉ ở đoạn cua (không phải mọi slab) để không tăng mesh nhiều.
   - **Giảm tường ray:** khi `elevated`, ray lime `h 0.5 → 0.28`, dày `0.14 → 0.10` (vẫn thấy rõ nhưng không che cảnh); girder sâu giữ nguyên.
   - **Lưới xuất phát** 3 ô ở vị trí stagger `[-6,-2,-4]` (vẽ bằng `part` sẵn có) và **gantry đích** (2 trụ + xà + biển ca-rô) tại `length - 13`, dùng `geometry.box`/`paint` hoặc `gymSign` nếu hợp; giữ 2 `lineMarker` hiện tại.
   - **Đồng:** tăng từ 0.24 → 0.32, thêm glow nhẹ (emissive) để dễ thấy; giữ cơ chế ẩn khi nhặt.
   - Không đổi va chạm/đường đi/độ rộng; `validateTrackPath` không bị ảnh hưởng (chỉ thêm khối trang trí ngoài đường).

#### GP-V2 — Cảm giác tốc độ & phản hồi (1–2 ngày)
1. **HUD & state:**
   - Thêm `boost` (boolean) và `speed` (m/s) vào `hudState` trong `city.ts` (mutate mỗi frame, không tạo object), trả ra `raceHud()`; App poll 120 ms thêm vào state `raceHud`.
   - `RaceHud` mới (component nhỏ + CSS): thanh trên chỉ gồm **Hạng** (lớn), **Vòng** (bỏ "/1"), progress 3 chấm, nút **Thoát 44px**; dòng trạng thái tách thành **pill riêng** (`🌊 Dưới nước`, `🪨 Vướng đá`, `⚠ Sát mép`) — không nối chữ; **boost bar** nhỏ cạnh joystick hoặc dưới progress (khi boost, đầy dần; không có số liệu mới).
   - `text.race` thêm nhãn mới (en+vi); race result thêm thời gian, thưởng, best lap (`text.race.time`, `prize`, `best`, `newBest`).
2. **Hướng dẫn lái trên cảm ứng:**
   - Dùng `.race-stick-hint` đã có CSS: render khi `raceRunning && coarse pointer`, hiện `← → lái · ↑ giữ để tăng tốc`; lưu `badminton-arcade.raceHint = 1` sau lần đua đầu; ẩn sau 2 lần đua hoặc khi chạm joystick.
   - Có thể thêm vòng chỉ dẫn quanh joystick (CSS `[data-race="true"]`) — không thêm nút mới.
3. **Boost/Impact VFX (pool, không post-process):**
   - `src/raceFx.hot.ts` mới: pool 24 mảnh (8 vệt sau bánh + 12 bụi cát + 4 lóe), scratch vector module scope; `stepRaceFx(dt, now, boost, edge, rock, speed)` zero alloc.
   - Boost: 2–3 vệt trắng-lime sau bánh + 6 bụi nhỏ, emit mỗi ~0.05 s khi boost.
   - Rock/edge: 6–10 bụi cát/kim loại tại vị trí tay đua + `hudState.rock` bật; nudge camera 80 ms (tắt khi reduced).
   - Đăng ký pool vào `extra`/scene, `setEnabled(false)` khi chưa dùng; tắt khi `lite`.
   - Có thể dùng lại pattern `splashes`/`bubbles`; không đụng `updateUnderwaterFx`.
4. **Countdown / đích / pause:**
   - Countdown: bỏ blur nền (hoặc giảm còn 40%), giữ số lớn; đèn trên 2 beacon xuất phát đổi xanh khi `countdown = 0` (trong `stepRaceFrame` theo `hudState.countdown`; không alloc).
   - Finish: pool 24 vuông giấy màu (giống splash) bật tại vạch đích khi `finishRace`; result card dùng `Sheet center` mới; thêm thời gian/thưởng/best.
   - **Esc = Sheet tạm dừng** (Tiếp tục / Thoát đua): cần dừng mô phỏng: thêm `racePaused` + `racePauseAt`; khi resume cộng bù `raceStartAt`, `lapStartAt`, `countdownUntil`, `lastFrameAt`; helper thuần `shiftRaceClock` trong `grandPrix.ts` + test (không đổi công thức); App mở `Sheet` với `paused = true`; `quitGrandPrix` chỉ gọi từ nút Thoát trong sheet. Nếu không muốn pause: Esc mở sheet xác nhận "Thoát cuộc đua?" (Tiếp tục / Thoát đua) và dừng mô phỏng trong lúc mở — vẫn cần shift clock.
   - Nút Thoát trong HUD mở cùng sheet xác nhận (Tiếp tục / Thoát đua), không thoát ngay.
5. **FOV kick boost** (giảm khi reduced): trong `lobby.frame()` khi `raceActive`, `fov = raceFov + (boost ? 0.045 : 0)`, ease 0.15 s; tắt khi reduced; không áp dụng khi vào/ra dốc.

#### GP-V3 — Ánh sáng, bầu trời & batching (1–2 ngày)
1. **Giữ kỷ luật batch hiện có (không refactor lớn):**
   - Xác nhận track đang đi qua `block()` với `fillers` (mặc định) → gộp vào `fillersMerged`. **Không tách** track ra mesh rời; mọi chi tiết mới (kerb, lưới, gantry) thêm bằng `block(..., fillers)` để vẫn 0 draw call thêm; theo dõi vertex count/thời gian build trước–sau (báo cáo), và `Mesh.MergeMeshes` đã có fallback 32-bit.
   - **Không đưa vào `fillers`:** tay đua (`makeRacer` đẩy vào `extra`), đồng (ẩn khi nhặt), động vật/rong/cá/sứa, đèn động, mọi thứ dùng `TransformNode` con. Không merge tay đua/đồng vào batch tĩnh.
   - Giữ nguyên `gpStats.slabs/railParts/coins`; báo draw call trước/sau.
2. **Dùng `GlowLayer`/`shadowGen` có sẵn:**
   - Thêm API `walkway.addGlow(mesh, factor)` (gộp vào `glowLayer.addIncludedOnlyMesh` + `glowFactors`); thêm ray/đèn xuất phát/đích/kerb/đồng (một mesh merge riêng) vào glow khi `fx.bloom && !lite`.
   - `walkway.addShadowCaster(racer.root)` cho 3 tay đua + đá + gantry (đã có API, lobby đang dùng cho player); tắt theo `fx.shadows`; giữ blob shadow nhẹ để không bao giờ "mất chân" khi quality thấp.
   - Kiểm tra `sunsetKey.shadowMaxZ`/`shadowMinZ` và vùng shadow phủ hết vòng đua (nếu shadow map chỉ phủ quanh lobby, cần mở rộng hoặc chỉ bật khi ở gần — đo trước).
3. **Mặt trời & trời:**
   - Đổi "voxel sun" vuông (`box` 10.5 m + 2 halo vuông trong `walkway.ts`, `venue.ts`) thành **bát giác 8 cạnh** (CreateCylinder 8 cạnh) hoặc đĩa tròn + 2 halo, giữ phong cách voxel; giảm glow factor 0.3 → 0.22; chụp cả sân cầu lông để không lệch.
   - Giữ sky dome + `SunsetHaze`; chỉ tăng nhẹ `fog`/màu theo độ cao nếu ảnh hưởng đẹp và không cắt tầm nhìn (không post-process).
4. **Dấu ấn điểm đua (tùy chọn):**
   - Thêm cheer bubbles/khán đài? Chỉ khi rẻ; ưu tiên sau.
   - Không thêm post-processing, không thêm texture lớn không cần.

#### GP-V4 — Nghiệm thu (0.5 ngày)
- Chạy `npm test`, `npm run build`, `git diff --check`.
- Ảnh 6 điểm × 2 khung × 2 quality trước/sau; p95 frame time trước/sau ở quality 0/1/2 (ghi rõ số đo, không hứa hão).
- Xác nhận: `raceCamBack ≥ 6`, `raceCamHeight ≥ 3`, `chaseCamY` vẫn vượt crest, `FOV` trả lại khi hết đua, `fov` ≤ 1.02 khi đua, tay đua không bị che bởi rail, không merge nhầm vật thể động.
- Cập nhật `docs/BINH-MINH-GRANDPRIX.md` (hoặc thêm mục "Visual polish") + 1 dòng trong `docs/ASSETS.md` nếu thêm asset (không cần asset mới).

---

## 5. Thứ tự, ước lượng, phụ thuộc

| Phase | Nội dung | Ước lượng | Phụ thuộc |
|---|---|---|---|
| UX-0 | Chốt WIP đang có (`fix(race)`); tách `shellUi.ts` thuần + test; gộp điều kiện hiển thị chrome/overlay; sửa chồng lấn cấp bách (awake/coin, quest/hub, quit 44px) | 0.5–1 ngày | — |
| UX-1 | `Sheet` + `MenuSheet` 4 tab; bỏ activities/hub-launch/zoom; pill ngữ cảnh; map Phố; gộp settings/controls | 2–3 ngày | UX-0 |
| UX-2 | Onboarding; Sổ Bình Minh (nếu chốt); toast/banner; polish màu/chữ/motion; i18n Five/Skyline/hub | 2 ngày | UX-1 |
| UX-3 | Phòng (3 loại) dùng chung `RoomSheet`; kết quả/PvP sheet; dọn CSS cũ; QA 4 khung | 1–2 ngày | UX-1 |
| GP-V0 | Baseline ảnh/đo | 0.5 ngày | UX-0 (WIP đã vào) |
| GP-V1 | Tay đua + FOV + đường + kerb/gantry | 1–2 ngày | GP-V0 |
| GP-V2 | HUD/state boost + hint + VFX + countdown/finish + pause | 1–2 ngày | GP-V1, UX-1 (Sheet) |
| GP-V3 | Kỷ luật mesh + glow/shadow + mặt trời | 1–2 ngày | GP-V1 |
| GP-V4 | Nghiệm thu, ảnh, đo, docs | 0.5 ngày | GP-V2, GP-V3 |

- UX-1 và GP-V1 có thể làm song song sau UX-0; GP-V2 chờ UX-1 để dùng `Sheet` cho pause/result.
- Mỗi phase là một PR nhỏ; không gộp UX và GP vào cùng commit.

---

## 6. Kiểm tra & tiêu chí nghiệm thu

### Lệnh bắt buộc mỗi phase
```bash
npm test
npm run build
git diff --check
```

### Test mới/ cập nhật
- `src/shellUi.test.ts` (hoặc `menu.test.ts`): `shellChrome(state)` trả về bộ chrome hiển thị (joystick, ví, menu, pill, chip phòng, banner, toast, overlay); test các cặp chồng lấn (race, hub, wallet, city sheet, court menu, nursing, fishing) → **không quá 1 overlay**; **không có activities/hub-launch/zoom khi race**.
- `src/cityMap.test.ts` (hoặc trong `cityGame.test.ts`): gom 20 stop đủ 6 vùng, không mất stop nào, `khu-dan-cu` có nhãn, sort theo khoảng cách, quest marker đúng.
- `src/raceFx.test.ts` (nếu thêm helper thuần): `shiftRaceClock` cộng bù đúng; pool không tạo mảng mới.
- `src/i18n.test.ts`: thêm `FiveBoard.tsx`, `SkylineRound.tsx`, `MenuSheet.tsx`, `Sheet.tsx`, `RaceHud.tsx` vào `localizedScreens`; bổ sung key en/vi; test parity vẫn xanh.
- `src/grandPrix.test.ts` / `src/invariants.test.ts`: giữ xanh; nếu đổi `raceCamBack` 6.4 vẫn qua `≥ 6`; thêm test cho `raceFov`/pause nếu có.
- `src/hot.test.ts`: `raceFx.hot.ts` phải qua AST zero-alloc.

### Kiểm tra tay (trình duyệt, 390×844, 360×640, 844×390, 1280×800)
- Lobby: đếm ≤ 4 control thường trực + pill; không đè chữ; mọi nút ≥ 44px; không tràn ngang.
- Từ mở link: vào Chơi nhanh ≤ 2 chạm; tới 1 trong 20 stop ≤ 3 chạm (Menu → Phố → hàng); đổi ngôn ngữ ≤ 3 chạm; gán phím ≤ 3 chạm.
- Mở sheet: Esc đóng, focus trả về nút mở, Tab không thoát ra ngoài, nền không nhận click, joystick không đi.
- Đua: ảnh 6 điểm; tay đua đọc rõ (màu/viền/vòng); FOV không "phình"; boost thấy được; Thoát 44px; Esc mở pause; kết quả có thời gian/thưởng/best; pause không làm sai giờ.
- Không thấy chrome lobby trong đua; không thấy text tiếng Anh khi chọn VI (trừ tên riêng/1v1/Xu).

### Chỉ số nên báo
- Trước/sau: số control thường trực lobby; số overlay tối đa; draw call vòng đua; p95 frame time quality 0/1/2; kích thước tay đua trên 390×844.
- **Chỉ báo số đã đo thật**; không báo "mượt hơn" nếu chưa đo.

---

## 7. Rủi ro & quyết định cần chốt

| Rủi ro / quyết định | Xử lý đề xuất |
|---|---|
| Bỏ chồng hoạt động làm người mới chậm vào trận | Pill mặc định = Chơi nhanh (1 chạm) + coach mark + tab Chơi; đo luồng mở link → rally ≤ 20s |
| `arcadeController`/overlay có nhiều nguồn | Một `overlay` state trong `App.tsx` (hoặc `shellUi.ts`) là nguồn duy nhất; các cờ cũ suy ra từ đó |
| Native `<dialog>` + `inert` khi hub mở | `Sheet` dùng `showModal()`; bỏ `inert` thủ công nếu trùng; kiểm tra focus khi đóng |
| Đổi cách gộp track làm hỏng vật thể động hoặc tăng draw call | Không đổi cách gộp: thêm chi tiết qua `block()` vào `fillers` (0 draw call thêm); chỉ tạo mesh glow riêng cho đèn/kerb/đồng; kiểm tra vertex/draw call trước–sau |
| FOV đua cắt mất đường ở portrait | Kẹp fov ≤ 1.02, kiểm tra 390×844 và 844×390 ở 6 điểm; giữ test camera xanh |
| Pause đua làm sai `seconds`/`bestLap` | `shiftRaceClock` thuần + test; chỉ pause khi mở sheet; `performance.now()` không nhảy trong lúc pause |
| Đổi mặt trời ảnh hưởng sân cầu lông | Sửa cả `walkway.ts` + `venue.ts`; chụp sân cầu lông trước/sau |
| i18n Five/Skyline tốn công | Làm sau UX-1, thêm vào `localizedScreens` khi đã đủ copy; không bỏ dở hai ngôn ngữ |
| **Cần chốt sản phẩm trước khi làm:** (1) bỏ hẳn 4 thẻ hoạt động, chỉ còn pill + Menu (đề xuất) hay giữ 1 lối tắt? (2) có làm Sổ Bình Minh 8 tem + thưởng 50 Xu không? (3) có pause đua bằng Esc hay chỉ xác nhận thoát? (4) có đổi "voxel sun" vuông → bát giác không? | Đề xuất: (1) pill + Menu, (2) có nếu chốt thưởng, (3) pause bằng Sheet, (4) bát giác |

---

## 8. Việc không làm

- Không đổi luật/cân bằng cầu lông, không sửa `rally.ts`/`stroke.ts`/`feel.ts`/`game.ts`.
- Không đụng Sunset Catch/fishing (kể cả `FishingMenu`, `SunsetCatch`).
- Không đổi giá/phần thưởng Xu, không reset dữ liệu người chơi, không đổi key localStorage hiện có (chỉ thêm key mới `onboarded`, `raceHint`, `stamps` nếu chốt).
- Không thêm post-processing mới, không thêm dependency, không commit `*.generated.ts`.
- Không deploy/push/commit khi chưa được phép.
