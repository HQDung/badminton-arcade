# Feature map — Badminton Arcade

## Baseline preconditions

- Preview server started and doctored per `../SKILL.md` (`verify-server.sh start` + `doctor` prints `OK:`).
- Browser at the primary mobile viewport `390×844` (`preset: "mobile"`), tab pointed at the run URL.
- Fresh baseline: `localStorage.clear()` then reload, unless the feature tests persistence itself.
- Loading overlay gone (`Đang mở sân đấu…` / `Đang chuẩn bị sân…` no longer in the DOM).

## Driving conventions

- Drive only what a player can reach: real buttons by their accessible names, real keys (`ArrowLeft`/`ArrowRight` on court, `WASD`/arrows/`KeyE` in the lobby), real pointer gestures. Never call game internals or seed state the UI cannot produce.
- Gesture coverage: dispatch real `PointerEvent` sequences (`pointerdown` → `pointermove` → `pointerup` with `pointerType: 'touch'`) for court swipes/drags and the lobby virtual joystick — desktop clicks and keys alone do not prove touch input.
- Viewport coverage: drive the primary `390×844` viewport AND the small-screen `360×640` viewport (`preset: "custom", width: 360, height: 640`), plus a resize check (`390×844` → `360×640` or portrait ↔ landscape) confirming the canvas resizes without clipping controls.
- After each action, read the resulting state (ARIA snapshot, visible text, `localStorage`) before claiming it.

## Proof and skip reporting

- Proven: action + resulting state captured as ARIA snapshot and screenshot (masthead `BADMINTON ARCADE` visible), saved to `/tmp/verify-badminton-arcade-evidence/<RUN_ID>/`, ending with `gl.getError() === 0` and zero console/page errors.
- For 3D/animation/particle changes a single frame is not proof: capture a multi-frame sequence (at least 2–3 screenshots across distinct states — e.g. live rally mid-flight, post-swing movement, post-match overlay).
- Desktop Chromium does not cover iOS Safari/WebKit quirks (touch-action, audio unlock, WebGL2 limits). When a change touches those areas, flag the Safari-specific risk as unverified in the report instead of claiming coverage.
- If a feature cannot be driven (missing control, blocked path, crash), report it as SKIP with the exact blocker — never mark it proven by construction or by reading code.

## Feature entry contract

Each feature file is: H1 title, one-paragraph summary, then exactly these H2 sections in order — `Sub-features`, `How to get to it (user POV)`, `Driving it with openbot_browser`, `Gotchas`. User paths and observable proof only; no implementation internals.

## Features index

- `court-rally.md` — the core match: 3D court vs Kiki, lanes, tap zones, live HUD, miss and retry.
- `settings-persistence.md` — footer settings toggles and their `localStorage` persistence across reload.
- `club-lobby.md` — the walkable club house: entry, movement, camera, re-entering a match.
- `grip-quest-and-counters.md` — Zinnia's two-corner grip quest and the juice counter.
- `lifecycle-and-perf.md` — full match loop, tab background/resume, frame-time sampling, network/console hygiene.
