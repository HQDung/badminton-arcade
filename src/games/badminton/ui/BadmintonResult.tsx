import { useRef, type RefObject } from 'react'
import { Sheet } from '../../../Sheet'
import type { Copy } from '../../../i18n'
import { StarIcon } from '../../../icons'
import type { MatchEndReason, PlayerRole, RoomPlayerInfo, ServerMessage } from '../../../multiplayer/protocol'
import { missReason, quickPlayGoal, runGoals, type MatchReview, type MissReplay, type RallyState } from '../gameplay/rally'
import { MissFeedback, missTip, reasonLabel } from './ShotReview'
import type { SoloMatchSnapshot } from '../gameplay/soloMatch'
import type { CareerProgress } from '../app/career'
import { CareerJourney } from './CareerJourney'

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

export function BadmintonResultSheet(props: {
  text: Copy
  phase: 'finished' | 'failed'
  pvp: PvpResultState
  rally: RallyState | undefined
  review: MatchReview | undefined
  soloMatch?: SoloMatchSnapshot
  career?: CareerProgress
  brunoOpen?: boolean
  bestScore: number
  newScoreRecord: boolean
  runHighlight: string | undefined
  newStreakRecord: boolean
  quickTarget: number | null
  quickProgress: number
  quickPlayBest: number | null
  daily?: { day: string; best: number; completed: boolean }
  challenge: ChallengeSummary | undefined
  newBruno: boolean
  breakReason: ReturnType<typeof missReason> | undefined
  missed: MissReplay | undefined
  resultButton: RefObject<HTMLButtonElement | null>
  onReturnToHall: () => void
  onRematch: () => void
  onRetrySolo: () => void
}) {
  const {
    text, phase, pvp, rally, review, soloMatch, career, brunoOpen = false, bestScore, newScoreRecord, runHighlight,
    newStreakRecord, quickTarget, quickProgress, quickPlayBest, challenge, daily,
    newBruno, breakReason, missed, resultButton,
    onReturnToHall, onRematch, onRetrySolo,
  } = props

  const retryStarted = useRef(false)
  const retryOnce = () => {
    if (retryStarted.current) return
    retryStarted.current = true
    onRetrySolo()
  }

  const goals = review ? runGoals(review, text, challenge ?? (quickTarget !== null ? { target: quickTarget, progress: quickProgress, done: quickProgress >= quickTarget } : undefined)) : []
  const nearest = goals.filter(goal => !goal.done).sort((a, b) => b.progress / b.target - a.progress / a.target)[0]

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
                  onClick={retryOnce}>{soloMatch ? text.result.rematch : challenge ? text.result.retryChallenge : text.result.playAgain}</button>
                <button className="mode-back" onClick={onReturnToHall}>{text.result.backToClub}</button>
    </>
  ) : undefined

  return (
    <Sheet open footer={actions} onClose={phase === 'finished' && pvp.active ? onReturnToHall : () => {}}
      onCancel={phase === 'finished' && pvp.active ? onReturnToHall : undefined}
      title={soloMatch || pvp.active && pvp.matchEnd ? text.result.matchTitle
        : rally ? text.result.runTitle : text.result.courtTitle}
      closeLabel={text.result.close}
      closable={false} placement="center"
      className={`result-sheet${phase === 'finished' && !pvp.active ? ' solo-result-sheet' : ''}`}>
      <div className="result-body">
        {phase === 'finished' && soloMatch ? (
          <>
            <div className="result-summary"><h2>{soloMatch.winner === 'player' ? text.result.win : text.result.lose}</h2>
              <p className="total result-total">{text.menu.matchScore(soloMatch.score.player, soloMatch.score.opponent)}</p></div>
            {career && <CareerJourney progress={career} brunoOpen={brunoOpen} text={text} />}
          </>
        ) : phase === 'finished' && pvp.active && pvp.matchEnd ? (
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
              <p className="solo-run-highlight">{text.result.runOver}</p>
              {/* One star for each goal of the run. */}
              {review && <ul className="run-goals" aria-label={text.result.runGoals}>
                {goals.map((goal) => (
                  <li key={goal.id} data-done={goal.done} title={text.result.goalTitle(goal.label, goal.progress, goal.target)}
                    aria-label={text.result.goalAria(goal.label, goal.done, goal.progress, goal.target)}>
                    <StarIcon /> <span>{goal.label} · {goal.progress}/{goal.target}</span>
                  </li>
                ))}
              </ul>}
              <p className="total result-total">{review?.points ?? rally.points} <span className="visually-hidden">{text.result.points}</span></p>
              {!daily && <h2>{newScoreRecord ? text.result.newHighScore : text.result.highScore(bestScore)}</h2>}
              {runHighlight && <p className="solo-run-highlight">{text.result.runHighlight(runHighlight)}</p>}
              {!daily && newStreakRecord && <p className="solo-streak-record">{text.result.newStreakRecord}</p>}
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
              {daily && <p className="solo-run-highlight">{text.result.dailyLine(daily.day, daily.best, daily.completed)}</p>}
              {challenge && !daily && <p className="solo-run-highlight">
                {text.result.challengeLine(challenge.done, challenge.progress, challenge.target)}
              </p>}
              {nearest && <p className="solo-run-highlight">{text.result.nextGoal(nearest.label, nearest.progress, nearest.target)}</p>}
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
