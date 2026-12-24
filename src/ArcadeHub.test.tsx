// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { useArcadeHub } from './ArcadeHub'
import { copyFor } from './i18n'
import { defaults } from './controls'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Props = Parameters<typeof useArcadeHub>[0]
function Hub(props: Props) {
  useArcadeHub(props)
  return null
}

it('leaves the keys alone while a film is being shot', async () => {
  const perform = vi.fn(() => null)
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  const game = new Proxy({ social: new Proxy({ perform }, { get: (it, key) => Reflect.get(it, key) ?? vi.fn() }) }, { get: (it, key) => Reflect.get(it, key) ?? vi.fn() })
  await act(async () => root.render(<Hub {...{ game, keys: defaults, enabled: true, text: copyFor.en } as unknown as Props} />))
  const jump = () => act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true })) })
  await jump()
  expect(perform).toHaveBeenCalledTimes(1)
  const film = document.body.appendChild(document.createElement('div'))
  film.className = 'film-set'
  await jump()
  expect(perform).toHaveBeenCalledTimes(1)
  await act(async () => root.unmount())
  film.remove()
  container.remove()
})
