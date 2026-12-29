# Badminton Arcade

Game cầu lông 3D **mobile-first**, chơi một tay ngay trên trình duyệt — mở link là vào khu sân ngoài trời, kết hợp không gian CLB 3D có thể đi dạo (lấy cảm hứng từ *Chợ MacLife*).

- **Bản chơi thử (Cloudflare):** https://badminton-arcade.badminton-arcade.workers.dev/
- **Repository:** https://github.com/HQDung/badminton-arcade

## Tính năng chính

- **[Bình Minh Arcade](docs/SOCIAL-ARCADE.md)** — Bấm Arcade hoặc M để chơi Skyline Duel một mình hoặc 1v1, chơi Five in a Row với máy hoặc tự luyện, vào thành phố chung và đổi phím. Mở Actions để tương tác với bạn bè và cư dân. Chế độ online cần máy chủ WebSocket.

- **[Sunset Catch](docs/SUNSET-CATCH.md)** — Chọn **Fish** ở quảng trường để chơi 68 màn Adventure tại 17 vùng nước. Chạm mặt nước để quăng hoặc thu cần, giữ và thả theo nhịp khi gặp boss. Mở **Stages** để xem bộ sưu tập, thử thách ngày hoặc chuyển sang Free Fishing.

- **Flappy Bird:** Đi tới biển "Kiếm lúa khum?" sau quán phở, hoặc chọn trong tab **Play**. Nhấp hoặc chạm để vỗ cánh; chim tự bay theo đường, bạn giữ độ cao để bay qua càng nhiều vòng càng tốt. Cứ 3 vòng có một đồng xu vào thẳng ví.

- **Vào sân:** Đi từ quảng trường ngoài trời qua cổng sân, chọn đấu với **Kiki** hoặc đấu **1vs1** qua phòng online.
- **Điều khiển một tay:**
  - Chế độ **Vuốt** (mặc định) hoặc **Kéo** tự do (chuyển đổi ở thanh cài đặt dưới màn hình) để di chuyển qua 3 làn sân (`trái / giữa / phải`), hoặc dùng phím mũi tên `←` / `→` trên desktop.
  - Chạm nửa trái / phải màn hình đúng nhịp để trả cầu vào góc tương ứng.
- **Cơ chế rally & cảm giác đánh:** Seed cố định (`rallySeed = 73129`), cửa sổ timing *Good / Perfect*, *Fire Smash* (tích 3 Perfect), *Clutch Save*, tăng tốc theo chuỗi, hiệu ứng áp lực và chuyển cảnh hoàng hôn → ban đêm theo chuỗi điểm.
- **Ba mạng mỗi lượt:** Mỗi lượt solo có 3 trái tim (♥); hụt cầu mất một mạng và chỉ kết thúc khi hết cả ba. Mỗi lần mất mạng có một nhịp nghỉ ngắn trước khi phát cầu lại.
- **Đối thủ Bruno:** Mở khóa sau khi đạt chuỗi ×10 hoặc 30 điểm trong một lượt. Bruno lên cầu nhiều hơn và đánh drive nhanh, phẳng hơn Kiki.
- **Điểm theo bậc chuỗi:** Hệ số ×1 / ×2 (từ chuỗi 5) / ×3 (từ chuỗi 10) nhân điểm mỗi cú trả, cộng thưởng góc mở; nhãn bậc *Warm-up / Flow / Pressure* hiện trên HUD.
- **Mục tiêu mỗi lượt:** 3 góc mở, chuỗi ×5 và một cú Fire Smash, hiển thị tiến độ ở màn kết quả cùng nút chơi lại đúng đối thủ vừa đấu.
- **Nhà thi đấu & sân trước 3D:** Chọn **Về nhà thi đấu** để đi dạo tự do trong sảnh, lối ra sân trước ven biển và ban công ngắm tàu thuyền; điều khiển bằng joystick ảo (góc dưới trái) trên cảm ứng, xoay camera bằng cách kéo, thu phóng, hoặc phím `WASD` / mũi tên + `E` tương tác. Trên desktop (chuột có hover): bấm vào canvas để khoá con trỏ, xoay camera bằng chuột, `Esc` để nhả — joystick ảo được ẩn và giữ nguyên `WASD` để đi.
- **Hoạt động trong CLB:** Ghé **Quầy căng vợt** để đổi giữa cán gốc và cán vợt tím (`#d899ff`), hoặc ghé **Quầy nước cam**.
- **Lưu cục bộ (không cần backend):** Kỷ lục điểm, kỷ lục chuỗi, chế độ di chuyển, âm thanh, giảm chuyển động và lựa chọn cán vợt được lưu trong `localStorage` (`badminton-arcade.*`).

## Tech Stack

| Thành phần | Công nghệ / Phiên bản (`package.json`) | Vai trò |
|---|---|---|
| Ngôn ngữ | TypeScript `^6.0.3` (`strict: true`, target `ES2022`) | Toàn bộ logic gameplay, scene 3D và UI |
| 3D Engine | `@babylonjs/core` `^9.38.0`, `@babylonjs/loaders` `^9.38.0` | Render WebGL (import tree-shaken theo từng module), tải GLB/glTF |
| Far looks | `meshoptimizer` `^1.3.0` (MIT) | Giảm tam giác cho cảnh ở xa trong worker, sai số dưới một điểm ảnh |
| Sunset Catch | Forma 0.4.2, Babylon.js, WebGL2, Canvas 2D, Web Audio | Model trực giao, ánh sáng dưới nước, ghép lớp hình ảnh và âm thanh theo sự kiện |
| UI Overlay | React `^19.3.1`, React DOM `^19.3.1` | HUD điểm số, hướng dẫn nhịp đánh, tap zones, kết quả, cài đặt |
| Build & Dev | Vite `^8.4.0` | Dev server, HMR, đóng gói static bundle (`dist/`) |
| Testing | Vitest `^5.1.2` | Unit tests logic thuần, AST check đường nóng `.hot.ts`, test rig với `NullEngine` |
| Asset 3D | Forma (`forma-3d@0.4.2`) + Python 3 (Pillow) | Nguồn `.forma` → `.glb` tối ưu; script nén nhân vật tùy chọn |

## Cài đặt & Chạy local (cho contributor mới)

### Yêu cầu
- **Node.js** (đang dùng v24.x / npm 11.x; khuyến nghị Node 20+) và **npm**
- Trình duyệt hỗ trợ **WebGL** và `DecompressionStream` (Chrome, Safari, Firefox, Edge bản mới)
- *(Tùy chọn)* **Python 3 + Pillow** nếu cần đóng gói bộ nhân vật Plumberry Plains Vol. 2 hoặc chạy script export model Forma

### Các bước chạy ngay

```bash
git clone https://github.com/HQDung/badminton-arcade.git
cd badminton-arcade
npm install
npm run dev
```

Mở URL Vite hiển thị (mặc định `http://localhost:5173/`). Chơi đơn không cần backend hoặc file `.env`. Để thử 1vs1 trên localhost, chạy thêm `npm run server` trong terminal khác (WebSocket mặc định `ws://localhost:8787`). Không bắt buộc tải thêm asset ngoài.

> **Lưu ý về 4 file `src/*.generated.ts` (Zinnia, Kiki, Bruno, Orson):**  
> Các file `src/zinnia.generated.ts`, `src/kiki.generated.ts`, `src/bruno.generated.ts`, `src/orson.generated.ts` được `.gitignore` để tuân thủ điều khoản bản quyền của gói *Plumberry Plains Vol. 2*. Khi clone repo sạch chưa có 4 file này, game vẫn build và chạy bình thường nhờ cơ chế fallback dựng nhân vật bằng hình học Babylon.js (xem `docs/ASSETS.md`).

### Các lệnh npm

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy Vite dev server |
| `npm run server` | Chạy WebSocket server cho 1vs1 local (mặc định cổng 8787) |
| `npm test` | Chạy toàn bộ test suite (`vitest run`) |
| `npm run build` | Kiểm tra type (`tsc --noEmit`) và build production vào `dist/` |
| `npm run preview` | Xem thử bản build production ở local |

### Cài đặt tùy chọn (3D Assets & Hình nhân vật)

- **Nhân vật Plumberry Plains Vol. 2 (tùy chọn):**  
  Tải ZIP từ [Plumberry Plains Vol. 2](https://chibipup.itch.io/plumberry-plains-vol-2-even-more-free-animal-friends-for-your-village) rồi chạy (cần `Pillow`):
  ```bash
  python3 scripts/prepare-zinnia.py /path/to/plumberry-plains-vol-2.zip
  ```
- **Bắt buộc dùng Forma 3D cho mọi sinh vật, boss và vật phẩm mới trong game.** Mỗi đối tượng phải có model riêng, được hiển thị trực tiếp khi chơi. Xem [quy trình thêm model và kiểm tra CI](src/assets/fishing/README.md).
- **Model Forma (`.forma` → `.glb`):**  
  Các file `.glb` đã được commit sẵn trong `src/assets/`. Khi chỉnh sửa file `.forma`:
  ```bash
  python3 scripts/export-forma-models.py src/assets
  node scripts/verify-forma-models.mjs
  ```

### Tham số URL hỗ trợ kiểm thử

- `?quality=1` .. `3`: Ép mức hạ chất lượng đồ họa của performance governor.
- `?courtArchitecture=original`: Dùng kiến trúc sân dựng bằng code thay cho model Forma.
- `?lobbyAvatar=duck` và `?lobbyClose=1`: Chỉ hoạt động ở `npm run dev` để so sánh nhân vật sảnh (`docs/ASSETS.md`).

## Cấu trúc thư mục

```text
badminton-arcade/
├── AGENTS.md                 # Context & quy tắc chuẩn cho AI coding agents
├── CLAUDE.md                 # Entrypoint cho Claude Code (tham chiếu AGENTS.md)
├── CONTRIBUTING.md           # Hướng dẫn đóng góp, kiểm thử & checklist PR
├── docs/
│   ├── HOT-PATH.md           # Quy tắc đường nóng .hot.ts và cấm cấp phát
│   ├── ASSETS.md             # Nguồn asset CC0, ghi chú đóng gói & điều khoản nhân vật
│   ├── QA-MOC-3.md           # Kịch bản QA deterministic qua browser console
│   └── FORMA-STEP-*.md       # Tài liệu đối chiếu & kiểm thử pipeline Forma
├── public/                   # Favicon
├── scripts/                  # Script Python/Node xử lý model Forma & Plumberry
└── src/
    ├── App.tsx, ShotReview.tsx, style.css   # Giao diện React & HUD tiếng Việt
    ├── game.ts, rally.ts, feel.ts, stroke.ts, walkmap.ts, outdoor.ts, gripQuest.ts, joystick.ts, courtGesture.ts, courtClock.ts, perf.ts
    │                                        # Logic thuần (không phụ thuộc Babylon/DOM)
    ├── court.ts, lobby.ts, gym.ts, venue.ts, courtyard.ts, walkway.ts, sunsetSky.ts, courtArchitecture.ts, athlete.ts, shuttle.ts, shuttleFire.ts, audio.ts
    │                                        # Lớp dựng cảnh & vòng lặp Babylon.js
    ├── *.hot.ts                             # Code chạy mỗi frame (bị cấm cấp phát bởi hot.test.ts)
    └── *.test.ts                            # Bộ kiểm thử Vitest (gồm hot.test.ts & stroke.test.ts)
```

## Deploy

Cấu hình Cloudflare Worker trong `wrangler.jsonc` phục vụ bản build `dist/` và WebSocket 1vs1 qua Durable Object. Chỉ deploy khi được yêu cầu hoặc cho phép rõ ràng. GitHub Pages chỉ phục vụ nội dung tĩnh và cần một WebSocket backend riêng để hỗ trợ 1vs1.

## Tài liệu liên quan

- [AGENTS.md](./AGENTS.md) — Ngữ cảnh dự án, kiến trúc và quy ước dành cho AI agents
- [CONTRIBUTING.md](./CONTRIBUTING.md) — Quy trình làm việc, kiểm tra trước khi push và PR checklist
- [docs/HOT-PATH.md](./docs/HOT-PATH.md) — Quy ước `.hot.ts` chống GC stutter mỗi frame
- [docs/ASSETS.md](./docs/ASSETS.md) — Giấy phép asset và quy trình xuất model
- [docs/QA-MOC-3.md](./docs/QA-MOC-3.md) — Kịch bản kiểm thử tự động trong trình duyệt
