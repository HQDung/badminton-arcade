import { useState } from 'react'
import type { LastActivity } from './lastActivity'
import { Sheet } from './Sheet'
import { LazyChunk } from './LazyChunk'
import { roomHeading, type RoomKind } from './RoomSheet'
import { CourtPane, KeySettings, type CourtPaneProps } from './games/badminton/ui/CourtPane'
import type { ArcadeHubView, ArcadePage } from './ArcadeHub'
import { CityAtlas } from './CityAtlas'
import { gateArrival } from './gateLayout'
import { gamePlaces, type GamePlaceId } from './cityPlaces'
import { gestures } from './skyline'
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
import { bgmStations, findBgmTrack, tracksForStation, type BgmSelection, type BgmStationId } from './bgm'

// The Play tab is the only screen that renders an arcade game page, so its module
// (and CSS) loads when the tab first opens instead of with the entry. LazyChunk
// keeps a failed download to a retryable notice instead of a blank sheet.
const loadArcadeGamePage = () => import('./ArcadeHub').then((module) => ({ default: module.ArcadeGamePage }))

type OverPane = { light: number; spots: () => HouseSpots; onGo: (to: Point, foe?: number) => void; onLevels: () => void; onFriends: () => void }

export type MenuTab = 'city' | 'play' | 'book' | 'me'

// A page one tap under Play or Me.
type Group = keyof Copy['menu']['groups']

// The one Menu sheet: Map / Play / Book / Me. The court gate reuses the court
// part of Play under its own title and without the tab row.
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
  directPlay?: { lastActivity: LastActivity | null; enabled: boolean; onPlay: (activity: LastActivity) => void }
  court?: Omit<CourtPaneProps, 'text'>
  city?: {
    player: () => Point
    quest: QuestState
    onGo: (place: CityStop | 'gate') => void
    onGoGame?: (place: CityStop | 'gate') => void
    onCourt: () => void
    onShip: () => void
    onFish: () => void
    onFishGame?: () => void
    onBoard: () => void
    onCasilo: () => void
    /** Guarding the house with others; missing where there is no server. */
    onHouseRoom?: () => void
    stamps: StampBook
    onStamps: () => void
    /** The book of friends, once the door has been held. */
    friends?: { have: number; onOpen: () => void }
    /** On the other side of the gate the map is the one of the house. */
    over?: OverPane
  }
  arcade?: { view: ArcadeHubView; onOpen: (page: ArcadePage) => void }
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
    showFps?: boolean
    onShowFps?: () => void
    fullscreen: FullscreenState
    fullscreenBlocked: boolean
    fullscreenLabel: string
    fullscreenMessage: string
    onFullscreen: () => void
    locale: Locale
    localeName: string
    onLocale: () => void
    onStudio: () => void
    /** The club music sheet, only while walking in town. */
    onMusic?: () => void
    bgm?: BgmSelection
    onBgm?: (next: BgmSelection) => void
    onBgmNext?: () => void
    onResetCamera: () => void
    keys: Keys
    onKeys: (value: Keys) => void
    hidden: boolean
    onHidden: (on: boolean) => void
  }
  text: Copy
}

const tabsList: readonly MenuTab[] = ['city', 'play', 'book', 'me']
const tabIcon: Record<MenuTab, MenuIconKind> = { city: 'map', play: 'play', book: 'book', me: 'shirt' }

export function MenuSheet(p: MenuSheetProps) {
  const { text } = p
  // A live court room opens on its own page, so its code is at hand.
  const [open, setOpen] = useState<{ tab: MenuTab; group: Group } | null>(() => (
    p.tab === 'play' && p.court?.pvp.active ? { tab: 'play', group: 'court' } : null))
  const group = p.tabs && open?.tab === p.tab ? open.group : undefined
  const openGroup = (next: Group) => setOpen({ tab: p.tab, group: next })
  // An Arcade game or room page opens inside the same sheet with Back in
  // place of Close, so a tap never throws a match away by accident.
  const subPage = p.tabs && p.tab === 'play' && p.arcade?.view.page ? p.arcade.view.page : ''
  // Court 1v1 and the Arcade rooms wear the shared Room header (title + live
  // code badge) inside this same Sheet; games keep their own title.
  const roomKind: RoomKind | undefined = subPage === 'city' ? 'city'
    : subPage === 'duel' || subPage === 'match' ? 'duel'
      : p.tabs && p.tab === 'play' && p.court?.step === 'pvp' ? 'court' : undefined
  const roomCode = roomKind === 'court' ? (p.court?.pvp.active ? p.court.pvp.roomCode : '')
    : roomKind ? p.arcade?.view.room?.code : ''
  const heading = roomKind ? roomHeading(roomKind, text, roomCode || undefined) : undefined
  const title = heading ? heading.title : subPage ? (p.arcade?.view.title || text.settings.title) : group ? text.menu.groups[group] : p.tabs ? text.menu.tabs[p.tab] : text.menu.title
  // The 1v1 room form/screen is a child layer too: Back (or Esc) leaves the
  // room and returns to the mode list instead of closing the whole Menu.
  const inRoomForm = p.tabs && p.tab === 'play' && p.court?.step === 'pvp'
  const childLayer = !!subPage || inRoomForm || !!group
  const back = group && !subPage && !inRoomForm ? () => setOpen(null) : (p.onBack ?? p.onClose)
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
    <Sheet open={p.open} onClose={p.onClose} onCancel={back}
      onBack={childLayer ? back : undefined} title={title}
      badge={heading?.badge ?? (p.tabs && p.tab !== 'me' && !subPage && p.xu !== undefined ? (
        p.city?.over
          ? <span className="sheet-coins" aria-label={text.door.light(p.city.over.light)}><Light />{p.city.over.light.toLocaleString()}</span>
          : <span className="menu-balance">{p.settings && <button type="button" className="menu-mute" aria-label={text.settings.sound} aria-pressed={!p.settings.muted} onClick={p.settings.onAudio}><MenuIcon kind="sound" />{p.settings.muted && <span aria-hidden="true">×</span>}</button>}<span className="sheet-coins" aria-label={text.city.xuBalance(p.xu)}><CoinIcon />{p.xu.toLocaleString()}</span></span>
      ) : undefined)}
      backLabel={text.menu.back} closeLabel={p.tabs ? text.settings.close : text.menu.back}
      placement="center" className={`menu-sheet gta-pause-sheet${p.tabs && p.tab === 'city' ? ' city-atlas-open' : ''}${p.tabs && p.tab === 'play' && !childLayer ? ' menu-play-open' : ''}`}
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
                onClick={() => { setOpen(null); p.onTab(id) }}>
                <MenuIcon kind={tabIcon[id]} />{text.menu.tabs[id]}
              </button>
            ))}
          </div>
        </>
      )}>
      <div className="menu-panel" role={p.tabs ? 'tabpanel' : undefined} aria-labelledby={p.tabs ? `menu-tab-${p.tab}` : undefined}>
        {!p.tabs && p.court && <CourtPane {...p.court} text={text} />}
        {p.tabs && p.tab === 'play' && (
          subPage && arcade ? (
            <LazyChunk load={loadArcadeGamePage} fallback={<p>{text.arcade.loading}</p>} text={text}>
              {(ArcadeGamePage) => <ArcadeGamePage arcade={arcade.view} text={text} />}
            </LazyChunk>
          ) : p.court && (inRoomForm || group === 'court') ? <CourtPane {...p.court} rows text={text} />
          : <PlayPane group={group} onOpen={openGroup} court={p.court} city={p.city} arcade={arcade} directPlay={p.directPlay} text={text} />
        )}
        {p.tabs && p.tab === 'city' && p.city && (
          <CityMapPane text={text} quest={p.city.quest} player={p.city.player} onGo={p.city.onGo}
            onCourt={p.city.onCourt} onShip={p.city.onShip} onFish={p.city.onFish} over={p.city.over} />
        )}
        {p.tabs && p.tab === 'book' && p.city && <BookPane city={p.city} text={text} />}
        {p.tabs && p.tab === 'me' && p.settings && <MePane group={group} onOpen={openGroup} s={p.settings} arcade={arcade?.view} text={text} />}
      </div>
    </Sheet>
  )
}

function CityMapPane({ text, quest, player, onGo, onCourt, onShip, onFish, over }: {
  text: Copy
  quest: QuestState
  player: () => Point
  onGo: (place: CityStop | 'gate') => void
  onCourt: () => void
  onShip: () => void
  onFish: () => void
  over?: OverPane
}) {
  // Distances are measured once each time the pane mounts (i.e. when the tab opens).
  const [real] = useState(() => player())
  const [spots] = useState(() => over?.spots())
  // From over there the city begins at the gate.
  const playerPos = over ? gateArrival : real
  const [inCity, setInCity] = useState(!over)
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
      <CityAtlas quick player={playerPos} quest={quest} onGo={onGo} onCourt={onCourt} onShip={onShip} onFish={onFish} text={text} />
      {over && (
        <div className="city-map-pins">
          <button type="button" className="city-map-pin" data-pin="house" onClick={() => setInCity(false)}>
            <img src={mapPicture('over-hall')} alt="" width="68" height="68" />{mapNow() === 1 ? text.house.home : text.door.maps[mapNow() - 1]}
          </button>
        </div>
      )}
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
    </div>
  )
}

// Every game: the quick one first, then each place on the map that has one,
// then the small games and the ones played with a friend.
function PlayPane({ group, onOpen, court, city, arcade, directPlay, text }: {
  group?: Group
  onOpen: (group: Group) => void
  court?: MenuSheetProps['court']
  city?: MenuSheetProps['city']
  arcade?: MenuSheetProps['arcade']
  directPlay?: MenuSheetProps['directPlay']
  text: Copy
}) {
  if (group === 'mini' && arcade) return (
    <div className="setting-list">
      {(['solo', 'board'] as const).map((page) => (
        <button key={page} type="button" onClick={() => arcade.onOpen(page)}>
          <MenuIcon kind={page === 'board' ? 'blocks' : 'towers'} /><span>{text.arcade.games[page]}</span>
        </button>
      ))}
    </div>
  )
  if (group === 'friends' && arcade) return (
    <div className="setting-list">
      {court && (
        <button type="button" onClick={court.onPvp}><MenuIcon kind="friends" /><span>{text.menu.playPvp}<small>{text.arcade.friendHints.court}</small></span></button>
      )}
      {city?.onHouseRoom && <button type="button" data-house-room onClick={city.onHouseRoom}><MenuIcon kind="towers" /><span>{text.houseRoom.title}<small>{text.houseRoom.hint}</small></span></button>}
      <button type="button" onClick={() => arcade.onOpen('duel')}><MenuIcon kind="towers" /><span>{text.arcade.games.duel}<small>{text.arcade.friendHints.duel}</small></span></button>
      <button type="button" onClick={() => arcade.onOpen('city')}><MenuIcon kind="city" /><span>{text.arcade.sharedCity}<small>{text.arcade.friendHints.city}</small></span></button>
    </div>
  )
  const walk = (id: GamePlaceId) => {
    if (id === 'court') city!.onCourt()
    else if (id === 'fish') (city!.onFishGame ?? city!.onFish)()
    else (city!.onGoGame ?? city!.onGo)(id as Exclude<GamePlaceId, 'court' | 'fish' | 'casilo'>)
  }
  const last = directPlay?.enabled ? directPlay.lastActivity : null
  const heroId = last === 'quickPlay' ? 'court' : last === 'fishing' ? 'fish' : last
  return (
    <div className="menu-play">
      {arcade?.view.sessionCard}
      {!arcade?.view.sessionCard && city && (last ? (
        <button type="button" className="menu-hero" onClick={() => directPlay!.onPlay(last)}>
          <img src={placeItem(heroId!)} alt="" /><span><small>{text.menu.playAgain}</small><strong>{text.menu.games[heroId!]}</strong></span><ChevronIcon />
        </button>
      ) : court && <button type="button" className="menu-hero" onClick={() => onOpen('court')}>
        <img src={placeItem('court')} alt="" /><span><small>{text.menu.suggested}</small><strong>{text.menu.games.court}</strong></span><ChevronIcon />
      </button>)}
      {city && (
        <>
          <h3>{text.menu.gamesTitle} ({gamePlaces.length})</h3>
          <div className="menu-games">
            {gamePlaces.map((id) => {
              const dual = id === 'court' || id === 'race' || id === 'fish'
              const activity = id === 'race' ? 'race' : 'fishing'
              const disabled = id !== 'court' && dual && !directPlay?.enabled
              const action = id === 'court' ? text.menu.modes : id === 'casilo' ? text.menu.open : dual ? (disabled ? text.menu.unavailable : text.menu.play) : text.menu.goToLocation
              const name = text.menu.games[id]
              const main = () => id === 'court' ? onOpen('court') : id === 'casilo' ? city.onCasilo() : dual ? directPlay?.onPlay(activity) : walk(id)
              return <div className={`menu-game ${dual ? 'dual' : 'single'}`} data-game={id} key={id}>
                <button type="button" className="menu-game-main" aria-label={`${name} · ${action}`} disabled={disabled} onClick={main}>
                  <span className="menu-game-body">
                    <img src={placeItem(id)} alt="" width="48" height="48" />
                    <span className="menu-game-copy">
                      <strong>{name}</strong>
                      {dual && <small>{action}</small>}
                    </span>
                  </span>
                  {!dual && (
                    <span className="menu-game-footer">
                      {id !== 'casilo' && <span aria-hidden="true">⌖</span>}
                      <span>{action}</span>
                    </span>
                  )}
                </button>
                {dual && (
                  <button type="button" className="menu-game-location" aria-label={`${name} · ${text.menu.goToLocation}`} onClick={() => walk(id)}>
                    <span aria-hidden="true">⌖</span>
                    <span>{text.menu.goToLocation}</span>
                  </button>
                )}
              </div>
            })}
          </div>
        </>
      )}
      {arcade && (
        <>
          <h3>{text.menu.more}</h3>
          <div className="setting-list">
            <GroupRow id="mini" icon="blocks" hint={[text.arcade.games.solo, text.arcade.games.board]} onOpen={onOpen} text={text} />
            <GroupRow id="friends" icon="friends" hint={[text.menu.playPvp, text.arcade.games.duel, text.arcade.sharedCity]} onOpen={onOpen} text={text} />
          </div>
        </>
      )}
    </div>
  )
}

function GroupRow({ id, icon, hint, onOpen, text }: { id: Group; icon: MenuIconKind; hint: string[]; onOpen: (group: Group) => void; text: Copy }) {
  return (
    <button type="button" data-open={id} onClick={() => onOpen(id)}>
      <MenuIcon kind={icon} /><span>{text.menu.groups[id]}<small>{hint.join(' · ')}</small></span><ChevronIcon />
    </button>
  )
}

// What has been collected, and the notice board.
function BookPane({ city, text }: { city: NonNullable<MenuSheetProps['city']>; text: Copy }) {
  const { stamps, friends: book } = city
  const complete = stampsComplete(stamps)
  return (
    <div className="menu-book">
      {book && (
        <button type="button" className="city-stamps-entry" data-friends-entry onClick={book.onOpen}>
          <span className="city-stamps-icon" aria-hidden="true"><ActionIcon kind="friends" /></span>
          <span className="city-stamps-label"><strong>{text.friends.title}</strong></span>
          <span className="city-stamps-tally" aria-label={text.friends.count(book.have, friends.length)}>{book.have}/{friends.length}</span>
        </button>
      )}
      <button type="button" className="city-stamps-entry" data-entry="stamps" data-complete={complete || undefined} onClick={city.onStamps}>
        <span className="city-stamps-icon" aria-hidden="true"><StampIcon /></span>
        <span className="city-stamps-label">
          <strong>{text.city.stamps.entry}</strong>
          <small>{complete ? text.city.stamps.rewarded(stampRewardXu) : text.city.stamps.reward(stampRewardXu)}</small>
        </span>
        <span className="city-stamps-tally" aria-label={text.city.stamps.count(stamps.collected.length, stampIds.length)}>
          {stamps.collected.length}/{stampIds.length}
        </span>
      </button>
      <button type="button" className="city-stamps-entry" data-entry="board" onClick={city.onBoard}>
        <span className="city-stamps-icon" aria-hidden="true"><img src={placeItem('square')} alt="" width="48" height="48" /></span>
        <span className="city-stamps-label"><strong>{text.city.map.pinBoard}</strong></span>
      </button>
    </div>
  )
}

type Row = { key: string; icon: MenuIconKind; label: string; value?: string; onClick: () => void; pressed?: boolean; disabled?: boolean; aria?: string; note?: string }

// A row with `pressed` is a switch; the others show their value, or just open.
function SettingRows({ rows }: { rows: Row[] }) {
  return rows.map((row) => (
    <button key={row.key} type="button" data-row={row.key} onClick={row.onClick} aria-label={row.aria} aria-pressed={row.pressed}
      disabled={row.disabled} title={row.note}>
      <MenuIcon kind={row.icon} /><span>{row.label}</span>
      {row.value ? <b>{row.value}</b> : row.pressed !== undefined && <i className="switch" data-on={row.pressed} aria-hidden="true" />}
    </button>
  ))
}

function MePane({ group, onOpen, s, arcade, text }: {
  group?: Group
  onOpen: (group: Group) => void
  s: NonNullable<MenuSheetProps['settings']>
  arcade?: ArcadeHubView
  text: Copy
}) {
  const [keysOpen, setKeysOpen] = useState(false)
  const rows: Partial<Record<Group, Row[]>> = {
    character: [
      { key: 'studio', icon: 'shirt', label: text.settings.characterStudio, onClick: s.onStudio },
    ],
    gestures: [
      { key: 'rude', icon: 'hand', label: text.arcade.hideRudeLabel, onClick: () => s.onHidden(!s.hidden), pressed: s.hidden },
    ],
    audio: [
      { key: 'sound', icon: 'sound', label: text.settings.sound, onClick: s.onAudio, pressed: !s.muted },
      ...(s.onMusic ? [{ key: 'music', icon: 'music' as const, label: text.music.action, onClick: s.onMusic }] : []),
    ],
    display: [
      { key: 'effects', icon: 'spark', label: text.settings.effects, onClick: s.onMotion, pressed: !s.reduced, disabled: s.systemReduced, note: s.systemReduced ? text.settings.reduced : undefined },
      {
        key: 'fullscreen', icon: 'full', label: text.settings.fullscreen, value: s.fullscreen === 'unsupported' ? text.settings.unavailable : undefined,
        onClick: s.onFullscreen, pressed: s.fullscreen === 'on', disabled: s.fullscreen === 'unsupported', aria: s.fullscreenLabel, note: s.fullscreenMessage || undefined,
      },
      { key: 'frights', icon: 'ghost', label: text.settings.frights, value: s.softFrights ? text.settings.frightsSoft : text.settings.frightsFull, onClick: s.onFrights },
      ...(s.onShowFps ? [{ key: 'fps', icon: 'spark' as const, label: text.settings.fps, onClick: s.onShowFps, pressed: Boolean(s.showFps) }] : []),
    ],
    controls: [
      { key: 'movement', icon: 'swipe', label: text.settings.movement, value: s.movement === 'swipe' ? text.settings.swipe : text.settings.drag, onClick: s.onMovement, aria: text.settings.movementAria(s.movement === 'swipe') },
      { key: 'reset-camera', icon: 'camera', label: text.settings.resetCamera, onClick: s.onResetCamera },
    ],
  }
  return (
    <div className="menu-settings">
      {s.onlineNote && <p className="game-menu-note" role="status">{text.settings.onlineNote}</p>}
      {!group && (
        <div className="setting-list">
          <GroupRow id="character" icon="shirt" hint={[text.settings.characterStudio]} onOpen={onOpen} text={text} />
          <GroupRow id="gestures" icon="hand" hint={[text.arcade.hideRudeLabel]} onOpen={onOpen} text={text} />
          <GroupRow id="audio" icon="sound" hint={[text.settings.sound, text.settings.bgm, ...(s.onMusic ? [text.music.action] : [])]} onOpen={onOpen} text={text} />
          <GroupRow id="display" icon="full" hint={[text.settings.effects, text.settings.fullscreen, text.settings.fps]} onOpen={onOpen} text={text} />
          <GroupRow id="controls" icon="keys" hint={[text.settings.movement, text.arcade.controls]} onOpen={onOpen} text={text} />
          <SettingRows rows={[{ key: 'language', icon: 'globe', label: text.settings.language, value: s.localeName, onClick: s.onLocale, aria: text.settings.languageAria(s.localeName) }]} />
        </div>
      )}
      {group && rows[group] && (
        <div className="setting-list">
          <SettingRows rows={rows[group]} />
          {group === 'controls' && (
            <button type="button" aria-expanded={keysOpen} onClick={() => setKeysOpen(!keysOpen)}>
              <MenuIcon kind="keys" /><span>{text.arcade.controls}</span><MenuIcon kind="more" />
            </button>
          )}
        </div>
      )}
      {group === 'audio' && s.bgm && s.onBgm && (
        <BgmPicker bgm={s.bgm} onBgm={s.onBgm} onNext={s.onBgmNext} text={text} />
      )}
      {group === 'display' && s.fullscreenMessage && <p className="game-menu-notice" role="status">{s.fullscreenMessage}</p>}
      {group === 'controls' && keysOpen && <KeySettings keys={s.keys} update={s.onKeys} text={text} />}
      {group === 'gestures' && arcade && (
        <div className="arcade-gestures">
          {gestures.map((a) => (
            <button key={a} type="button" onClick={() => arcade.perform(a)}>{text.arcade.gestures[a] ?? a}</button>
          ))}
        </div>
      )}
    </div>
  )
}

function BgmPicker({ bgm, onBgm, onNext, text }: { bgm: BgmSelection; onBgm: (next: BgmSelection) => void; onNext?: () => void; text: Copy }) {
  const tracks = tracksForStation(bgm.station)
  const active = findBgmTrack(bgm.station, bgm.trackId)
  const pickStation = (station: BgmStationId) => {
    onBgm({ ...bgm, station, trackId: '' })
  }
  return (
    <div className="bgm-picker">
      <div className="bgm-title">
        <MenuIcon kind="music" />
        <strong>{text.settings.bgm}</strong>
      </div>
      <p className="bgm-hint">{text.settings.bgmHint}</p>
      <div className="bgm-stations" role="radiogroup" aria-label={text.settings.bgm}>
        {bgmStations.map((station) => (
          <button
            key={station}
            type="button"
            className="bgm-station"
            data-active={bgm.station === station || undefined}
            aria-pressed={bgm.station === station}
            onClick={() => pickStation(station)}
          >
            {text.settings.bgmStations[station]}
          </button>
        ))}
      </div>
      {tracks.length > 0 && (
        <>
          <div className="bgm-stations">
            <button
              type="button"
              className="bgm-station"
              data-active={bgm.shuffle || undefined}
              aria-pressed={bgm.shuffle}
              onClick={() => onBgm({ ...bgm, shuffle: !bgm.shuffle })}
            >
              {text.settings.bgmShuffle}
            </button>
            {onNext && (
              <button type="button" className="bgm-station" onClick={onNext}>
                {text.settings.bgmNext}
              </button>
            )}
          </div>
          <div className="bgm-tracks">
            {tracks.map((track) => {
              const selected = active?.id === track.id
              return (
                <button
                  key={track.id}
                  type="button"
                  className="bgm-track"
                  data-active={selected || undefined}
                  aria-pressed={selected}
                  onClick={() => onBgm({ ...bgm, trackId: track.id })}
                >
                  <span className="bgm-track-title">{track.title}</span>
                  <small className="bgm-track-artist">{track.artist}</small>
                </button>
              )
            })}
          </div>
          <label className="bgm-vol">
            <span>{text.settings.bgmVolume}</span>
            <output>{bgm.volume}%</output>
            <input
              type="range"
              min="0"
              max="100"
              aria-label={text.settings.bgmVolume}
              value={bgm.volume}
              onChange={(e) => onBgm({ ...bgm, volume: Number(e.target.value) })}
            />
          </label>
        </>
      )}
    </div>
  )
}
