import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import type { Copy } from '../../../i18n'
import { CheckIcon, HeartIcon, MoveIcon, SwingIcon, TargetIcon } from '../../../icons'
import type { Side } from '../gameplay/game'
import { livesMax, type MissAttempt, type RallyState } from '../gameplay/rally'
import type { ReceiverGuide, TimingCue } from '../app/badmintonRuntime'
import type { PlayerRole, RoomPlayerInfo } from '../../../multiplayer/protocol'
import type { streakSignTier } from '../gameplay/feel'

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
  shownPoints: number
  shownMultiplier: number
  shownTier: ReturnType<typeof streakSignTier>
  shownStreak: number
  shownLives: number
}) {
  const { text, pvp, shownPoints, shownMultiplier, shownTier, shownStreak, shownLives } = props
  if (pvp.active) {
    return (
      <div className="score pvp-hud" aria-label={text.hud.matchAria}>
        <div className="score-col"><span>1v1</span><b>{pvp.roomCode}</b></div>
        <div className="score-col"><span>{text.hud.ping}</span><b>{pvp.rttMs !== null ? `${pvp.rttMs}ms` : '…'}</b></div>
        <div className="score-col"><span>{text.hud.opponent}</span><b>{pvp.players.find((p) => p.role !== pvp.role)?.connected ? text.hud.online : text.hud.disconnected}</b></div>
        <div className="score-col"><span>{text.hud.streak}</span><b className="score-streak">×{pvp.streak}</b></div>
      </div>
    )
  }
  return (
    <div className="score solo-score">
      <div className="score-col solo-points-col"><span>{text.hud.points}</span><div className="solo-points-row">
        <b key={shownPoints} data-scored={shownPoints > 0} className="solo-points" role="img" aria-label={text.hud.pointsAria(shownPoints)}>{shownPoints}</b>
        {shownMultiplier > 1 && <b className="multiplier-chip">×{shownMultiplier}</b>}
      </div></div>
      <div className="score-col"><span>{text.hud.streak}</span><b className="solo-streak" data-tier={shownTier} role="img" aria-label={text.hud.streakAria(shownStreak)}>×{shownStreak}</b></div>
      <div className="score-col"><span>{text.hud.lives}</span><b className="life-badge" data-low={shownLives <= 1} role="img" aria-label={text.hud.livesAria(shownLives, livesMax)}>
        <span aria-hidden="true">{Array.from({ length: livesMax }, (_, life) => <HeartIcon key={life} lost={life >= shownLives} />)}</span>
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

export function BadmintonArenaHeader(props: {
  text: Copy
  pvpActive: boolean
  shownTier: ReturnType<typeof import('../gameplay/feel').streakSignTier>
  shownTierLabel: string
  quickTarget: number | null
  quickProgress: number
  challenge: ChallengeBadge | undefined
  showCharge: boolean
  fireReady: boolean
  perfectCharge: number
  showArenaStreak: boolean
  shownStreak: number
}) {
  const {
    text, pvpActive, shownTier, shownTierLabel, quickTarget, quickProgress,
    challenge, showCharge, fireReady, perfectCharge, showArenaStreak, shownStreak,
  } = props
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
            {shownTierLabel}
            {quickTarget !== null && <span className="tier-goal"><TargetIcon />{Math.min(quickProgress, quickTarget)}/{quickTarget}</span>}
            {challenge && <span className="tier-goal"><TargetIcon />{challenge.progress}/{challenge.target}</span>}
          </span>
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
    showGesture, guide, leftButton, onPointerDown, onPointerMove, onPointerUp,
    onPointerCancel, onKeyboardSwing,
  } = props
  return (
    <>
      {playing && <div className={`lesson-cue${pvpActive ? ' pvp-cue' : ''}`} role="status">
        {playCue && <span className={`lesson-timing${timingWindow ? ' timing-open' : ''}${timingCue === 'precise' ? ' precision-open' : ''}${!pvpActive && swingMiss ? ' timing-miss' : ''}`}
          key={rally?.phase === 'return' ? rally.shot.at : playCue}
          data-dir={cueDir} data-hit={hitAccent} data-fly={!reduced && !!soloAccent}
          data-compact={!pvpActive && shownStreak >= 3 && !showGesture}>
          {cueDir === 'left' && <MoveIcon side="left" />}
          {playCue}
          {cueDir === 'right' && <MoveIcon side="right" />}
          {playCue === text.cue.inPosition && <CheckIcon />}
        </span>}
        {showGesture && <span className="receive-gesture" data-visible={guide.positionLesson === 'move'} aria-hidden="true" />}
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
            <span className="tap-label" data-timing={pvpActive || swingMiss ? undefined : timingCue}>{text.hud.hit} <SwingIcon side={side} /></span>
          </button>
        ))}
      </div>}
    </>
  )
}
