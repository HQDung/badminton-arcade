import { copyFor, defaultLocale, type Copy } from '../../../i18n'
import { missReason } from '../gameplay/rally'
import type { MissReplay, MissReason, ShotReplay } from '../gameplay/rally'
import { playbackRate, replayDuration, replayStart } from '../app/shotPractice'

const receiveLabels = { [-1]: 'left', 0: 'center', 1: 'right' }

function offsetLabel(offset: number | undefined, text: Copy = copyFor[defaultLocale]) {
  if (offset === undefined) return text.review.noTap
  if (offset === 0) return text.review.onTime
  return offset < 0 ? text.review.earlyBy(Math.abs(offset)) : text.review.lateBy(Math.abs(offset))
}

export function reasonLabel(reason: MissReason, text: Copy = copyFor[defaultLocale]) {
  return text.review.reason[reason]
}

export function missTip(reason: MissReason, text: Copy = copyFor[defaultLocale]) {
  return text.review.tip[reason]
}

export function MissFeedback({ replay, text = copyFor[defaultLocale] }: { replay: MissReplay; text?: Copy }) {
  const reason = missReason(replay.drop)
  return <><strong>{reasonLabel(reason, text)}</strong> · {missTip(reason, text)}</>
}

export function ShotReview({ replay, playing, paused, run, text = copyFor[defaultLocale] }: {
  replay: ShotReplay; playing: boolean; paused: boolean; run: number; text?: Copy
}) {
  const { incoming } = replay
  const reply = 'drop' in replay ? replay.drop : replay.winner
  const start = replayStart(replay)
  const span = replayDuration(replay) * playbackRate
  const ideal = Math.round(incoming.feed.contact - start)
  const tapAt = reply.phase === 'drop' ? reply.attempt?.at : reply.shot.at
  const actual = tapAt === undefined ? undefined : Math.round(tapAt - start)
  const offset = actual === undefined ? undefined : actual - ideal
  return <div className="shot-review">
    <h2>{reply.phase === 'drop' ? text.review.missReplay : text.review.openCornerWinner}{' '}
      <span>{text.review.replayLine(playbackRate, incoming.rally, incoming.stroke)}</span></h2>
    {'drop' in replay && <p className="miss-reason"><MissFeedback replay={replay} text={text} /></p>}
    <div className="replay-track" aria-hidden="true">
      <i className="replay-ideal" style={{ left: `${ideal / span * 100}%` }} />
      {actual !== undefined && <i className="replay-actual" style={{ left: `${actual / span * 100}%` }} />}
      <i key={run} className={`replay-head${playing ? ' replay-moving' : ''}`}
        style={{ animationDuration: `${replayDuration(replay)}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
    </div>
    <dl>
      <div className="replay-ideal-text"><dt>{text.review.idealTap}</dt><dd>{ideal} ms</dd></div>
      <div className="replay-actual-text"><dt>{actual === undefined ? text.review.noTap : text.review.actualTap}</dt>
        {actual !== undefined && <dd>{actual} ms</dd>}</div>
    </dl>
    {actual !== undefined && <p>{offsetLabel(offset, text)}</p>}
  </div>
}
