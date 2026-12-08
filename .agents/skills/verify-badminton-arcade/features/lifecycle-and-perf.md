# Lifecycle and perf

The full match lifecycle end to end — court → game over → lobby → re-entry → restart — plus the runtime health checks a static screenshot can never prove: frame times, tab background/resume, network and console hygiene.

## Sub-features

- Full match loop: initial rally → miss and game over (`Hết lượt!`) → `Về nhà thi đấu` (lobby) → `Vào sân` (court re-entry) → second round → `Chơi lại ngay` (restart into a fresh match).
- Tab background/resume: simulating `visibilitychange` (or blur/focus) does not freeze, crash, or break the loop with a dt spike on return.
- Frame-time sampling: `p50`/`p95`/`max` ms measured during an active rally.
- Network/console hygiene: zero failed resource requests (`status >= 400`), zero `pageerror`, zero unhandled promise rejections across the whole loop.

## How to get to it (user POV)

No special navigation — this is the ordinary shape of a play session: play, lose, walk back in, play again.

## Driving it with openbot_browser

1. Play the opening match to game over; capture the `Hết lượt!` overlay.
2. Tap `Về nhà thi đấu`; confirm the lobby (`data-lobby="true"`). Walk into the hall, tap `Vào sân`; confirm a new match starts.
3. Play the second round to game over; tap `Chơi lại ngay`; confirm an immediate restart (score reset, no overlay).
4. During a live rally exchange, sample frame times with `evaluate()`:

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

   Save the `{ frames, p50Ms, p95Ms, maxMs }` result to `$EVIDENCE_DIR/perf.json`.
5. Simulate backgrounding: `evaluate()` a `visibilitychange`/`hidden` shim (or use browser blur/focus), wait ~2s, return, and confirm the rally continues without a freeze and the next frame-time sample shows no sustained spike (one clamped catch-up frame is fine; repeated `maxMs` blowouts are not).
6. At the end, collect hygiene evidence:

   ```js
   () => ({
     failedResources: performance.getEntriesByType('resource').filter((e) => e.responseStatus >= 400).map((e) => e.name),
     transferTotal: performance.getEntriesByType('resource').reduce((n, e) => n + (e.transferSize || 0), 0),
   })
   ```

   plus the browser console/pageerror log: zero failed requests, zero `pageerror`, zero unhandled rejections. Save alongside `perf.json` in the evidence dir.
7. Record the bundle summary from `verify-server.sh doctor` (largest chunk and total JS) in the evidence notes.

## Gotchas

- `responseStatus` is only populated on some browser versions; if entries lack it, cross-check failed requests in the network/console log instead of trusting an empty array.
- One-off frame spikes on first rally (shader compilation, lazy GLB decode) are expected — judge regression on `p95Ms` and a second sample, not the first `maxMs`.
- The visibility shim does not perfectly reproduce a real OS-level backgrounding; treat it as smoke coverage and flag deeper background-throttle behavior (especially iOS Safari) as unverified.
- Do not prove the loop with a single final screenshot: capture each transition (game over, lobby, re-entry, restart) as its own frame.
