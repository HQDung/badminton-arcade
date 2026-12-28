// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { PhoService } from './PhoService'
import type { GameController } from './court'
import { copyFor } from './i18n'
import { phoLevels } from './phoLevels'
import { advancePhoShift, phoStart, usePhoStation, type PhoShift } from './phoShift'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

async function mount(practice: boolean, run: (view: {
  host: HTMLDivElement
  click: (selector: string) => Promise<void>
  shift: () => PhoShift
  onEarn: ReturnType<typeof vi.fn>
  onFinish: ReturnType<typeof vi.fn>
  onExit: ReturnType<typeof vi.fn>
}) => Promise<void>) {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] })
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  let current: PhoShift | undefined
  const game = {
    getPlayerPosition: () => phoStart,
    showPhoShift: (shift: PhoShift | null) => { if (shift) current = shift },
    stopLobbyWalk: vi.fn(), setLobbyKey: vi.fn(), phoSound: vi.fn(),
  } satisfies Partial<GameController>
  const onEarn = vi.fn()
  const onFinish = vi.fn(() => ({ stars: 0, bonus: 0, best: 0, bestScore: 0 }))
  const onExit = vi.fn()
  try {
    await act(async () => root.render(<PhoService game={game as GameController} text={copyFor.en} level={phoLevels[0]}
      practice={practice} onEarn={onEarn} onDiscard={() => 0} onFinish={onFinish} onExit={onExit} onBlockInput={game.stopLobbyWalk} />))
    const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click())
    await run({ host, click, shift: () => current!, onEarn, onFinish, onExit })
  } finally {
    await act(async () => root.unmount())
    host.remove()
    vi.useRealTimers()
  }
}

const tick = (ms: number) => act(async () => { vi.advanceTimersByTime(ms) })

it('freezes shift time and resumes through the button and both dialog dismissal paths', async () => {
  await mount(false, async ({ host, click, shift }) => {
    await tick(200)
    await click('.pho-pause')
    const pausedAt = shift().elapsed
    await tick(5000)
    expect(shift().elapsed).toBe(pausedAt)
    await click('dialog[open] .primary')
    await tick(250)
    expect(shift().elapsed - pausedAt).toBe(200)

    await click('.pho-pause')
    await act(async () => {
      host.querySelector('dialog[open]')!.dispatchEvent(new Event('cancel', { cancelable: true }))
    })
    expect(host.querySelector('dialog[open]')).toBeNull()
    await click('.pho-pause')
    await click('dialog[open] header button')
    expect(host.querySelector('dialog[open]')).toBeNull()
  })
})

it('cancels waiting orders and pays served meals once when ending the shift early', async () => {
  await mount(false, async ({ host, click, shift, onEarn, onFinish }) => {
    const state = shift()
    advancePhoShift(state, 15_000)
    const guest = state.customers[0]!
    state.bowl = { stage: 'ready', quality: 'perfect', toppings: guest.order }
    expect(usePhoStation(state, 0)).toBe(true)
    const due = guest.due
    await click('.pho-pause')
    const exit = host.querySelector<HTMLButtonElement>('dialog[open] .city-talk')!
    expect(exit.textContent).toBe(copyFor.en.phoShift.closeShift)
    await act(async () => exit.click())
    expect(state.closing).toBe('quit')
    expect(state.cancelled).toBeGreaterThan(0)
    await tick(45_000)
    expect(onEarn).toHaveBeenCalledExactlyOnceWith(due)
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(host.querySelector('dialog[open]')?.textContent).toContain(copyFor.en.phoShift.endedEarly)
  })
})

it('keeps completed goals intact and lets practice exit without settling a shift', async () => {
  await mount(false, async ({ host, click, shift }) => {
    const state = shift()
    advancePhoShift(state, 2_000)
    state.completed = 4
    state.bowl = { stage: 'ready', quality: 'perfect', toppings: state.customers[0]!.order }
    expect(usePhoStation(state, 0)).toBe(true)
    await click('.pho-pause')
    expect(host.querySelector('dialog[open] .city-talk')).toBeNull()
    await click('dialog[open] .primary')
    expect(state.closing).toBe('goal')
  })
  await mount(true, async ({ host, click, onExit, onFinish }) => {
    await click('.pho-pause')
    expect(host.querySelector('dialog[open]')?.getAttribute('aria-label')).toBe(copyFor.en.phoShift.tutorialPaused)
    await click('dialog[open] .city-talk')
    expect(onExit).toHaveBeenCalledExactlyOnceWith(true)
    expect(onFinish).not.toHaveBeenCalled()
  })
})
