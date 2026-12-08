---
name: verify-badminton-arcade
description: "Drive and verify Badminton Arcade (mobile-first 3D Babylon.js/React web game) in a real browser: launch an isolated preview server, run doctor checks, exercise mapped user journeys, capture screenshot/ARIA/WebGL evidence, and tear down cleanly."
---

# Verify Badminton Arcade

Prove the game works the way a player uses it: real browser, real touches and keys, observable state. Never trust "it builds" or self-reported success — capture evidence for every claim. The maintained feature map lives in `features/README.md`; drive each feature by its file there.

A build + vitest + one screenshot loop has five blindspots this skill exists to close: runtime frame-time stability, multi-viewport/touch coverage, multi-frame motion proof, full-lifecycle edge states, and bundle/network regression. `## Drive` and `## Evidence` below make each one explicit — do not skip them.

## Launch

```bash
npm run build   # skip only if dist/ is already built from this exact tree
RUN_ID=<id> PORT=<port> .agents/skills/verify-badminton-arcade/scripts/verify-server.sh start
```

The script prints `URL=`, `PID=`, `STATE_DIR=`, `EVIDENCE_DIR=`. Ready means both:

1. HTTP: `curl` returns the page with `<title>Badminton Arcade</title>` (the script polls this itself).
2. Browser: open the URL in `openbot_browser`, confirm a WebGL2 context exists (`document.createElement('canvas').getContext('webgl2')` non-null in page context) and the loading overlay (`Đang mở sân đấu…` / `Đang chuẩn bị sân…`) is gone.

## Doctor

```bash
RUN_ID=<id> PORT=<port> .agents/skills/verify-badminton-arcade/scripts/verify-server.sh doctor
```

Must print `OK: url=... pid=... sha=... evidence=...` followed by a `bundle:` readout of `dist/assets/*.js` sizes (largest chunk in kB, total JS) — record it in the evidence notes so PRs track bundle deltas. Then browser-level health:

- `gl.getError() === 0` on the game canvas context.
- Zero console errors, zero `pageerror`, zero unhandled promise rejections since load.
- Zero failed asset/network requests (`status >= 400`) — check `performance.getEntriesByType('resource')` or the network log.
- Mobile viewport `390×844` before driving anything.

## Drive

Use `openbot_browser` with the mobile preset `390×844` as primary. Start every run with `localStorage.clear()` + reload for a fresh baseline, unless the feature explicitly tests persistence.

Viewport coverage — all required, not optional:

- Primary `390×844` (`preset: "mobile"`).
- Small-screen `360×640` (`preset: "custom", width: 360, height: 640`) — at least a smoke pass of the feature you changed.
- One resize/orientation check (`390×844` → `360×640` or portrait ↔ landscape): the canvas resizes cleanly and no control (tap zones, HUD, footer, lobby buttons) is clipped.

Input coverage:

- Dispatch real `PointerEvent` sequences (`pointerdown` → `pointermove` → `pointerup` with `pointerType: 'touch'`) for court swipes/drags and the lobby virtual joystick — desktop clicks/keys alone do not prove touch input.
- Court: `ArrowLeft`/`ArrowRight` switch lanes; tap zones are buttons `Đánh góc trái` / `Đánh góc phải`; swipe/drag gestures depend on the movement setting.
- Lobby: `WASD` or arrow keys walk, `KeyE` enters the hall, pointer drag on the lower/left half moves the avatar, drag on the upper-right corner orbits the camera.
- Settings footer `Cài đặt chơi`: `Di chuyển`, `Âm thanh`, `Hoạt cảnh` toggles.

Runtime frame-time proof — for any hot-path, 3D, animation, or particle change, sample `requestAnimationFrame` deltas over a ~2s live rally window with `evaluate()`:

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

Save the result to `$EVIDENCE_DIR/perf.json` (or quote it in the evidence notes). `gl.getError() === 0` alone never proves performance.

## Evidence

Save everything under `/tmp/verify-badminton-arcade-evidence/<RUN_ID>/`. A feature is proven only when all of these hold:

- You drove the real user path — no calling internals, no seeding state the user cannot produce.
- Every claim pairs the action with the resulting state (e.g. "pressed `Đánh góc trái` → score output changed 0 → 1").
- Evidence includes an ARIA snapshot plus screenshots with the `BADMINTON ARCADE` masthead visible. For 3D/animation/particle changes, capture a multi-frame sequence (at least 2–3 screenshots across distinct states: live rally mid-flight, post-swing movement, post-match overlay) — a single static frame proves nothing about motion.
- Frame-time sample (`perf.json`: `frames`, `p50Ms`, `p95Ms`, `maxMs`) recorded for hot-path/3D changes.
- `localStorage` side effects checked explicitly where the feature persists (`badminton-arcade.movement`, `badminton-arcade.mute`, `badminton-arcade.reduce-motion`, `badminton-arcade.grip-quest`, `badminton-arcade.walk-guide`, `badminton-arcade.best-score`, `badminton-arcade.best-streak`).
- `gl.getError() === 0`, zero console errors, zero `pageerror`/unhandled rejections, and zero failed asset requests (`status >= 400`) at the end of the run.
- Bundle size summary from `verify-server.sh doctor` recorded in the notes.
- Desktop Chromium runs do NOT cover iOS Safari/WebKit quirks (touch-action, audio unlock, WebGL2 limits, background throttling). When a change touches input, audio, or GL code, flag the Safari-specific risk as unverified in the report — never claim coverage you did not run.

## Cleanup

```bash
RUN_ID=<id> PORT=<port> .agents/skills/verify-badminton-arcade/scripts/verify-server.sh stop
```

Close the browser tabs you opened. Never kill by process name (`pkill`, `killall`) — only the recorded PID. Evidence survives cleanup: `stop` never removes `EVIDENCE_DIR`.

## Helpers

| Command | Effect |
| --- | --- |
| `RUN_ID=x PORT=4173 verify-server.sh start` | Start isolated `vite preview`, print URL/PID/dirs |
| `RUN_ID=x PORT=4173 verify-server.sh doctor` | Read-only health check + bundle size readout, prints `OK:` or exact failure |
| `RUN_ID=x PORT=4173 verify-server.sh stop` | Kill recorded PID only, remove state dir, keep evidence |

Environment variables:

- `RUN_ID` (default `default`) — namespaces state and evidence; required for side-by-side runs.
- `PORT` (default `4173`) — must be free; `start` refuses if anything already listens.
- `EVIDENCE_DIR` (default `/tmp/verify-badminton-arcade-evidence/<RUN_ID>`) — override to relocate evidence.

## Isolation

Run side-by-side verifications by giving each run a distinct `RUN_ID` **and** `PORT` — state, logs, and evidence never collide. In the browser use a dedicated tab per run and `localStorage.clear()` before each fresh baseline so one run's settings cannot leak into another.
