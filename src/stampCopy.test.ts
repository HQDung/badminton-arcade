import { describe, expect, it } from 'vitest'
import { stampIds } from './cityGame'
import { copyFor, locales } from './i18n'

// The size of the book lives in exactly one place, stampIds. Copy that states a
// number of stamps has to agree with it, because the onboarding card, the wallet
// hints and the Stamp Book reward line are the first thing a new player reads.
// Functions are checked through their source, so a hardcoded count inside a
// template literal is caught without calling the function with guessed args.

function collectText(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value)
  else if (typeof value === 'function') out.push(Function.prototype.toString.call(value))
  else if (Array.isArray(value)) value.forEach((item) => collectText(item, out))
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectText(item, out))
}

// A count directly attached to the word for a stamp: "7 stamps", "7 tem".
const COUNT = /(\d+)\s*(?:stamps?|tem)\b/gi

describe('stamp copy agrees with the book', () => {
  it('states stampIds.length wherever it states a number of stamps', () => {
    const total = stampIds.length
    expect(total).toBeGreaterThan(0)
    for (const locale of locales) {
      const texts: string[] = []
      collectText(copyFor[locale], texts)
      let checked = 0
      for (const text of texts) {
        for (const match of text.matchAll(COUNT)) {
          checked += 1
          expect(Number(match[1]), `${locale}: "${text.slice(0, 90)}"`).toBe(total)
        }
      }
      // Guard against the check silently matching nothing in a locale.
      expect(checked, `${locale} stamp copy`).toBeGreaterThan(0)
    }
  })

  it('renders the tally with the real total', () => {
    for (const locale of locales) {
      const stamps = copyFor[locale].city.stamps
      expect(stamps.count(3, stampIds.length)).toContain(String(stampIds.length))
      expect(stamps.count(stampIds.length, stampIds.length)).toContain(`${stampIds.length}/${stampIds.length}`)
    }
  })
})
