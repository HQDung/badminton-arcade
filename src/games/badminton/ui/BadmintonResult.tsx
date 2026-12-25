import type { RefObject } from 'react'
import { Sheet } from '../../../Sheet'
import type { Copy } from '../../../i18n'
import { StarIcon } from '../../../icons'
import type { MatchEndReason, PlayerRole, RoomPlayerInfo, ServerMessage } from '../../../multiplayer/protocol'
import { canTapRetry } from '../gameplay/feel'
import { missReason, quickPlayGoal, runGoals, type MatchReview, type MissReplay, type RallyState } from '../gameplay/rally'
import { MissFeedback, missTip, reasonLabel } from './ShotReview'

type PvpResultState = {
  active: boolean
  role: PlayerRole | null
  players: RoomPlayerInfo[]
  lastResult: Extract<ServerMessage, { type: 'shot_result' }> | null
  matchEnd: { winner: PlayerRole; reason: MatchEndReason; streak: number } | null
}

type ChallengeSummary = {
  done: boolean
  progress: number
  target: number
}

// Quick Play and the challenge bring their own chain goal: its star replaces the usual one.
function goalStars(goals: ReturnType<typeof runGoals>, quickTarget: number | null, quickProgress: number, challenge?: ChallengeSummary) {
  const own = challenge ?? (quickTarget !== null ? { done: quickProgress >= quickTarget, progress: quickProgress, target: quickTarget } : undefined)
  return goals.map((goal) => goal.id === 'chain' && own ? { ...goal, ...own } : goal)
}

export function BadmintonResultSheet(props: {
  text: Copy
  phase: 'finished' | 'failed'
  pvp: PvpResultState
  rally: RallyState | undefined
  review: MatchReview | undefined
  bestScore: number
  newScoreRecord: boolean
  runHighlight: string | undefined
  newStreakRecord: boolean
  quickTarget: number | null
  quickProgress: number
  quickPlayBest: number | null
  challenge: ChallengeSummary | undefined
  newBruno: boolean
  breakReason: ReturnType<typeof missReason> | undefined
  missed: MissReplay | undefined
  soloShipCourt: boolean
  finishedAt: number
  resultButton: RefObject<HTMLButtonElement | null>
  onReturnToHall: () => void
  onRematch: () => void
  onRetrySolo: () => void
}) {
  const {
    text, phase, pvp, rally, review, bestScore, newScoreRecord, runHighlight,
    newStreakRecord, quickTarget, quickProgress, quickPlayBest, challenge,
    newBruno, breakReason, missed, soloShipCourt, finishedAt, resultButton,
    onReturnToHall, onRematch, onRetrySolo,
  } = props

  const actions = phase === 'finished' && pvp.active && pvp.matchEnd ? (
    <>
              <button className="primary" ref={resultButton} onClick={onRematch}>
                {pvp.players.find((p) => p.role === pvp.role)?.rematch ? text.result.waitingOpponent : text.result.rematch}
              </button>
              <button className="mode-back" onClick={onReturnToHall}>{text.result.backToLobby}</button>
    </>
  ) : phase === 'finished' && rally ? (
    <>
                <button className="primary" ref={resultButton}
                  onClick={onRetrySolo}>{challenge ? text.result.retryChallenge : text.result.playAgain}</button>
                <button className="mode-back" onClick={onReturnToHall}>{soloShipCourt ? text.result.backToDeck : text.result.backToClub}</button>
    </>
  ) : undefined

  return (
    <Sheet open footer={actions} onClose={phase === 'finished' && pvp.active ? onReturnToHall : () => {}}
      onCancel={phase === 'finished' && pvp.active ? onReturnToHall : undefined}
      title={pvp.active && pvp.matchEnd ? text.result.matchTitle
        : rally ? text.result.runTitle : text.result.courtTitle}
      closeLabel={text.result.close}
      closable={false} placement="center"
      className={`result-sheet${phase === 'finished' && !pvp.active ? ' solo-result-sheet' : ''}`}>
      <div className="result-body" onPointerUp={(event) => {
        if (phase !== 'finished' || pvp.active) return
        if ((event.target as HTMLElement).closest('button')) return
        if (canTapRetry(finishedAt, performance.now())) onRetrySolo()
      }}>
        {phase === 'finished' && pvp.active && pvp.matchEnd ? (
          <>
            <div className="result-summary">
              <h2>{pvp.matchEnd.winner === pvp.role ? text.result.win : text.result.lose}</h2>
              <p className="total result-total">{text.result.streakLine(pvp.matchEnd.streak)}</p>
              <p className="miss-reason">
                {pvp.matchEnd.reason === 'disconnect'
                  ? text.result.disconnect(pvp.matchEnd.winner === pvp.role)
                  : text.result.missQuality(pvp.matchEnd.winner === pvp.role, pvp.lastResult?.quality ?? '')}
              </p>
            </div>
          </>
        ) : phase === 'finished' && rally ? (
          <>
            <div className="result-summary solo-result-summary">
              {/* One star for each goal of the run. */}
              {review && <ul className="run-goals" aria-label={text.result.runGoals}>
                {goalStars(runGoals(review, text), quickTarget, quickProgress, challenge).map((goal) => (
                  <li key={goal.id} data-done={goal.done} title={text.result.goalTitle(goal.label, goal.progress, goal.target)}
                    aria-label={text.result.goalAria(goal.label, goal.done, goal.progress, goal.target)}>
                    <StarIcon />
                  </li>
                ))}
              </ul>}
              <p className="total result-total">{review?.points ?? rally.points} <span className="visually-hidden">{text.result.points}</span></p>
              <h2>{newScoreRecord ? text.result.newHighScore : text.result.highScore(bestScore)}</h2>
              {runHighlight && <p className="solo-run-highlight">{text.result.runHighlight(runHighlight)}</p>}
              {newStreakRecord && <p className="solo-streak-record">{text.result.newStreakRecord}</p>}
            </div>
            <div className="solo-result-details">
              {review && <div className="round-stats solo-result-stats">
                <span><b>×{review.bestStreak}</b> {text.result.bestStreak}</span>
                <span><b>{review.returns}</b> {text.result.returns}</span>
                <span><b>{review.perfectCount}</b> {text.result.perfect}</span>
              </div>}
              {quickTarget !== null && <p className="solo-run-highlight">
                {quickProgress >= quickTarget
                  ? text.result.goalReached(quickPlayGoal(quickPlayBest ?? 0))
                  : text.result.goalShort(quickTarget, quickTarget - quickProgress)}
              </p>}
              {challenge && <p className="solo-run-highlight">
                {text.result.challengeLine(challenge.done, challenge.progress, challenge.target)}
              </p>}
              {newBruno && <p className="bruno-unlock">{text.result.brunoUnlocked}</p>}
              {breakReason && <p className="miss-reason">
                {text.result.miss}{missed && missReason(missed.drop) === breakReason
                  ? <MissFeedback replay={missed} text={text} />
                  : <><strong>{reasonLabel(breakReason, text)}</strong> · {missTip(breakReason, text)}</>}
              </p>}
            </div>
          </>
        ) : (
          <p role="alert" className="result-note">{text.result.loadFailed}</p>
        )}
      </div>
    </Sheet>
  )
}
