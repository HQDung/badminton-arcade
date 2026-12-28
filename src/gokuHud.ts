export type GokuHudState = {
  selected: boolean
  form: 'base' | 'gold' | 'transforming'
  casting: boolean
  available: boolean
}

export type GokuHudActions = {
  transformVisible: boolean
  kamehamehaVisible: boolean
  transformDisabled: boolean
  kamehamehaDisabled: boolean
}

export function gokuHudActions(state: GokuHudState): GokuHudActions {
  const busy = state.form === 'transforming' || state.casting
  return {
    transformVisible: state.selected && state.form !== 'gold',
    kamehamehaVisible: state.selected,
    transformDisabled: busy,
    kamehamehaDisabled: busy || !state.available,
  }
}
