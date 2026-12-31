import { expect, it } from 'vitest'
import { harryHudActions } from './harryHud'

it('shows Harry\'s four action buttons only in the city when he is selected and free to act', () => {
  expect(harryHudActions({ selected: false, available: true, aiming: false, busy: false }))
    .toEqual({ visible: false, aimPressed: false, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
  expect(harryHudActions({ selected: true, available: false, aiming: true, busy: false }))
    .toEqual({ visible: false, aimPressed: true, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
  expect(harryHudActions({ selected: true, available: true, aiming: false, busy: false }))
    .toEqual({ visible: true, aimPressed: false, aimDisabled: false, fireDisabled: false, reloadDisabled: false, specialDisabled: false })
  expect(harryHudActions({ selected: true, available: true, aiming: true, busy: true }))
    .toEqual({ visible: true, aimPressed: true, aimDisabled: true, fireDisabled: true, reloadDisabled: true, specialDisabled: true })
})
