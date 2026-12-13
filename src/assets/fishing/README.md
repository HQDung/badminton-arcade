# Quy định Forma 3D

Mọi sinh vật, boss và vật phẩm mới trong game **bắt buộc có model Forma 3D riêng**. Model phải hiện trong lúc chơi, kể cả khi mắc câu và thoát câu. Có thể dùng chung bộ phận và vật liệu. Phải phân biệt được từng đối tượng qua hình dáng ở kích thước chơi trên điện thoại.

Canvas, SVG và sprite chỉ dùng cho giao diện, hiệu ứng, ghép lớp hoặc dự phòng khi thiếu WebGL, GLB đang tải hay gặp lỗi. Giữ đường dự phòng Babylon của dự án.

## Thêm model vào Sunset Catch

1. Dựng hình trong [forma/voyage.forma](forma/voyage.forma). Hướng bơi là +X, mặt nhìn về −Y, trục đứng +Z. Tâm ô thứ `i` ở `(4 * (i % 4), 0, -4 * floor(i / 4))`. Giữ cả biên chuyển động trong ô 4×4. Dùng tiền tố vật liệu `tail`, `fin`, `wing`, `pincer`, `arms` hoặc `disco` cho khớp và phát sáng.
2. Thêm tên loài, tên boss hoặc khóa vật phẩm từ [voyage.ts](../../voyage.ts) vào `cells` của [voyage.json](voyage.json) theo đúng thứ tự hình học. Cập nhật số tam giác, biên, vật liệu và điểm kiểm tra bề mặt. Giữ nguyên các ô cũ khi thêm ô mới.
3. Kiểm tra [lagoon.ts](../../lagoon.ts) và [lagoon.hot.ts](../../lagoon.hot.ts). Mỗi model cùng hiện trong một màn cần một ô hiển thị riêng. Hàng cuối hiện dành cho loài chính, boss, vật phẩm và sứa. Nếu thêm loại khác, mở rộng ánh xạ và test. Với gói mới, đăng ký cả script xuất và xác minh.
4. Chạy từ thư mục gốc và đưa nguồn, JSON, GLB cùng test vào một thay đổi.

```sh
python3 scripts/export-forma-models.py src/assets
node scripts/verify-forma-models.mjs
npm test
npm run build
git diff --check
```

CI chạy [lagoon.test.ts](../../lagoon.test.ts) để so khớp SHA-256 nguồn Forma, thứ tự ô trong GLB, danh mục và hình học thực tế của từng màn mở rộng. Sửa nguồn rồi quên xuất lại GLB sẽ làm test thất bại.

Trước khi bàn giao, kiểm tra 390×844 và 360×640, chuyển vùng, phản chiếu, nhịp boss, chế độ giảm chuyển động và trường hợp tải GLB thất bại. Ghi kích thước, số tam giác và nguồn vào [ASSETS.md](../../../docs/ASSETS.md).
