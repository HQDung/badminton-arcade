// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { CityUi } from './cityUi'
import { npcStops } from './cityStops'

it('offers no talk: nothing beside a passer-by, and only buying or playing in the shops', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const base = { wallet: { xu: 50 }, owned: {}, onBuy: vi.fn(), onPho: vi.fn(), onPhoShift: vi.fn(), onWish: vi.fn() }
  for (const stop of npcStops) {
    await act(async () => root.render(<CityUi {...base} stop={stop} />))
    expect(host.querySelector('#city-action-pill'), stop).toBeNull()
  }
  for (const stop of ['grocery', 'pho'] as const) {
    await act(async () => root.render(<CityUi {...base} stop={stop} overlay="shop" />))
    expect(host.querySelectorAll('dialog .city-product').length, stop).toBeGreaterThan(0)
    expect(host.querySelector('dialog .city-talk'), stop).toBeNull()
  }
  await act(async () => root.unmount())
  host.remove()
})
