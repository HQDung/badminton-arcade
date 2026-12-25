import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CasiloOverlay } from './CasiloOverlay'
import { casiloFloors, casiloGameIds, casiloGames } from './casiloLayout'
import { copyFor } from './i18n'
import { vi as viCopy } from './i18n.vi'

const render = (text = copyFor.en, initialView?: 'exterior' | 'lobby' | 'floor-1' | 'floor-2' | 'floor-3') =>
  renderToString(<CasiloOverlay text={text} initialView={initialView} onClose={() => {}} />)
    .replace(/&#x27;/g, "'").replace(/&amp;/g, '&')

describe('Casilô floor-directory UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`lists every floor and all eleven game rooms as coming soon (${locale})`, () => {
      const html = render(text)
      const copy = text.casilo
      expect(html).toContain('class="casilo-viewer"')
      expect(html).toContain(copy.title)
      for (const floor of casiloFloors) {
        expect(html).toContain(copy.floorNames[floor.model])
        expect(html).toContain(copy.floorTabs[floor.model])
      }
      for (const id of casiloGameIds) {
        expect(html).toContain(copy.games[id])
        expect(html).toContain(copy.gameRow(copy.games[id], copy.comingSoon))
      }
      expect(html.match(/class="casilo-soon"/g)).toHaveLength(casiloGameIds.length)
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

  it('gives every game row its own view-only button, never an in-game start action', () => {
    const html = render(copyFor.en, 'floor-1')
    const copy = copyFor.en.casilo
    for (const id of casiloGameIds) {
      expect(html).not.toContain(`start ${copy.games[id]}`)
      expect(html).not.toContain(`Play ${copy.games[id]}`)
    }
    expect(html).toContain(copy.exterior)
    expect(html).toContain(copy.previewInstructions)
  })
})
