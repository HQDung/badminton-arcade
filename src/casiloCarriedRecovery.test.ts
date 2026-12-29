import { expect, it } from 'vitest'
import { applyHoldem, holdemView, newHoldemMatch, shuffledHoldemDeck } from './casiloHoldem'
import { CasiloEscrow } from './casiloWallet'

it.each([
  { you: 'player', flop: false, expected: 1000 },
  { you: 'dealer', flop: false, expected: 1006 },
  { you: 'player', flop: true, expected: 1002 },
  { you: 'dealer', flop: true, expected: 1006 },
] as const)('a carried-stack forfeit pays $you only the opponent contribution, flop=$flop', ({ you, flop, expected }) => {
  let xu = 1000
  const wallet = new CasiloEscrow({
    get xu() { return xu },
    spend(amount) { xu -= amount }, earn(amount) { xu += amount },
  })
  wallet.reserveTable('match', 1)
  let state = newHoldemMatch(shuffledHoldemDeck(71), 'player')
  const sync = (before: typeof state, after: typeof state) => {
    expect(wallet.syncHoldem(holdemView(before, you), holdemView(after, you), you)).toBe(true)
  }
  sync(state, state)
  let next = applyHoldem(state, 'player', { type: 'fold' })
  if (!next.ok) throw new Error('The opening fold must be accepted')
  sync(state, next.state)
  wallet.settle(next.state.handNumber, next.state.result!.awarded[you])
  state = next.state
  next = applyHoldem(state, 'player', { type: 'nextHand', deck: shuffledHoldemDeck(73) })
  if (!next.ok) throw new Error('The carried-stack deal must be accepted')
  sync(state, next.state)
  state = next.state
  if (flop) {
    for (const [actor, action] of [['dealer', { type: 'call' }], ['player', { type: 'check' }]] as const) {
      next = applyHoldem(state, actor, action)
      if (!next.ok) throw new Error('The call/check fixture must be accepted')
      sync(state, next.state)
      state = next.state
    }
    expect(state.phase).toBe('flop')
  }
  // The server uses this same terminal projection when the opponent's grace
  // expires. Chips from completed streets have already entered the pot.
  const terminal = { ...state, phase: 'matchOver' as const, winner: you, matchEndReason: 'forfeit' as const }
  sync(state, terminal)
  expect(xu).toBe(expected)
})

it.each([
  { flopBet: false, expected: 1004 },
  { flopBet: true, expected: 1012 },
])('an authoritative forfeit does not subtract the opponent commitment twice (flopBet=$flopBet)', ({ flopBet, expected }) => {
  const purse = { xu: 1000, spend(amount: number) { this.xu -= amount }, earn(amount: number) { this.xu += amount } }
  const wallet = new CasiloEscrow(purse)
  const opening = {
    handNumber: 1, chips: { player: 98, dealer: 96 }, committed: { player: 2, dealer: 4 },
    pot: 6, result: null, startingChips: 100, opponentStartingChips: 100,
  }
  expect(wallet.syncHoldem(opening, opening, 'player')).toBe(true)
  let live = opening
  if (flopBet) {
    for (const [player, dealer] of [[96, 96], [92, 88]] as const) {
      const after = { ...live, chips: { player, dealer }, committed: { player: 0, dealer: player === 96 ? 4 : 8 }, pot: 6 }
      expect(wallet.syncHoldem(live, after, 'player')).toBe(true)
      live = after
    }
  }
  const terminal = { ...live, matchEndReason: 'forfeit' as const, winner: 'player' as const }
  expect(wallet.syncHoldem(live, terminal, 'player')).toBe(true)
  expect(purse.xu).toBe(expected)
  // Terminal metadata supplies the opponent's entire invested amount: chips
  // already exclude current-street commitments. Recovery uses the same path.
  const own = flopBet ? 8 : 2
  purse.xu = 1000 - own
  const reopened = new CasiloEscrow(purse, { hand: 1, held: own, participating: true }, 100)
  expect(reopened.syncHoldem(terminal, terminal, 'player')).toBe(true)
  expect(purse.xu).toBe(expected)
})
