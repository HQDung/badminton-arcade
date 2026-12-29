import { beforeEach, expect, it, vi } from 'vitest'
import { makeFlightSound } from './flightSound'

const heard: { clip: string; at: number; from: number; loud: number }[] = []
vi.mock('../../../audioEngine', () => ({
  createAudioCore: () => ({ unlock() {}, dispose() {}, setMuted() {}, getContext: () => ({ currentTime: 2 }), layer: (clip: string, at: number, _long: number, from: number, _to: number, loud: number) => heard.push({ clip, at, from, loud }) }),
}))
beforeEach(() => { heard.length = 0 })

it('rings a higher bell for each ring, and starts low again after eight', () => {
  const sound = makeFlightSound(), first = Array.from({ length: 9 }, (_, i) => { heard.length = 0; sound.score(i + 1); return heard[0].from })
  for (let i = 1; i < 8; i++) expect(first[i]).toBeGreaterThan(first[i - 1])
  expect(first[8]).toBe(first[0])
})
it('beats the wings more softly than it rings and ends, and tells the rim from the sea', () => {
  const sound = makeFlightSound()
  sound.flap()
  expect(heard.map(({ clip }) => clip)).toEqual(['noise', 'tone'])
  expect(Math.max(...heard.map(({ loud }) => loud))).toBeLessThan(0.3)
  heard.length = 0; sound.end('rim'); const rim = heard.map(({ from }) => from)
  heard.length = 0; sound.end('sea')
  expect(heard.map(({ from }) => from)).not.toEqual(rim)
})
