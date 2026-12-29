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
