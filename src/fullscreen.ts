/**
 * Fullscreen rules only (AGENTS.md §3A): no DOM calls, so Vitest can cover
 * unsupported browsers, prefixed Safari and Esc exits without a browser.
 */
export type FullscreenState = 'unsupported' | 'off' | 'on' | 'other'

export type FullscreenDocument = {
  fullscreenEnabled?: boolean
  webkitFullscreenEnabled?: boolean
  fullscreenElement?: object | null
  webkitFullscreenElement?: object | null
}

/**
 * The real fullscreen element decides the state, so Esc and the browser's own
 * exit control update the menu exactly like our toggle does.
 */
export function fullscreenState(doc: FullscreenDocument, root: object | null): FullscreenState {
  const supported = doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true
  if (!supported) return 'unsupported'
  const element = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
  if (!element) return 'off'
  return root !== null && element === root ? 'on' : 'other'
}

export function fullscreenLabel(state: FullscreenState): string {
  if (state === 'unsupported') return 'Fullscreen unavailable'
  return state === 'on' ? 'Exit Fullscreen' : 'Enter Fullscreen'
}

/** Empty unless there is something plain to tell the player. */
export function fullscreenMessage(state: FullscreenState, refused = false): string {
  if (state === 'unsupported') return 'Fullscreen is not available in this browser.'
  if (refused) return 'Fullscreen was blocked. Allow it in your browser settings.'
  return ''
}
