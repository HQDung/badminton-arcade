// An unfinished card hand is a commitment, not a disposable viewing screen.
import type { CasiloGame } from './multiplayer/casiloProtocol'

export type CasiloCardGame = 'xi-dach' | 'holdem' | 'tien-len'

export function isCasiloCardGame(game: string): game is CasiloCardGame {
  return game === 'xi-dach' || game === 'holdem' || game === 'tien-len'
}
/** The engine also rejects a forged leave request during a live hand. */
export function guardCardRoundLeave(player: { game: string; state: { phase: string } } | null): boolean {
  return player !== null && isCasiloCardGame(player.game) && casiloCardRoundActive(player.game, player.state.phase)
}

/** Xì dách can be left before betting, and every game between hands. */
export function casiloCardRoundActive(game: CasiloGame, phase: string): boolean {
  if (game === 'xi-dach') return phase === 'playerTurn' || phase === 'dealerTurn'
  if (game === 'holdem') return phase === 'preflop' || phase === 'flop' || phase === 'turn' || phase === 'river'
  if (game === 'tien-len') return phase === 'playing'
  return false
}
