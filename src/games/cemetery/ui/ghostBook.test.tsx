// @vitest-environment happy-dom
import { existsSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ghostIds } from '../gameplay/cemeteryGhosts'
import { spiritIds } from '../gameplay/cemeterySpirits'
import { GhostBook, ghostPictures } from './GhostBook'
import { copyFor } from '../../../i18n'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ghost book', () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  afterEach(() => act(() => root.unmount()))

  it('draws every ghost and tells how to meet the ones not yet met', async () => {
    for (const id of [...ghostIds, ...spiritIds]) {
      expect(existsSync(`src/assets/cemetery/book/${id}.webp`), id).toBe(true)
      expect(ghostPictures[id]).toContain(`${id}.webp`)
    }
    const text = copyFor.en
    await act(async () => { root.render(<GhostBook met={['dinh']} open onOpen={vi.fn()} text={text} />) })
    const cell = (id: string) => container.querySelector<HTMLButtonElement>(`[data-ghost="${id}"]`)!
    // Even a black shape opens, to say how to meet it.
    await act(async () => { cell('phong').click() })
    expect(container.querySelector('.ghost-book-detail')!.textContent).toBe(text.city.ghostBook.unknown + text.city.ghostBook.how)
    expect(cell('phong').getAttribute('aria-label')).toBe(text.city.ghostBook.unknown)
    await act(async () => { cell('dinh').click() })
    expect(container.querySelector('.ghost-book-detail')!.textContent).toContain(text.city.ghostBook.ghosts.dinh.trick)
    // Six pranksters and twelve quiet spirits; an unmet spirit shows where, not who.
    expect(container.querySelectorAll('[data-ghost]')).toHaveLength(18)
    await act(async () => { cell('giay').click() })
    const detail = container.querySelector('.ghost-book-detail')!
    expect(detail.textContent).toContain(text.city.ghostBook.places.giay)
    expect(detail.textContent).not.toContain(text.city.ghostBook.ghosts.giay.name)
  })
})
