import { describe, expect, it } from 'vitest'
import { copyFor } from './i18n'
import {
  canAfford,
  createWallet,
  earn,
  spend,
  buyItem,
  groceryItems,
  startsWithXu,
  npcLine,
  randomWish,
  walletDelta,
  onboardedStorageKey,
  readOnboardStep,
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

})

describe('Xu wallet ledger', () => {
  it('adds every earn queued in one tick and never pays past zero', () => {
    let wallet = { xu: 10 }
    // A race coin and a race prize can land in the same tick.
    wallet = earn(wallet, 1)
    wallet = earn(wallet, 50)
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

it('shows the first-run welcome until the stored flag is exactly 1', () => {
  expect(onboardedStorageKey).toBe('badminton-arcade.onboarded')
  expect(readOnboardStep(null)).toBe('welcome')
  expect(readOnboardStep('0')).toBe('welcome')
  expect(readOnboardStep('1')).toBe('done')
})
