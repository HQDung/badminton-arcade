import { releaseAt } from '../gameplay/rally'
import type { ShotReplay } from '../gameplay/rally'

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
  const tapAt = reply.phase === 'drop' ? Math.min(releaseAt(reply.feed), reply.attempt?.at ?? Infinity) : reply.shot.at
  return { at, state: at < tapAt ? replay.incoming : reply }
}
