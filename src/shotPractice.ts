import type { Shot, Side } from './game'
import { missedRally, missReason, releaseAt, tapRally } from './rally'
import type { IncomingRally, MissReason, MissReplay, RallyReply, ShotReplay } from './rally'

export const playbackRate = 0.5

export function replayStart(replay: ShotReplay) {
  return 'winner' in replay ? Math.max(replay.incoming.feed.start, replay.winner.shot.at - 580)
    : replay.incoming.readyAt
}

export function replayDuration(replay: ShotReplay) {
  return (replayEnd(replay) - replayStart(replay)) / playbackRate
}

function replayEnd(replay: ShotReplay) {
  return 'drop' in replay ? replay.drop.until : replay.winner.until + 340
}

export function replayFrame(replay: ShotReplay, elapsed: number) {
  const reply = 'drop' in replay ? replay.drop : replay.winner
  const at = Math.min(replayEnd(replay), replayStart(replay) + Math.max(0, elapsed) * playbackRate)
  const tapAt = reply.phase === 'drop' ? reply.attempt?.at ?? reply.shot.at : reply.shot.at
  return { at, state: at < tapAt ? replay.incoming : reply }
}

export type PracticeResult = { points: number; timing: Shot['timing']; offset?: number; openCorner: boolean; reason?: MissReason }

export function makeShotPractice(replay: MissReplay) {
  const { incoming } = replay
  let state: IncomingRally | RallyReply = incoming
  let result: PracticeResult | undefined

  function advance(at: number) {
    if (state.phase === 'incoming' && at > releaseAt(incoming.feed)) state = missedRally(state)
    if (state.phase !== 'incoming' && at >= state.until && !result) {
      const { shot } = state
      if (state.phase === 'drop') {
        const tap = state.attempt
        result = { points: 0, timing: shot.timing, reason: missReason(state),
          offset: tap && Math.round(tap.at - incoming.feed.contact), openCorner: false }
      } else result = { timing: shot.timing, offset: Math.round(shot.at - incoming.feed.contact),
        points: shot.points - (shot.side === incoming.feed.target ? 20 : 0),
        openCorner: state.openCorner }
    }
    return state
  }

  return {
    start: replayStart(replay), advance,
    get state() { return state },
    get result() { return result },
    swing(at: number, side: Side, playerX: number) {
      if (result) return state
      state = tapRally(state, at, side, playerX)
      return advance(at)
    },
  }
}
