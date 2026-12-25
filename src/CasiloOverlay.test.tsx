import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CasiloOverlay } from './CasiloOverlay'
import { casiloFloors, casiloGameIds, casiloGames } from './casiloLayout'
import { copyFor } from './i18n'
import { vi as viCopy } from './i18n.vi'

const render = (text = copyFor.en, initialView?: 'exterior' | 'lobby' | 'floor-1' | 'floor-2' | 'floor-3') =>
  renderToString(<CasiloOverlay text={text} initialView={initialView} onClose={() => {}} />)
    .replace(/&#x27;/g, "'").replace(/&amp;/g, '&')

const soonGames = casiloGameIds.filter((id) => id !== 'xi-dach')

describe('Casilô floor-directory UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`lists every floor, Xì dách playable and the other ten game rooms as coming soon (${locale})`, () => {
      const html = render(text)
      const copy = text.casilo
      expect(html).toContain('class="casilo-viewer"')
      expect(html).toContain(copy.title)
      for (const floor of casiloFloors) {
        expect(html).toContain(copy.floorNames[floor.model])
        expect(html).toContain(copy.floorTabs[floor.model])
      }
      for (const id of soonGames) {
        expect(html).toContain(copy.games[id])
        expect(html).toContain(copy.gameRow(copy.games[id], copy.comingSoon))
      }
      expect(html).toContain(copy.gameRow(copy.games['xi-dach'], copy.playable))
      expect(html.match(/class="casilo-soon"/g)).toHaveLength(soonGames.length)
      expect(html.match(/class="casilo-ready"/g)).toHaveLength(1)
      expect(html.match(/aria-label="[^"]*— ([^"]*)"/g)?.length ?? 0).toBeGreaterThanOrEqual(casiloGameIds.length)
      // The lobby carries no game rows, only its note.
      expect(html).toContain(copy.lobbyNote)
      expect(html).toContain(copy.modelOnlyNote)
    })
  }

  it('marks the chosen floor active and keeps the lobby and upper floor tabs available', () => {
    const html = render(copyFor.en, 'floor-3')
    const active = html.match(/data-active="true"/g) ?? []
    expect(active).toHaveLength(1)
    expect(html).toContain('data-active="true"')
    expect(casiloGames.filter((game) => game.floor === 3)).toHaveLength(5)
    expect(html).toContain(copyFor.en.casilo.floorNames['floor-3'])
  })

  it('opens only Xì dách from its row and keeps the other ten game rows view-only', () => {
    const html = render(copyFor.en, 'floor-1')
    const copy = copyFor.en.casilo
    // Exactly one play action exists, inside the Xì dách row, and it names the playable game.
    expect(html.match(/class="casilo-play"/g)).toHaveLength(1)
    expect(html).toContain(`class="casilo-play">${copy.playGame}</button>`)
    const xiDachRow = html.slice(html.indexOf('data-playable'))
    expect(xiDachRow.indexOf(copy.playGame)).toBeGreaterThanOrEqual(0)
    for (const id of soonGames) {
      expect(html).not.toContain(`Play ${copy.games[id]}`)
    }
    expect(html).toContain(copy.exterior)
    expect(html).toContain(copy.previewInstructions)
  })
})
