# Court rally

The core game: a 3D badminton rally against Kiki that starts on its own, lane switching, corner shots, live scoring HUD, and the end-of-match summary with instant retry.

## Sub-features

- Auto-start: after load, the match vs Kiki begins without any menu tap.
- Lane switching: `ArrowLeft`/`ArrowRight` move the receiver between lanes; on touch, swipe left/right (movement mode `Vuốt`) or drag horizontally (mode `Kéo`).
- Corner shots: tap-zone buttons `Đánh góc trái` and `Đánh góc phải` (visible label `Đánh ↖` / `Đánh ↗`) swing toward that corner.
- Live HUD: score columns `ĐIỂM` (output with `aria-label="Điểm hiện tại"`, `aria-live="polite"`), `KỶ LỤC`, `CHUỖI` (`×n`).
- Miss summary: when a shuttle is dropped the match ends with overlay `Hết lượt!` (or `Kỷ lục mới!` on a new record), total points, and a miss reason.
- Retry: primary button `Chơi lại ngay`, or tapping anywhere on the results overlay outside the buttons (hint text `Chạm bất kỳ đâu để chơi lại ngay`).

## How to get to it (user POV)

Open the app URL. The court loads directly — no navigation. Play until a shuttle is missed to reach the summary.

## Driving it with openbot_browser

1. Wait for the loading overlay to disappear; screenshot the court with the HUD visible.
2. Press `ArrowLeft` then `ArrowRight`; confirm in the ARIA snapshot/screenshot that the receiver changed lanes.
3. Dispatch a real touch swipe on the canvas/tap zones — `pointerdown` → `pointermove` → `pointerup` with `pointerType: 'touch'` — and confirm the receiver steps a lane (mode `Vuốt`) or drags (mode `Kéo`).
4. Tap the button named `Đánh góc trái`, then `Đánh góc phải` when a shot is available; pair each tap with the resulting state (score output, streak badge `Chuỗi ×n`, or rally continuing).
5. Sample frame times during a live rally exchange with `evaluate()`:

   ```js
   () => new Promise((resolve) => {
     const deltas = []
     let last = performance.now()
     let count = 0
     const tick = (now) => {
       deltas.push(now - last)
       last = now
       if (++count < 120) requestAnimationFrame(tick)
       else {
         deltas.sort((a, b) => a - b)
         resolve({
           frames: deltas.length,
           p50Ms: deltas[Math.floor(deltas.length * 0.5)],
           p95Ms: deltas[Math.floor(deltas.length * 0.95)],
           maxMs: deltas[deltas.length - 1],
         })
       }
     }
     requestAnimationFrame(tick)
   })
   ```

   ~2s window; save the result to `$EVIDENCE_DIR/perf.json` (or quote it in the evidence notes). Hot-path/3D changes are not proven by `gl.getError() === 0` alone — frame-time stability is part of the proof.
6. Capture a multi-frame sequence, not one static frame: live rally mid-flight, post-swing movement, and the post-match overlay — at least 2–3 screenshots across distinct states.
7. Repeat the smoke of steps 2–4 at small-screen `360×640` and once across a resize (`390×844` → `360×640` or portrait ↔ landscape): canvas resizes cleanly, tap zones and HUD are not clipped.
8. Keep playing until the overlay shows `Hết lượt!`; capture the summary (points, `Kỷ lục tốt nhất`, `Chuỗi · Perfect`).
9. Tap `Chơi lại ngay`; confirm a fresh match starts (score reset, overlay gone). Finish one more match and tap empty overlay space instead — confirm the tap-anywhere retry also starts a new match.

## Gotchas

- Tap zones only exist while a swing is possible; between exchanges the buttons may be absent from the DOM — wait for the shuttle exchange rather than tapping blindly.
- The keyboard lane keys are ignored while the player cannot move; a key press with no visual change is not automatically a bug — check timing first.
- Score output is `aria-live`; assert on the `output` element value, not on transient badge animations.
- A single rAF-sampling window can include a one-off spike (shader compile, asset lazy-load); if `maxMs` is high but `p95Ms` is normal, re-sample once before calling it a regression.
- Desktop Chromium touch emulation does not reproduce iOS Safari quirks (touch-action, audio unlock); if the change touches gesture or audio code, flag Safari behavior as unverified.
