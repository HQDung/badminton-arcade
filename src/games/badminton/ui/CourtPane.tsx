import { useState } from 'react'
import { emptyCareer, type CareerProgress } from '../app/career'
import { MasteryPanel } from './MasteryPanel'
import type { MasteryProgress, MasteryStyle } from '../app/mastery'
import { CareerJourney } from './CareerJourney'
import { chainGoal, brunoUnlockScore, brunoUnlockStreak } from '../gameplay/rally'
import { CheckIcon } from '../../../icons'
import type { Copy } from '../../../i18n'
import { normalizeRoomCode4, type RoomPhase } from '../../../multiplayer/protocol'
import { allowed as keyAllowed, defaults as keyDefaults, type Keys } from '../../../controls'
import { placeItem } from '../../../cityPlaceArt'
import { MenuIcon } from '../../../menuIcons'
import { RoomCodeBox, RoomCodeField } from '../../../RoomSheet'

// The court's Play content: the mode list and the 1v1 room screen. It is one
// component for the court gate sheet and for the Menu's Play tab, so Quick
// Play has one name and one set of rules everywhere.
export type CourtPanePvp = {
  active: boolean
  roomCode: string
  role: string | null
  roomState: RoomPhase | string
  players: readonly { role: string | null; ready?: boolean }[]
  copied: boolean
}

export type CourtPaneProps = {
  step: 'mode' | 'pvp'
  roomCode: string
  pvpStatus: string
  pvpMessage: string
  onRoomCode: (code: string) => void
  /** Where the player is: at the stadium gate or walking elsewhere. */
  place: 'gate' | 'far'
  /** Quick Play walks to the stadium when needed. */
  onQuickPlay: () => void
  onMatchKiki: () => void
  onMatchBruno: () => void
  /** Kiki Challenge (ahead streak) at the stadium. */
  onChallenge: () => void
  onDaily?: () => void
  daily?: { day: string; best: number; completed: boolean }
  onBruno: () => void
  onPvp: () => void
  onBackMode: () => void
  onLeaveRoom: () => void
  onCreateRoom: () => void
  onJoinRoom: () => void
  onCopyInvite: () => void
  onToggleReady: () => void
  pvp: CourtPanePvp
  brunoOpen: boolean
  career?: CareerProgress
  mastery?: MasteryProgress
  masteryStyle?: MasteryStyle
  onMastery?: (style: MasteryStyle) => void
  bestStreak: number
  bestScore: number
  /** In the Menu the choices lie as rows under a heading, without the big picture. */
  rows?: boolean
  text: Copy
}

export function CourtPane(p: CourtPaneProps) {
  const { text, pvp } = p
  const me = pvp.players.find((player) => player.role === pvp.role)
  const opponent = pvp.players.find((player) => player.role !== pvp.role)
  if (p.step === 'mode') {
    return (
      <div className="court-mode" data-rows={p.rows || undefined}>
        {/* One big action, then small tiles: a friend, where to go, then Bruno. */}
        <div className="mode-actions">
          {!p.rows && <img className="mode-hero" src={placeItem('court')} alt="" width="240" height="176" />}
          <button className="primary" type="button" data-action="quick" onClick={p.onQuickPlay}>{text.menu.playKiki}</button>
          <CareerJourney progress={p.career ?? emptyCareer()} brunoOpen={p.brunoOpen} text={text} />
          {p.mastery && p.onMastery && <MasteryPanel progress={p.mastery} selected={p.masteryStyle} onSelect={p.onMastery} text={text} />}
          <button className="mode-secondary" type="button" data-action="match-kiki" disabled={pvp.active && pvp.roomState === 'playing'} onClick={p.onMatchKiki}>{text.menu.matchKiki}</button>
          <button className="mode-secondary" type="button" data-action="match-bruno" disabled={!p.brunoOpen || pvp.active && pvp.roomState === 'playing'} onClick={p.onMatchBruno}
            title={p.brunoOpen ? undefined : text.menu.unlockBest(p.bestStreak, p.bestScore)}>{text.menu.matchBruno}{!p.brunoOpen && ` · ${text.menu.unlock(brunoUnlockStreak, brunoUnlockScore)}`}</button>
          {p.onDaily && <button className="mode-secondary" type="button" data-action="daily" onClick={p.onDaily}>
            {text.menu.daily(p.daily?.day ?? "", p.daily?.best ?? 0, p.daily?.completed ?? false)}
          </button>}
          {p.place === 'gate' && (
            <button className="mode-secondary" type="button" data-action="challenge" onClick={p.onChallenge}>
              {text.menu.challenge(chainGoal(0, text).target)}
            </button>
          )}
          <div className="mode-tiles">
            <button className="mode-secondary mode-tile" type="button" data-action="pvp" onClick={p.onPvp}>
              <MenuIcon kind="friends" /><span>{text.menu.playPvp}</span>
            </button>
            <button className="mode-secondary mode-tile" type="button" data-action="bruno" disabled={!p.brunoOpen} onClick={p.onBruno}
              title={p.brunoOpen ? undefined : text.menu.unlockBest(p.bestStreak, p.bestScore)}>
              <MenuIcon kind={p.brunoOpen ? 'play' : 'lock'} /><span>{text.menu.playBruno}</span>
              {!p.brunoOpen && <small>{text.menu.unlock(brunoUnlockStreak, brunoUnlockScore)}</small>}
            </button>
          </div>
        </div>
        {pvp.active && pvp.roomCode && <RoomBox p={p} me={me} opponent={opponent} />}
      </div>
    )
  }
  return (
    <div className="court-pvp">
      {pvp.active && pvp.roomCode ? (
        <RoomBox p={p} me={me} opponent={opponent} />
      ) : (
        <div className="room-form room-form-court">
          <p className="room-intro">{text.pvp.intro}</p>
          <div className="pvp-section">
            <button className="primary" type="button" onClick={p.onCreateRoom}>{text.pvp.createRoom}</button>
          </div>
          <form className="pvp-join-form" onSubmit={(event) => {
            event.preventDefault()
            p.onJoinRoom()
          }}>
            <RoomCodeField
              id="room-code-input"
              className="room-field-code"
              label={text.pvp.roomLabel}
              placeholder={text.pvp.roomPlaceholder}
              value={p.roomCode}
              onChange={(value) => p.onRoomCode(normalizeRoomCode4(value))}
            />
            <button className="mode-secondary" type="submit">{text.pvp.joinRoom}</button>
          </form>
          {p.pvpMessage && (
            <p className="pvp-status" role="status" data-status={p.pvpStatus}>{p.pvpMessage}</p>
          )}
          <div className="mode-actions">
            <button className="mode-back" type="button" onClick={p.onBackMode}>{text.menu.back}</button>
          </div>
        </div>
      )}
    </div>
  )
}

function RoomBox({ p, me, opponent }: {
  p: CourtPaneProps
  me?: { role: string | null; ready?: boolean }
  opponent?: { role: string | null; ready?: boolean }
}) {
  const { text, pvp } = p
  return (
    <div className="pvp-room-box room-live">
      <RoomCodeBox code={pvp.roomCode} label={text.pvp.roomCode} codeAria={text.pvp.roomCodeAria}
        copyLabel={pvp.copied ? text.pvp.copied : text.pvp.invite} onCopy={p.onCopyInvite} />
      <p className="pvp-status" role="status">
        {pvp.roomState === 'waiting'
          ? text.pvp.waiting
          : opponent?.ready
            ? text.pvp.opponentReady
            : text.pvp.bothHere}
      </p>
      {pvp.roomState === 'ready' && (
        <button className="primary" type="button" aria-pressed={!!me?.ready} onClick={p.onToggleReady}>
          {me?.ready ? <>{text.pvp.readyDone} <CheckIcon /></> : text.pvp.ready}
        </button>
      )}
      <div className="mode-actions">
        <button className="mode-back" type="button" onClick={p.onLeaveRoom}>{text.pvp.leaveRoom}</button>
      </div>
    </div>
  )
}

// Key bindings for the five control modes. Moved out of the Arcade hub home
// so the Menu's Settings tab is the only place to edit them.
export function KeySettings({ keys, update, text }: { keys: Keys; update: (value: Keys) => void; text: Copy }) {
  const defaults = keyDefaults
  const [mode, choose] = useState<keyof typeof defaults>('City')
  const [edit, capture] = useState('')
  const [swap, conflict] = useState('')
  function change(code: string, other = '') {
    const next = { ...keys[mode], [edit]: code }
    if (other) next[other] = keys[mode][edit]
    update({ ...keys, [mode]: next })
    capture('')
    conflict('')
  }
  return (
    <div className="key-settings">
      <div className="key-modes" role="group" aria-label={text.arcade.controls}>
        {(Object.keys(defaults) as (keyof typeof defaults)[]).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === mode}
            onClick={() => {
              choose(m)
              capture('')
              conflict('')
            }}
          >
            {text.arcade.modes[m]}
          </button>
        ))}
      </div>
      <div className="key-bindings">
        {Object.keys(defaults[mode]).map((name) => (
          <button
            key={name}
            type="button"
            className="binding"
            onClick={() => {
              capture(name)
              conflict('')
            }}
            onKeyDown={(e) => {
              if (edit !== name || e.code === 'Tab') return
              e.preventDefault()
              e.stopPropagation()
              if (e.code === 'Escape') {
                capture('')
                conflict('')
                return
              }
              if (!keyAllowed(e.code) || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
              const other = Object.keys(keys[mode]).find((k) => k !== name && keys[mode][k] === e.code)
              if (other) conflict(other)
              else change(e.code)
            }}
          >
            <span>{text.arcade.bindings[name] ?? name}</span>
            <kbd>{edit === name ? text.arcade.pressKey : keys[mode][name].replace('Key', '')}</kbd>
          </button>
        ))}
      </div>
      {swap && (
        <button type="button" className="key-swap" onClick={() => change(keys[mode][swap], swap)}>
          {text.arcade.swap(text.arcade.bindings[edit] ?? edit, text.arcade.bindings[swap] ?? swap)}
        </button>
      )}
      <button
        type="button"
        className="mode-secondary"
        onClick={() => {
          update(defaults)
          capture('')
          conflict('')
        }}
      >
        {text.arcade.restore}
      </button>
    </div>
  )
}
