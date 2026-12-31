import { describe, expect, it } from 'vitest'
import { casiloWagers, CasiloEscrow, type CasiloMoney, type HoldemStackView } from './casiloWallet'
import { applyChess, chessView, newChessMatch } from './casiloChess'
import { applyXiangqi, newXiangqiMatch, xiangqiView, type XiangqiPiece } from './casiloXiangqi'
import { CASILO_BET_STEPS } from './casiloBetSteps'
import { newTienLenMatch, shuffledTienLenDeck, tienLenView, type TienLenView } from './casiloTienLen'
import { applyXiDach, newXiDachState, shuffledXiDachDeck, xiDachView } from './casiloXiDach'
import { applyHoldem, newHoldemMatch, shuffledHoldemDeck } from './casiloHoldem'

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
  pot: 200 - player - dealer,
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
    expect(escrow.startingChips).toBe(100)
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

  it.each([
    { hand: 0, settled: 0, startingChips: 100 },
    { hand: 1, settled: 1, startingChips: 98 },
  ])('funds an original seat missing any opening view before its forfeit (hand=$hand)', ({ hand, settled, startingChips }) => {
    const purse = money(hand ? 998 : 1000)
    const escrow = new CasiloEscrow(purse, { hand, held: 0, participating: false, ...(settled ? { settled } : {}) }, startingChips)
    const handNumber = hand + 1
    const terminal: HoldemStackView = {
      handNumber, startingChips, opponentStartingChips: hand ? 102 : 100,
      chips: { player: startingChips - 4, dealer: hand ? 100 : 96 },
      committed: { player: 4, dealer: 2 }, pot: 6,
      result: null, winner: 'player', matchEndReason: 'forfeit',
    }
    expect(escrow.syncHoldem(terminal, terminal, 'player')).toBe(true)
    expect(purse.xu).toBe(hand ? 1000 : 1004)
    expect(escrow.recovery).toEqual({ hand: handNumber, held: 0, participating: false, settled: handNumber })
    expect(escrow.syncHoldem(terminal, terminal, 'player')).toBe(true)
    expect(purse.xu).toBe(hand ? 1000 : 1004)
  })

  it('reconciles an omitted accepted view without charging or crediting blind money twice', () => {
    const purse = money(100)
    const escrow = new CasiloEscrow(purse)
    const opening = view(1, 98, 2)
    escrow.beginView(1)
    // Online blind debits are deferred until the accepted view arrives. A
    // rejected command may still leave that transient cache entry behind.
    const terminal = view(1, 100, 0, 100, { awarded: { player: 0, dealer: 0 } })
    expect(escrow.syncHoldem(terminal, terminal, 'player')).toBe(true)
    expect(purse.xu).toBe(100)
    expect(escrow.committed).toBe(0)
    expect(opening.handNumber).toBe(1)
  })

  it('uses displayed stacks after a raw all-in, including its uncalled excess', () => {
    const purse = money(100)
    const escrow = new CasiloEscrow(purse)
    const opening = view(1, 100, 0)
    const allIn = view(1, 0, 100)
    const folded = view(1, 96, 0, 104, { awarded: { player: 0, dealer: 4 } })
    expect(escrow.syncHoldem(opening, opening, 'player')).toBe(true)
    expect(escrow.syncHoldem(opening, allIn, 'player')).toBe(true)
    expect(purse.xu).toBe(0)
    expect(escrow.syncHoldem(allIn, folded, 'player')).toBe(true)
    expect(purse.xu).toBe(96)
    expect(escrow.committed).toBe(4) // the uncalled 96 Xu was returned; the losing blind stays reserved
    expect(escrow.settle(1, folded.result!.awarded.player)).toBeUndefined()
    expect(purse.xu).toBe(96)

    const restoredPurse = money(0) // the 100-Xu reserve was already paid before the reload
    const reloaded = new CasiloEscrow(restoredPurse, { hand: 1, held: 100, participating: true })
    expect(reloaded.syncHoldem(folded, folded, 'player')).toBe(true)
    reloaded.settle(1, folded.result!.awarded.player)
    expect(restoredPurse.xu).toBe(96)
  })

  it('does not double-charge a same-hand accepted blind', () => {
    const purse = money(100)
    const escrow = new CasiloEscrow(purse)
    const first = view(1, 98, 2)
    expect(escrow.syncHoldem(first, first, 'player')).toBe(true)
    expect(escrow.syncHoldem(first, first, 'player')).toBe(true)
    expect(purse.xu).toBe(98)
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

  it('funds and settles a real carried-stack all-in-blind next hand for each seat', () => {
    for (const you of ['player', 'dealer'] as const) {
      let state = newHoldemMatch(shuffledHoldemDeck(71), 'player')
      const purse = money(1000)
      const escrow = new CasiloEscrow(purse)
      escrow.reserveTable('match')
      const accept = (actor: 'player' | 'dealer', action: Parameters<typeof applyHoldem>[2]) => {
        const applied = applyHoldem(state, actor, action)
        if (!applied.ok) throw new Error('The all-in fixture must be legal')
        const ok = escrow.syncHoldem(state, applied.state, you)
        if (applied.state.result) escrow.settle(applied.state.handNumber, applied.state.result.awarded[you])
        state = applied.state
        return ok
      }
      escrow.syncHoldem(state, state, you)
      expect(accept('player', { type: 'raise', to: 98 })).toBe(true)
      expect(accept('dealer', { type: 'call' })).toBe(true)
      for (let turn = 0; !state.result && turn < 10; turn += 1) {
        const actor = state.toAct
        if (!actor) throw new Error('The all-in street must still have an actor')
        expect(accept(actor, { type: 'check' })).toBe(true)
      }
      expect([state.chips.player, state.chips.dealer].sort((a, b) => a - b)).toEqual([2, 198])
      expect(purse.xu).toBe(900 + state.chips[you])
      expect(accept('player', { type: 'nextHand', deck: shuffledHoldemDeck(72) })).toBe(true)
      expect(['handOver', 'matchOver']).toContain(state.phase)
      expect(purse.xu).toBe(900 + state.chips[you])
    }
  })

  it('restores a completed reserve without repaying it or binding a new table', () => {
    const purse = money(104)
    const escrow = new CasiloEscrow(purse, { hand: 1, held: 0, participating: false, settled: 1 }, 100)
    const terminal = view(1, 104, 0, 96, { awarded: { player: 4, dealer: 0 } })
    escrow.reserveTable('hand-1', terminal.handNumber)
    expect(escrow.syncHoldem(terminal, terminal, 'player')).toBe(true)
    escrow.settle(1, 4)
    expect(purse.xu).toBe(104)
    expect(escrow.acknowledged(1)).toBe(true)
    expect(escrow.recovery).toEqual({ hand: 1, held: 0, participating: false, settled: 1 })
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
      const chess = { handNumber: 1, you, result: { winner, stake: winner === null ? 0 : 3 } }
      expect(escrow.beginHand(1, 3)).toBe(true)
      escrow.syncFixed(chess)
      escrow.syncFixed(chess)
      expect(purse.xu).toBe(final)
    }
  })

  it('keeps an accepted stake when a match id arrives or is rebound', () => {
    const purse = money(100)
    const escrow = new CasiloEscrow(purse)
    expect(escrow.beginHand(1, 25)).toBe(true)
    escrow.reserveTable('real-match-id')
    escrow.reserveTable('real-match-id')
    expect(purse.xu).toBe(75)
    expect(escrow.committed).toBe(25)
    const lost = { handNumber: 1, you: 'dealer', winner: 'player', result: null, matchEndReason: 'forfeit' } as const
    escrow.syncFixed(lost, 'dealer', 'dealer')
    expect(purse.xu).toBe(75)
    escrow.reserveTable('new-match-id')
    expect(purse.xu).toBe(75)
    expect(escrow.beginHand(1, 25)).toBe(true)
    expect(purse.xu).toBe(50)
    escrow.reserveTable('new-match-id')
    expect(purse.xu).toBe(50)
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

  it('pays a real local checkmate using the winning colour, not the player seat', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    expect(escrow.beginHand(1, 25)).toBe(true)
    let chess = newChessMatch()
    for (const [side, from, to] of [
      ['player', 'e2', 'e4'], ['dealer', 'f7', 'f5'],
      ['player', 'f1', 'c4'], ['dealer', 'g7', 'g5'],
      ['player', 'b1', 'c3'], ['dealer', 'h7', 'h6'],
      ['player', 'd1', 'h5'],
    ] as const) {
      const applied = applyChess(chess, side, {
        type: 'move',
        from: { x: 'abcdefgh'.indexOf(from[0]!), y: Number(from[1]) - 1 },
        to: { x: 'abcdefgh'.indexOf(to[0]!), y: Number(to[1]) - 1 },
      })
      expect(applied.ok).toBe(true)
      if (!applied.ok) return
      chess = applied.state
    }
    const result = chessView(chess, 'player')
    expect(result.result?.winner).toBe('white')
    expect(result.result?.stake).toBe(25)
    escrow.syncFixed(result, result.side)
    escrow.syncFixed(result, result.side)
    expect(purse.xu).toBe(125)
  })

  it('refunds a legal threefold-repetition chess draw despite its zero match-unit stake', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    expect(escrow.beginHand(1, 25)).toBe(true)
    let chess = newChessMatch()
    const knights = [
      ['player', { x: 1, y: 0 }, { x: 2, y: 2 }], ['dealer', { x: 1, y: 7 }, { x: 2, y: 5 }],
      ['player', { x: 2, y: 2 }, { x: 1, y: 0 }], ['dealer', { x: 2, y: 5 }, { x: 1, y: 7 }],
    ] as const
    for (let repetition = 0; repetition < 2; repetition += 1) {
      for (const [side, from, to] of knights) {
        const applied = applyChess(chess, side, { type: 'move', from, to })
        expect(applied.ok, `Illegal ${side}: ${JSON.stringify({ from, to, turn: chess.turn, ply: chess.ply })}`).toBe(true)
        if (!applied.ok) return
        chess = applied.state
      }
    }
    const result = chessView(chess, 'player')
    expect(result.result?.reason).toBe('repetition')
    expect(result.result?.stake).toBe(0)
    escrow.syncFixed(result, result.side)
    escrow.syncFixed(result, result.side)
    expect(purse.xu).toBe(100)
  })

  it('pays a real local xiangqi winning colour', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    expect(escrow.beginHand(1, 25)).toBe(true)
    const board: (XiangqiPiece | null)[] = new Array(90).fill(null)
    board[4] = { type: 'K', color: 'black' }
    board[9 * 9 + 4] = { type: 'K', color: 'red' }
    board[9 + 4] = { type: 'R', color: 'red' }
    const state = { ...newXiangqiMatch(), board }
    const applied = applyXiangqi(state, 'player', { type: 'move', from: { x: 4, y: 1 }, to: { x: 4, y: 0 } })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    const result = xiangqiView(applied.state, 'player')
    expect(result.result?.winner).toBe('red')
    escrow.syncFixed(result, result.side)
    expect(purse.xu).toBe(125)
  })

  it('settles a funded forfeit exactly once without creating money for a spectator', () => {
    for (const [winner, final] of [['white', 125], ['black', 75], [null, 100]] as const) {
      const purse = money()
      const escrow = new CasiloEscrow(purse)
      expect(escrow.beginHand(1, 25)).toBe(true)
      const forfeit = { handNumber: 1, result: null, winner, matchEndReason: 'forfeit', side: 'white' as const, you: 'white' as const }
      escrow.syncFixed(forfeit, forfeit.side)
      escrow.syncFixed(forfeit, forfeit.side)
      expect(purse.xu).toBe(final)
      expect(escrow.committed).toBe(0)
    }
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

  it('pays a raised winner exactly the opponent’s called contribution after a fold', () => {
    const purse = money()
    const escrow = new CasiloEscrow(purse)
    const opening = newHoldemMatch(shuffledHoldemDeck(44), 'player')
    const raised = applyHoldem(opening, 'player', { type: 'raise', to: 8 })
    if (!raised.ok) throw new Error('The accepted raise fixture must be legal')
    const folded = applyHoldem(raised.state, 'dealer', { type: 'fold' })
    if (!folded.ok || !folded.state.result) throw new Error('The accepted fold fixture must settle')
    expect(escrow.syncHoldem(opening, opening, 'player')).toBe(true)
    expect(purse.xu).toBe(98)
    expect(escrow.syncHoldem(opening, raised.state, 'player')).toBe(true)
    expect(purse.xu).toBe(92)
    expect(escrow.syncHoldem(raised.state, folded.state, 'player')).toBe(true)
    expect(purse.xu).toBe(92)
    escrow.settle(1, folded.state.result.awarded.player)
    expect(purse.xu).toBe(104)
  })

  it('rebinds a settled Xì dách rematch without paying the previous result twice', () => {
    const purse = money(100)
    const escrow = new CasiloEscrow(purse)
    const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 2, deck: shuffledXiDachDeck(520) })
    if (!dealt.ok || dealt.state.phase !== 'playerTurn') throw new Error('Fixture needs a live hand')
    escrow.reserveTable('match-0')
    expect(escrow.beginHand(1, 2)).toBe(true)
    escrow.settle(1, 4)
    expect(purse.xu).toBe(102)
    escrow.reserveTable('match-0')
    expect(purse.xu).toBe(102)
    escrow.reserveTable('match-1')
    expect(purse.xu).toBe(102)
  })
})
