import { missReason } from './rally'
import type { MissReplay, MissReason, ReceiveZone, ShotReplay } from './rally'
import { playbackRate, replayDuration, replayStart } from './shotPractice'

function offsetLabel(offset?: number) {
  if (offset === undefined) return 'Chưa chạm'
  if (offset === 0) return 'Đúng mốc'
  return `${offset < 0 ? 'Sớm' : 'Muộn'} ${Math.abs(offset)} ms`
}

export const receiveLabels = { [-1]: 'bên trái', 0: 'giữa sân', 1: 'bên phải' }

export function reasonLabel(reason: MissReason) {
  switch (reason) {
    case 'position': return 'Chưa kịp sang làn'
    case 'early': return 'Chạm sớm'
    case 'late': return 'Chạm muộn'
    case 'untouched': return 'Chưa chạm'
  }
}

export function missTip(reason: MissReason) {
  if (reason === 'position') return 'Vuốt trái hoặc phải để vào đúng làn đón cầu.'
  if (reason === 'early') return 'Chờ vòng cạnh vợt sáng.'
  if (reason === 'late') return 'Chạm sớm hơn, khi vòng vừa sáng.'
  return 'Chạm góc muốn đánh khi vòng sáng.'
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
    <h2>{reply.phase === 'drop' ? 'Xem cú hụt' : 'Trúng góc trống'} <span>×{playbackRate} · Pha {incoming.rally}, cú {incoming.stroke}</span></h2>
    {'drop' in replay && <p className="miss-reason"><MissFeedback replay={replay} /></p>}
    <div className="replay-track" aria-hidden="true">
      <i className="replay-ideal" style={{ left: `${ideal / span * 100}%` }} />
      {actual !== undefined && <i className="replay-actual" style={{ left: `${actual / span * 100}%` }} />}
      <i key={run} className={`replay-head${playing ? ' replay-moving' : ''}`}
        style={{ animationDuration: `${replayDuration(replay)}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
    </div>
    <dl>
      <div className="replay-ideal-text"><dt>Nên chạm</dt><dd>{ideal} ms</dd></div>
      <div className="replay-actual-text"><dt>{actual === undefined ? 'Chưa chạm' : 'Đã chạm'}</dt>
        {actual !== undefined && <dd>{actual} ms</dd>}</div>
    </dl>
    {actual !== undefined && <p>{offsetLabel(offset)}</p>}
  </div>
}
