# QA Mốc 3

Chạy `npm run build` và `npm run preview -- --port 4173`. Mở `http://127.0.0.1:4173/` ở khung dọc 390 × 844, với dữ liệu trang mới. Ở nhà thi đấu chọn **Đi dạo → Đan vợt**, chờ Zinnia tới quầy, chọn **Nhận nhiệm vụ → Xem toàn sân**.

Chạy đoạn dưới trong console của trang, hoặc truyền biểu thức vào `evaluate` của trình duyệt OpenBot. Đoạn này chạy cả chuỗi trong trang, dùng đồng hồ mô phỏng và chạm vào các nút có sẵn. Có thể đợi bằng `await qa3.run`; đọc `qa3.trace` và `qa3.error` nếu gửi lệnh chạy từ xa. Muốn kiểm trực quan, giữ tab ở phía trước để trình duyệt cập nhật đủ khung hình.

```js
(() => {
  const origin = performance.now();
  const qa = window.qa3 = { now: origin, trace: [] };
  Object.defineProperty(performance, 'now', { configurable: true, value: () => qa.now });
  const frame = () => new Promise(requestAnimationFrame);
  qa.step = async (at) => {
    qa.now = origin + at;
    await frame();
    await frame();
  };
  qa.tap = (side) => {
    const event = new PointerEvent('pointerdown', {
      bubbles: true, isPrimary: true, pointerType: 'touch', button: 0,
    });
    Object.defineProperty(event, 'timeStamp', { value: qa.now });
    document.querySelectorAll('.tap-zone')[side].dispatchEvent(event);
  };
  qa.click = (label) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.innerText.startsWith(label));
    if (!button) throw new Error(`Thiếu nút ${label}`);
    button.click();
  };
  qa.run = (async () => {
    qa.click('Đập cầu');
    const deadline = Date.now() + 15_000;
    while (!document.querySelector('.tap-zone') && Date.now() < deadline) await frame();
    for (const [at, side] of [[4800, 0], [12100, 0], [18825, 1], [25550, 1], [32275, 0]]) {
      await qa.step(at);
      const precise = !!document.querySelector('.precision-open');
      if (precise !== (at !== 4800)) throw new Error(`Lệch cửa sổ tại ${at} ms`);
      qa.tap(side);
      await qa.step(at + 750);
      qa.trace.push(document.querySelector('.score')?.innerText);
    }
    await qa.step(33600);
    const result = document.querySelector('.results')?.innerText;
    if (!result?.includes('4–1') || !result.includes('Trái ✓ · Phải ✓') ||
        !result.includes('Đối thủ tiếp theo')) throw new Error(result ?? 'Thiếu kết quả');
    qa.trace.push(result);
  })().catch((error) => { qa.error = error.message; });
})();
```

- **Xem cú hụt**. Kỳ vọng tốc độ ×0.5, mốc đã chạm 4.720 ms, mốc nên chạm 5.120 ms và **Sớm 400 ms**. Với pha đầu không chạm, kiểm chữ **Chưa chạm**. Khi đồng hồ QA còn neo, dùng `qa3.step(39400)` để xem giữa đoạn hoặc `qa3.step(45300)` để xem sau khi cầu rơi.
- **Đánh lại quả này**. Nếu bắt đầu ở mốc QA 45.300 ms, chạy `await qa3.step(50420); qa3.tap(0); await qa3.step(51000)`. Kỳ vọng **Điểm luyện 100/100**, tỷ số vẫn 4–1. **Về kết quả** phải có **Thử lại**.
- **Đối thủ tiếp theo**. Xác nhận HUD chuyển sang Bruno. Nếu bắt đầu Bruno ở mốc QA 51.000 ms, `await qa3.step(78500)` đưa tới kết quả 0–4 khi bỏ cả bốn pha. Trước khi về quầy, chạy `delete performance.now` để khôi phục đồng hồ thật.
- **Về quầy nhận cán tím → Gắn cán tím**. Tải lại, vào **Đi dạo → Đan vợt**, chờ dòng **Zinnia đã gắn cán tím.**
