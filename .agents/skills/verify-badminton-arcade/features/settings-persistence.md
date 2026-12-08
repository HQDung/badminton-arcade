# Settings persistence

The footer settings — movement mode, sound, and motion — toggle immediately and survive a page reload through `localStorage`.

## Sub-features

- `Di chuyển`: button in footer group `Cài đặt chơi` with `aria-label` `"Di chuyển, chế độ vuốt ba vùng"` or `"Di chuyển, chế độ kéo tự do"`; label shows `Vuốt` or `Kéo`. Persisted in `badminton-arcade.movement` (`swipe`/`drag`).
- `Âm thanh`: toggle with `aria-pressed`, shows `Bật`/`Tắt`. Persisted in `badminton-arcade.mute`.
- `Hoạt cảnh`: toggle with `aria-pressed`, shows `Bật`/`Tắt`; sets `data-reduced` on the root `main` element. Persisted in `badminton-arcade.reduce-motion`. Disabled when the system reports `prefers-reduced-motion: reduce` (title explains it follows the device setting).

## How to get to it (user POV)

The footer is visible on every screen at the bottom of the page — no navigation needed.

## Driving it with openbot_browser

1. Fresh baseline: `localStorage.clear()` + reload.
2. Tap `Di chuyển`; confirm the aria-label flips to `kéo tự do` and `localStorage.getItem('badminton-arcade.movement') === 'drag'`.
3. Tap `Âm thanh`; confirm `aria-pressed` flips, the label reads `Tắt`, and `badminton-arcade.mute` is set.
4. Tap `Hoạt cảnh`; confirm `aria-pressed` flips, `main[data-reduced]` becomes true, and `badminton-arcade.reduce-motion` is set.
5. Reload the page; confirm all three buttons still show the toggled state and the localStorage keys survived.
6. Toggle back and reload again to confirm round-trip both ways.

## Gotchas

- Assert on the aria-label/aria-pressed and localStorage keys, not on visual styling alone.
- The movement toggle changes how court gestures behave (`VUỐT`/`KÉO` verb in instructions) — a swipe in `Kéo` mode is expected to do nothing; that is not a failure of this feature.
- On a system with reduced motion enabled, `Hoạt cảnh` is disabled — if you cannot toggle it, check the emulated `prefers-reduced-motion` before reporting a bug.
