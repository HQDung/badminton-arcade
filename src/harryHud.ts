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
