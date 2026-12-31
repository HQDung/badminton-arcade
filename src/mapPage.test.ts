import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('./hud.css', import.meta.url), 'utf8')

it('fills the whole screen like every other popup', () => {
  expect(css).not.toMatch(/\.sheet\.menu-sheet\.city-atlas-open\s*\{[^}]*width/)
})

it('keeps the go button on a phone held sideways, by standing it beside the map', () => {
  const sideways = css.slice(css.indexOf('A phone held sideways (short and wide)'))
  expect(sideways).toMatch(/\.arcade \.sheet \.city-atlas:has\(\.city-atlas-side\) \{ flex-direction: row;/)
  expect(sideways).toMatch(/\.sheet\.city-atlas-open \.sheet-frame \{ width: 100%/)
})

it('leaves room under the map on desktop, for the quest and for the go row of the other world', () => {
  expect(css).toMatch(/\.sheet\.city-atlas-open \.sheet-frame \{ width: min\(100%, 960px, max\(480px, 128dvh - 326px\)\)/)
  expect(css).toMatch(/\(orientation: landscape\) and \(min-height: 600\.02px\) \{\s*\.arcade \.sheet \.over-atlas \{ width: min\(100%, max\(100dvh - 440px/)
})
