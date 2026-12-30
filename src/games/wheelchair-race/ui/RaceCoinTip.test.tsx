// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { copyFor } from '../../../i18n'
import { RaceHud, type RaceHudState } from './RaceHud'

vi.mock('../../../GtaRadar', () => ({ GtaRaceRadar: () => null }))

it('remembers the coin explanation only after it is visible, not after an early exit', async () => {
  const env = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = env.IS_REACT_ACT_ENVIRONMENT
  env.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const seen = vi.fn()
  const noop = () => {}
  const hud = { xuCount: 0, countdown: 0, flyover: false, podium: false, finish: null,
    elapsedSec: 0, laps: 1, lap: 1, place: 1, total: 1, progress: [] } as unknown as RaceHudState
  const render = (current: RaceHudState, paused = false) => (
    <RaceHud text={copyFor.en} hud={current} xu={0} delta={null} coinTipFirstTime coinTipPaused={paused}
      onCoinTipSeen={seen} onPause={noop} onUseItem={noop} onSkipFlyover={noop} onRearView={noop} />
  )
  try {
    await act(async () => { root.render(render({ ...hud, flyover: true })) })
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(seen).not.toHaveBeenCalled()
    await act(async () => { root.render(render(hud)); vi.advanceTimersByTime(0) })
    expect(host.textContent).toContain(copyFor.en.race.xuTip)
    await act(async () => { vi.advanceTimersByTime(1000) })
    await act(async () => { root.render(render(hud, true)) })
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(seen).not.toHaveBeenCalled()
    await act(async () => { root.render(render(hud)) })
    await act(async () => { vi.advanceTimersByTime(1999) })
    expect(seen).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(1) })
    expect(seen).toHaveBeenCalledTimes(1)
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.useRealTimers()
    env.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
