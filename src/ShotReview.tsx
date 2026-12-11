import { missReason } from './rally'
import type { MissReplay, MissReason, ReceiveZone, ShotReplay } from './rally'
import { playbackRate, replayDuration, replayStart } from './shotPractice'

function offsetLabel(offset?: number) {
  if (offset === undefined) return 'No tap'
  if (offset === 0) return 'On time'
  return `${offset < 0 ? 'Early by' : 'Late by'} ${Math.abs(offset)} ms`
}

export const receiveLabels = { [-1]: 'left', 0: 'center', 1: 'right' }

export function reasonLabel(reason: MissReason) {
  switch (reason) {
    case 'position': return 'Out of position'
    case 'early': return 'Tapped too early'
    case 'late': return 'Tapped too late'
    case 'untouched': return 'No tap'
  }
}

export function missTip(reason: MissReason) {
  if (reason === 'position') return 'Swipe left or right to get into the right lane.'
  if (reason === 'early') return 'Wait for the ring next to your racket to light up.'
  if (reason === 'late') return 'Tap sooner, as soon as the ring lights up.'
  return 'When the ring lights up, tap on the side you want to aim at.'
}

export function MissFeedback({ replay }: { replay: MissReplay }) {
  const reason = missReason(replay.drop)
  return <><strong>{reasonLabel(reason)}</strong> · {missTip(reason)}</>
}

export function ShotReview({ replay, playing, paused, run }: { replay: ShotReplay; playing: boolean; paused: boolean; run: number }) {
  const { incoming } = replay
  const reply = 'drop' in replay ? replay.drop : replay.winner
  const start = replayStart(replay)
  const span = replayDuration(replay) * playbackRate
  const ideal = Math.round(incoming.feed.contact - start)
  const tapAt = reply.phase === 'drop' ? reply.attempt?.at : reply.shot.at
  const actual = tapAt === undefined ? undefined : Math.round(tapAt - start)
  const offset = actual === undefined ? undefined : actual - ideal
  return <div className="shot-review">
    <h2>{reply.phase === 'drop' ? 'Miss replay' : 'Open-corner winner'} <span>×{playbackRate} · Rally {incoming.rally}, shot {incoming.stroke}</span></h2>
    {'drop' in replay && <p className="miss-reason"><MissFeedback replay={replay} /></p>}
    <div className="replay-track" aria-hidden="true">
      <i className="replay-ideal" style={{ left: `${ideal / span * 100}%` }} />
      {actual !== undefined && <i className="replay-actual" style={{ left: `${actual / span * 100}%` }} />}
      <i key={run} className={`replay-head${playing ? ' replay-moving' : ''}`}
        style={{ animationDuration: `${replayDuration(replay)}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
    </div>
    <dl>
      <div className="replay-ideal-text"><dt>Ideal tap</dt><dd>{ideal} ms</dd></div>
      <div className="replay-actual-text"><dt>{actual === undefined ? 'No tap' : 'Actual tap'}</dt>
        {actual !== undefined && <dd>{actual} ms</dd>}</div>
    </dl>
    {actual !== undefined && <p>{offsetLabel(offset)}</p>}
  </div>
}
