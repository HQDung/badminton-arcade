import { describe, expect, it } from 'vitest'
import {
  BOWLING_DELIVERIES, BOWLING_FRAMES, BOWLING_PINS, BOWLING_PROFILES, BOWLING_ROLLS_PER_MATCH,
  BOWLING_STAKE, BOWLING_START_CHIPS,
  applyBowling, bowlingBotChoice, bowlingCurrent, bowlingFrameComplete, bowlingLegal, bowlingRollOutcome,
  bowlingRolls, bowlingScorecard, bowlingStanding, bowlingTenthNeedsThird, bowlingTurn, bowlingView,
  isBowlingDelivery, isBowlingRolls, isFullRack, newBowlingMatch, randomBowlingSeed,
  type BowlingAction, type BowlingDelivery, type BowlingFrameRolls, type BowlingSeat, type BowlingState,
} from './casiloBowling'

const frames = (...rolls: number[][]): BowlingFrameRolls[] => rolls.map((entry) => ({ rolls: entry }))
const fullFrames = (rolls: number[]): BowlingFrameRolls[] => Array.from({ length: BOWLING_FRAMES }, () => ({ rolls: [...rolls] }))

/** A stream of identical values, long enough for a whole match. */
const stream = (value: number): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, () => value)
/**
 * Frames alternate, so the stream's first 36 values feed nine frames each in
 * pairs: player (0,1), dealer (2,3), player (4,5)… The player's pairs draw 60
 * (7 + spare 3 → 170), the dealer's draw 40 (8 + spare 2 → 180, dealer wins).
 * The tenth frame then draws player 36–38 (60) and dealer 39–41 (40).
 */
const dealerBeatsStream = (): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, (_, i) => {
  const playerSlot = i < 36 ? i % 4 === 0 || i % 4 === 1 : i <= 38
  return playerSlot ? 60 : 40
})

const play = (state: BowlingState, actor: BowlingSeat, action: BowlingAction): BowlingState => {
  const result = applyBowling(state, actor, action)
  if (!result.ok) throw new Error(`${actor} ${action.type} failed: ${result.code}`)
  return result.state
}

/** Drive a whole game with `delivery` for both seats on the given stream. */
const playGame = (state: BowlingState, playerDelivery: BowlingDelivery, dealerDelivery: BowlingDelivery): BowlingState => {
  let next = state
  let guard = 0
  while (next.phase === 'playing' && guard < 200) {
    guard += 1
    const seat = next.turn
    next = play(next, seat, { type: 'roll', delivery: seat === 'player' ? playerDelivery : dealerDelivery })
  }
  expect(next.phase).not.toBe('playing')
  return next
}

describe('Bowling deliveries and pins', () => {
  it('offers exactly three deliveries with distinct, documented profiles', () => {
    expect(BOWLING_DELIVERIES).toEqual(['straight', 'hook', 'power'])
    expect(isBowlingDelivery('hook')).toBe(true)
    expect(isBowlingDelivery('spin')).toBe(false)
    expect(isBowlingDelivery(null)).toBe(false)
    // Hook is the best strike chance; straight is the safest spare conversion.
    expect(BOWLING_PROFILES.hook.strikeBelow).toBeGreaterThan(BOWLING_PROFILES.power.strikeBelow)
    expect(BOWLING_PROFILES.power.strikeBelow).toBeGreaterThan(BOWLING_PROFILES.straight.strikeBelow)
    expect(BOWLING_PROFILES.straight.spareBelow).toBeGreaterThan(BOWLING_PROFILES.power.spareBelow)
    expect(BOWLING_PROFILES.power.spareBelow).toBeGreaterThan(BOWLING_PROFILES.hook.spareBelow)
    for (const delivery of BOWLING_DELIVERIES) {
      const p = BOWLING_PROFILES[delivery]
      expect(p.strikeBelow).toBeGreaterThan(0)
      expect(p.strikeBelow).toBeLessThan(100)
      expect(p.missBase + p.missSpread - 1).toBeLessThan(BOWLING_PINS) // a miss never knocks all ten
      expect(p.spareBelow).toBeGreaterThan(0)
      expect(p.spareBelow).toBeLessThan(100)
    }
  })

  it('turns a delivery and a secret roll value into the pins that fall, deterministically', () => {
    // Under the threshold on a full rack → strike; at or above → 5..9 pins, never all ten.
    for (const delivery of BOWLING_DELIVERIES) {
      const p = BOWLING_PROFILES[delivery]
      expect(bowlingRollOutcome(10, delivery, 0)).toBe(10)
      expect(bowlingRollOutcome(10, delivery, p.strikeBelow - 1)).toBe(10)
      for (let roll = p.strikeBelow; roll < 100; roll += 1) {
        const pins = bowlingRollOutcome(10, delivery, roll)
        expect(pins, `${delivery} ${roll}`).toBeGreaterThanOrEqual(p.missBase)
        expect(pins).toBeLessThanOrEqual(p.missBase + p.missSpread - 1)
        expect(pins).toBeLessThan(10)
      }
    }
    // On a leave: under the spare threshold every remaining pin falls; a miss always leaves at least one.
    for (const delivery of BOWLING_DELIVERIES) {
      const p = BOWLING_PROFILES[delivery]
      for (let standing = 1; standing <= 9; standing += 1) {
        expect(bowlingRollOutcome(standing, delivery, p.spareBelow - 1)).toBe(standing)
        expect(bowlingRollOutcome(standing, delivery, 99)).toBeLessThan(standing)
        expect(standing - bowlingRollOutcome(standing, delivery, 99)).toBeGreaterThanOrEqual(1)
        if (standing === 1) expect(bowlingRollOutcome(1, delivery, 99)).toBe(0) // a lone pin leave can be missed
      }
    }
    expect(bowlingRollOutcome(0, 'hook', 0)).toBe(0)
    // Out-of-range values clamp instead of throwing.
    expect(bowlingRollOutcome(10, 'straight', -5)).toBe(10)
    expect(typeof bowlingRollOutcome(10, 'straight', 500)).toBe('number')
    expect(isFullRack(10)).toBe(true)
    expect(isFullRack(9)).toBe(false)
  })

  it('tracks the standing pins across strikes, spares and misses', () => {
    expect(bowlingStanding([])).toBe(10)
    expect(bowlingStanding([7])).toBe(3)
    expect(bowlingStanding([7, 3])).toBe(10) // spare resets the rack
    expect(bowlingStanding([10])).toBe(10) // strike resets the rack
    expect(bowlingStanding([10, 4])).toBe(6)
    expect(bowlingStanding([10, 4, 6])).toBe(10)
    expect(bowlingStanding([0, 0])).toBe(10)
  })

  it('knows when a frame is complete, including the tenth-frame third roll', () => {
    // Regular frames.
    expect(bowlingFrameComplete([], 0)).toBe(false)
    expect(bowlingFrameComplete([10], 0)).toBe(true)
    expect(bowlingFrameComplete([7], 0)).toBe(false)
    expect(bowlingFrameComplete([7, 2], 0)).toBe(true)
    expect(bowlingFrameComplete([7, 3], 8)).toBe(true)
    // Tenth frame.
    expect(bowlingFrameComplete([], 9)).toBe(false)
    expect(bowlingFrameComplete([10], 9)).toBe(false)
    expect(bowlingFrameComplete([10, 10], 9)).toBe(false)
    expect(bowlingFrameComplete([10, 10, 10], 9)).toBe(true)
    expect(bowlingFrameComplete([10, 4], 9)).toBe(false)
    expect(bowlingFrameComplete([10, 4, 6], 9)).toBe(true)
    expect(bowlingFrameComplete([7, 3], 9)).toBe(false)
    expect(bowlingFrameComplete([7, 3, 9], 9)).toBe(true)
    expect(bowlingFrameComplete([7, 2], 9)).toBe(true)
    expect(bowlingFrameComplete([3, 4, 2], 9)).toBe(true)
    expect(bowlingTenthNeedsThird([10, 4])).toBe(true)
    expect(bowlingTenthNeedsThird([7, 3])).toBe(true)
    expect(bowlingTenthNeedsThird([7, 2])).toBe(false)
    expect(bowlingTenthNeedsThird([10])).toBe(false)
  })

  it('builds the secret roll stream deterministically and validates it strictly', () => {
    const a = bowlingRolls(2026)
    expect(a).toHaveLength(BOWLING_ROLLS_PER_MATCH)
    expect(a.every((roll) => Number.isInteger(roll) && roll >= 0 && roll <= 99)).toBe(true)
    expect(a).toEqual(bowlingRolls(2026))
    expect(a).not.toEqual(bowlingRolls(2027))
    expect(isBowlingRolls(a)).toBe(true)
    expect(isBowlingRolls(a.slice(0, 10))).toBe(false)
    expect(isBowlingRolls([...a.slice(0, -1), 100])).toBe(false)
    expect(isBowlingRolls([...a.slice(0, -1), -1])).toBe(false)
    expect(isBowlingRolls([...a.slice(0, -1), 1.5])).toBe(false)
    expect(typeof randomBowlingSeed()).toBe('number')
    expect(randomBowlingSeed()).toBeGreaterThanOrEqual(0)
  })
})

describe('Bowling scorecard', () => {
  it('scores a perfect game as 300 and an all-spare game as 150', () => {
    const perfect = frames(...Array.from({ length: 9 }, () => [10]), [10, 10, 10])
    const card = bowlingScorecard(perfect)
    expect(card.total).toBe(300)
    expect(card.frames.map((f) => f.total)).toEqual(Array(10).fill(30))
    expect(card.frames.map((f) => f.cumulative)).toEqual([30, 60, 90, 120, 150, 180, 210, 240, 270, 300])
    expect(card.frames[0]!.symbols).toEqual(['X'])
    expect(card.frames[9]!.symbols).toEqual(['X', 'X', 'X'])

    const spares = frames(...Array.from({ length: 9 }, () => [5, 5]), [5, 5, 5])
    const spareCard = bowlingScorecard(spares)
    expect(spareCard.total).toBe(150)
    expect(spareCard.frames.map((f) => f.total)).toEqual(Array(10).fill(15))
    expect(spareCard.frames.map((f) => f.cumulative)).toEqual([15, 30, 45, 60, 75, 90, 105, 120, 135, 150])
    expect(spareCard.frames[0]!.symbols).toEqual(['5', '/'])
    expect(spareCard.frames[9]!.symbols).toEqual(['5', '/', '5'])
  })

  it('scores open frames, gutters and running totals from the live constants', () => {
    const open = bowlingScorecard(fullFrames([3, 4]))
    expect(open.total).toBe(70)
    expect(open.frames.map((f) => f.cumulative)).toEqual([7, 14, 21, 28, 35, 42, 49, 56, 63, 70])
    expect(open.frames[0]!.symbols).toEqual(['3', '4'])

    const gutters = bowlingScorecard(fullFrames([0, 0]))
    expect(gutters.total).toBe(0)
    expect(gutters.frames[0]!.symbols).toEqual(['-', '-'])
    expect(gutters.frames[9]!.symbols).toEqual(['-', '-'])

    // A strike followed by an open frame: 10 + 3 + 4 = 17, then 7 → 24; the rest gutters.
    const mixed = bowlingScorecard(frames([10], [3, 4], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]))
    expect(mixed.frames[0]!.total).toBe(17)
    expect(mixed.frames[1]!.total).toBe(7)
    expect(mixed.frames[0]!.cumulative).toBe(17)
    expect(mixed.frames[1]!.cumulative).toBe(24)
    expect(mixed.total).toBe(24)
    // Frames after the un-bonused 9th strike stay open until their bonus rolls exist.
    const pending = bowlingScorecard(frames([10], [10], [10], [10], [10], [10], [10], [10], [10], [10, 10]))
    expect(pending.frames[8]!.total).toBe(30) // 9th strike + 10th's two rolls
    expect(pending.frames[9]!.total).toBe(null) // the tenth frame still owes its third roll
  })

  it('keeps frame totals blank until their bonus rolls are known, and the tenth frame from three rolls', () => {
    const early = bowlingScorecard(frames([10], [4], [], [], [], [], [], [], [], []))
    expect(early.frames[0]!.total).toBe(null)
    expect(early.frames[0]!.cumulative).toBe(null)
    expect(early.frames[1]!.total).toBe(null) // still bowling it
    expect(early.total).toBe(null)

    const strikeThenOpen = bowlingScorecard(frames([10], [4, 2], [1, 2]))
    expect(strikeThenOpen.frames[0]!.total).toBe(16) // 10 + 4 + 2
    expect(strikeThenOpen.frames[1]!.total).toBe(6)
    expect(strikeThenOpen.frames[1]!.cumulative).toBe(22)
    expect(strikeThenOpen.frames[2]!.cumulative).toBe(25)
    expect(strikeThenOpen.total).toBe(25)

    const tenth = bowlingScorecard(frames([0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [10, 4, 6]))
    expect(tenth.frames[9]!.total).toBe(20)
    expect(tenth.frames[9]!.symbols).toEqual(['X', '4', '/'])
    const tenthTwoStrikes = bowlingScorecard(frames([0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [10, 10, 7]))
    expect(tenthTwoStrikes.frames[9]!.total).toBe(27)
    expect(tenthTwoStrikes.frames[9]!.symbols).toEqual(['X', 'X', '7'])
    // A pending tenth frame (only two rolls in) has no total yet.
    const pendingTenth = bowlingScorecard(frames([0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [7, 3]))
    expect(pendingTenth.frames[9]!.total).toBe(null)
    expect(pendingTenth.frames[9]!.cumulative).toBe(null)
    expect(pendingTenth.total).toBe(0) // the running total stops at the last frame it can score
  })
})

describe('Bowling reducer and match state', () => {
  it('starts a fresh match at 100 chips each, player first, ten empty frames', () => {
    const state = newBowlingMatch(stream(50))
    expect(state.phase).toBe('playing')
    expect(state.handNumber).toBe(1)
    expect(state.chips).toEqual({ player: 100, dealer: 100 })
    expect(state.turn).toBe('player')
    expect(bowlingTurn(state)).toBe('player')
    expect(state.frames.player).toHaveLength(10)
    expect(state.frames.dealer).toHaveLength(10)
    expect(state.frames.player.every((f) => f.rolls.length === 0)).toBe(true)
    expect(bowlingLegal(state, 'player')).toEqual(['roll'])
    expect(bowlingLegal(state, 'dealer')).toEqual([])
    expect(bowlingCurrent(state)).toEqual({ seat: 'player', frame: 1, roll: 1, standing: 10, rolls: [] })
    expect(bowlingView(state, 'player').stake).toBe(BOWLING_STAKE)
    expect(bowlingView(state, 'player').totals).toEqual({ player: null, dealer: null })
  })

  it('alternates whole frames: the player bowls frame 1 then the dealer bowls frame 1, and so on', () => {
    let state = newBowlingMatch(stream(50))
    expect(() => play(state, 'dealer', { type: 'roll', delivery: 'hook' })).toThrow()
    expect(applyBowling(state, 'dealer', { type: 'roll', delivery: 'hook' })).toEqual({ ok: false, code: 'wrong_turn' })
    // Roll value 50 on a full rack with the straight: miss (7 + 2 = 9), leaving 1 pin.
    state = play(state, 'player', { type: 'roll', delivery: 'straight' })
    expect(state.frames.player[0]!.rolls).toEqual([9])
    expect(state.turn).toBe('player') // same seat finishes its frame
    expect(bowlingCurrent(state)).toEqual({ seat: 'player', frame: 1, roll: 2, standing: 1, rolls: [9] })
    expect(state.lastRoll).toMatchObject({ seat: 'player', frame: 1, roll: 1, delivery: 'straight', pins: 9, strike: false, spare: false, standingAfter: 1 })
    // Second roll: 50 is under the straight's spare threshold → the last pin falls (spare).
    state = play(state, 'player', { type: 'roll', delivery: 'straight' })
    expect(state.frames.player[0]!.rolls).toEqual([9, 1])
    expect(state.lastRoll).toMatchObject({ seat: 'player', frame: 1, roll: 2, pins: 1, spare: true })
    expect(state.turn).toBe('dealer')
    expect(bowlingLegal(state, 'player')).toEqual([])
    expect(bowlingCurrent(state)).toEqual({ seat: 'dealer', frame: 1, roll: 1, standing: 10, rolls: [] })
    // The dealer bowls its frame, then it is the player's frame 2.
    state = play(state, 'dealer', { type: 'roll', delivery: 'hook' })
    // Roll 50 is under the hook's strike threshold (55) → strike.
    expect(state.frames.dealer[0]!.rolls).toEqual([10])
    expect(state.lastRoll).toMatchObject({ seat: 'dealer', frame: 1, roll: 1, pins: 10, strike: true })
    expect(state.turn).toBe('player')
    expect(bowlingCurrent(state)).toMatchObject({ seat: 'player', frame: 2, roll: 1, standing: 10 })
    expect(applyBowling(state, 'dealer', { type: 'roll', delivery: 'hook' })).toEqual({ ok: false, code: 'wrong_turn' })
    // A roll command always names one of the three deliveries.
    expect(applyBowling(state, 'player', { type: 'roll', delivery: 'spin' as never })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyBowling(state, 'player', { type: 'nextHand', rolls: stream(0) })).toEqual({ ok: false, code: 'illegal_action' })
  })

  it('gives the tenth frame its third roll after a strike or a spare', () => {
    // Roll 50 with the hook: full rack → strike every time. Drive nine frames each.
    let state = newBowlingMatch(stream(50))
    for (let frame = 0; frame < 9; frame += 1) {
      state = play(state, 'player', { type: 'roll', delivery: 'hook' })
      state = play(state, 'dealer', { type: 'roll', delivery: 'hook' })
    }
    expect(state.frames.player.slice(0, 9).every((f) => f.rolls[0] === 10)).toBe(true)
    expect(state.turn).toBe('player')
    expect(bowlingCurrent(state)).toMatchObject({ seat: 'player', frame: 10, roll: 1, standing: 10 })
    state = play(state, 'player', { type: 'roll', delivery: 'hook' }) // 10
    expect(state.phase).toBe('playing')
    expect(state.turn).toBe('player')
    expect(bowlingCurrent(state)).toMatchObject({ seat: 'player', frame: 10, roll: 2, standing: 10 })
    expect(state.frames.player[9]!.rolls).toEqual([10])
    state = play(state, 'player', { type: 'roll', delivery: 'straight' }) // 50 → 9
    expect(state.frames.player[9]!.rolls).toEqual([10, 9])
    expect(state.phase).toBe('playing')
    expect(bowlingCurrent(state)).toMatchObject({ seat: 'player', frame: 10, roll: 3, standing: 1 })
    state = play(state, 'player', { type: 'roll', delivery: 'straight' }) // 50 → spare on the third roll
    expect(state.frames.player[9]!.rolls).toEqual([10, 9, 1])
    expect(state.turn).toBe('dealer')
    expect(state.phase).toBe('playing')
  })

  it('settles a game: the higher total takes the 25-chip stake, a tie pushes, and stacks still sum to 200', () => {
    // With every roll the same value and the straight for both seats, both score the same → push.
    const pushed = playGame(newBowlingMatch(stream(60)), 'straight', 'straight')
    const card60 = bowlingScorecard(pushed.frames.player)
    expect(card60.total).toBe(170) // 7 + spare 3 every frame = 10 + 7 = 17
    expect(pushed.phase).toBe('gameOver')
    expect(pushed.result).toEqual({ gameNumber: 1, winner: null, stake: 0, playerTotal: 170, dealerTotal: 170 })
    expect(pushed.chips).toEqual({ player: 100, dealer: 100 })
    expect(pushed.winner).toBeNull()
    expect(pushed.matchEndReason).toBeNull()
    expect(bowlingLegal(pushed, 'player')).toEqual(['nextHand'])
    expect(bowlingLegal(pushed, 'dealer')).toEqual(['nextHand'])
    expect(bowlingTurn(pushed)).toBe('player')
    expect(pushed.chips.player + pushed.chips.dealer).toBe(2 * BOWLING_START_CHIPS)

    // A stream where the dealer's rolls beat the player's: the player's 21 rolls draw 60 (170),
    // then every dealer roll draws 40 with the straight: 8 + spare 2 → 18 a frame (180).
    const dealerWins = playGame(newBowlingMatch(dealerBeatsStream()), 'straight', 'straight')
    expect(dealerWins.frames.player[0]!.rolls).toEqual([7, 3])
    expect(dealerWins.frames.dealer[0]!.rolls).toEqual([8, 2])
    expect(dealerWins.result).toMatchObject({ winner: 'dealer', stake: BOWLING_STAKE, playerTotal: 170, dealerTotal: 180 })
    expect(dealerWins.chips).toEqual({ player: 75, dealer: 125 })
    expect(dealerWins.phase).toBe('gameOver')
    expect(dealerWins.winner).toBeNull()
    // Next game: the winner (dealer) does not bowl first; the player does, stacks carry over.
    const next = play(dealerWins, 'player', { type: 'nextHand', rolls: stream(60) })
    expect(next.phase).toBe('playing')
    expect(next.handNumber).toBe(2)
    expect(next.turn).toBe('player')
    expect(next.chips).toEqual({ player: 75, dealer: 125 })
    expect(next.frames.player.every((f) => f.rolls.length === 0)).toBe(true)
    expect(next.result).toBeNull()
    expect(next.lastRoll).toBeNull()
    // Only from gameOver, only with a full valid stream.
    expect(applyBowling(next, 'player', { type: 'nextHand', rolls: stream(60) })).toEqual({ ok: false, code: 'illegal_action' })
    expect(applyBowling(dealerWins, 'player', { type: 'nextHand', rolls: stream(60).slice(0, 10) })).toEqual({ ok: false, code: 'bad_deck' })
  })

  it('ends the match when a seat can no longer cover the stake and refuses every command afterwards', () => {
    let state = newBowlingMatch(dealerBeatsStream())
    // The player is down to 5 chips and the dealer wins the game: the winner takes what is there.
    state = { ...state, chips: { player: 5, dealer: 195 } }
    state = playGame(state, 'straight', 'straight')
    expect(state.phase).toBe('matchOver')
    expect(state.winner).toBe('dealer')
    expect(state.matchEndReason).toBe('chips')
    expect(state.chips).toEqual({ player: 0, dealer: 200 })
    expect(state.result).toMatchObject({ winner: 'dealer', stake: 5, playerTotal: 170, dealerTotal: 180 })
    expect(bowlingLegal(state, 'player')).toEqual([])
    expect(bowlingLegal(state, 'dealer')).toEqual([])
    expect(bowlingTurn(state)).toBeNull()
    expect(bowlingCurrent(state)).toBeNull()
    expect(applyBowling(state, 'player', { type: 'roll', delivery: 'hook' })).toEqual({ ok: false, code: 'wrong_phase' })
    expect(applyBowling(state, 'player', { type: 'nextHand', rolls: stream(60) })).toEqual({ ok: false, code: 'wrong_phase' })

    // A tie moves no chips even when a seat is short: the game settles as a push and the match goes on.
    let pushed = { ...newBowlingMatch(stream(60)), chips: { player: 5, dealer: 195 } }
    pushed = playGame(pushed, 'straight', 'straight') // 170 vs 170 → push
    expect(pushed.phase).toBe('gameOver')
    expect(pushed.chips).toEqual({ player: 5, dealer: 195 })
    expect(pushed.result).toMatchObject({ winner: null, stake: 0 })
  })

  it('starts a new match fresh from newBowlingMatch and rejects a stream that is not a full roll list', () => {
    expect(() => newBowlingMatch(stream(50).slice(0, 20))).toThrow()
    expect(() => newBowlingMatch([...stream(0).slice(0, -1), 120])).toThrow()
    const fresh = newBowlingMatch(stream(50))
    expect(fresh.phase).toBe('playing')
    expect(fresh.handNumber).toBe(1)
    expect(fresh.chips).toEqual({ player: 100, dealer: 100 })
  })
})

describe('Bowling redacted views and the legal bot', () => {
  it('shows the public scorecard, the standing pins and the legal deliveries, but never the secret stream', () => {
    let state = newBowlingMatch(stream(50))
    state = play(state, 'player', { type: 'roll', delivery: 'straight' })
    const playerView = bowlingView(state, 'player')
    const dealerView = bowlingView(state, 'dealer')
    expect(Object.keys(playerView)).toEqual([
      'you', 'phase', 'turn', 'handNumber', 'chips', 'stake', 'frames', 'totals', 'current', 'legal', 'lastRoll', 'result', 'winner', 'matchEndReason',
    ])
    expect(playerView).toMatchObject({ you: 'player', phase: 'playing', turn: 'player', legal: ['roll'], handNumber: 1 })
    expect(dealerView).toMatchObject({ you: 'dealer', phase: 'playing', turn: 'player', legal: [] })
    expect(playerView.current).toEqual({ seat: 'player', frame: 1, roll: 2, standing: 1, rolls: [9] })
    expect(dealerView.current).toEqual(playerView.current)
    expect(playerView.frames.player[0]!.rolls).toEqual([9])
    expect(playerView.frames.player[0]!.symbols).toEqual(['9'])
    expect(playerView.frames.dealer[0]!.rolls).toEqual([])
    expect(playerView.lastRoll).toEqual(dealerView.lastRoll)
    expect(playerView.result).toBeNull()
    // Neither view carries the secret stream or its cursor.
    for (const view of [playerView, dealerView]) {
      const text = JSON.stringify(view)
      expect(text).not.toContain('nextRollIndex')
      expect(text).not.toContain('"rolls":[50,50,50')
      expect(text).not.toContain('"rolls":[50')
    }
    expect(state.rolls[0]).toBe(50)
  })

  it('exposes the settled result and the reveal-free public frames at game over', () => {
    const done = playGame(newBowlingMatch(stream(60)), 'straight', 'straight')
    const view = bowlingView(done, 'dealer')
    expect(view.phase).toBe('gameOver')
    expect(view.turn).toBe('dealer')
    expect(view.legal).toEqual(['nextHand'])
    expect(view.result).toEqual({ gameNumber: 1, winner: null, stake: 0, playerTotal: 170, dealerTotal: 170 })
    expect(view.totals).toEqual({ player: 170, dealer: 170 })
    expect(view.frames.player[9]!.symbols).toEqual(['7', '/', '7'])
    expect(view.frames.dealer[0]!.symbols).toEqual(['7', '/'])
    expect(view.current).toBeNull()
    expect(view.lastRoll).toMatchObject({ seat: 'dealer', frame: 10, roll: 3, pins: 7, delivery: 'straight' })
  })

  it('lets the bot choose only legal deliveries from its redacted view and pass the turn when it is not its own', () => {
    const state = newBowlingMatch(stream(50))
    // On the opening full rack the bot hooks (best strike chance).
    const opening = bowlingView(state, 'player')
    expect(bowlingBotChoice(opening)).toEqual({ type: 'roll', delivery: 'hook' })
    // On a leave it throws the straight (best spare conversion); here 9 pins are down after a straight miss.
    const afterMiss: BowlingState = {
      ...state,
      frames: { ...state.frames, player: [{ rolls: [9] }, ...state.frames.player.slice(1)] },
      nextRollIndex: 1,
    }
    expect(bowlingBotChoice(bowlingView(afterMiss, 'player'))).toEqual({ type: 'roll', delivery: 'straight' })
    // Not its turn: no command.
    expect(bowlingBotChoice(bowlingView(state, 'dealer'))).toBeNull()
    // Between games: it asks for the next one.
    const done = playGame(newBowlingMatch(stream(60)), 'straight', 'straight')
    expect(bowlingBotChoice(bowlingView(done, 'dealer'))).toEqual({ type: 'nextHand' })
  })

  it('plays a whole bot-vs-bot match through views only, keeping chips at 200 and every move legal', () => {
    let state = newBowlingMatch(bowlingRolls(777001))
    let steps = 0
    const seen = { roll: 0, nextHand: 0, games: 0 }
    const deliveries: Record<string, number> = { straight: 0, hook: 0, power: 0 }
    while (state.phase !== 'matchOver' && steps < 4000) {
      steps += 1
      expect(state.chips.player + state.chips.dealer).toBe(2 * BOWLING_START_CHIPS)
      const actor = bowlingTurn(state)!
      const role: BowlingSeat = actor
      // The bot only ever sees its own redacted view (JSON round trip proves it).
      const view = JSON.parse(JSON.stringify(bowlingView(state, role)))
      const choice = bowlingBotChoice(view)
      expect(choice, `${role} ${state.phase}`).not.toBeNull()
      const action: BowlingAction = choice!.type === 'nextHand'
        ? { type: 'nextHand', rolls: bowlingRolls(steps * 104729) }
        : choice!
      const legalNow = bowlingLegal(state, role)
      expect(legalNow).toContain(choice!.type)
      const result = applyBowling(state, role, action)
      expect(result.ok, `${role} ${JSON.stringify(choice)} in ${state.phase}`).toBe(true)
      if (!result.ok) break
      if (choice!.type === 'roll') deliveries[(choice as { delivery: BowlingDelivery }).delivery] += 1
      seen[choice!.type] += 1
      state = result.state
      if (state.phase === 'gameOver') seen.games += 1
    }
    expect(state.phase).toBe('matchOver')
    expect(state.matchEndReason).toBe('chips')
    expect(['player', 'dealer']).toContain(state.winner)
    expect(state.chips[state.winner!]).toBeGreaterThanOrEqual(BOWLING_START_CHIPS + BOWLING_STAKE)
    expect(state.chips[state.winner === 'player' ? 'dealer' : 'player']).toBeLessThan(BOWLING_STAKE)
    expect(state.handNumber).toBeGreaterThan(1)
    expect(seen.roll).toBeGreaterThan(50)
    // Both deliveries the bot uses actually show up: hook on full racks, straight on leaves.
    expect(deliveries.hook).toBeGreaterThan(20)
    expect(deliveries.straight).toBeGreaterThan(20)
    expect(deliveries.power).toBe(0)
    // Every settled game moved the stake or pushed with equal totals.
    const last = state.result!
    expect(last.playerTotal).not.toBeNull()
    expect(last.winner === 'player' ? last.playerTotal > last.dealerTotal : last.dealerTotal > last.playerTotal).toBe(true)
  })
})
