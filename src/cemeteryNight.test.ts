import { describe, expect, it } from 'vitest'
import {
  abandonPrayer, acceptJob, startNight, keeperItems, lampOilSeconds, perkItemIds, perksFrom, cemeteryNightGraves, lightGrave, newNight, nightEmber, nightKeep, nightLength, nightReward,
  nightRate, nightSmoke, prayGrave, takeNightIncense, tickNight, touchByGhost, useTalisman, wipeGrave,
} from './cemeteryNight'

function releaseAll(start = acceptJob(newNight())) {
  let state = takeNightIncense(start)
  for (let i = 0; i < cemeteryNightGraves.length; i++) {
    state = takeNightIncense(lightGrave(wipeGrave(state, i), i))
    state = prayGrave(state, i)
  }
  return state
}

describe('cemetery night rules', () => {
  it('stays idle with no clock until the job is accepted', () => {
    const idle = newNight()
    expect(idle.phase).toBe('idle')
    expect(tickNight(idle, 50)).toBe(idle)
    const night = acceptJob(idle)
    expect(night.phase).toBe('night')
    expect(night.clock).toBe(nightLength)
    expect(night.talisman).toBe(1)
  })

  it('does not hand out a second talisman or reset the clock when accepted again mid-night', () => {
    const night = tickNight(acceptJob(newNight()), 30)
    expect(acceptJob(night)).toBe(night)
  })

  it('loses when the incense stick burns out', () => {
    const lost = tickNight(acceptJob(newNight()), nightLength + 1)
    expect(lost.phase).toBe('lost')
    expect(lost.clock).toBe(0)
  })

  it('releases a soul only through wipe, then light, then pray', () => {
    let state = takeNightIncense(acceptJob(newNight()))
    expect(lightGrave(state, 0)).toBe(state)
    state = wipeGrave(state, 0)
    expect(prayGrave(state, 0)).toBe(state)
    state = lightGrave(state, 0)
    expect(state.incense).toBe(false)
    state = prayGrave(state, 0)
    expect(state.steps[0]).toBe(3)
    expect(state.calm).toBeGreaterThan(0)
  })

  it('wins when every grave is released and resets the plot afterwards', () => {
    const won = releaseAll()
    expect(won.phase).toBe('won')
    expect(nightReward(won)).toBe(15)
    expect(nightKeep(won)).toEqual([])
    expect(nightReward(acceptJob(newNight()))).toBe(0)
  })

  it('keeps released graves after a loss and starts the next night with them done', () => {
    let state = takeNightIncense(acceptJob(newNight()))
    state = prayGrave(lightGrave(wipeGrave(state, 2), 2), 2)
    const lost = tickNight(state, nightLength + 5)
    expect(nightKeep(lost)).toEqual([2])
    expect(acceptJob(newNight(nightKeep(lost))).steps[2]).toBe(3)
  })

  it('burns faster after a ghost touch but not inside the smoke of a released grave', () => {
    const base = acceptJob(newNight())
    const hurt = touchByGhost(base, false)
    expect(nightRate(hurt)).toBeGreaterThan(nightRate(base))
    expect(touchByGhost(base, true)).toBe(base)
    const done = prayGrave(lightGrave(wipeGrave(takeNightIncense(base), 0), 0), 0)
    const grave = cemeteryNightGraves[0]
    expect(nightSmoke(done, grave.x, grave.z + 1)).toBe(true)
    expect(nightSmoke(done, grave.x + 40, grave.z)).toBe(false)
  })

  it('treats an abandoned prayer as a ghost touch even inside smoke', () => {
    const night = acceptJob(newNight())
    const angry = abandonPrayer(night)
    expect(angry.hurt).toBe(1)
    expect(nightRate(angry)).toBeGreaterThan(nightRate(night))
    expect(abandonPrayer(newNight())).toEqual(newNight())
  })

  it('lets bought items help: a stick in hand, longer incense, a second charm', () => {
    const plain = acceptJob(newNight())
    expect(plain.incense).toBe(false)
    expect(plain.talisman).toBe(1)
    const helped = acceptJob(newNight(), { incense: true, oil: true, charm: true })
    expect(helped.incense).toBe(true)
    expect(helped.clock).toBe(nightLength + lampOilSeconds)
    expect(nightEmber(helped)).toBe(1)
    expect(helped.talisman).toBe(2)
    expect(tickNight(helped, nightLength).phase).toBe('night')
    // The second charm lets the visitor break a bite and still hold one more.
    const bitten = useTalisman(helped, 'break')
    expect(bitten.talisman).toBe(1)
    expect(useTalisman(bitten, 'leave').phase).toBe('left')
    // Half the longer night is the late-night mark.
    expect(nightRate(tickNight(helped, (nightLength + lampOilSeconds) / 2 + 1))).toBeGreaterThan(1)
  })

  it('sells three items and uses up one of each owned item per night', () => {
    expect(keeperItems.map((item) => item.id)).toEqual(['nhang-tram', 'dau-den', 'bua-du'])
    expect(keeperItems.every((item) => item.price > 0)).toBe(true)
    expect(perksFrom({})).toEqual({ incense: false, oil: false, charm: false })
    const owned = { 'nhang-tram': 2, 'bua-du': 1, 'nuoc-cam': 5 }
    expect(perksFrom(owned)).toEqual({ incense: true, oil: false, charm: true })
    expect(perkItemIds(perksFrom(owned))).toEqual(['nhang-tram', 'bua-du'])
  })

  it('uses bought items up once: a second tap on "begin" neither restarts nor spends more', () => {
    const owned = { 'nhang-tram': 1, 'dau-den': 1 }
    const first = startNight(newNight(), owned)
    expect(first.used).toEqual(['nhang-tram', 'dau-den'])
    expect(first.state.phase).toBe('night')
    const again = startNight(first.state, owned)
    expect(again.used).toEqual([])
    expect(again.state).toBe(first.state)
    expect(startNight(newNight(), {}).used).toEqual([])
  })

  it('caps how hard the night can burn', () => {
    let state = acceptJob(newNight())
    for (let i = 0; i < 20; i++) state = touchByGhost(state, false)
    expect(nightRate(state)).toBeLessThanOrEqual(2.5)
  })

  it('lets the talisman be used once: leave is a neutral exit, break stays', () => {
    const night = acceptJob(newNight())
    const left = useTalisman(night, 'leave')
    expect(left.phase).toBe('left')
    expect(left.talisman).toBe(0)
    expect(nightReward(left)).toBe(0)
    const broke = useTalisman(night, 'break')
    expect(broke.phase).toBe('night')
    expect(broke.talisman).toBe(0)
    expect(useTalisman(broke, 'leave')).toBe(broke)
    expect(useTalisman(newNight(), 'leave').phase).toBe('idle')
  })

  it('slows the clock after a release and reports the ember fraction', () => {
    const night = acceptJob(newNight())
    expect(nightEmber(night)).toBe(1)
    const prayed = prayGrave(lightGrave(wipeGrave(takeNightIncense(night), 0), 0), 0)
    expect(nightRate(prayed)).toBeLessThan(1)
    expect(nightEmber(tickNight(night, nightLength / 2))).toBeCloseTo(0.5, 5)
  })
})
