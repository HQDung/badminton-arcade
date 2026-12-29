import { describe, expect, it, vi } from 'vitest'
import { newXiDachState, randomXiDachSeed, xiDachBotChoice, xiDachCardKey, xiDachView, shuffledXiDachDeck, applyXiDach } from './casiloXiDach'
import { newHoldemMatch, randomHoldemSeed, shuffledHoldemDeck, holdemCardKey } from './casiloHoldem'
import { newTienLenMatch, randomTienLenSeed, shuffledTienLenDeck, tienLenHasOpeningCard } from './casiloTienLen'

describe('Casilô impartial deals', () => {
  it('keeps 3♠ ownership symmetric in 999 production Tiến lên cryptographic-seed deals', () => {
    let playerOpening = 0
    for (let draw = 0; draw < 999; draw += 1) {
      const state = newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed()))
      expect(new Set([...state.hands.player, ...state.hands.dealer].map((card) => card.rank * 4 + card.suit)).size).toBe(26)
      expect(tienLenHasOpeningCard(state.hands.player) || tienLenHasOpeningCard(state.hands.dealer)).toBe(true)
      if (tienLenHasOpeningCard(state.hands.player)) playerOpening += 1
    }
    // A coverage check, not a statistical proof that a finite sample is random.
    expect(playerOpening).toBeGreaterThan(440)
    expect(playerOpening).toBeLessThan(560)
  })

  it('uses only production shuffles and accepted deals; bots read redacted views', () => {
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(input: T): T => {
      if (input instanceof Uint32Array) input[0] = 73129
      return input
    })
    const seed = randomXiDachSeed()
    expect(seed).toBe(73129)
    const blackjack = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(seed) })
    expect(blackjack.ok).toBe(true)
    if (blackjack.ok) {
      expect(new Set([...blackjack.state.hands.player, ...blackjack.state.hands.dealer].map(xiDachCardKey)).size).toBe(4)
      const dealer = xiDachView(blackjack.state, 'dealer')
      expect(dealer.opponentCards).toBe(2)
      expect(() => xiDachBotChoice(dealer)).not.toThrow()
    }
    const holdem = newHoldemMatch(shuffledHoldemDeck(randomHoldemSeed()))
    expect(new Set([...holdem.hole.player, ...holdem.hole.dealer].map(holdemCardKey)).size).toBe(4)
    const holdemSeed = randomHoldemSeed()
    expect(new Set(shuffledHoldemDeck(holdemSeed).map(holdemCardKey)).size).toBe(52)
    const blackjackSeed = randomXiDachSeed()
    expect(shuffledXiDachDeck(blackjackSeed)).toHaveLength(52)
    expect(new Set(shuffledXiDachDeck(blackjackSeed).map(xiDachCardKey)).size).toBe(52)
    expect(newTienLenMatch(shuffledTienLenDeck(randomTienLenSeed())).hands.dealer).toHaveLength(13)
  })
})
