import { useState } from 'react'
import { Sheet } from './Sheet'
import { LazyChunk } from './LazyChunk'
import { roomHeading, type RoomKind } from './RoomSheet'
import { CourtPane, KeySettings, type CourtPaneProps } from './games/badminton/ui/CourtPane'
import type { ArcadeHubView, ArcadePage } from './ArcadeHub'
import { CityAtlas } from './CityAtlas'
import { gateArrival } from './gateLayout'
import { OverAtlas, type HouseSpots } from './OverAtlas'
import { ChevronIcon, DiceIcon } from './icons'
import { Light } from './games/zombie-door/ui/houseArt'
import { CoinIcon, StampIcon } from './icons'
import { MenuIcon, type MenuIconKind } from './menuIcons'
import { ActionIcon, questAction } from './actionIcons'
import { mapPicture, placeItem } from './cityPlaceArt'
import { questRewardXu, questSteps, stampIds, stampRewardXu, stampsComplete, type QuestState, type StampBook } from './cityGame'
import { friends } from './friends'
import { mapNow } from './otherSide'
import type { CityStop, Point } from './walkmap'
import type { Keys } from './controls'
import type { FullscreenState } from './fullscreen'
import type { Copy, Locale } from './i18n'

// The Arcade tab is the only screen that renders ArcadeHome, so its module
// (and CSS) loads when the tab first opens instead of with the entry. LazyChunk
// keeps a failed download to a retryable notice instead of a blank sheet.
const loadArcadeHome = () => import('./ArcadeHub').then((module) => ({ default: module.ArcadeHome }))

type OverPane = { light: number; spots: () => HouseSpots; onGo: (to: Point, foe?: number) => void; onLevels: () => void; onFriends: () => void }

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
  court?: Omit<CourtPaneProps, 'text'>
  city?: {
    player: () => Point
    quest: QuestState
    onGo: (place: CityStop | 'gate') => void
    onCourt: () => void
    onShip: () => void
    onFish: () => void
    onArcade: () => void
    onBoard: () => void
    onCasilo: () => void
    stamps: StampBook
    onStamps: () => void
    /** The book of friends, once the door has been held. */
    friends?: { have: number; onOpen: () => void }
    /** On the other side of the gate the map is the one of the house. */
    over?: OverPane
  }
  arcade?: { view: ArcadeHubView; keys: Keys; onOpen: (page: ArcadePage) => void; onClub?: () => void; onCourtPvp?: () => void }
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
    goku: boolean
    onGoku: () => void
    /** The club music sheet, only while walking in town. */
    onMusic?: () => void
    onResetCamera: () => void
    keys: Keys
    onKeys: (value: Keys) => void
    hidden: boolean
    onHidden: (on: boolean) => void
  }
  text: Copy
}

const tabsList: readonly MenuTab[] = ['city', 'play', 'arcade', 'settings']
const tabIcon: Record<MenuTab, MenuIconKind> = { city: 'map', play: 'play', arcade: 'arcade', settings: 'settings' }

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
  const title = heading ? heading.title : subPage ? (p.arcade?.view.title || text.settings.title) : p.tabs ? text.menu.tabs[p.tab] : text.menu.title
  // The 1v1 room form/screen is a child layer too: Back (or Esc) leaves the
  // room and returns to the mode list instead of closing the whole Menu.
  const childLayer = !!subPage || (p.tabs && p.tab === 'play' && p.court?.step === 'pvp')
  // A live Arcade room can also put the Menu down: the room keeps running in
  // the shell, the chip at the top-left reopens this page, and Back still
  // leaves the room. Plain game pages and forms only close.
  const canResume = !subPage || !!p.arcade?.view.room
  // Resume only shows inside a live room, where it puts the sheet down and
  // keeps the room (✕ and Back leave it). Elsewhere ✕ already resumes.
  const roomLive = roomKind === 'court' ? !!p.court?.pvp.active : !!roomKind && !!p.arcade?.view.room
  // Held in a local so the retryable lazy section below can read it from its
  // render callback.
  const arcade = p.arcade
  return (
    <Sheet open={p.open} onClose={p.onClose} onCancel={p.onBack ?? p.onClose}
      onBack={childLayer ? (p.onBack ?? p.onClose) : undefined} title={title}
      badge={heading?.badge ?? (p.tabs && p.tab !== 'settings' && !subPage && p.xu !== undefined ? (
        p.city?.over
          ? <span className="sheet-coins" aria-label={text.door.light(p.city.over.light)}><Light />{p.city.over.light.toLocaleString()}</span>
          : <span className="sheet-coins" aria-label={text.city.xuBalance(p.xu)}><CoinIcon />{p.xu.toLocaleString()}</span>
      ) : undefined)}
      backLabel={text.menu.back} closeLabel={p.tabs ? text.settings.close : text.menu.back}
      placement="center" className={p.tabs && p.tab === 'city' ? 'menu-sheet gta-pause-sheet city-atlas-open' : 'menu-sheet gta-pause-sheet'}
      footer={p.tabs && (
        <>
          {canResume && roomLive && (
            <button type="button" className="mode-secondary menu-resume" onClick={p.onResume}>
              {text.settings.resume}
            </button>
          )}
          <div className="menu-tabs" role="tablist" aria-label={text.menu.tabsAria}>
            {tabsList.map((id) => (
              <button key={id} type="button" role="tab" aria-selected={p.tab === id} id={`menu-tab-${id}`}
                onClick={() => p.onTab(id)}>
                <MenuIcon kind={tabIcon[id]} />{text.menu.tabs[id]}
              </button>
            ))}
          </div>
        </>
      )}>
      <div className="menu-panel" role={p.tabs ? 'tabpanel' : undefined} aria-labelledby={p.tabs ? `menu-tab-${p.tab}` : undefined}>
        {(!p.tabs || p.tab === 'play') && p.court && <CourtPane {...p.court} showPvp={!p.tabs || !p.arcade}
          onRace={p.tabs && p.city ? () => p.city!.onGo('race') : undefined} text={text} />}
        {p.tabs && p.tab === 'city' && p.city && (
          <CityMapPane text={text} quest={p.city.quest} player={p.city.player} onGo={p.city.onGo}
            onCourt={p.city.onCourt} onShip={p.city.onShip} onFish={p.city.onFish} onArcade={p.city.onArcade} onBoard={p.city.onBoard}
            onCasilo={p.city.onCasilo}
            stamps={p.city.stamps} onStamps={p.city.onStamps} friends={p.city.friends} over={p.city.over} />
        )}
        {p.tabs && p.tab === 'arcade' && arcade && (
          <LazyChunk load={loadArcadeHome} fallback={<p>{text.arcade.loading}</p>} text={text}>
            {(ArcadeHome) => <ArcadeHome arcade={arcade.view} keys={arcade.keys} text={text} onOpen={arcade.onOpen} onClub={arcade.onClub} onCourtPvp={arcade.onCourtPvp} />}
          </LazyChunk>
        )}
        {p.tabs && p.tab === 'settings' && p.settings && <SettingsPane s={p.settings} text={text} />}
      </div>
    </Sheet>
  )
}

function CityMapPane({ text, quest, player, onGo, onCourt, onShip, onFish, onArcade, onBoard, onCasilo, stamps, onStamps, friends: book, over }: {
  text: Copy
  quest: QuestState
  player: () => Point
  onGo: (place: CityStop | 'gate') => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  onArcade: () => void
  onBoard: () => void
  onCasilo: () => void
  stamps: StampBook
  onStamps: () => void
  friends?: { have: number; onOpen: () => void }
  over?: OverPane
}) {
  // Distances are measured once each time the pane mounts (i.e. when the tab opens).
  const [real] = useState(() => player())
  const [spots] = useState(() => over?.spots())
  // From over there the city begins at the gate.
  const playerPos = over ? gateArrival : real
  const [inCity, setInCity] = useState(!over)
  const map = text.city.map
  const total = stampIds.length
  const complete = stampsComplete(stamps)
  const questTotal = questSteps.length
  if (over && spots && !inCity) return (
    <div className="city-map">
      <OverAtlas player={real} spots={spots} onGo={over.onGo} text={text} />
      <div className="city-map-pins">
        <button type="button" className="city-map-pin" data-pin="friends" onClick={over.onFriends}><MenuIcon kind="friends" />{text.house.friends}</button>
        <button type="button" className="city-map-pin" data-pin="levels" disabled={spots.phase !== 'calm'} onClick={over.onLevels}><MenuIcon kind="towers" />{text.house.levels}</button>
        <button type="button" className="city-map-pin" data-pin="city" onClick={() => setInCity(true)}><img src={placeItem('khu-dan-cu')} alt="" width="68" height="68" />{text.house.city}</button>
      </div>
    </div>
  )
  return (
    <div className="city-map">
      <CityAtlas player={playerPos} quest={quest} onGo={onGo} onCourt={onCourt} onShip={onShip} onFish={onFish} text={text} />
      <button type="button" className="casilo-map-entry" onClick={onCasilo} aria-label={text.casilo.open}>
        <span className="casilo-map-mark" aria-hidden="true"><DiceIcon /></span>
        <span className="casilo-map-copy">
          <strong>{text.casilo.menuTitle}</strong>
          <small>{text.casilo.openHint}</small>
        </span>
        <span className="casilo-map-action" aria-hidden="true"><ChevronIcon /></span>
      </button>
      <div className="city-map-pins">
        {over ? <button type="button" className="city-map-pin" data-pin="house" onClick={() => setInCity(false)}>
          <img src={mapPicture('over-hall')} alt="" width="68" height="68" />{mapNow() === 1 ? text.house.home : text.door.maps[mapNow() - 1]}
        </button> : <button type="button" className="city-map-pin" onClick={onCourt}>
          <img src={placeItem('court')} alt="" width="68" height="68" />{map.pinCourt}
        </button>}
        <button type="button" className="city-map-pin" onClick={onArcade}>
          <MenuIcon kind="arcade" />{text.menu.tabs.arcade}
        </button>
        <button type="button" className="city-map-pin" onClick={onBoard}>
          <img src={placeItem('square')} alt="" width="68" height="68" />{map.pinBoard}
        </button>
      </div>
      {/* Today's card: quest progress stays visible here, with a quiet reward note. */}
      <section className="city-day-card" data-done={quest.done || undefined}>
        <ActionIcon kind={quest.done ? 'heart' : questAction[questSteps[quest.step]?.id ?? 'bread']} />
        <div className="city-day-words">
          <strong>{quest.done ? `${text.city.questDone} · +${questRewardXu} Xu` : questSteps[quest.step] ? text.city.quests[questSteps[quest.step].id] : text.city.questIdle}</strong>
          <div className="city-day-dots" role="img" aria-label={`${text.city.chipTitle} ${quest.done ? questTotal : Math.min(quest.step, questTotal)}/${questTotal}`}>
            {questSteps.map((step, index) => (
              <span key={step.id} data-state={index < quest.step || quest.done ? 'done' : index === quest.step ? 'active' : 'todo'} />
            ))}
          </div>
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
      {book && (
        <button type="button" className="city-stamps-entry" data-friends-entry onClick={book.onOpen}>
          <span className="city-stamps-icon" aria-hidden="true"><ActionIcon kind="friends" /></span>
          <span className="city-stamps-label"><strong>{text.friends.title}</strong></span>
          <span className="city-stamps-tally" aria-label={text.friends.count(book.have, friends.length)}>{book.have}/{friends.length}</span>
        </button>
      )}
    </div>
  )
}

function SettingsPane({ s, text }: { s: NonNullable<MenuSheetProps['settings']>; text: Copy }) {
  const [keysOpen, setKeysOpen] = useState(false)
  // A row with `pressed` is a switch; the others show their value, or just open.
  const rows: { key: string; icon: MenuIconKind; label: string; value?: string; onClick: () => void; pressed?: boolean; disabled?: boolean; aria?: string; note?: string }[] = [
    { key: 'studio', icon: 'shirt', label: text.settings.characterStudio, onClick: s.onStudio },
    { key: 'goku', icon: 'spark', label: text.settings.gokuCharacter, onClick: s.onGoku, pressed: s.goku },
    ...(s.onMusic ? [{ key: 'music', icon: 'music' as const, label: text.music.action, onClick: s.onMusic }] : []),
    { key: 'sound', icon: 'sound', label: text.settings.sound, onClick: s.onAudio, pressed: !s.muted },
    { key: 'effects', icon: 'spark', label: text.settings.effects, onClick: s.onMotion, pressed: !s.reduced, disabled: s.systemReduced, note: s.systemReduced ? text.settings.reduced : undefined },
    {
      key: 'fullscreen', icon: 'full', label: text.settings.fullscreen, value: s.fullscreen === 'unsupported' ? text.settings.unavailable : undefined,
      onClick: s.onFullscreen, pressed: s.fullscreen === 'on', disabled: s.fullscreen === 'unsupported', aria: s.fullscreenLabel, note: s.fullscreenMessage || undefined,
    },
    { key: 'rude', icon: 'hand', label: text.arcade.hideRudeLabel, onClick: () => s.onHidden(!s.hidden), pressed: s.hidden },
    { key: 'movement', icon: 'swipe', label: text.settings.movement, value: s.movement === 'swipe' ? text.settings.swipe : text.settings.drag, onClick: s.onMovement, aria: text.settings.movementAria(s.movement === 'swipe') },
    { key: 'frights', icon: 'ghost', label: text.settings.frights, value: s.softFrights ? text.settings.frightsSoft : text.settings.frightsFull, onClick: s.onFrights },
    { key: 'language', icon: 'globe', label: text.settings.language, value: s.localeName, onClick: s.onLocale, aria: text.settings.languageAria(s.localeName) },
    { key: 'reset-camera', icon: 'camera', label: text.settings.resetCamera, onClick: s.onResetCamera },
  ]
  return (
    <div className="menu-settings">
      {s.onlineNote && <p className="game-menu-note" role="status">{text.settings.onlineNote}</p>}
      <div className="setting-list">
        {rows.map((row) => (
          <button key={row.key} type="button" onClick={row.onClick} aria-label={row.aria} aria-pressed={row.pressed}
            disabled={row.disabled} title={row.note}>
            <MenuIcon kind={row.icon} /><span>{row.label}</span>
            {row.value ? <b>{row.value}</b> : row.pressed !== undefined && <i className="switch" data-on={row.pressed} aria-hidden="true" />}
          </button>
        ))}
        <button type="button" aria-expanded={keysOpen} onClick={() => setKeysOpen(!keysOpen)}>
          <MenuIcon kind="keys" /><span>{text.arcade.controls}</span><MenuIcon kind="more" />
        </button>
      </div>
      {s.fullscreenMessage && <p className="game-menu-notice" role="status">{s.fullscreenMessage}</p>}
      {keysOpen && <KeySettings keys={s.keys} update={s.onKeys} text={text} />}
    </div>
  )
}
