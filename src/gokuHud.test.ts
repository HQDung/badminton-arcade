import { expect, it } from 'vitest'
import { gokuHudActions } from './gokuHud'

it('shows the Goku actions only for the selected sample and disables them while busy or unavailable', () => {
  expect(gokuHudActions({ selected: false, form: 'base', casting: false, available: true }))
    .toEqual({ transformVisible: false, kamehamehaVisible: false, transformDisabled: false, kamehamehaDisabled: false })
  expect(gokuHudActions({ selected: true, form: 'base', casting: false, available: true }))
    .toEqual({ transformVisible: true, kamehamehaVisible: true, transformDisabled: false, kamehamehaDisabled: false })
  expect(gokuHudActions({ selected: true, form: 'base', casting: false, available: false }))
    .toEqual({ transformVisible: true, kamehamehaVisible: true, transformDisabled: false, kamehamehaDisabled: true })
  expect(gokuHudActions({ selected: true, form: 'gold', casting: false, available: true }))
    .toEqual({ transformVisible: false, kamehamehaVisible: true, transformDisabled: false, kamehamehaDisabled: false })
  expect(gokuHudActions({ selected: true, form: 'transforming', casting: false, available: true }))
    .toEqual({ transformVisible: true, kamehamehaVisible: true, transformDisabled: true, kamehamehaDisabled: true })
  expect(gokuHudActions({ selected: true, form: 'gold', casting: true, available: true }))
    .toEqual({ transformVisible: false, kamehamehaVisible: true, transformDisabled: true, kamehamehaDisabled: true })
})
