import { expect, it } from 'vitest'
import { shuttleCorkColor, shuttleFeatherColor } from './shuttleColors'

it('keeps the cork and feathers visually distinct', () => {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  }
  const light = luminance(shuttleFeatherColor)
  const dark = luminance(shuttleCorkColor)
  expect((light + 0.05) / (dark + 0.05)).toBeGreaterThan(7)
})
