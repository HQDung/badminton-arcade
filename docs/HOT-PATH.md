# Đường nóng và kiểm tra cấp phát

- Code chạy mỗi khung hình hoặc mỗi nhịp nằm trong tệp có đuôi `.hot.ts`. Vòng `engine.runRenderLoop` ở `court.ts` hiện gọi các bước nóng trong: `voxelParticles.hot.ts` (`stepParticles`) và `atmosphere.hot.ts` (`stepNightFactor`). Cảnh ngoài trời còn chọn ô cần vẽ trong `meshCells.hot.ts` và giữ bóng đứng yên trong `stillShadows.hot.ts`.
- Trong `.hot.ts` cấm cấp phát bên trong thân hàm: `new`, literal mảng, literal đối tượng, hàm mũi tên, biểu thức hàm, lớp, chuỗi mẫu và spread. Chỉ được cấp phát ở phạm vi tệp, tức là chạy một lần lúc nạp.
- Cần đối tượng dùng lại thì khai báo scratch ở phạm vi tệp rồi ghi đè bằng `set`/`setAll`/`copyFromFloats` mỗi khung. Cần cấp phát theo sự kiện (sinh hạt, phát hiệu ứng) thì đặt ở tệp thường và gọi vào bước nóng chỉ bằng số.
- `src/hot.test.ts` quét mọi `.hot.ts`, báo `tệp:dòng` cho từng chỗ cấp phát trong thân hàm và `npm test` chặn lại.
- Đo đạc: bản thân điểm cấp phát không phải bằng chứng về giật hình. Muốn đổi thiết kế vì hiệu năng, đo p95 khung hình trước và sau trên máy thật.
