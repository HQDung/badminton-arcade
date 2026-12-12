# Club lobby

The walkable 3D club house `CLB Cầu lông Khu phố` that the player enters after a match: free movement, camera zoom, and re-entry into the court.

## Sub-features

- Entry: from the post-match overlay, button `Về nhà thi đấu` switches to the lobby — root element carries `data-lobby="true"`, and the fixed bottom-right `.virtual-joystick` plus the `Thu phóng camera` controls appear (there is no `.lobby-heading` / walk-guide banner).
- Movement: `WASD` or arrow keys walk the avatar; on touch, dragging inside the fixed bottom-right `.virtual-joystick` moves the avatar (it sets `data-active="true"` and translates `.virtual-joystick-knob`), while dragging on the canvas orbits the camera.
- Camera zoom: buttons `−` (`aria-label="Thu nhỏ"`) and `+` (`aria-label="Phóng to"`) inside group `Thu phóng camera`, plus `Sau lưng` resetting behind the avatar.
- Court re-entry: when the avatar is inside the hall, button `Vào sân` appears and starts a match; pressing `KeyE` does the same.

## Desktop (mouse + keyboard)

`resolveInputMode` in `src/inputMode.ts` reads `(pointer: fine)` plus `(hover: hover)`: both true means desktop. On desktop the virtual joystick is absent (JS gate in `App.tsx` **and** the `@media (hover: hover) and (pointer: fine)` rule in `src/style.css`), `WASD`/arrows still walk, and a left click on the club canvas asks for pointer lock — afterwards mouse movement steers the camera through `rotateLobby`, Esc releases, and a click while locked does not walk the avatar. Menus, the gate approach, pause, finish and unmount all release the lock. If the lock is unsupported or refused, drag-to-orbit and click-to-walk behave exactly as before.

## How to get to it (user POV)

Finish a match, then tap `Về nhà thi đấu` on the results overlay.

## Driving it with openbot_browser

1. From a finished match, tap `Về nhà thi đấu`; confirm `data-lobby="true"`, the fixed bottom-right `.virtual-joystick`, and the `Thu phóng camera` zoom controls are present. Confirm there is no `.lobby-heading` or walk-guide banner in the DOM.
2. Hold `KeyW`/`ArrowUp` briefly; screenshot before/after showing the avatar moved. Repeat with `KeyA`/`KeyD` for strafe.
3. Dispatch a real touch drag with `pointerType: 'touch'` (`pointerdown` → several `pointermove` → `pointerup`) inside the fixed bottom-right `.virtual-joystick`; confirm it sets `data-active="true"`, the `.virtual-joystick-knob` translates with the drag, and the avatar moves. Run this step in a touch-emulation viewport (e.g. Playwright device emulation): a desktop browser reports `(pointer: fine)` and now hides the stick by design. Drag on the open canvas instead and confirm the camera orbits rather than the avatar moving.
4. Tap `Thu nhỏ` and `Phóng to`; confirm the camera distance changes. Tap `Sau lưng`; confirm the camera resets behind the avatar.
5. Walk into the hall until `Vào sân` appears; tap it and confirm a match starts. Re-enter the lobby, walk inside again, and press `KeyE` — confirm the same re-entry by keyboard.
6. Repeat the movement smoke at `360×640` and across one resize: joystick drags still register and no control is clipped.
7. Desktop check (desktop viewport, mouse emulation): confirm `.virtual-joystick` is absent and `.lobby-hint` reads "Click to look around · WASD walks". A click on the club canvas asks for pointer lock — in a real browser confirm `document.pointerLockElement` becomes the canvas, mouse movement turns the camera, and `Esc` releases it (the hint switches back). While locked, a click must not walk the avatar. Headless emulation cannot grant a lock: mark that part unverified, then confirm the fallback by dragging the unlocked canvas and clicking a spot, which must still orbit and walk.

## Gotchas

- The virtual joystick is `aria-hidden` — prove it visually (screenshot) and by avatar motion, not by ARIA.
- `Vào sân` only exists while the avatar is inside the hall; if it never appears after honest walking, that is a finding, not a skip.
- Keys are captured on `window`; make sure the browser tab — not an input or the devtools — has focus before sending them.
- iOS Safari handles touch-action and joystick-style drags differently; flag Safari-specific gesture behavior as unverified when the change touches input handling.
- Pointer lock needs a real browser and a user gesture: a headless click cannot prove it, and Chrome refuses a re-lock for about a second after `Esc` (the game then stays on the drag fallback until the next click).
