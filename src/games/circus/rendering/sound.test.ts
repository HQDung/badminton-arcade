import { beforeEach, expect, it, vi } from 'vitest'
import { voices } from './music'
import { makeSound } from './sound'

const heard: { at: number; from: number; loud: number }[] = []
let time = 1
vi.mock('../../../audioEngine', () => ({
  createAudioCore: () => ({ unlock() {}, dispose() {}, setMuted() {}, cheer() {}, getContext: () => ({ currentTime: time }), layer: (_clip: string, at: number, _long: number, from: number, _to: number, loud: number) => heard.push({ at, from, loud }) }),
}))
beforeEach(() => { heard.length = 0; time = 1 })
const run = (sound: ReturnType<typeof makeSound>, seconds: number) => { for (let i = 0; i < seconds * 60; i++) { time += 1 / 60; sound.step(1 / 60, 0) } }
/** The murmur of the crowd is noise far below this. */
const tunes = () => heard.filter((n) => n.loud >= 0.05)

it('plays the tune of the night while it is asked to, and is silent when it is not', () => {
  const sound = makeSound()
  sound.night(0, true); run(sound, 5)
  expect(tunes().length).toBeGreaterThan(10)
  heard.length = 0
  sound.night(0, false); run(sound, 5)
  expect(tunes()).toHaveLength(0)
})
it('takes the tune up again without a heap of notes left over from the silence', () => {
  const sound = makeSound()
  sound.night(0, false); run(sound, 30)
  heard.length = 0
  sound.night(0, true); run(sound, 0.5)
  expect(tunes().length).toBeLessThan(8)
  expect(heard.every((n) => n.at >= time - 0.6)).toBe(true)
})
it('gives the voice of the night when the rack changes and when an act begins', () => {
  const sound = makeSound()
  sound.night(0, false)
  expect(heard).toHaveLength(0)
  sound.night(4, false)
  expect(heard.map((n) => n.from)).toEqual(voices[4].map((n) => n.from))
  heard.length = 0
  sound.greet()
  expect(heard.map((n) => n.from)).toEqual(voices[4].map((n) => n.from))
})
