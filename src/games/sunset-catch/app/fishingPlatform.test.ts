import { expect, it, vi } from 'vitest'
import { playablesSession } from './fishingPlatform'

it('respects host mute, player mute and pause independently', () => {
  const mute = vi.fn()
  const unsubscribe = vi.fn()
  const onPause = vi.fn((_callback: () => void) => unsubscribe)
  const onResume = vi.fn((_callback: () => void) => unsubscribe)
  const onAudioEnabledChange = vi.fn((_callback: (enabled: boolean) => void) => unsubscribe)
  const session = playablesSession({ isAudioEnabled: () => false, onPause, onResume, onAudioEnabledChange }, mute)
  const pause = onPause.mock.calls[0][0]
  const resume = onResume.mock.calls[0][0]
  const audio = onAudioEnabledChange.mock.calls[0][0]
  const states: boolean[] = []
  session.lifecycle.addEventListener('visibilitychange', () => states.push(session.lifecycle.hidden))
  session.mute(false)
  expect(mute).toHaveBeenLastCalledWith(true)
  audio(true)
  expect(mute).toHaveBeenLastCalledWith(false)
  pause()
  pause()
  audio(true)
  expect(mute).toHaveBeenLastCalledWith(true)
  session.mute(true)
  resume()
  expect(mute).toHaveBeenLastCalledWith(true)
  session.mute(false)
  expect(mute).toHaveBeenLastCalledWith(false)
  expect(states).toEqual([true, false])
  session.dispose()
  expect(unsubscribe).toHaveBeenCalledTimes(3)
})

it('requires both document and platform pause owners to resume', async()=>{
 const {combineFishingLifecycle}=await import('./fishingPlatform')
 const a=Object.assign(new EventTarget(),{hidden:false}),b=Object.assign(new EventTarget(),{hidden:false})
 const combined=combineFishingLifecycle(a,b)
 a.hidden=true;a.dispatchEvent(new Event('visibilitychange'));b.hidden=true;b.dispatchEvent(new Event('visibilitychange'))
 a.hidden=false;a.dispatchEvent(new Event('visibilitychange'));expect(combined.lifecycle.hidden).toBe(true)
 b.hidden=false;b.dispatchEvent(new Event('visibilitychange'));expect(combined.lifecycle.hidden).toBe(false)
 combined.dispose()
})
