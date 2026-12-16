import { describe, expect, it } from 'vitest'
import { copyFor } from './i18n'
import { cityStops } from './walkmap'
import {
  advanceQuest,
  canAfford,
  createWallet,
  currentQuestStep,
  earn,
  newQuest,
  questProgress,
  questRewardXu,
  questSteps,
  resetQuestIfNewDay,
  spend,
  buyItem,
  groceryItems,
  startsWithXu,
  npcLine,
  questChipText,
  randomWish,
  fishZone,
  fishRingProgress,
  walletDelta,
  marketItems,
  foodItems,
  smashTap,
  harvestAllowed,
  beatTap,
  beatFinished,
  claimStampReward,
  collectStamp,
  hasStamp,
  newStampBook,
  onboardedStorageKey,
  parseStampBook,
  readOnboardStep,
  serializeStampBook,
  stampIds,
  stampRewardXu,
  stampsComplete,
  stampsStorageKey,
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

  it('reports the signed delta between two wallets', () => {
    expect(walletDelta(createWallet(10), createWallet(15))).toBe(5)
    expect(walletDelta(createWallet(10), createWallet(4))).toBe(-6)
    expect(walletDelta(createWallet(7), createWallet(7))).toBe(0)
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
    quest = advanceQuest(quest, 'race')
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
    expect(questProgress(quest)).toBe('✓'.repeat(questSteps.length))
    expect(questRewardXu).toBe(50)
  })

  it('only sends the player to places that exist on the current map', () => {
    for (const step of questSteps) expect(cityStops).toHaveProperty(step.place)
    expect(new Set(questSteps.map((step) => step.place)).size).toBe(questSteps.length)
    expect(new Set(questSteps.map((step) => step.id)).size).toBe(questSteps.length)
  })

  it('resets on a new day', () => {
    const quest = { step: 3, done: false, day: '2026-12-09' }
    expect(resetQuestIfNewDay(quest, '2026-12-09')).toBe(quest)
    expect(resetQuestIfNewDay(quest, '2026-12-10').step).toBe(0)
  })
})

describe('people and flavour', () => {
  it('rotates two lines per NPC', () => {
    const npc = copyFor.en.city.npc['anh-ti']
    expect(npcLine('anh-ti', 0)).toBe(npc.lines[0])
    expect(npcLine('anh-ti', 1)).toBe(npc.lines[1])
    expect(npcLine('anh-ti', 2)).toBe(npc.lines[0])
    expect(npcLine('anh-ti', 1, copyFor.vi)).toBe(copyFor.vi.city.npc['anh-ti'].lines[1])
  })

  it('keeps wishes inside the pool', () => {
    for (const seed of [-3, 0, 7, 100]) {
      expect(copyFor.en.city.wishes).toContain(randomWish(seed))
      expect(copyFor.vi.city.wishes).toContain(randomWish(seed, copyFor.vi))
    }
  })

  it('shows the current quest step as a chip', () => {
    expect(questChipText(newQuest('2026-12-10'))).toBe(copyFor.en.city.quests.bread)
    expect(questChipText(newQuest('2026-12-10'), copyFor.vi)).toContain('phố ẩm thực')
    const done = { step: questSteps.length, done: true, day: '2026-12-10' }
    expect(questChipText(done)).toBe(copyFor.en.city.questDone)
    expect(questChipText(done, copyFor.vi)).toContain('Đã xong')
  })
})

describe('timing ring', () => {
  it('clamps ring progress', () => {
    expect(fishRingProgress(-10)).toBe(0)
    expect(fishRingProgress(800, 1600)).toBe(0.5)
    expect(fishRingProgress(99999, 1600)).toBe(1)
  })
})

describe('sports and harvest', () => {
  it('smashes only inside the timing zone', () => {
    expect(smashTap(0.2).hit).toBe(false)
    expect(smashTap(0.65).hit).toBe(true)
    expect(smashTap(0.65, 1).line).not.toBe(smashTap(0.9).line)
  })

  it('rate-limits harvesting', () => {
    expect(harvestAllowed(1000, 2000)).toBe(false)
    expect(harvestAllowed(1000, 6000)).toBe(true)
  })

  it('scores stage beats and caps the reward at 8 Xu', () => {
    expect(beatTap(0.1, 0).hit).toBe(false)
    expect(beatTap(0.65, 0)).toMatchObject({ hit: true, reward: 1 })
    expect(beatTap(0.65, 8).reward).toBe(0)
    expect(beatFinished(6)).toEqual({ total: 6, text: '6/8 beats' })
    expect(beatFinished(6, copyFor.vi)).toEqual({ total: 6, text: '6/8 nhịp' })
    expect(beatFinished(12).total).toBe(8)
  })
})

describe('market and food items', () => {
  it('keeps prices in range and ids unique across both lists', () => {
    const all = [...marketItems, ...foodItems]
    for (const item of all) {
      expect(item.price).toBeGreaterThanOrEqual(5)
      expect(item.price).toBeLessThanOrEqual(12)
    }
    expect(new Set(all.map((item) => item.id)).size).toBe(all.length)
  })
})

describe('Xu wallet ledger', () => {
  it('adds every earn queued in one tick and never pays past zero', () => {
    let wallet = { xu: 10 }
    // A race coin and a quest reward can land in the same tick.
    wallet = earn(wallet, 1)
    wallet = earn(wallet, questRewardXu)
    expect(wallet.xu).toBe(61)

    const paid = spend(wallet, 60)
    expect(paid.ok).toBe(true)
    expect(paid.wallet.xu).toBe(1)

    const refused = spend(paid.wallet, 5)
    expect(refused.ok).toBe(false)
    expect(refused.wallet).toBe(paid.wallet)

    expect(earn(wallet, -4).xu).toBe(wallet.xu)
  })

  it('keeps the shop change and the owned count consistent with the price', () => {
    const item = groceryItems[0]
    const bought = buyItem({ xu: 20 }, {}, item)
    expect(bought.ok).toBe(true)
    expect(bought.wallet.xu).toBe(20 - item.price)
    expect(bought.owned[item.id]).toBe(1)

    const poor = buyItem({ xu: 1 }, {}, item)
    expect(poor.ok).toBe(false)
    expect(poor.wallet.xu).toBe(1)
    expect(poor.owned).toEqual({})
  })
})

describe('Sổ Bình Minh stamp book', () => {
  it('has nine fixed stamps and stable storage keys', () => {
    expect(stampIds).toEqual(['shop', 'eat', 'visit', 'race', 'flower', 'kite', 'fish', 'wish', 'ghost'])
    expect(new Set(stampIds).size).toBe(9)
    expect(stampsStorageKey).toBe('badminton-arcade.stamps')
    expect(onboardedStorageKey).toBe('badminton-arcade.onboarded')
    expect(readOnboardStep(null)).toBe('welcome')
    expect(readOnboardStep('0')).toBe('welcome')
    expect(readOnboardStep('1')).toBe('done')
  })

  it('collects each stamp once, in fixed order, and accepts repeats as no-ops', () => {
    let book = newStampBook()
    book = collectStamp(book, 'wish').book
    const again = collectStamp(book, 'wish')
    expect(again.added).toBe(false)
    expect(again.book).toBe(book)
    book = collectStamp(book, 'shop').book
    expect(book.collected).toEqual(['shop', 'wish'])
    expect(hasStamp(book, 'shop')).toBe(true)
    expect(hasStamp(book, 'eat')).toBe(false)
    expect(stampsComplete(book)).toBe(false)
  })

  it('pays the 50 Xu full-book reward exactly once', () => {
    let book = newStampBook()
    for (const id of stampIds) book = collectStamp(book, id).book
    expect(stampsComplete(book)).toBe(true)
    expect(stampRewardXu).toBe(50)
    const first = claimStampReward(book)
    expect(first.xu).toBe(50)
    expect(first.book.rewarded).toBe(true)
    const second = claimStampReward(first.book)
    expect(second.xu).toBe(0)
    expect(second.book).toBe(first.book)
    // An incomplete book is never rewarded.
    expect(claimStampReward(newStampBook())).toEqual({ book: newStampBook(), xu: 0 })
  })

  it('parses stored data defensively and serializes only known stamps', () => {
    expect(parseStampBook(null)).toEqual(newStampBook())
    expect(parseStampBook('not json')).toEqual(newStampBook())
    expect(parseStampBook('{"collected":["wish","bogus","wish","shop"],"rewarded":true}')).toEqual({ collected: ['shop', 'wish'], rewarded: true })
    expect(parseStampBook('{"rewarded":"yes"}')).toEqual(newStampBook())
    const round = parseStampBook(serializeStampBook({ collected: ['wish', 'fish'], rewarded: false }))
    expect(round).toEqual({ collected: ['fish', 'wish'], rewarded: false })
  })
})
