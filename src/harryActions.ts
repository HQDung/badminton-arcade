// Shared timed pose controller for the Harry Potter preset. Studio and the city
// both step one of these, so Aim, Fire, Reload and Special behave the same
// everywhere and can be tested without a scene. Every write goes into caller
// owned arrays, so the frame path can call it without allocating.
export type HarryHudState = {
  selected: boolean
  available: boolean
  aiming: boolean
  busy: boolean
}

export type HarryLiveState = Omit<HarryHudState, 'selected'>

export type HarryHudActions = {
  visible: boolean
  aimPressed: boolean
  aimDisabled: boolean
  fireDisabled: boolean
  reloadDisabled: boolean
  specialDisabled: boolean
}

/** Four action buttons, only while Harry is chosen and free to act in the city. */
export function harryHudActions(state: HarryHudState): HarryHudActions {
  const visible = state.selected && state.available
  const blocked = !visible || state.busy
  return {
    visible,
    aimPressed: state.aiming,
    aimDisabled: blocked,
    fireDisabled: blocked,
    reloadDisabled: blocked,
    specialDisabled: blocked,
  }
}

export type HarryAction = 'aim' | 'fire' | 'reload' | 'special'
export type HarryOneShot = Exclude<HarryAction, 'aim'>

export type HarryActionState = {
  /** The two-handed aim stance is latched on or off by Aim. */
  aiming: boolean
  action: 'none' | HarryOneShot
  startedAt: number
  /** The aim stance when the one-shot began, restored when it ends. */
  startedAiming: boolean
}

export const HARRY_FIRE_CARRY_TOTAL = 0.62
export const HARRY_FIRE_AIMED_TOTAL = 0.42
export const HARRY_RELOAD_TOTAL = 0.95
export const HARRY_SPECIAL_TOTAL = 1.28

export const H_PHASE = 0
export const H_TIME = 1
export const H_AIM = 2
export const H_RECOIL = 3
export const H_FLASH = 4
export const H_RELOAD = 5
export const H_SPECIAL = 6
export const H_TORSO_YAW = 7
export const H_BUSY = 8
export const H_BEAT = 9
export const H_POSE_COUNT = 10

export function createHarryActionState(): HarryActionState {
  return { aiming: false, action: 'none', startedAt: -1, startedAiming: false }
}

export function harryActionBusy(state: HarryActionState) {
  return state.action !== 'none'
}

function clamp01(value: number) {
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

function smooth(value: number) {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

/** Rise from 0 to 1 over `rise`, hold, then fall over `fall`. */
function beatWindow(seconds: number, start: number, rise: number, hold: number, fall: number) {
  if (seconds <= start) return 0
  if (seconds < start + rise) return smooth((seconds - start) / rise)
  if (seconds <= start + rise + hold) return 1
  return 1 - smooth((seconds - start - rise - hold) / fall)
}

/** A short flash envelope: fast rise, quick fall, zero afterwards. */
function flash(seconds: number, start: number, rise: number, fall: number) {
  if (seconds < start) return 0
  if (seconds < start + rise) return clamp01((seconds - start) / rise)
  if (seconds < start + rise + fall) return 1 - clamp01((seconds - start - rise) / fall)
  return 0
}

export function harryActionDuration(action: HarryOneShot, startedAiming: boolean) {
  if (action === 'fire') return startedAiming ? HARRY_FIRE_AIMED_TOTAL : HARRY_FIRE_CARRY_TOTAL
  if (action === 'reload') return HARRY_RELOAD_TOTAL
  return HARRY_SPECIAL_TOTAL
}

export function toggleHarryAim(state: HarryActionState) {
  if (harryActionBusy(state)) return false
  state.aiming = !state.aiming
  return true
}

export function startHarryAction(state: HarryActionState, action: HarryAction, now: number) {
  if (action === 'aim') return toggleHarryAim(state)
  if (harryActionBusy(state)) return false
  state.action = action
  state.startedAt = now
  state.startedAiming = state.aiming
  return true
}

export function cancelHarryActions(state: HarryActionState) {
  state.aiming = false
  state.action = 'none'
  state.startedAt = -1
  state.startedAiming = false
}

/** Writes the current pose weights into `out`; ends finished clips and restores their prior stance. */
export function stepHarryAction(state: HarryActionState, now: number, out: Float64Array) {
  out[H_PHASE] = 0
  out[H_TIME] = 0
  out[H_AIM] = state.aiming ? 1 : 0
  out[H_RECOIL] = 0
  out[H_FLASH] = 0
  out[H_RELOAD] = 0
  out[H_SPECIAL] = 0
  out[H_TORSO_YAW] = 0
  out[H_BUSY] = 0
  out[H_BEAT] = 0
  if (state.action === 'none') return

  const action = state.action
  const seconds = Math.max(0, (now - state.startedAt) / 1000)
  const total = harryActionDuration(action, state.startedAiming)
  if (seconds >= total) {
    state.aiming = state.startedAiming
    state.action = 'none'
    state.startedAt = -1
    state.startedAiming = false
    out[H_AIM] = state.aiming ? 1 : 0
    return
  }

  out[H_PHASE] = action === 'fire' ? 1 : action === 'reload' ? 2 : 3
  out[H_TIME] = seconds
  out[H_BUSY] = 1

  if (action === 'fire') {
    if (state.startedAiming) {
      // Already raised: recoil and flash only, no repeat of the lift.
      out[H_AIM] = 1
      out[H_RECOIL] = beatWindow(seconds, 0, 0.04, 0.0, 0.18)
      out[H_FLASH] = flash(seconds, 0.012, 0.022, 0.05)
      out[H_BEAT] = 1
    } else {
      // Carry: raise during 0..0.16, fire at 0.18, recover back down by 0.62.
      const lift = smooth(clamp01(seconds / 0.16))
      const lower = seconds > 0.34 ? 1 - smooth(clamp01((seconds - 0.34) / 0.28)) : 1
      out[H_AIM] = lift * lower
      out[H_RECOIL] = beatWindow(seconds, 0.17, 0.04, 0.0, 0.16)
      out[H_FLASH] = flash(seconds, 0.175, 0.02, 0.045)
      out[H_BEAT] = 1
    }
    return
  }

  if (action === 'reload') {
    out[H_AIM] = state.startedAiming ? 1 : 0
    out[H_RELOAD] = beatWindow(seconds, 0.0, 0.22, 0.40, 0.33)
    return
  }

  // Special: torso turns one way, first beat, turns the other way, second beat, settles.
  out[H_SPECIAL] = 1
  out[H_AIM] = state.startedAiming ? 1 : beatWindow(seconds, 0.02, 0.20, 0.72, 0.26)
  const turn = beatWindow(seconds, 0.0, 0.26, 0.08, 0.26) * -0.48
    + beatWindow(seconds, 0.34, 0.24, 0.10, 0.30) * 0.62
    + beatWindow(seconds, 0.70, 0.22, 0.0, 0.30) * -0.14
  out[H_TORSO_YAW] = turn
  const beatOne = beatWindow(seconds, 0.28, 0.04, 0.0, 0.17)
  const beatTwo = beatWindow(seconds, 0.70, 0.04, 0.0, 0.18)
  out[H_RECOIL] = Math.max(beatOne, beatTwo)
  const flashOne = flash(seconds, 0.285, 0.022, 0.05)
  const flashTwo = flash(seconds, 0.705, 0.022, 0.05)
  out[H_FLASH] = Math.max(flashOne, flashTwo)
  out[H_BEAT] = flashTwo > 0 || seconds > 0.52 ? 2 : 1
}
