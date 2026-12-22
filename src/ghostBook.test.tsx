// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ghostArt } from './cemeteryGhostArt'
import { ghostIds } from './cemeteryGhosts'
import { GhostBook } from './GhostBook'
import { copyFor } from './i18n'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ghost book', () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  afterEach(() => act(() => root.unmount()))

  it('draws every ghost and opens only the ones already met', async () => {
    for (const id of ghostIds) expect(ghostArt(id)).toContain('<rect')
    const text = copyFor.en
    await act(async () => { root.render(<GhostBook met={['dinh']} open onOpen={vi.fn()} text={text} />) })
    const cell = (id: string) => container.querySelector<HTMLButtonElement>(`[data-ghost="${id}"]`)!
    expect(cell('phong').disabled).toBe(true)
    expect(cell('phong').getAttribute('aria-label')).toBe(text.city.ghostBook.unknown)
    await act(async () => { cell('dinh').click() })
    expect(container.querySelector('.ghost-book-detail')!.textContent).toContain(text.city.ghostBook.ghosts.dinh.trick)
  })
})
