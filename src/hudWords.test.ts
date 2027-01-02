import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = ['src/style.css', 'src/hud.css', 'src/parkGuide.css'].map((file) => readFileSync(file, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '')
const app = readFileSync('src/App.tsx', 'utf8')

// Words laid over the scene one by one ran into each other: after the zombie game the park's guide lay under the name of the park.
it('whatever speaks up at the top of the city stands in one column and has no place of its own', () => {
  const column = app.slice(app.indexOf('className="hud-words"'), app.indexOf('<CemeteryOverlay'))
  for (const part of ['<GtaFeed', '<ParkGuide', '<GtaDistrictBanner', 'gokuButtons', 'setSafariWords', 'setPlaceWords']) expect(column).toContain(part)
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/(\.gta-feed|\.safari-notes|\.park-guide|\.city-place-banner|\.gta-district)(?![-\w])[^ ]*$/.test(selector.trim())) continue
    expect(body, selector.trim()).not.toMatch(/(^|[;\s])(position|top|bottom|left|right|inset)\s*:/)
  }
})

// On court Goku's buttons lay over the hearts, and a score of three digits over the run of hits.
it('on court and in the ring nothing at the top lies over its neighbour', () => {
  const rule = (sheet: string, selector: string) => sheet.split(`${selector} {`)[1]?.split('}')[0] ?? ''
  const goku = readFileSync('src/gokuGame.css', 'utf8'), ring = readFileSync('src/games/boxing/ui/boxing.css', 'utf8')
  expect(rule(goku, '.arcade:has(.masthead) .goku-actions')).toMatch(/top: calc\(var\(--safe-top\) \+ 222px\)/)
  expect(rule(css, '.arcade .score .solo-points')).toMatch(/var\(--digits/)
  expect(rule(css, '.arcade .score .solo-streak-col')).toMatch(/left: 6px/)
  expect(rule(ring, '.boxing-ko-toast')).not.toMatch(/position|top:/)
  const boxing = readFileSync('src/games/boxing/ui/BoxingGame.tsx', 'utf8')
  expect(boxing.slice(boxing.indexOf('className="boxing-heads"'), boxing.indexOf('className="boxing-banner"'))).toContain('boxing-ko-toast')
})

// On an iPhone "Go and help" was blue on coral: Safari's own colour for a button that names none.
it('no button is left to the blue an iPhone gives it', () => {
  expect(css).toMatch(/:where\(button:not\(:disabled\)\) \{ color: #000; \}/)
  expect(readFileSync('src/games/zombie-door/ui/raidScreen.css', 'utf8')).toMatch(/\.door-overlay \.door-go \{[^}]*[; ]color: #fff/)
})
