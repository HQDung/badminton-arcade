// Pure rules for the lobby shell: which overlay owns the screen and which
// world chrome may stay visible. React reads this instead of keeping a
// separate visibility formula for every control. No DOM or Babylon imports.

export type ShellOverlay =
  | 'racePause'
  | 'raceResult'
  | 'raceEntry'
  | 'houseRoom'
  | 'onboard'
  | 'menu'
  | 'wheel'
  | 'arcade'
  | 'wallet'
  | 'stamps'
  | 'club'
  | 'pvp'
  | 'court'
  | 'nursing'
  | 'friends'
  | 'raid'
  | 'house'
  | 'fishing'
  | 'shop'
  | 'board'

export type ShellState = {
  walking: boolean
  raceRunning?: boolean
  racePaused?: boolean
  raceResult?: boolean
  raceEntry?: boolean
  /** The waiting room of a house guarded together. */
  houseRoom?: boolean
  onboard?: boolean
  courtMenu?: boolean
  pvp?: boolean
  menu?: boolean
  wheel?: boolean
  arcade?: boolean
  wallet?: boolean
  stamps?: boolean
  club?: boolean
  nursing?: boolean
  friends?: boolean
  raid?: boolean
  house?: boolean
  overThere?: boolean
  fishing?: boolean
  shop?: boolean
  board?: boolean
}

export type ShellChrome = {
  // The one overlay allowed on screen, highest priority wins.
  visible: ShellOverlay[]
  overlay: ShellOverlay | null
  // Every overlay requested this frame, in priority order (for diagnostics).
  requested: ShellOverlay[]
  // Normal walking chrome (no race, no overlay).
  lobby: boolean
  // A race is in progress with no sheet over it.
  racing: boolean
  // Walking view (banner, stop pill, toasts) exists; overlays may still cover it.
  city: boolean
  joystick: boolean
  wallet: boolean
  menuButton: boolean
  // The one context pill at the bottom (stop action, enter court, quest or
  // Quick Play); CityUi or App renders it, never both.
  pill: boolean
  roomChip: boolean
  banner: boolean
  toast: boolean
  // The 3D world (walking, joystick, click-to-walk, keys) accepts input.
  worldInput: boolean
  raceHud: boolean
}

// Highest priority first. A pause sheet owns the race; the result card owns
// the moment after the finish; the menu owns everything else.
const priority: readonly ShellOverlay[] = [
  'racePause',
  'raceResult',
  'raceEntry',
  'onboard',
  'menu',
  'wheel',
  'arcade',
  'wallet',
  'stamps',
  'club',
  'pvp',
  'court',
  'nursing',
  'friends',
  'raid',
  'houseRoom',
  'house',
  'fishing',
  'shop',
  'board',
]

export function requestedOverlays(state: ShellState): ShellOverlay[] {
  const open: ShellOverlay[] = []
  if (state.racePaused) open.push('racePause')
  if (state.raceResult && !state.raceRunning) open.push('raceResult')
  if (state.walking && state.raceEntry && !state.raceRunning) open.push('raceEntry')
  // The first-run welcome only appears while walking with nothing else open.
  if (state.onboard && !state.racePaused && !state.raceResult && !state.raceEntry) open.push('onboard')
  if (state.menu) open.push('menu')
  if (state.walking && state.wheel) open.push('wheel')
  if (state.arcade) open.push('arcade')
  if (state.walking && state.wallet) open.push('wallet')
  if (state.walking && state.stamps) open.push('stamps')
  if (state.walking && state.club) open.push('club')
  if (state.pvp) open.push('pvp')
  else if (state.courtMenu) open.push('court')
  if (state.walking && state.nursing) open.push('nursing')
  if (state.walking && state.friends) open.push('friends')
  // The flood after a lost level, and how to undo it.
  if (state.walking && state.raid) open.push('raid')
  if (state.walking && state.houseRoom) open.push('houseRoom')
  // Its cards are drawn only in the other world, so outside they must not hold the screen.
  if (state.walking && state.house && state.overThere) open.push('house')
  if (state.walking && state.fishing) open.push('fishing')
  if (state.walking && state.shop) open.push('shop')
  if (state.walking && state.board) open.push('board')
  return open
}

export function shellChrome(state: ShellState): ShellChrome {
  const requested = requestedOverlays(state).sort((a, b) => priority.indexOf(a) - priority.indexOf(b))
  const overlay = requested.length > 0 ? requested[0] : null
  const walking = state.walking
  const clear = overlay === null
  const racing = walking && state.raceRunning === true && clear
  const lobby = walking && !state.raceRunning && clear
  return {
    requested,
    overlay,
    visible: overlay ? [overlay] : [],
    lobby,
    racing,
    city: walking && !state.raceRunning,
    // During a race the thumbstick steers the chair and the coin keeps its place.
    joystick: walking && clear,
    wallet: walking && clear,
    menuButton: lobby,
    pill: lobby,
    roomChip: lobby,
    banner: lobby,
    toast: lobby,
    worldInput: walking && clear,
    raceHud: racing,
  }
}

export function canCompleteLobbyWalk(chrome: ShellChrome, studioOpen = false): boolean {
  return chrome.lobby && !studioOpen
}

export function canOpenFishing(chrome: ShellChrome, options?: { closingWheel?: boolean }): boolean {
  return chrome.lobby || (options?.closingWheel === true && chrome.city && chrome.overlay === 'wheel')
}
