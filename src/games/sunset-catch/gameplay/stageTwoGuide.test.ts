import { describe, expect, it } from 'vitest'
import { pondRun } from './fishing'
import { adventureHudSnapshot } from './fishingPrompt'
import { canRecall } from '../modes/pond/pond.hot'

describe('Puff Patrol contextual guidance', () => {
  it.each(['en', 'vi'] as const)('prioritizes the target and warns only when aiming at a bomb (%s)', lang => {
    const run = pondRun(73129, { album: 0, motor: false }, 2)
    const puffer = run.fish.findIndex(f => f.kind === 'puffer')
    const bomb = run.fish.findIndex(f => f.kind === 'bomb')
    expect(adventureHudSnapshot(run, lang, puffer).action).toBe(lang === 'vi' ? 'Chạm ngay' : 'Tap now')
    expect(adventureHudSnapshot(run, lang, bomb).action).toBe(lang === 'vi' ? 'Có bom · hãy chờ' : 'Bomb ahead · wait')
    expect(adventureHudSnapshot(run, lang, -1).action).toBe(lang === 'vi' ? 'Đợi vòng sáng' : 'Wait for the ring')
    run.phase = 'cast'
    expect(canRecall(run)).toBe(true)
    expect(adventureHudSnapshot(run, lang).action).toBe(lang === 'vi' ? 'Chạm thu dây' : 'Tap to recall')
    run.practice = true
    expect(canRecall(run)).toBe(false)
    expect(adventureHudSnapshot(run, lang).action).toBe(lang === 'vi' ? 'Đang thả…' : 'Casting…')
    run.phase = 'reel'
    expect(adventureHudSnapshot(run, lang).action).toBe(lang === 'vi' ? 'Đang kéo…' : 'Reeling…')
  })
  it('does not apply the guide to endless or other stages and starts afresh without a modal', () => {
    const run = pondRun(2, { album: 0, motor: false }, 2)
    run.endless = true
    expect(adventureHudSnapshot(run, 'en', run.fish.findIndex(f => f.kind === 'bomb')).action).toBe('Tap to cast')
    const retry = pondRun(2, { album: 0, motor: false }, 2)
    expect(retry.started).toBe(false)
    expect(adventureHudSnapshot(retry, 'en', -1).action).toBe('Wait for the ring')
    expect(adventureHudSnapshot(pondRun(2, { album: 0, motor: false }, 3), 'en', -1).action).toBe('Tap to cast')
  })
})
