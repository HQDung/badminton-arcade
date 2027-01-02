// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { emptyFriends, openHearts } from '../../../friends'
import { copyFor, loadCopy } from '../../../i18n'
import { CemeteryOverlay } from './CemeteryOverlay'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('offers to make friends only with a ghost whose map is open', async () => {
  await loadCopy('vi')
  const host = document.body.appendChild(document.createElement('div')), root = createRoot(host)
  const ask = async (id: string, chapter: number) => {
    let friendly = (_: string) => false
    const stage = { setListener: vi.fn(), setOptions: (options: { friendly: typeof friendly }) => { friendly = options.friendly }, offer: () => true, near: () => friendly(id) ? { id, x: 0, z: 0 } : null, act: vi.fn() }
    const controller = { current: { cemetery: () => stage, nightAmbience: vi.fn() } as never }
    await act(async () => root.render(<CemeteryOverlay key={`${id} ${chapter}`} controller={controller} inside active paused={false} soft={false}
      friends={{ ...openHearts(emptyFriends()), chapter }} onFriend={vi.fn()} text={copyFor.vi} />))
    return !!host.querySelector('[data-befriend]')
  }
  // With no level passed only the ghost of map 1 may be made a friend.
  expect(await ask('phong', 1)).toBe(true)
  for (const id of ['nhai', 'do', 'den', 'luoi', 'dinh', 'thay']) expect(await ask(id, 1), id).toBe(false)
  // A ghost whose map is shut brings no button at all.
  await ask('nhai', 1)
  expect(host.querySelector('#city-action-pill')).toBeNull()
  expect(await ask('nhai', 2)).toBe(true)
  await act(async () => root.unmount())
})
