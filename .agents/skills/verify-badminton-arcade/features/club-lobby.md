# Club lobby

The walkable 3D club house `CLB Cầu lông Khu phố` that the player enters after a match: free movement, camera zoom, and re-entry into the court.

## Sub-features

- Entry: from the post-match overlay, button `Về nhà thi đấu` switches to the lobby — root element carries `data-lobby="true"` and heading `CLB Cầu lông Khu phố` appears.
- Walk guide: first visit shows a one-time `role="status"` hint (`Kéo nửa dưới/trái để đi 360°, kéo góc trên phải để xoay camera.`); dismissed permanently via `badminton-arcade.walk-guide` in `localStorage`.
- Movement: `WASD` or arrow keys walk the avatar; on touch, dragging the lower/left half of the screen moves (virtual joystick appears at the touch origin), dragging the upper-right corner orbits the camera.
- Camera zoom: buttons `−` (`aria-label="Thu nhỏ"`) and `+` (`aria-label="Phóng to"`) inside group `Thu phóng camera`, plus `Sau lưng` resetting behind the avatar.
- Court re-entry: when the avatar is inside the hall, button `Vào sân` appears and starts a match; pressing `KeyE` does the same.

## How to get to it (user POV)

Finish a match, then tap `Về nhà thi đấu` on the results overlay.

## Driving it with openbot_browser

1. From a finished match, tap `Về nhà thi đấu`; confirm `data-lobby="true"`, heading `CLB Cầu lông Khu phố`, and (first visit) the walk-guide hint. Confirm `badminton-arcade.walk-guide` is written and the hint is gone on the next visit.
2. Hold `KeyW`/`ArrowUp` briefly; screenshot before/after showing the avatar moved. Repeat with `KeyA`/`KeyD` for strafe.
3. Dispatch a real touch drag with `pointerType: 'touch'` (`pointerdown` → several `pointermove` → `pointerup`) on the lower half of the canvas; confirm the virtual joystick element appears at the touch origin during the drag and the avatar moves. Drag the upper-right corner and confirm the camera orbits instead.
4. Tap `Thu nhỏ` and `Phóng to`; confirm the camera distance changes. Tap `Sau lưng`; confirm the camera resets behind the avatar.
5. Walk into the hall until `Vào sân` appears; tap it and confirm a match starts. Re-enter the lobby, walk inside again, and press `KeyE` — confirm the same re-entry by keyboard.
6. Repeat the movement smoke at `360×640` and across one resize: joystick drags still register and no control is clipped.

## Gotchas

- The virtual joystick is `aria-hidden` — prove it visually (screenshot) and by avatar motion, not by ARIA.
- `Vào sân` only exists while the avatar is inside the hall; if it never appears after honest walking, that is a finding, not a skip.
- Keys are captured on `window`; make sure the browser tab — not an input or the devtools — has focus before sending them.
- iOS Safari handles touch-action and joystick-style drags differently; flag Safari-specific gesture behavior as unverified when the change touches input handling.
