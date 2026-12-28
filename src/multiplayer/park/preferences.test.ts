import { expect, it } from 'vitest'
import { readParkChoice, saveParkChoice } from './preferences'

it('defaults to offline and ignores legacy v1 preferences', () => {
  const store = new Map<string, string>([
    ['badminton-arcade.park-online.v1', JSON.stringify({ online: true, meet: true })],
  ])
  const mockStorage = { getItem: (k: string) => store.get(k) ?? null }
  expect(readParkChoice(mockStorage)).toEqual({ online: false, meet: false })

  const original = globalThis.localStorage
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
    },
  })
  try {
    saveParkChoice({ online: true, meet: true })
    expect(readParkChoice()).toEqual({ online: true, meet: true })
    saveParkChoice({ online: false, meet: true })
    expect(readParkChoice()).toEqual({ online: false, meet: true })
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original })
  }
})
