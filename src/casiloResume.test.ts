import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyXiDach, freshXiDachDeck, newXiDachState, shuffledXiDachDeck, xiDachView } from './casiloXiDach'
import { casiloCardRoundActive } from './casiloRound'
import {
  casiloRoundStorageKey, clearCasiloRoundRecovery, readCasiloRoundRecovery, recoveredCasiloOnlineView,
  saveCasiloLocalRound, saveCasiloOnlineRound, saveCasiloOnlineSeat,
} from './casiloResume'
import { holdemView, HOLDEM_START_CHIPS, newHoldemMatch, shuffledHoldemDeck, applyHoldem } from './casiloHoldem'
import { newTienLenMatch, shuffledTienLenDeck, tienLenView } from './casiloTienLen'

const memory = new Map<string, string>()
const storage: Storage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => { memory.set(key, value) },
  removeItem: (key) => { memory.delete(key) },
  clear: () => memory.clear(), key: () => null, length: 0,
}
beforeEach(() => { memory.clear(); Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage }) })
afterEach(() => { delete (globalThis as unknown as { sessionStorage?: Storage }).sessionStorage })

const game = (stake = 8) => {
  const result = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake, deck: shuffledXiDachDeck(520) })
  if (!result.ok) throw new Error('Legal card fixture must deal')
  if (result.state.phase !== 'playerTurn') throw new Error('Fixture must be an unfinished hand')
  return result.state
}

describe('Casilô session reload keeps exactly one live hand and escrow', () => {
  it('preserves Aces, the real cards, remaining Xì dách deck and live escrow', () => {
    const state = game()
    expect(state.deck.some((card) => card.rank === 1)).toBe(true)
    const escrow = { hand: state.handNumber, held: state.stake, participating: true }
    saveCasiloLocalRound('xi-dach', state, escrow)
    expect(readCasiloRoundRecovery('xi-dach')).toEqual({ v: 1, mode: 'local', game: 'xi-dach', state, escrow })
    expect(casiloCardRoundActive('xi-dach', 'matchOver')).toBe(false)
  })

  it('keeps Hold’em board/deck and both real Tiến lên hands intact', () => {
    const holdem = newHoldemMatch(shuffledHoldemDeck(44), 'dealer')
    const tienLen = newTienLenMatch(shuffledTienLenDeck(55))
    const holdemEscrow = { hand: 1, held: HOLDEM_START_CHIPS - holdem.chips.player, participating: true }
    const tienLenEscrow = { hand: 1, held: 25, participating: true }
    saveCasiloLocalRound('holdem', holdem, holdemEscrow)
    saveCasiloLocalRound('tien-len', tienLen, tienLenEscrow)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ state: holdem, escrow: holdemEscrow })
    expect(readCasiloRoundRecovery('tien-len')).toMatchObject({ state: tienLen, escrow: tienLenEscrow })
  })

  it('retains an in-play online redacted view and rejects a false escrow', () => {
    const state = game()
    const view = xiDachView(state, 'player')
    const escrow = { hand: 1, held: 8, participating: true }
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', view, escrow)
    expect(recoveredCasiloOnlineView('xi-dach')).toMatchObject({ handNumber: 1 })
    const dealerHand = holdemView(newHoldemMatch(shuffledHoldemDeck(44), 'player'), 'dealer')
    saveCasiloOnlineRound('holdem', 'ABCD', 'ABCDEFGHIJKLMNOP', dealerHand,
      { hand: 1, held: HOLDEM_START_CHIPS - dealerHand.chips.dealer, participating: true })
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ view: dealerHand })
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', view, { ...escrow, held: 999 })
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
  })

  it('restores the other online seats without charging their opponent’s bet', () => {
    const holdem = newHoldemMatch(shuffledHoldemDeck(44), 'player')
    const view = holdemView(holdem, 'player')
    saveCasiloOnlineRound('holdem', 'ABCD', 'ABCDEFGHIJKLMNOP', view,
      { hand: 1, held: HOLDEM_START_CHIPS - view.chips.player, participating: true })
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ view })
    const other = xiDachView(game(), 'dealer')
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', other,
      { hand: 0, held: 0, participating: false })
    expect(readCasiloRoundRecovery('xi-dach')).toMatchObject({ view: other })
    const tienLen = tienLenView(newTienLenMatch(shuffledTienLenDeck(55)), 'player')
    saveCasiloOnlineRound('tien-len', 'ABCD', 'ABCDEFGHIJKLMNOP', tienLen, { hand: 1, held: 25, participating: true })
    expect(readCasiloRoundRecovery('tien-len')).toMatchObject({ view: tienLen })
  })

  it('uses the carried Hold’em stack rather than charging the original stack again', () => {
    const first = newHoldemMatch(shuffledHoldemDeck(44), 'player')
    const folded = applyHoldem(first, 'player', { type: 'fold' })
    if (!folded.ok || folded.state.phase !== 'handOver') throw new Error('Fold fixture must end the hand')
    const next = applyHoldem(folded.state, 'player', { type: 'nextHand', deck: shuffledHoldemDeck(45) })
    if (!next.ok || next.state.phase !== 'preflop') throw new Error('Next-hand fixture must deal')
    expect(next.state.chips.player).toBe(94)
    const escrow = { hand: 2, held: 4, participating: true }
    saveCasiloLocalRound('holdem', next.state, escrow, 98)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ startingChips: 98, state: next.state, escrow })
    const view = holdemView(next.state, 'player')
    saveCasiloOnlineRound('holdem', 'ABCD', 'ABCDEFGHIJKLMNOP', view, escrow, 98)
    expect(readCasiloRoundRecovery('holdem')).toMatchObject({ startingChips: 98, view, escrow })
  })

  it('drops duplicate-card local payloads and a betting-only online snapshot', () => {
    const state = game()
    saveCasiloLocalRound('xi-dach', state, { hand: 1, held: 8, participating: true })
    const key = casiloRoundStorageKey('xi-dach')
    const saved = JSON.parse(memory.get(key)!)
    memory.set(key, JSON.stringify({ ...saved, state: { ...state, deck: [state.hands.player[0], ...state.deck.slice(1)] } }))
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', xiDachView(newXiDachState(), 'player'), { hand: 0, held: 0, participating: false })
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
    saveCasiloLocalRound('xi-dach', newXiDachState(), { hand: 0, held: 0, participating: false })
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
    expect(freshXiDachDeck()).toHaveLength(52)
  })

  it('saves a joined seat before its first view without inventing a wager or cards', () => {
    saveCasiloOnlineSeat('holdem', 'ABCD', 'ABCDEFGHIJKLMNOP', { hand: 0, held: 0, participating: false }, 'accepted-match')
    expect(readCasiloRoundRecovery('holdem')).toEqual({
      v: 1, mode: 'online', game: 'holdem', code: 'ABCD', token: 'ABCDEFGHIJKLMNOP',
      escrow: { hand: 0, held: 0, participating: false }, table: 'accepted-match', startingChips: 100,
    })
    expect(recoveredCasiloOnlineView('holdem')).toBeNull()
    saveCasiloOnlineSeat('holdem', 'ABCD', 'ABCDEFGHIJKLMNOP', { hand: 1, held: 2, participating: true }, 'accepted-match')
    expect(readCasiloRoundRecovery('holdem')?.escrow.held).toBe(0)
  })

  it('retains a sent-but-unaccepted bet with its seat token and no debit', () => {
    const view = xiDachView(newXiDachState(), 'player')
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', view, { hand: 0, held: 0, participating: false }, undefined, true)
    expect(readCasiloRoundRecovery('xi-dach')).toMatchObject({ mode: 'online', code: 'ABCD', token: 'ABCDEFGHIJKLMNOP', pending: true, view, escrow: { hand: 0, held: 0, participating: false } })
  })

  it('keeps a pending next-hand wager even when its accepted snapshot is omitted', () => {
    const pending = xiDachView({ ...newXiDachState(), handNumber: 2, chips: { player: 92, dealer: 100 } }, 'player')
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', pending,
      { hand: 0, held: 0, participating: false }, undefined, true)
    expect(readCasiloRoundRecovery('xi-dach')).toMatchObject({
      pending: true, view: pending, escrow: { hand: 0, held: 0, participating: false },
    })
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', pending,
      { hand: 2, held: 0, participating: false }, undefined, true)
    expect(readCasiloRoundRecovery('xi-dach')).toMatchObject({
      pending: true, view: pending, escrow: { hand: 2, held: 0, participating: false },
    })
    saveCasiloOnlineRound('xi-dach', 'ABCD', 'ABCDEFGHIJKLMNOP', pending,
      { hand: 2, held: 8, participating: true }, undefined, true)
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
  })

  it('wraps storage failures safely', () => {
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw new Error('denied') } })
    expect(() => clearCasiloRoundRecovery('xi-dach')).not.toThrow()
  })
})
