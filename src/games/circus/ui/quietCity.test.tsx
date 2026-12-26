// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { useQuietCity } from './quietCity'

it('hushes the city while one is in the tent, whatever is done to the sound there, and gives it back after', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  let city = false
  const root = createRoot(document.createElement('div'))
  const App = ({ inside, muted }: { inside: boolean; muted: boolean }) => { useQuietCity(inside, muted, (value) => { city = value }); return null }
  const see = (inside: boolean, muted: boolean) => act(async () => root.render(<App inside={inside} muted={muted} />))
  await see(false, false); expect(city).toBe(false)
  await see(true, false); expect(city).toBe(true)
  await see(true, true); expect(city).toBe(true)
  await see(true, false); expect(city).toBe(true)
  await see(false, false); expect(city).toBe(false)
  // Muted in the tent: the city stays silent outside too.
  await see(true, true); await see(false, true); expect(city).toBe(true)
})
