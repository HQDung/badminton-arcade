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
  buyItem,
  groceryItems,
  stampCount,
  stampOrder,
  startsWithXu,
  npcLine,
  npcRoster,
  questChipText,
  randomWish,
  wishLines,
  fishTap,
  fishZone,
  fishTable,
  fishRingProgress,
  shoeGag,
  walletDelta,
  groupStopsForMap,
  marketItems,
  foodItems,
  smashTap,
  harvestAllowed,
  beatTap,
  beatFinished,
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

describe('people and flavour', () => {
  it('rotates two lines per NPC', () => {
    const npc = npcRoster[0]
    expect(npcLine(npc, 0)).toBe(npc.lines[0])
    expect(npcLine(npc, 1)).toBe(npc.lines[1])
    expect(npcLine(npc, 2)).toBe(npc.lines[0])
  })

  it('keeps wishes inside the pool', () => {
    for (const seed of [-3, 0, 7, 100]) expect(wishLines).toContain(randomWish(seed))
  })

  it('shows the current quest step as a chip', () => {
    expect(questChipText(newQuest('2026-12-10'))).toContain('tạp hoá')
    const done = { step: 5, done: true, day: '2026-12-10' }
    expect(questChipText(done)).toContain('Đã xong')
  })
})

describe('fishing', () => {
  it('only catches inside the green window', () => {
    expect(fishTap(fishZone.start - 0.01, false, 1)).toBeNull()
    expect(fishTap(fishZone.end + 0.01, false, 1)).toBeNull()
    expect(fishTap((fishZone.start + fishZone.end) / 2, false, 1)).not.toBeNull()
  })

  it('gives the shoe on the first ever catch', () => {
    expect(fishTap(0.65, true, 0)).toBe(shoeGag)
    expect(fishTap(0.65, false, 0)).toBe(fishTable[0])
  })

  it('pays between 2 and 5 Xu', () => {
    for (const fish of [...fishTable, shoeGag]) {
      expect(fish.xu).toBeGreaterThanOrEqual(2)
      expect(fish.xu).toBeLessThanOrEqual(5)
    }
  })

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
    expect(beatFinished(6)).toEqual({ total: 6, text: '6/8 nhịp' })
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

describe('map sheet grouping', () => {
  it('groups places by zone in a stable order and drops NPC stops', () => {
    const stops = {
      grocery: { label: 'Tạp hoá', tagline: 'mua' },
      pho: { label: 'Phở', tagline: 'ăn' },
      'ba-sau': { label: 'Bà Sáu', tagline: 'nói' },
      park: { label: 'Công viên', tagline: 'chơi' },
      race: { label: 'Đường đua', tagline: 'đua' },
    }
    const zones = { grocery: 'shop', pho: 'food', 'ba-sau': 'home', park: 'nature', race: 'sport' }
    const groups = groupStopsForMap(stops, zones)
    expect(groups.map((group) => group.zone)).toEqual(['shop', 'food', 'nature', 'sport'])
    expect(groups[0].stops[0].id).toBe('grocery')
    expect(groups.some((group) => group.stops.some((entry) => entry.id === 'ba-sau'))).toBe(false)
  })

  it('omits empty groups', () => {
    const groups = groupStopsForMap({ grocery: { label: 'A', tagline: '' } }, { grocery: 'shop' })
    expect(groups).toHaveLength(1)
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
