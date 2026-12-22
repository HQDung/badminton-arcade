import { useState } from 'react'
import { Sheet } from './Sheet'
import { LazyChunk } from './LazyChunk'
import { roomHeading, type RoomKind } from './RoomSheet'
import { CourtPane, KeySettings, type CourtPaneProps } from './CourtPane'
import type { ArcadeHubView, ArcadePage } from './ArcadeHub'
import { cityMapRows, questTargetStop, walkPastStops } from './cityMap'
import { CityAtlas } from './CityAtlas'
import { CheckIcon, PlayIcon, StampIcon } from './icons'
import { questRewardXu, questSteps, stampIds, stampRewardXu, stampsComplete, type QuestState, type StampBook } from './cityGame'
import type { CityStop, Point } from './walkmap'
import type { Keys } from './controls'
import type { FullscreenState } from './fullscreen'
import type { Copy, Locale } from './i18n'

// The Arcade tab is the only screen that renders ArcadeHome, so its module
// (and CSS) loads when the tab first opens instead of with the entry. LazyChunk
// keeps a failed download to a retryable notice instead of a blank sheet.
const loadArcadeHome = () => import('./ArcadeHub').then((module) => ({ default: module.ArcadeHome }))

export type MenuTab = 'play' | 'city' | 'arcade' | 'settings'

// The one Menu sheet: Chơi / Phố / Arcade / Cài đặt. The court gate reuses the
// Play pane under its own title and without the tab row.
export type MenuSheetProps = {
  open: boolean
  /** The court sheet at the gate shows only the Play pane; otherwise tabs show. */
  tabs: boolean
  tab: MenuTab
  onTab: (tab: MenuTab) => void
  onClose: () => void
  /** Esc or Back: steps back one layer (an Arcade page, the 1v1 form) before closing. */
  onBack?: () => void
  onResume: () => void
  xu?: number
  stampsCount?: { earned: number; total: number }
  court?: Omit<CourtPaneProps, 'text'>
  city?: {
    player: () => Point
    quest: QuestState
    onGo: (place: CityStop) => void
    onCourt: () => void
    onShip: () => void
    onFish: () => void
    onArcade: () => void
    onBoard: () => void
    stamps: StampBook
    onStamps: () => void
  }
  arcade?: { view: ArcadeHubView; keys: Keys; onOpen: (page: ArcadePage) => void }
  settings?: {
    onlineNote: boolean
    movement: 'swipe' | 'drag'
    onMovement: () => void
    muted: boolean
    onAudio: () => void
    reduced: boolean
    systemReduced: boolean
    onMotion: () => void
    softFrights: boolean
    onFrights: () => void
    fullscreen: FullscreenState
    fullscreenBlocked: boolean
    fullscreenLabel: string
    fullscreenMessage: string
    onFullscreen: () => void
    locale: Locale
    localeName: string
    onLocale: () => void
    onStudio: () => void
    onResetCamera: () => void
    keys: Keys
    onKeys: (value: Keys) => void
    hidden: boolean
    onHidden: (on: boolean) => void
  }
  text: Copy
}

const tabsList: readonly MenuTab[] = ['city', 'play', 'arcade', 'settings']

export function MenuSheet(p: MenuSheetProps) {
  const { text } = p
  // An Arcade game or room page opens inside the same sheet with Back in
  // place of Close, so a tap never throws a match away by accident.
  const subPage = p.tabs && p.tab === 'arcade' && p.arcade?.view.page ? p.arcade.view.page : ''
  // Court 1v1 and the Arcade rooms wear the shared Room header (title + live
  // code badge) inside this same Sheet; games keep their own title.
  const roomKind: RoomKind | undefined = subPage === 'city' ? 'city'
    : subPage === 'duel' || subPage === 'match' ? 'duel'
      : p.tabs && p.tab === 'play' && p.court?.step === 'pvp' ? 'court' : undefined
  const roomCode = roomKind === 'court' ? (p.court?.pvp.active ? p.court.pvp.roomCode : '')
    : roomKind ? p.arcade?.view.room?.code : ''
  const heading = roomKind ? roomHeading(roomKind, text, roomCode || undefined) : undefined
  const title = heading ? heading.title : subPage ? (p.arcade?.view.title || text.settings.title) : p.tabs ? text.gta.pauseHeading : text.menu.title
  // The 1v1 room form/screen is a child layer too: Back (or Esc) leaves the
  // room and returns to the mode list instead of closing the whole Menu.
  const childLayer = !!subPage || (p.tabs && p.tab === 'play' && p.court?.step === 'pvp')
  // A live Arcade room can also put the Menu down: the room keeps running in
  // the shell, the chip at the top-left reopens this page, and Back still
  // leaves the room. Plain game pages and forms only close.
  const canResume = !subPage || !!p.arcade?.view.room
  // Inside a live room the room's own action (Ready) is the lime primary;
  // Resume only puts the sheet down, so it reads as a quiet secondary there.
  const roomLive = roomKind === 'court' ? !!p.court?.pvp.active : !!roomKind && !!p.arcade?.view.room
  // Held in a local so the retryable lazy section below can read it from its
  // render callback.
  const arcade = p.arcade
  return (
    <Sheet open={p.open} onClose={p.onClose} onCancel={p.onBack ?? p.onClose}
      onBack={childLayer ? (p.onBack ?? p.onClose) : undefined} title={title}
      badge={heading?.badge ?? (p.tabs && !subPage && p.xu !== undefined ? (
        <span className="gta-pause-stats">
          <span className="gta-pause-xu">{p.xu.toLocaleString()} {'Xu'}</span>
          {p.stampsCount && (
            <span className="gta-pause-stamps" aria-label={text.gta.starsAria(p.stampsCount.earned, p.stampsCount.total)}>
              ★ {p.stampsCount.earned}/{p.stampsCount.total}
            </span>
          )}
        </span>
      ) : undefined)}
      backLabel={text.menu.back} closeLabel={p.tabs ? text.settings.close : text.menu.back}
      placement="center" className="menu-sheet gta-pause-sheet">
      {p.tabs && (
        <div className="menu-tabs" role="tablist" aria-label={text.menu.tabsAria}>
          {tabsList.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={p.tab === id} id={`menu-tab-${id}`}
              onClick={() => p.onTab(id)}>
              {text.menu.tabs[id]}
            </button>
          ))}
        </div>
      )}
      <div className="menu-panel" role={p.tabs ? 'tabpanel' : undefined} aria-labelledby={p.tabs ? `menu-tab-${p.tab}` : undefined}>
        {(!p.tabs || p.tab === 'play') && p.court && <CourtPane {...p.court} text={text} />}
        {p.tabs && p.tab === 'city' && p.city && (
          <CityMapPane text={text} quest={p.city.quest} player={p.city.player} onGo={p.city.onGo}
            onCourt={p.city.onCourt} onShip={p.city.onShip} onFish={p.city.onFish} onArcade={p.city.onArcade} onBoard={p.city.onBoard}
            stamps={p.city.stamps} onStamps={p.city.onStamps} />
        )}
        {p.tabs && p.tab === 'arcade' && arcade && (
          <LazyChunk load={loadArcadeHome} fallback={<p>{text.arcade.loading}</p>} text={text}>
            {(ArcadeHome) => <ArcadeHome arcade={arcade.view} keys={arcade.keys} text={text} onOpen={arcade.onOpen} />}
          </LazyChunk>
        )}
        {p.tabs && p.tab === 'settings' && p.settings && <SettingsPane s={p.settings} text={text} />}
      </div>
      {p.tabs && canResume && (
        <button type="button" className={`${roomLive ? 'mode-secondary' : 'primary'} menu-resume`} onClick={p.onResume}>
          {text.settings.resume}
        </button>
      )}
      {p.tabs && (
        <div className="gta-pause-foot" aria-hidden="true">
          <span>{text.gta.tapBlipHint}</span>
          <span>{text.gta.resumeHint}</span>
        </div>
      )}
    </Sheet>
  )
}

function CityMapPane({ text, quest, player, onGo, onCourt, onShip, onFish, onArcade, onBoard, stamps, onStamps }: {
  text: Copy
  quest: QuestState
  player: () => Point
  onGo: (place: CityStop) => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  onArcade: () => void
  onBoard: () => void
  stamps: StampBook
  onStamps: () => void
}) {
  // Distances are measured once each time the pane mounts (i.e. when the tab opens).
  const [playerPos] = useState(() => player())
  const [rows] = useState(() => cityMapRows(playerPos, quest))
  const target = questTargetStop(quest)
  const map = text.city.map
  const total = stampIds.length
  const complete = stampsComplete(stamps)
  const questTotal = 8
  return (
    <div className="city-map">
      <CityAtlas player={playerPos} quest={quest} onGo={onGo} onCourt={onCourt} onShip={onShip} onFish={onFish} text={text} />
      <div className="city-map-pins">
        <button type="button" className="city-map-pin" onClick={onCourt}>
          <span className="city-zone-dot" data-zone="sport" aria-hidden="true" />{map.pinCourt}
        </button>
        <button type="button" className="city-map-pin" onClick={onArcade}>
          <span className="city-zone-dot" data-zone="play" aria-hidden="true" />{map.pinArcade}
        </button>
        <button type="button" className="city-map-pin" onClick={onBoard}>
          <span className="city-zone-dot" data-zone="home" aria-hidden="true" />{map.pinBoard}
        </button>
      </div>
      {/* Today's card: quest progress stays visible here, with a quiet reward note. */}
      <section className="city-day-card" data-done={quest.done || undefined}>
        <div className="city-day-top">
          <strong>{text.city.chipTitle}</strong>
          <span className="city-day-count">{quest.done ? `${questTotal}/${questTotal}` : `${Math.min(quest.step, questTotal)}/${questTotal}`}</span>
        </div>
        <p>{quest.done ? `${text.city.questDone} · +${questRewardXu} Xu` : questSteps[quest.step] ? text.city.quests[questSteps[quest.step].id] : text.city.questIdle}</p>
        <div className="city-day-dots" aria-hidden="true">
          {questSteps.map((step, index) => (
            <span key={step.id} data-state={index < quest.step ? 'done' : index === quest.step && !quest.done ? 'active' : 'todo'} />
          ))}
        </div>
      </section>
      <button type="button" className="city-stamps-entry" data-complete={complete || undefined} onClick={onStamps}>
        <span className="city-stamps-icon" aria-hidden="true"><StampIcon /></span>
        <span className="city-stamps-label">
          <strong>{text.city.stamps.entry}</strong>
          <small>{complete ? text.city.stamps.rewarded(stampRewardXu) : text.city.stamps.reward(stampRewardXu)}</small>
        </span>
        <span className="city-stamps-tally" aria-label={text.city.stamps.count(stamps.collected.length, total)}>
          {stamps.collected.length}/{total}
        </span>
      </button>
      {rows.map((group) => (
        <section key={group.id} className="city-map-group">
          <h3>{map.groups[group.id]}</h3>
          <div className="city-map-rows">
            {group.rows.map((row) => {
              const info = text.city.stops[row.stop]
              const walkPast = row.walkPast || walkPastStops.includes(row.stop)
              const tag = walkPast ? `${info.label} · ${map.walkPast}` : info.label
              return (
                <button
                  key={row.stop}
                  type="button"
                  className="city-map-row"
                  data-walk-past={walkPast || undefined}
                  data-current={row.stop === target && !quest.done ? true : undefined}
                  disabled={walkPast}
                  onClick={() => { if (!walkPast) onGo(row.stop) }}
                >
                  <span className="city-zone-dot" data-zone={row.zone} aria-hidden="true" />
                  <span className="city-map-name">{tag}</span>
                  {row.mark === 'done' && <span className="city-map-mark" aria-hidden="true"><CheckIcon /></span>}
                  {row.mark === 'active' && <span className="city-map-mark" data-active="true" aria-hidden="true"><PlayIcon /></span>}
                  <span className="city-map-sub">{map.metres(row.distance)}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function SettingsPane({ s, text }: { s: NonNullable<MenuSheetProps['settings']>; text: Copy }) {
  const rows: { key: string; label: string; value: string; onClick: () => void; pressed?: boolean; disabled?: boolean; aria?: string; note?: string }[] = [
    { key: 'studio', label: text.settings.characterStudio, value: text.settings.customize, onClick: s.onStudio },
    { key: 'movement', label: text.settings.movement, value: s.movement === 'swipe' ? text.settings.swipe : text.settings.drag, onClick: s.onMovement, aria: text.settings.movementAria(s.movement === 'swipe') },
    { key: 'sound', label: text.settings.sound, value: s.muted ? text.settings.off : text.settings.on, onClick: s.onAudio, pressed: !s.muted },
    { key: 'effects', label: text.settings.effects, value: s.reduced ? text.settings.off : text.settings.on, onClick: s.onMotion, pressed: !s.reduced, disabled: s.systemReduced, note: s.systemReduced ? text.settings.reduced : undefined },
    { key: 'frights', label: text.settings.frights, value: s.softFrights ? text.settings.frightsSoft : text.settings.frightsFull, onClick: s.onFrights },
    {
      key: 'fullscreen', label: text.settings.fullscreen,
      value: s.fullscreen === 'on' ? text.settings.on : s.fullscreen === 'unsupported' ? text.settings.unavailable : text.settings.off,
      onClick: s.onFullscreen, pressed: s.fullscreen === 'on', disabled: s.fullscreen === 'unsupported', aria: s.fullscreenLabel, note: s.fullscreenMessage || undefined,
    },
    { key: 'language', label: text.settings.language, value: s.localeName, onClick: s.onLocale, aria: text.settings.languageAria(s.localeName) },
    { key: 'reset-camera', label: text.settings.resetCamera, value: '', onClick: s.onResetCamera },
    { key: 'rude', label: text.arcade.hideRude(s.hidden), value: '', onClick: () => s.onHidden(!s.hidden), pressed: s.hidden },
  ]
  return (
    <div className="menu-settings">
      {s.onlineNote && <p className="game-menu-note" role="status">{text.settings.onlineNote}</p>}
      <div className="setting-list">
        {rows.map((row) => (
          <button key={row.key} type="button" onClick={row.onClick} aria-label={row.aria} aria-pressed={row.pressed}
            disabled={row.disabled} title={row.note}>
            <span>{row.label}</span>{row.value && <b>{row.value}</b>}
          </button>
        ))}
      </div>
      {s.fullscreenMessage && <p className="game-menu-notice" role="status">{s.fullscreenMessage}</p>}
      <h3 className="setting-heading">{text.arcade.controls}</h3>
      <KeySettings keys={s.keys} update={s.onKeys} text={text} />
    </div>
  )
}
