# Hướng dẫn đóng góp (Contributing)

Cảm ơn bạn đã đóng góp cho **Badminton Arcade**! Tài liệu này giúp bạn thiết lập môi trường, nắm quy ước code và kiểm tra trước khi mở Pull Request.

## 1. Thiết lập nhanh

```bash
git clone https://github.com/HQDung/badminton-arcade.git
cd badminton-arcade
npm install
npm test
npm run dev
```

- Game mở tại quảng trường ngoài trời; chơi đơn không cần backend. Để thử 1vs1 trên localhost, chạy thêm `npm run server` (mặc định `ws://localhost:8787`).
- Các file `src/{zinnia,kiki,bruno,orson}.generated.ts` nằm trong `.gitignore` vì lý do bản quyền của gói *Plumberry Plains Vol. 2*. Nếu chưa chạy `scripts/prepare-zinnia.py`, game tự động dùng nhân vật hình học Babylon.js thay thế và vẫn chạy, build, test đầy đủ.
- Nếu sử dụng AI coding agent (Codex, Claude Code, Antigravity, Cursor, OpenBot...), agent cần đọc [AGENTS.md](./AGENTS.md) ngay từ đầu để đồng bộ context dự án.

## 2. Quy ước kiến trúc & hiệu năng

- **Tách logic thuần khỏi renderer:** Logic luật chơi, tính điểm, timing, quỹ đạo, walkmap và joystick đặt trong các module TypeScript thuần (`src/*.ts`) không import `@babylonjs/core` hay DOM, kèm test trong `src/*.test.ts`.
- **Import Babylon.js dạng tree-shaken:** Luôn import theo đường dẫn module con (ví dụ `@babylonjs/core/Maths/math.vector`), không import trọn gói `@babylonjs/core`.
- **Đường nóng `.hot.ts` (xem [docs/HOT-PATH.md](./docs/HOT-PATH.md)):**
  - Hàm chạy mỗi frame trong `engine.runRenderLoop` phải nằm trong tệp `*.hot.ts`.
  - Cấm cấp phát trong thân hàm (`new`, `{}` , `[]`, `=>`, `function`, `class`, template string `` `${}` ``, `...`). Dùng biến scratch khai báo ở phạm vi module.
  - `src/hot.test.ts` quét AST toàn bộ `*.hot.ts` và sẽ làm fail `npm test` nếu vi phạm.
- **Giữ fallback cho asset 3D:** Mọi model `.glb` / `.glb.gz` nạp lười đều cần fallback hình học Babylon để game không lỗi khi mất mạng hoặc thiếu asset tùy chọn.
- **Ngôn ngữ giao diện:** Text hiển thị cho người chơi giữ bằng tiếng Việt, ngắn gọn, phù hợp màn hình dọc di động (`390 × 844`).

## 3. Làm việc với Asset 3D & Forma

- Không commit source asset hoặc các module sinh ra từ *Plumberry Plains Vol. 2* (`docs/ASSETS.md`).
- Khi chỉnh sửa file `.forma` trong `src/assets/**/forma/`, xuất lại `.glb` và chạy kiểm định hình học/vật liệu/anchor:
  ```bash
  python3 scripts/export-forma-models.py src/assets
  node scripts/verify-forma-models.mjs
  ```
- Mọi asset ngoài mới phải là CC0 hoặc cho phép nhúng hợp lệ, và phải ghi đầy đủ nguồn, license, ngày kiểm tra vào [docs/ASSETS.md](./docs/ASSETS.md).

## 4. Checklist trước khi tạo Pull Request

Chạy đầy đủ các bước sau sau chỉnh sửa cuối cùng:

1. `npm test` — toàn bộ test suite (bao gồm `hot.test.ts` và `stroke.test.ts`) phải pass.
2. `npm run build` — `tsc --noEmit && vite build` không có lỗi TypeScript hoặc bundler.
3. `git diff --check` — không có lỗi whitespace hay conflict marker.
4. Nếu có sửa UI / cảnh 3D: chạy `npm run preview`, kiểm tra trên viewport di động (`390 × 844`, DPR 2) và desktop; có thể dùng kịch bản trong [docs/QA-MOC-3.md](./docs/QA-MOC-3.md).
5. Commit theo phong cách rõ ràng (`feat:`, `fix:`, `perf:`, `refactor:`, `test:`, `docs:`).
