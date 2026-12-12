/**
 * Which pointer the game is played with. Pure rules only (AGENTS.md §3A): no DOM,
 * no Babylon, so Vitest can cover them without a browser.
 */
export type InputMode = 'desktop' | 'touch'

export const finePointerQuery = '(pointer: fine)'
export const hoverQuery = '(hover: hover)'

/**
 * Desktop means a mouse that hovers over the page: it can steer a locked pointer.
 * A touch screen, or a device with no hover, keeps the joystick and drag gestures.
 */
export function resolveInputMode(finePointer: boolean, hover: boolean): InputMode {
  return finePointer && hover ? 'desktop' : 'touch'
}

/**
 * Clicking the club canvas locks the pointer on desktop only, and never while a
 * menu is holding the player's attention.
 */
export function canLockLobby(mode: InputMode, menuOpen: boolean): boolean {
  return mode === 'desktop' && !menuOpen
}

/**
 * Whether this click should ask the browser for pointer lock at all. No request
 * means no lock to wait for: the click keeps walking the avatar.
 */
export function shouldRequestLook(
  mode: InputMode,
  menuOpen: boolean,
  locked: boolean,
  supported: boolean,
  retryAt: number,
  now: number,
): boolean {
  return supported && !locked && now >= retryAt && canLockLobby(mode, menuOpen)
}

/**
 * Whether the click that went down steers the camera instead of walking. Only a
 * lock that was actually requested and has not failed may swallow the click: an
 * unsupported browser, the retry window after Esc, and a refused request all
 * leave click-to-walk working.
 */
export function lookTakesClick(granted: boolean, requested: boolean, failed: boolean): boolean {
  return granted || (requested && !failed)
}

/**
 * Locked-pointer movement goes through the same `rotateLobby` call as a drag, so
 * the lobby applies its own 0.008 / 0.004 scale (and sign) to both. Browsers can
 * report a missing or non-finite `movementX` / `movementY`; treat those as still.
 */
export function lookDelta(movementX: number, movementY: number): { dx: number; dy: number } {
  return {
    dx: Number.isFinite(movementX) ? movementX : 0,
    dy: Number.isFinite(movementY) ? movementY : 0,
  }
}
