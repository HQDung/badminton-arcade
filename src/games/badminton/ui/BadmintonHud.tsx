import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Copy } from '../../../i18n'
import { BrokenHeartIcon, CheckIcon, HeartIcon, ShuttleIcon, SignalIcon, StarIcon, SwingIcon, SwipeIcon, TargetIcon } from '../../../icons'
import type { Side } from '../gameplay/game'
import { livesMax, runGoals, type MissAttempt, type RallyState } from '../gameplay/rally'
import type { ReceiverGuide, TimingCue } from '../app/badmintonRuntime'
import type { PlayerRole, RoomPlayerInfo } from '../../../multiplayer/protocol'
import type { streakSignTier } from '../gameplay/feel'
import type { MasteryStyle } from '../app/mastery'
import type { SoloMatchSnapshot } from '../gameplay/soloMatch'

type PvpHudState = {
  active: boolean
  roomCode: string
  role: PlayerRole | null
  players: RoomPlayerInfo[]
  streak: number
  rttMs: number | null
}

type ChallengeBadge = {
  progress: number
  target: number
}

export function BadmintonScoreBar(props: {
  text: Copy
  pvp: PvpHudState
  soloMatch?: SoloMatchSnapshot
  masteryStyle?: MasteryStyle
  shownPoints: number
  shownMultiplier: number
  shownTier: ReturnType<typeof streakSignTier>
  shownStreak: number
  shownLives: number
  /** The shuttle just dropped: the heart that went is drawn broken. */
  justMissed: boolean
}) {
  const { text, pvp, soloMatch, masteryStyle, shownPoints, shownMultiplier, shownTier, shownStreak, shownLives, justMissed } = props
  if (soloMatch) return (
    <div className="match-score" data-mastery={!pvp.active ? masteryStyle : undefined} role="status" aria-label={text.menu.matchScore(soloMatch.score.player, soloMatch.score.opponent)}>
      <div className="match-side">
        <span className="match-name">{text.menu.matchYou}</span>
        <b className="match-points">{soloMatch.score.player}</b>
      </div>
      <div className="match-center">
        <span className="match-target">{text.menu.matchToFive}</span>
        <b className="match-sep" aria-hidden="true">:</b>
      </div>
      <div className="match-side">
        <span className="match-name">{soloMatch.rally.opponent === 'kiki' ? 'Kiki' : 'Bruno'}</span>
        <b className="match-points">{soloMatch.score.opponent}</b>
      </div>
    </div>
  )
  if (pvp.active) {
    const rivalOn = pvp.players.find((p) => p.role !== pvp.role)?.connected === true
    return (
      <div className="score pvp-hud" aria-label={text.hud.matchAria}>
        <div className="score-col pvp-streak"><span>{text.hud.streak}</span><b className="score-streak">×{pvp.streak}</b></div>
        <div className="score-col pvp-room"><i data-on={rivalOn} aria-hidden="true" /><span>{text.hud.opponent}: {rivalOn ? text.hud.online : text.hud.disconnected}</span><b>{pvp.roomCode}</b></div>
        <div className="score-col pvp-ping"><span>{text.hud.ping}</span><SignalIcon /><b>{pvp.rttMs !== null ? pvp.rttMs : '…'}</b></div>
      </div>
    )
  }
  return (
    <div className="score solo-score" data-mastery={masteryStyle}>
      <div className="score-col solo-points-col"><span>{text.hud.points}</span><div className="solo-points-row">
        <b key={shownPoints} data-scored={shownPoints > 0} className="solo-points" style={{ '--digits': String(shownPoints).length } as CSSProperties} role="img" aria-label={text.hud.pointsAria(shownPoints)}>{shownPoints}</b>
        {shownMultiplier > 1 && <b className="multiplier-chip">×{shownMultiplier}</b>}
      </div></div>
      <div className="score-col solo-streak-col" data-none={shownStreak === 0}><span>{text.hud.streak}</span><b className="solo-streak" data-tier={shownTier} role="img" aria-label={text.hud.streakAria(shownStreak)}>×{shownStreak}</b></div>
      <div className="score-col solo-lives-col"><span>{text.hud.lives}</span><b className="life-badge" data-low={shownLives <= 1} role="img" aria-label={text.hud.livesAria(shownLives, livesMax)}>
        <span aria-hidden="true">{Array.from({ length: livesMax }, (_, life) => justMissed && life === shownLives
          ? <BrokenHeartIcon key={life} /> : <HeartIcon key={life} lost={life >= shownLives} />)}</span>
      </b></div>
    </div>
  )
}

export function BadmintonPvpCountdown(props: { label: string }) {
  return (
    <div className="pvp-countdown" role="status" aria-live="assertive">
      <span key={props.label} className="pvp-countdown-value">{props.label}</span>
    </div>
  )
}

// A short goal is a row of shuttles; a long one a count.
function GoalCount({ done, target }: { done: number; target: number }) {
  return (
    <span className="tier-goal">
      {target <= 6 ? Array.from({ length: target }, (_, i) => <ShuttleIcon key={i} won={i < done} />) : <><TargetIcon />{done}/{target}</>}
    </span>
  )
}

export function BadmintonArenaHeader(props: {
  text: Copy
  pvpActive: boolean
  shownTier: ReturnType<typeof import('../gameplay/feel').streakSignTier>
  shownTierLabel: string
  quickTarget: number | null
  quickProgress: number
  challenge: ChallengeBadge | undefined
  rally: RallyState | undefined
  showCharge: boolean
  fireReady: boolean
  perfectCharge: number
  showArenaStreak: boolean
  shownStreak: number
}) {
  const {
    text, pvpActive, shownTier, shownTierLabel, quickTarget, quickProgress,
    challenge, rally, showCharge, fireReady, perfectCharge, showArenaStreak, shownStreak,
  } = props
  const goals = rally && !pvpActive ? runGoals(rally, text, challenge ? { ...challenge, done: challenge.progress >= challenge.target } : quickTarget !== null ? { target: quickTarget, progress: quickProgress, done: quickProgress >= quickTarget } : undefined) : []
  return (
    <div className="arena-header">
      {!pvpActive ? (
        <div className="arena-status">
          {/* One chip: the tier, then the run's goal as a target and a count
              (the full wording stays in the label for screen readers). */}
          <span className="tier-badge" data-tier={shownTier} title={text.hud.tierTip(shownTier)}
            aria-label={[
              text.hud.tierAria(shownTierLabel),
              quickTarget !== null ? text.hud.streakGoal(Math.min(quickProgress, quickTarget), quickTarget) : '',
              challenge ? text.hud.challenge(challenge.progress, challenge.target) : '',
            ].filter(Boolean).join(' · ')}>
            <span className="tier-name">{shownTierLabel}</span>
            {quickTarget !== null && <GoalCount done={Math.min(quickProgress, quickTarget)} target={quickTarget} />}
            {challenge && <GoalCount done={challenge.progress} target={challenge.target} />}
          </span>
          {goals.length > 0 && <ul className="arena-goals" aria-label={text.result.runGoals}>{goals.map(goal => <li key={goal.id} aria-label={text.result.goalAria(goal.label, goal.done, goal.progress, goal.target)}><span className="arena-goal-star" data-done={goal.done} aria-hidden="true"><StarIcon /></span> {goal.label} · {goal.progress}/{goal.target}</li>)}</ul>}
        </div>
      ) : <span />}
      <div className="arena-badges">
        {showCharge && <span className="charge-badge" data-ready={fireReady} aria-label={text.hud.chargeAria(perfectCharge)}>
          <span className="charge-icon" aria-hidden="true" /> {perfectCharge}/3
        </span>}
        {showArenaStreak && <span key={shownStreak} className="streak-badge" aria-live="polite">
          {text.hud.arenaStreak} <b>×{shownStreak}</b>
        </span>}
      </div>
    </div>
  )
}

export function BadmintonPlayOverlay(props: {
  text: Copy
  playing: boolean
  canSwing: boolean
  pvpActive: boolean
  playCue: string | undefined
  timingWindow: boolean
  timingCue: TimingCue
  swingMiss: MissAttempt['reason'] | undefined
  rally: RallyState | undefined
  cueDir: string | undefined
  hitAccent: string | undefined
  reduced: boolean
  soloAccent: string | undefined
  shownStreak: number
  showGesture: boolean
  movement: 'swipe' | 'drag'
  guide: ReceiverGuide
  leftButton: RefObject<HTMLButtonElement | null>
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void
  onKeyboardSwing: (side: Side) => void
}) {
  const {
    text, playing, canSwing, pvpActive, playCue, timingWindow, timingCue,
    swingMiss, rally, cueDir, hitAccent, reduced, soloAccent, shownStreak,
    showGesture, movement, guide, leftButton, onPointerDown, onPointerMove, onPointerUp,
    onPointerCancel, onKeyboardSwing,
  } = props
  // These cues are drawn: arrows, a tick, or the two buttons lighting up.
  const drawnCue = timingWindow || cueDir === 'left' || cueDir === 'right' || playCue === text.cue.inPosition
  return (
    <>
      {playing && <div className={`lesson-cue${pvpActive ? ' pvp-cue' : ''}`} role="status">
        {playCue && <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}${!pvpActive && swingMiss ? ' timing-miss' : ''}`}
          key={rally?.phase === 'return' ? rally.shot.at : playCue}
          data-dir={cueDir} data-hit={hitAccent} data-fly={!reduced && !!soloAccent}
          data-compact={!pvpActive && shownStreak >= 3 && !showGesture}>
          {cueDir === 'left' || cueDir === 'right' ? <SwipeIcon side={cueDir} /> : playCue === text.cue.inPosition && <CheckIcon />}
          <span className="cue-words" data-shown={!drawnCue}>{playCue}</span>
        </span>}
        {showGesture && <span className="receive-lesson"><span className="receive-gesture" data-visible={guide.positionLesson === 'move'} aria-hidden="true" /><span>{movement === 'swipe' ? text.hud.swipeLesson : text.hud.dragLesson}</span></span>}
      </div>}
      {canSwing && <p id="receive-controls" className="visually-hidden">
        {pvpActive ? text.hud.receivePvp : text.hud.receive}
      </p>}
      {canSwing && <div className="tap-zones" onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onLostPointerCapture={onPointerCancel}>
        {(['left', 'right'] as const).map((side) => (
          <button key={side} ref={side === 'left' ? leftButton : undefined} className="tap-zone" type="button"
            aria-label={side === 'left' ? text.hud.hitLeft : text.hud.hitRight} aria-describedby="receive-controls"
            onClick={(event) => {
              if (event.detail === 0) onKeyboardSwing(side)
            }}>
            <span className="tap-label" data-timing={swingMiss ? undefined : timingCue} data-miss={!pvpActive && !!swingMiss && rally && 'attempt' in rally && rally.attempt?.side === side || undefined}><span>{text.hud.hit}</span><SwingIcon side={side} /></span>
          </button>
        ))}
      </div>}
    </>
  )
}
