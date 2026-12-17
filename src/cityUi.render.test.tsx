import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CityUi } from './cityUi'
import { newQuest } from './cityGame'
import { copyFor } from './i18n'
import { cityStops, type CityStop } from './walkmap'

describe('CityUi render', () => {
  for (const locale of ['en', 'vi'] as const) {
    it(`renders every stop without throwing (${locale})`, () => {
      for (const stop of [null, ...(Object.keys(cityStops) as CityStop[])]) {
        const html = renderToString(
          <CityUi stop={stop} wallet={{ xu: 20 }} owned={{}} quest={newQuest('2026-12-17')}
            onBuy={() => {}} onPho={() => {}} onAdvance={() => {}} onWish={() => {}} onFish={() => {}}
            text={copyFor[locale]} player={() => ({ x: 0, z: 0 })} />,
        )
        expect(typeof html, String(stop)).toBe('string')
      }
    })
  }
})

describe('CityUi hooks', () => {
  it('declares every hook before its early returns, so walking into a stop never changes the hook count', () => {
    const source = readFileSync(fileURLToPath(new URL('./cityUi.tsx', import.meta.url)), 'utf8')
    const start = source.indexOf('export function CityUi(')
    const early = source.indexOf('if (!visible) return null', start)
    expect(start).toBeGreaterThan(-1)
    expect(early).toBeGreaterThan(start)
    const after = source.slice(early)
    expect(after.match(/\buse(State|Ref|Effect|LayoutEffect|Memo|Callback|Reducer|Id)\(/g) ?? []).toEqual([])
  })
})
