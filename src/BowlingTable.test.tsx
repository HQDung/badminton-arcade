import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  BOWLING_DELIVERIES, BOWLING_PROFILES, BOWLING_ROLLS_PER_MATCH, BOWLING_STAKE, BOWLING_START_CHIPS,
  applyBowling, bowlingRolls, bowlingView, newBowlingMatch,
  type BowlingAction, type BowlingDelivery, type BowlingSeat, type BowlingState,
} from './casiloBowling'
import { copyFor, type Copy } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { BowlingBoard, BowlingTable } from './BowlingTable'

const stream = (value: number): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, () => value)
/** Frames alternate: the player's pairs draw 60 (170), the dealer's draw 40 (180). */
const dealerBeatsStream = (): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, (_, i) => {
  const playerSlot = i < 36 ? i % 4 === 0 || i % 4 === 1 : i <= 38
  return playerSlot ? 60 : 40
})
const match = (rolls = stream(50), chips?: { player: number; dealer: number }): BowlingState => {
  const state = newBowlingMatch(rolls)
  return chips ? { ...state, chips } : state
}
const play = (state: BowlingState, actor: BowlingSeat, action: BowlingAction): BowlingState => {
  const result = applyBowling(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}
const playGame = (state: BowlingState, delivery: BowlingDelivery = 'straight'): BowlingState => {
  let next = state
  let guard = 0
  while (next.phase === 'playing' && guard < 200) {
    guard += 1
    next = play(next, next.turn, { type: 'roll', delivery })
  }
  return next
}
const clean = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const actionsHtml = (html: string) => html.slice(html.indexOf('class="bw-actions"'), html.indexOf('class="bw-help"'))
const ownSeatHtml = (html: string) => html.slice(html.indexOf('bw-own'), html.indexOf('class="bw-actions"'))

const renderBoard = (text: Copy, state: BowlingState, role: BowlingSeat = 'player', extra: { busyText?: string } = {}) =>
  clean(renderToString(
    <BowlingBoard copy={text.casilo.bowling} view={bowlingView(state, role)} onCommand={() => {}} busyText={extra.busyText} />,
  ))

describe('Bowling table UI', () => {
  for (const [locale, text] of [['en', copyFor.en], ['vi', viCopy]] as const) {
    it(`opens as a dialog offering the bot table and a 1v1 room (${locale})`, () => {
      const html = clean(renderToString(<BowlingTable text={text} onClose={() => {}} />))
      const copy = text.casilo.bowling
      expect(html).toContain('class="sheet casilo-sheet casilo-table-sheet"')
      expect(html).toContain(copy.title)
      expect(html).toContain(copy.intro)
      expect(html).toContain(copy.playBot)
      expect(html).toContain(copy.playOnline)
      expect(html).toContain(copy.modesAria)
    })

    it(`seats the opponent above and your scorecard below with the three delivery buttons on your turn (${locale})`, () => {
      const copy = text.casilo.bowling
      const html = renderBoard(text, match(stream(50)))
      // Opponent seat comes first in document order, own seat after the lane.
      expect(html.indexOf('bw-opponent')).toBeLessThan(html.indexOf('bw-own'))
      expect(html).toContain(copy.you)
      expect(html).toContain(copy.opponent)
      expect(html).toContain(copy.chips(BOWLING_START_CHIPS))
      expect(html).toContain(copy.gameLabel(1))
      expect(html).toContain(copy.stakeLabel(BOWLING_STAKE))
      // Ten frame cells per scorecard, all empty and unlabelled with '·'.
      expect(html.match(/class="bw-frame"/g)).toHaveLength(20)
      expect(html).toContain(copy.scorecardAria)
      expect(html).toContain(copy.frameScoreAria(1, '·', '—'))
      // Pin rack: ten standing pins, the frame line and the player's turn.
      expect(html).toContain(copy.standingPins(10))
      expect(html.match(/class="bw-pin" data-up="true"/g)).toHaveLength(10)
      expect(html).toContain(`${copy.frameLabel(1)} · ${copy.you} · ${copy.standingPins(10)}`)
      expect(html).toContain(copy.yourTurn)
      // Actions: the three deliveries with their documented strike/spare percentages; no next-game button.
      const actions = actionsHtml(html)
      for (const delivery of BOWLING_DELIVERIES) {
        expect(actions).toContain(copy.deliveries[delivery])
        expect(actions).toContain(copy.deliveryStrike(BOWLING_PROFILES[delivery].strikeBelow))
        expect(actions).toContain(copy.deliverySpare(BOWLING_PROFILES[delivery].spareBelow))
      }
      expect(actions.match(/bw-delivery bw-/g)).toHaveLength(3)
      expect(actions).toContain(copy.deliveryLabel)
      expect(actions).not.toContain(copy.nextGame)
      // Rules read the live constants, including the profiles.
      expect(html).toContain(copy.rules)
      expect(html).toContain(copy.ruleScoring)
      expect(html).toContain(copy.ruleDeliveries(
        BOWLING_PROFILES.straight.strikeBelow, BOWLING_PROFILES.straight.spareBelow,
        BOWLING_PROFILES.hook.strikeBelow, BOWLING_PROFILES.hook.spareBelow,
        BOWLING_PROFILES.power.strikeBelow, BOWLING_PROFILES.power.spareBelow,
      ))
      expect(html).toContain(copy.ruleChips(BOWLING_STAKE, BOWLING_START_CHIPS))
      expect(html).not.toContain(copy.totalLabel(0)) // no score yet: the total reads as a dash
      expect(html).toContain(copy.totalNone)
    })
  }

  it('shows the pins that fell, the roll line, and hands the turn to the other seat after a completed frame', () => {
    const text = copyFor.en
    const copy = text.casilo.bowling
    let state = match(stream(50))
    state = play(state, 'player', { type: 'roll', delivery: 'straight' }) // 50 → 9 pins, 1 left
    let html = renderBoard(text, state)
    expect(html).toContain(copy.rollPins(9))
    expect(html).toContain(copy.rollLine(copy.you, 1, 1, copy.rollPins(9)))
    expect(html).toContain(copy.standingPins(1))
    expect(html.match(/class="bw-pin" data-up="true"/g)).toHaveLength(1)
    expect(html).toContain(copy.frameScoreAria(1, '9', '—'))
    // Still the player's turn for the second roll: the delivery buttons stay.
    expect(actionsHtml(html).match(/bw-delivery bw-/g)).toHaveLength(3)
    // Second roll converts the spare: 9 then 1 → spare symbol, frame 1 active on the dealer's seat.
    state = play(state, 'player', { type: 'roll', delivery: 'straight' })
    html = renderBoard(text, state)
    expect(html).toContain(copy.rollSpare)
    expect(html).toContain(copy.frameScoreAria(1, '9 /', '—'))
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(html).not.toContain(copy.yourTurn)
    // The player waits: no delivery buttons and no next-game button.
    const actions = actionsHtml(html)
    expect(actions.match(/bw-delivery bw-/g)).toBeNull()
    expect(actions).not.toContain(copy.nextGame)
    // From the dealer's seat the same position offers the deliveries.
    const dealerHtml = renderBoard(text, state, 'dealer')
    expect(dealerHtml).toContain(copy.yourTurn)
    expect(actionsHtml(dealerHtml).match(/bw-delivery bw-/g)).toHaveLength(3)
    expect(dealerHtml).not.toContain(copy.rollPins(9))
  })

  it('settles a game: shows the outcome, the stake note, both totals, the scorecard symbols and the next-game button', () => {
    const text = copyFor.en
    const copy = text.casilo.bowling
    const done = playGame(match(dealerBeatsStream()), 'straight')
    expect(done.phase).toBe('gameOver')
    const dealerViewHtml = renderBoard(text, done, 'dealer')
    expect(dealerViewHtml).toContain(copy.gameWon)
    expect(dealerViewHtml).toContain(copy.gameWonNote(BOWLING_STAKE))
    expect(dealerViewHtml).toContain(`${copy.you}: 180 · ${copy.opponent}: 170`)
    expect(dealerViewHtml).toContain(copy.totalLabel(180))
    expect(dealerViewHtml).toContain(copy.totalLabel(170))
    expect(dealerViewHtml).toContain(copy.chips(125))
    expect(dealerViewHtml).toContain(copy.chips(75))
    expect(dealerViewHtml).toContain(copy.frameScoreAria(1, '8 /', '18'))
    expect(dealerViewHtml).toContain(copy.frameScoreAria(10, '8 / 8', '180'))
    // Between games the next-game button shows and the deliveries hide.
    const actions = actionsHtml(dealerViewHtml)
    expect(actions).toContain(copy.nextGame)
    expect(actions.match(/bw-delivery bw-/g)).toBeNull()
    // The losing seat sees the opposite outcome and the opponent's gain.
    const playerViewHtml = renderBoard(text, done, 'player')
    expect(playerViewHtml).toContain(copy.gameLost)
    expect(playerViewHtml).toContain(copy.gameLostNote(BOWLING_STAKE))
    expect(playerViewHtml).toContain(`${copy.you}: 170 · ${copy.opponent}: 180`)
    expect(actionsHtml(playerViewHtml)).toContain(copy.nextGame)

    // A tie is a push: no chips move and both seats see the tie text.
    const pushed = playGame(match(stream(60)), 'straight')
    expect(pushed.phase).toBe('gameOver')
    const pushHtml = renderBoard(text, pushed)
    expect(pushHtml).toContain(copy.gamePush)
    expect(pushHtml).toContain(copy.gamePushNote)
    expect(pushHtml).toContain(copy.chips(100))
    expect(pushHtml).not.toContain(copy.gameWon)
    expect(pushHtml).not.toContain(copy.gameLost)
  })

  it('shows the match verdict with its reason and no next-game button', () => {
    const text = copyFor.en
    const copy = text.casilo.bowling
    const over = playGame(match(dealerBeatsStream(), { player: 5, dealer: 195 }), 'straight')
    expect(over.phase).toBe('matchOver')
    const lost = renderBoard(text, over, 'player')
    expect(lost).toContain(copy.matchOver)
    expect(lost).toContain(copy.youLoseMatch)
    expect(lost).toContain(copy.matchReasons.chips)
    expect(actionsHtml(lost)).not.toContain(copy.nextGame)
    expect(actionsHtml(lost).match(/bw-delivery bw-/g)).toBeNull()
    const won = renderBoard(text, over, 'dealer')
    expect(won).toContain(copy.matchOver)
    expect(won).toContain(copy.youWinMatch)
  })

  it('shows the busy status while the opponent or the network is thinking', () => {
    const text = copyFor.vi
    const copy = text.casilo.bowling
    // The player holds the turn, so the dealer's seat shows the busy text and no controls.
    const html = renderBoard(text, match(stream(50)), 'dealer', { busyText: copy.waitingFor(copy.opponent) })
    expect(html).toContain(copy.waitingFor(copy.opponent))
    expect(html).toContain(copy.standingPins(10))
    expect(actionsHtml(html).match(/bw-delivery bw-/g)).toBeNull()
    // On its own turn the dealer gets the deliveries; the busy text (network) overrides the status only.
    const ownTurn = play(play(match(stream(50)), 'player', { type: 'roll', delivery: 'straight' }), 'player', { type: 'roll', delivery: 'straight' })
    const dealerBusy = renderBoard(text, ownTurn, 'dealer', { busyText: copy.reconnecting })
    expect(dealerBusy).toContain(copy.reconnecting)
    expect(actionsHtml(dealerBusy).match(/bw-delivery bw-/g)).toHaveLength(3)
  })
})

// Keep the helpers referenced for readers of this test file.
export const bowlingTestHelpers = { bowlingRolls, ownSeatHtml }
