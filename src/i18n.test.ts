import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { copyFor, defaultLocale, localeNames, localeStorageKey, locales, readLocale, type Copy } from './i18n'
import { defaults } from './controls'
import { groceryItems, phoMenu, questSteps, type NpcId } from './cityGame'
import { cityStops, type CityStop } from './walkmap'
import { gestures } from './skyline'

const screenSources = import.meta.glob(['./*.tsx', './multiplayer/park/*.tsx', './games/zombie-door/**/*.tsx', './games/wheelchair-race/**/*.tsx', './games/badminton/**/*.tsx', './games/cemetery/ui/*.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const localizedScreens = ['./GokuPreview.tsx', './KamehamehaPreview.tsx', './App.tsx', './ArcadeHub.tsx', './ParkSession.tsx', './multiplayer/park/ParkControls.tsx', './games/badminton/ui/ShotReview.tsx', './games/badminton/ui/BadmintonHud.tsx', './games/badminton/ui/BadmintonResult.tsx', './cityUi.tsx', './Sheet.tsx', './MenuSheet.tsx', './games/badminton/ui/CourtPane.tsx', './RoomSheet.tsx', './FiveBoard.tsx', './SkylineRound.tsx', './games/wheelchair-race/ui/RaceHud.tsx', './LazyChunk.tsx', './SplashScreen.tsx', './GtaRadar.tsx', './CityAtlas.tsx', './games/cemetery/ui/GhostBook.tsx', './games/cemetery/ui/CemeteryOverlay.tsx', './GtaWheelOverlay.tsx', './GtaStingerHud.tsx', './GtaFeedHud.tsx', './games/wheelchair-race/rendering/neon/NeonConcept.tsx', './CasiloOverlay.tsx', './XiDachTable.tsx', './HoldemTable.tsx', './TienLenTable.tsx', './BowlingTable.tsx', './XiangqiTable.tsx', './ChessTable.tsx', './games/zombie-door/ui/GuardHud.tsx', './games/zombie-door/ui/LevelMap.tsx']

// Paths plus the kind of each value, so a key added to one dictionary cannot
// be forgotten in the other.
function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'function') return [`${path}: function`]
  if (typeof value === 'string') return [`${path}: string`]
  if (typeof value === 'number') return [`${path}: number`]
  if (typeof value === 'boolean') return [`${path}: boolean`]
  if (Array.isArray(value)) return [`${path}: array`, ...shape(value[0], `${path}[]`)]
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key))
  }
  return [`${path}: ${typeof value}`]
}

function strings(copy: Copy): string[] {
  const out: string[] = []
  for (const [path, value] of Object.entries(copy)) {
    const walk = (node: unknown, at: string) => {
      if (typeof node === 'string') out.push(`${at}=${node}`)
      else if (Array.isArray(node)) node.forEach((child) => walk(child, at))
      else if (node && typeof node === 'object') {
        for (const [key, child] of Object.entries(node)) walk(child, `${at}.${key}`)
      }
    }
    walk(value, path)
  }
  return out
}

describe('UI locales', () => {
  it('defaults to English and falls back for anything unexpected', () => {
    expect(defaultLocale).toBe('en')
    expect(readLocale(null)).toBe('en')
    expect(readLocale(undefined)).toBe('en')
    expect(readLocale('')).toBe('en')
    expect(readLocale('en')).toBe('en')
    expect(readLocale('vi')).toBe('vi')
    expect(readLocale('VI')).toBe('en')
    expect(readLocale('fr')).toBe('en')
    expect(localeStorageKey).toBe('badminton-arcade.locale')
    expect(locales).toEqual(['en', 'vi'])
  })

  it('names each language in its own words', () => {
    expect(localeNames.en).toBe('English')
    expect(localeNames.vi).toBe('Tiếng Việt')
  })

  it('ships the same keys and kinds in both locales', () => {
    expect(shape(copyFor.vi).sort()).toEqual(shape(copyFor.en).sort())
  })

  it('never leaves a screen with an empty string', () => {
    for (const locale of locales) {
      for (const entry of strings(copyFor[locale])) {
        // An NPC stop has no tagline, so the place banner shows only its name.
        if (entry.startsWith('city.stops.') && entry.includes('.tagline=')) continue
        expect(entry.slice(entry.indexOf('=') + 1), entry).not.toBe('')
      }
    }
  })

  it('words the same action differently in each locale', () => {
    expect(copyFor.en.settings.sound).toBe('Sound')
    expect(copyFor.vi.settings.sound).toBe('Âm thanh')
    expect(copyFor.en.hud.points).toBe('POINTS')
    expect(copyFor.vi.hud.points).toBe('ĐIỂM')
    expect(copyFor.en.result.highScore(12)).toContain('12')
    expect(copyFor.vi.result.highScore(12)).toContain('12')
    expect(copyFor.en.result.highScore(12)).not.toBe(copyFor.vi.result.highScore(12))
  })
})

describe('English locale', () => {
  it('keeps Vietnamese words only for the names, dishes and places it borrows', () => {
    // People, dishes, currency and the district keep their Vietnamese names in
    // both locales; every other English word is plain English.
    const people = Object.values(copyFor.en.city.npc).flatMap((npc) => npc.name.toLowerCase().split(/\s+/))
    const borrowed = new Set([...people, 'bình', 'minh', 'xu', 'sành', 'bánh', 'mì', 'phở', 'tái', 'nạm', 'chè', 'sóng', 'tuấn', 'tour',
      // Casilô's brand and the Vietnamese game and floor names it keeps.
      'casilô', 'sảnh', 'mơ', 'tầng', 'bạn', 'thẩm', 'động', 'xì', 'dách', 'bàng', 'ngũ', 'linh', 'tiến', 'lên', 'cờ', 'tướng', 'vua'])
    for (const entry of strings(copyFor.en)) {
      const value = entry.slice(entry.indexOf('=') + 1)
      for (const word of value.split(/[^A-Za-z\u00C0-\u1EF9Đđ]+/)) {
        if (!/[\u00C0-\u1EF9Đđ]/.test(word)) continue
        expect(borrowed.has(word.toLowerCase()), `${entry}: ${word}`).toBe(true)
      }
    }
  })
})

describe('city content coverage', () => {
  it('names every stop the lobby can show', () => {
    for (const [stop, copy] of Object.entries(copyFor.en.city.stops) as [CityStop, Copy['city']['stops'][CityStop]][]) {
      expect(cityStops[stop], `stop ${stop} is not on the map`).toBeDefined()
      expect(copy.label).not.toBe('')
      expect(copyFor.vi.city.stops[stop].label).not.toBe('')
      expect(copyFor.vi.city.stops[stop].pill).not.toBe('')
    }
    expect(Object.keys(copyFor.en.city.stops).sort()).toEqual((Object.keys(cityStops) as CityStop[]).sort())
  })

  it('names every shop item and pho bowl', () => {
    for (const item of groceryItems) {
      expect(copyFor.en.city.items[item.id], item.id).toBeTruthy()
      expect(copyFor.vi.city.items[item.id], item.id).toBeTruthy()
    }
    for (const bowl of phoMenu) {
      expect(copyFor.en.city.pho[bowl.id].name).not.toBe('')
      expect(copyFor.vi.city.pho[bowl.id].name).not.toBe('')
    }
  })

  it('names every quest step and every person on the street', () => {
    expect(questSteps.map((step) => copyFor.en.city.quests[step.id]).every(Boolean)).toBe(true)
    const npcs = Object.keys(copyFor.en.city.npc) as NpcId[]
    for (const npc of npcs) {
      expect(copyFor.vi.city.npc[npc].name).not.toBe('')
      expect(copyFor.en.city.npc[npc].lines).toHaveLength(2)
      expect(copyFor.vi.city.npc[npc].lines).toHaveLength(2)
    }
  })

  it('names every gesture and gives it a reply line', () => {
    for (const gesture of gestures) {
      expect(copyFor.en.arcade.gestures[gesture], gesture).toBeTruthy()
      expect(copyFor.vi.arcade.gestures[gesture], gesture).toBeTruthy()
    }
    expect(copyFor.en.arcade.reply).toHaveLength(gestures.length)
    expect(copyFor.vi.arcade.reply).toHaveLength(gestures.length)
  })

  it('has an arcade label for every game and key mode', () => {
    for (const mode of ['solo', 'duel', 'board'] as const) expect(copyFor.en.arcade.games[mode]).toBeTruthy()
    for (const mode of Object.keys(defaults) as (keyof typeof defaults)[]) {
      expect(copyFor.en.arcade.modes[mode], mode).toBeTruthy()
      expect(copyFor.vi.arcade.modes[mode], mode).toBeTruthy()
      for (const binding of Object.keys(defaults[mode])) {
        expect(copyFor.en.arcade.bindings[binding], binding).toBeTruthy()
        expect(copyFor.vi.arcade.bindings[binding], binding).toBeTruthy()
      }
    }
  })
})

describe('localized screens', () => {
  it('keeps visible text and accessible labels out of hardcoded string literals', () => {
    const textAttributes = new Set(['aria-label', 'title', 'placeholder', 'alt'])
    const allowedText = new Set(['1v1', 'Xu', 'ms'])
    const comparisons = new Set<ts.SyntaxKind>([
      ts.SyntaxKind.EqualsEqualsToken,
      ts.SyntaxKind.EqualsEqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsToken,
      ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ])
    const offences: string[] = []
    for (const name of localizedScreens) {
      const source = screenSources[name]
      expect(source, name).toBeDefined()
      if (!source) continue
      const file = ts.createSourceFile(name, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
      const add = (node: ts.Node, what: string, value: string) => {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
        offences.push(`${name}:${line + 1} ${what} "${value}"`)
      }
      const visit = (node: ts.Node) => {
        if (ts.isJsxText(node)) {
          const value = node.getText(file).replace(/\s+/g, ' ').trim()
          if (/[A-Za-z]/.test(value) && !allowedText.has(value)) add(node, 'text', value)
        }
        if (ts.isJsxAttribute(node) && textAttributes.has(node.name.getText(file)) && node.initializer) {
          const attribute = node.name.getText(file)
          if (ts.isStringLiteral(node.initializer)) {
            if (/[A-Za-z]/.test(node.initializer.text)) add(node, attribute, node.initializer.text)
          } else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
            const scan = (child: ts.Node) => {
              if (ts.isStringLiteral(child) || ts.isNoSubstitutionTemplateLiteral(child)) {
                const parent = child.parent
                const compared = parent !== undefined && ts.isBinaryExpression(parent) && comparisons.has(parent.operatorToken.kind)
                if (!compared && /[A-Za-z]{2,}/.test(child.text)) add(child, `${attribute} string`, child.text)
              } else if (ts.isTemplateExpression(child)) {
                for (const span of child.templateSpans) {
                  if (/[A-Za-z]{2,}/.test(span.literal.text)) add(child, `${attribute} template`, span.literal.text)
                }
              }
              ts.forEachChild(child, scan)
            }
            scan(node.initializer.expression)
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(file)
    }
    expect(offences).toEqual([])
  })
})
