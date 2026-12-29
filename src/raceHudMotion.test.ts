import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('./hud.css', import.meta.url), 'utf8')

it('keeps race countdown dots and the coin label still in reduced motion', () => {
  expect(css).toMatch(/\.arcade\[data-reduced="true"\] \.race-countdown-dot\s*\{\s*transition:\s*none;/)
  expect(css).toMatch(/\.arcade\[data-reduced="true"\] \.gta-race-wallet \.wallet-floater\s*\{\s*animation-name:\s*none;/)
  expect(css).toMatch(/\.arcade \.gta-race-wallet \.wallet-floater\s*\{[^}]*animation-name:\s*race-coin-float;/)
})
