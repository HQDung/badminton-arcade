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
