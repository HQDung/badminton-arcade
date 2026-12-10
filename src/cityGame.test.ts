import { describe, expect, it } from 'vitest'
import {
  advanceQuest,
  canAfford,
  collectStamp,
  createPassport,
  createWallet,
  currentQuestStep,
  earn,
  hasStamp,
  newQuest,
  passportComplete,
  questProgress,
  questRewardXu,
  questSteps,
  resetQuestIfNewDay,
  spend,
  stampCount,
  stampOrder,
  startsWithXu,
} from './cityGame'

describe('Xu wallet', () => {
  it('starts with 20 Xu and never goes negative', () => {
    expect(createWallet().xu).toBe(startsWithXu)
    expect(createWallet(-5).xu).toBe(0)
  })

  it('earns and spends', () => {
    const wallet = earn(createWallet(10), 5)
    expect(wallet.xu).toBe(15)
    const paid = spend(wallet, 12)
    expect(paid.ok).toBe(true)
    expect(paid.wallet.xu).toBe(3)
  })

  it('refuses to overspend', () => {
    const wallet = createWallet(4)
    expect(canAfford(wallet, 5)).toBe(false)
    const paid = spend(wallet, 5)
    expect(paid.ok).toBe(false)
    expect(paid.wallet).toBe(wallet)
  })
})

describe('quest chain', () => {
  it('advances only in order', () => {
    let quest = newQuest('2026-12-10')
    expect(currentQuestStep(quest)).toBe('bread')
    quest = advanceQuest(quest, 'flower')
    expect(quest.step).toBe(0)
    quest = advanceQuest(quest, 'bread')
    expect(quest.step).toBe(1)
    expect(currentQuestStep(quest)).toBe('deliver')
  })

  it('completes after the last step and pays out', () => {
    let quest = newQuest('2026-12-10')
    for (const step of questSteps) quest = advanceQuest(quest, step.id)
    expect(quest.done).toBe(true)
    expect(currentQuestStep(quest)).toBeUndefined()
    expect(questProgress(quest)).toBe('✓✓✓✓✓')
    expect(questRewardXu).toBe(50)
  })

  it('resets on a new day', () => {
    const quest = { step: 3, done: false, day: '2026-12-09' }
    expect(resetQuestIfNewDay(quest, '2026-12-09')).toBe(quest)
    expect(resetQuestIfNewDay(quest, '2026-12-10').step).toBe(0)
  })
})

describe('stamp passport', () => {
  it('is idempotent', () => {
    let passport = createPassport()
    passport = collectStamp(passport, 'shop')
    passport = collectStamp(passport, 'shop')
    expect(stampCount(passport)).toBe(1)
    expect(hasStamp(passport, 'shop')).toBe(true)
  })

  it('completes with all 8 stamps and keeps canonical order', () => {
    let passport = createPassport()
    for (const id of [...stampOrder].reverse()) passport = collectStamp(passport, id)
    expect(passportComplete(passport)).toBe(true)
    expect(passport.stamps).toEqual([...stampOrder])
  })
})
