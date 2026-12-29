import { describe, expect, it } from 'vitest'
import { casiloWagers, CasiloEscrow, type CasiloMoney, type HoldemStackView } from './casiloWallet'
import { CASILO_BET_STEPS } from './casiloBetSteps'
import { newTienLenMatch, shuffledTienLenDeck, tienLenView, type TienLenView } from './casiloTienLen'

function money(xu = 100) {
  const wallet = {
    xu,
    spend(amount: number) {
      if (!Number.isSafeInteger(amount) || amount < 0 || amount > wallet.xu) throw new Error('Unaffordable debit')
      wallet.xu -= amount
    },
    earn(amount: number) { wallet.xu += amount },
  }
  return wallet as CasiloMoney & { xu: number }
}
const view = (
  handNumber: number, player: number, committed: number, dealer = 100,
  result?: HoldemStackView['result'],
): HoldemStackView => ({
  handNumber, chips: { player, dealer }, committed: { player: committed, dealer: 0 }, result: result ?? null,
})
const playerView = (value: HoldemStackView) => ({ ...value, you: 'player' as const })

describe('Casilô shared Xu escrow', () => {
  it('offers Fibonacci wagers, capped by the affordable current-street total', () => {
    expect(CASILO_BET_STEPS).toEqual([1, 2, 3, 5, 8, 13, 21, 34, 55, 89])
    for (let i = 2; i < CASILO_BET_STEPS.length; i += 1) {
      expect(CASILO_BET_STEPS[i]).toBe(CASILO_BET_STEPS[i - 1]! + CASILO_BET_STEPS[i - 2]!)
    }
    expect(casiloWagers(4, 100, 60)).toEqual([5, 8, 13, 21, 34, 55])
    expect(casiloWagers(8, 21, 13)).toEqual([8, 13])
    expect(casiloWagers(89, 100, 3)).toEqual([])
  })

  it('rejects an unaffordable wager without changing the purse', () => {
    const wallet = money(2)
    const escrow = new CasiloEscrow(wallet)
    expect(escrow.beginHand(1, 3)).toBe(false)
    expect(wallet.xu).toBe(2)
    expect(escrow.beginHand(1, 2)).toBe(true)
    expect(escrow.beginHand(1, 2)).toBe(true)
    expect(wallet.xu).toBe(0)
    expect(escrow.committed).toBe(2)
  })

  it('returns one Xì dách stake on a push and two on a win, exactly once', () => {
    for (const [payout, final] of [[3, 100], [6, 103], [0, 97]] as const) {
      const wallet = money()
      const escrow = new CasiloEscrow(wallet)
      expect(escrow.beginHand(1, 3)).toBe(true)
      escrow.settle(1, payout)
      escrow.settle(1, payout)
      expect(wallet.xu).toBe(final)
      expect(escrow.committed).toBe(0)
    }
  })

  it('funds an initial blind once, and returns uncalled all-in money before its award', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const first = playerView(view(1, 98, 2))
    const raised = playerView({ ...view(1, 3, 97), chips: { player: 3, dealer: 96 } })
    expect(escrow.syncHoldem(first, first, 'player')).toBe(true)
    expect(escrow.syncHoldem(first, first, 'player')).toBe(true)
    expect(purse.xu).toBe(98)
    expect(escrow.syncHoldem(first, raised, 'player')).toBe(true)
    expect(escrow.committed).toBe(97)
    const calledShort = playerView(view(1, 7, 93))
    expect(escrow.syncHoldem(raised, calledShort, 'player')).toBe(true)
    expect(escrow.syncHoldem(raised, calledShort, 'player')).toBe(true)
    expect(purse.xu).toBe(7)
    expect(escrow.committed).toBe(93)
    // The 19-Xu award is read from HoldemResult.awarded, not the final stack.
    escrow.settle(1, 19)
    escrow.settle(1, 19)
    expect(purse.xu).toBe(26)
  })

  it('refunds a rejected online bet once, or settles it if accepted', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const source = view(1, 100, 0)
    escrow.beginView(1)
    expect(escrow.reserve(5, source)).toBe(true)
    expect(escrow.reserve(5, source)).toBe(true)
    expect(purse.xu).toBe(95)
    escrow.cancel(source, 5)
    escrow.cancel(source, 5)
    expect(purse.xu).toBe(100)
    expect(escrow.reserve(5, source)).toBe(true)
    escrow.settle(1, 10)
    escrow.cancel(source, 5)
    expect(purse.xu).toBe(105)
  })

  it('never credits an online opponent or a spectator with no reserve', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const spectator = playerView(view(2, 100, 0))
    escrow.beginView(2)
    expect(escrow.syncHoldem(spectator, spectator, 'player')).toBe(true)
    escrow.settle(2, 200)
    expect(purse.xu).toBe(100)
  })

  it('settles the last hand before charging the next opening blind', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const first = playerView(view(1, 100, 2))
    expect(escrow.syncHoldem(first, first, 'player')).toBe(true)
    expect(purse.xu).toBe(98)
    expect(escrow.settle(1, 200)).toBeUndefined()
    expect(purse.xu).toBe(298)
    escrow.beginView(2)
    const second = playerView(view(2, 100, 2))
    expect(escrow.syncHoldem(second, second, 'player')).toBe(true)
    expect(purse.xu).toBe(296)
  })

  it('settles a legal terminal Hold’em action without cancelling its payment', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const opening = view(1, 98, 2)
    const folded = view(1, 98, 0, 102, { awarded: { player: 0, dealer: 4 } })
    expect(escrow.syncHoldem(opening, opening, 'player')).toBe(true)
    expect(escrow.syncHoldem(opening, folded, 'player')).toBe(true)
    expect(purse.xu).toBe(98)
    escrow.settle(1, folded.result!.awarded.player)
    expect(purse.xu).toBe(98)
    expect(escrow.committed).toBe(0)
  })

  it('keeps an unaffordable Hold’em action atomic after its accepted blind', () => {
    const purse = money(3)
    const escrow = new CasiloEscrow(purse)
    const opening = view(1, 98, 2)
    expect(escrow.syncHoldem(opening, opening, 'player')).toBe(true)
    const raised = view(1, 2, 98)
    expect(escrow.syncHoldem(opening, raised, 'player')).toBe(false)
    expect(purse.xu).toBe(1)
    expect(escrow.committed).toBe(2)
    expect(escrow.entered(1)).toBe(true)
  })

  it('keeps an auto-bet entry finished after a natural settles', () => {
    const purse = money(3)
    const escrow = new CasiloEscrow(purse)
    escrow.beginView(1)
    expect(escrow.needsEntry(1)).toBe(true)
    expect(escrow.reserve(1)).toBe(true)
    expect(escrow.needsEntry(1)).toBe(false)
    escrow.settle(1, 2)
    expect(escrow.needsEntry(1)).toBe(false)
    expect(purse.xu).toBe(4)
    expect(escrow.beginHand(2, 1)).toBe(true)
    expect(purse.xu).toBe(3)
  })

  it('never lets a spectator settle a fixed-stake result into free Xu', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const state = newTienLenMatch(shuffledTienLenDeck(73129))
    const observer: TienLenView = {
      ...tienLenView(state, 'player'),
      phase: 'matchOver', result: { winner: 'player', stake: 25, loserCards: 7 },
    }
    escrow.syncFixed(observer)
    expect(purse.xu).toBe(100)
    expect(escrow.committed).toBe(0)
    expect(escrow.beginHand(1, 25)).toBe(true)
    escrow.syncFixed(observer)
    escrow.syncFixed(observer)
    expect(purse.xu).toBe(125)
  })

  it('pays Hold’em awards, including ties, from the correct committed reserve', () => {
    for (const [payout, final] of [[4, 5], [2, 3], [0, 1]] as const) {
      const purse = money(3)
      const escrow = new CasiloEscrow(purse)
      const opening = playerView(view(1, 98, 2))
      expect(escrow.syncHoldem(opening, opening, 'player')).toBe(true)
      escrow.settle(1, payout)
      escrow.settle(1, payout)
      expect(purse.xu).toBe(final)
    }
  })

  it('settles fixed stakes from chess colours, never remapping their seats', () => {
    for (const [you, winner, final] of [['white', 'white', 6], ['black', 'white', 0], ['white', null, 3]] as const) {
      const purse = money(3)
      const escrow = new CasiloEscrow(purse)
      const chess = { handNumber: 1, you, result: { winner, stake: 3 } }
      expect(escrow.beginHand(1, 3)).toBe(true)
      escrow.syncFixed(chess)
      escrow.syncFixed(chess)
      expect(purse.xu).toBe(final)
    }
  })

  it('does not debit before a bot opens a hand it cannot afford, and reopens cleanly after leaving', () => {
    const purse = money(0)
    const escrow = new CasiloEscrow(purse)
    expect(escrow.beginHand(1, 3)).toBe(false)
    expect(escrow.entered(1)).toBe(false)
    expect(escrow.committed).toBe(0)
    purse.xu = 3
    expect(escrow.beginHand(1, 3)).toBe(true)
    escrow.reset()
    expect(purse.xu).toBe(0) // abandoning a live hand forfeits its reserve
    expect(escrow.hasRisk).toBe(false)
    expect(escrow.beginHand(1, 3)).toBe(false)
  })

  it('separates rematches with repeated hand numbers and recovers a superseded reserve', () => {
    const purse = money(10)
    const escrow = new CasiloEscrow(purse)
    escrow.replaceTable('match-0')
    expect(escrow.beginHand(1, 3)).toBe(true)
    expect(purse.xu).toBe(7)
    escrow.settle(1, 6)
    expect(purse.xu).toBe(13)
    escrow.replaceTable('match-1')
    expect(escrow.beginHand(1, 3)).toBe(true)
    expect(purse.xu).toBe(10)
    escrow.replaceTable('recovered-room')
    expect(purse.xu).toBe(13)
    expect(escrow.committed).toBe(0)
  })
})
