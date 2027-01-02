// The screen over the walk in the other world: how the fight stands, one button for whatever
// can be done where one stands, the tray of friends, the levels and the stars of a held one.
import { useEffect, useRef, useSyncExternalStore, useState, type CSSProperties } from 'react'
import { friendCopyEn } from '../../../friendCopy.en'
import { friendCopyVi } from '../../../friendCopy.vi'
import { fighterOf, friendOf, friends, mapFriends, type FighterId, type FriendId, type FriendsSave } from '../../../friends'
import type { FriendStop } from '../../../friendPlaces'
import { FriendBook } from '../../../FriendBook'
import type { Copy, Locale } from '../../../i18n'
import { CoinIcon } from '../../../icons'
import { Sheet } from '../../../Sheet'
import type { GuardView } from '../app/houseGuard'
import type { HouseStore } from '../app/houseStore'
import { aheadBy, atHome, dropOf, gun, later, mapsAhead, reachOf, restOf } from '../gameplay/guard'
import { levels, prices } from '../gameplay/levels'
import type { DoorSave } from '../save/doorSave'
import { friendPictures } from '../../../friendPictures'
import { Art, Hearts, Light, Stars, Leave, People } from './houseArt'
import { GuardHelp, LightHelp } from './GuardHelp'
import { houseButton } from './houseKey'
import { Lesson } from './Lesson'
import { LevelMap } from './LevelMap'
import type { HouseRoomNow } from './houseRoomNow'
import './guardHud.css'

export type HousePanel = 'friends' | 'levels' | 'won' | 'help' | 'light' | null
export type HouseWon = { stars: 0 | 1 | 2 | 3; xu: number; first: boolean; /** The level, when the map shows the way on from it. */ walk: number | null }
export type GuardHudProps = {
  text: Copy
  locale: Locale
  desktop: boolean
  store: HouseStore
  /** False while a trip or somebody else's sheet owns the screen. */
  hud: boolean
  /** Has never played: the lesson begins a few steps further in, and until then nothing else asks for attention. */
  fresh: boolean
  panel: HousePanel
  door: DoorSave
  won: HouseWon | null
  onDo: () => void
  /** The small button for what one stands beside. */
  onUse: () => void
  /** One bullet, for a skin with a pistol. */
  onShoot: () => void
  onStart: () => void
  /** Ends the tour of a map. */
  onSkip: () => void
  onTour: () => void
  /** The lesson: begins it, goes on from the step that is read, and leaves it for the game. */
  onDemo: () => void
  onNext: () => void
  onReal: () => void
  onPick: (id: FighterId) => void
  onPull: () => void
  onDrop: () => void
  onPanel: (panel: HousePanel) => void
  /** Who has been befriended: once the book is open, it and the tray are one screen. */
  mine: FriendsSave
  onGo: (place: FriendStop, friend: FriendId) => void
  onLevel: (level: number) => void
  onPark: () => void
  /** In a room: who is there; `onRoom` shows them, and opens a room from the map of levels. */
  room?: HouseRoomNow | null
  onRoom?: (level?: number) => void
  onLeaveRoom?: () => void
  /** For whoever wears Goku and has not changed yet. */
  onTransform?: () => void
  transforming?: boolean
}

export default function GuardHud({ text, locale, desktop, store, hud, fresh, panel, door, won, onDo, onStart, onSkip, onTour, onDemo, onNext, onReal, onUse, onShoot, onPick, onDrop, onPull, onPanel, mine, onGo, onLevel, onPark, room, onRoom, onLeaveRoom, onTransform, transforming }: GuardHudProps) {
  const [leaving, setLeaving] = useState(false)
  const view = useSyncExternalStore(store.subscribe, store.get)
  const shown = !!view && !view.down && !view.look
  // A rush is called out as it begins, for as long as the words take to fade (guardHud.css).
  const rush = view?.phase === 'wave' ? view.rush : -1, [called, setCalled] = useState(-1), ringing = rush >= 0 && called !== rush
  useEffect(() => {
    if (rush < 0) return setCalled(-1)
    const done = window.setTimeout(() => setCalled(rush), 2600)
    return () => window.clearTimeout(done)
  }, [rush])
  // Never over a film, and not asked again after it.
  useEffect(() => { if (!shown) setLeaving(false) }, [shown])
  if (!view) return null
  const copy = text.house, learning = !door.stars.length || view.demo > 0, focus = focusOf(view, learning), { map, free, broken, holes, dam, windy, night } = levels.find(({ id }) => id === view.level) ?? levels[0]
  /** What is new on this map, said in the calm before a level. */
  const word = broken ? copy.broken : holes ? copy.holes : dam ? copy.dam : windy ? copy.windy : night ? copy.night : free ? copy.free : map === 10 ? copy.bamboo : map === 11 ? copy.jungle : null
  const together = view.together ? room : null, me = together?.seats.find(({ id }) => id === together.me), others = together?.seats.filter(({ id, here }) => id !== together.me && here) ?? []
  const nameOf = (one: (typeof others)[number]) => one.name ?? text.houseRoom.guest(together!.seats.indexOf(one) + 1), pressed = others.filter(({ start }) => start).map(nameOf), missing = others.filter(({ start }) => !start).map(nameOf)
  const quiet = !view.look && !view.down && !view.demo, calm = quiet && view.phase === 'calm' && !view.carrying && !view.needs
  /** One thing is said at a time, the one that matters most right now, in one short line (owner, 2027-01-01). */
  const said = view.look === 1 ? view.beat > 0 && <p key={view.beat} className="house-say" data-tour role="status">{view.beat === 1 && free ? word : view.beat === 2 ? copy.hold(view.standing) : copy.tour[view.beat === 1 ? 0 : 1]}</p>
    : view.struck && !view.demo && view.standing > 0 ? <div key={`fell ${view.standing}`} className="house-alarm house-fell" role="alert"><ZombieMark />{copy.fell(view.standing)}</div>
    : quiet && view.risesIn > 0 ? <p className="house-say" data-low data-flood role="timer">{copy.rising(view.risesIn)}</p>
    : quiet && view.opensIn > 0 ? <p className="house-say" data-low data-hole role="timer">{copy.opening(view.opensIn)}</p>
    : quiet && learning && view.phase === 'wave' && view.hit >= 0 ? <p className="house-say" data-low role="status">{copy.rescue}</p>
    : ringing && !view.demo ? <div key={view.rush} className="house-alarm" data-rush={view.rush > 0 || undefined} role="status"><ZombieMark />{view.rush ? copy.rush : copy.alarm}</div>
    : quiet && view.storm ? <div className="house-alarm house-storm" role="status">{copy.storm}</div>
    : quiet && view.washed > 0 ? <p className="house-say" data-low data-washed role="status">{copy.washed(view.washed)}</p>
    : quiet && learning && view.phase === 'wave' && view.rush === 0 ? <p className="house-say" data-low role="status">{copy.fight}</p>
    : quiet && together && view.shut ? <p className="house-say" data-low role="status">{text.houseRoom.shut}</p>
    : calm && me?.start && missing.length > 0 ? <p className="house-say" data-wait role="status">{text.houseRoom.waitingFor(missing.join(', '))}</p>
    : calm && !me?.start && pressed.length > 0 ? <p className="house-note" role="status">{text.houseRoom.isReady(pressed.join(', '))}</p>
    : calm && word ? <p className="house-say" data-free role="status">{word}</p>
    : calm && focus === 'start' ? <p className="house-note" role="status">{copy.ready}</p> : null
  const close = () => onPanel(null), goOn = () => onPanel(won?.walk ? 'levels' : null)
  return (
    <>
      {hud && !panel && fresh && !view.demo && <div className="house-stack"><p className="house-say" role="status">{copy.demo.walk}</p></div>}
      {hud && !panel && (!fresh || view.demo > 0) && <>
        {(!view.look || view.look >= 3) && <Standing view={view} text={text} onHelp={() => onPanel('help')} onRoom={together ? onLeaveRoom && (() => setLeaving(true)) : onRoom && (() => onRoom())} together={!!together} onMore={() => onPanel('light')} />}
        {view.demo > 0 && (!view.look || view.look >= 3) && <Lesson view={view} text={text} desktop={desktop} onNext={onNext} onSkip={onReal} />}
        {/* One column: Start or Skip first, always in the same place, and every word under it in turn, so that none can lie on another. */}
        <div className="house-stack">
          {view.look === 1 && <button type="button" className="house-skip" data-skip data-tour onClick={onSkip}>{copy.skip}<Skip /></button>}
          {view.look === 2 && view.phase !== 'lost' && <button type="button" className="house-skip" data-skip onClick={onSkip}>{copy.skip}<Skip /></button>}
          {view.phase === 'calm' && !view.demo && !view.needs && !view.down && !view.carrying && !view.look && !me?.start && (
            <button type="button" className="house-start" data-start data-focus={focus === 'start' || pressed.length > 0 || undefined} onClick={onStart}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
              <span>{copy.start}</span>
            </button>
          )}
          {said}
        </div>
        {!view.down && !view.look && <Buttons view={view} focus={focus} text={text} desktop={desktop} onDo={onDo} onUse={onUse} onShoot={onShoot} onPull={onPull} onDrop={onDrop} onPanel={onPanel} onRoom={together ? onRoom : undefined} onTransform={onTransform} transforming={transforming} />}
      </>}
      {together && leaving && hud && !panel && (
        <Sheet open onClose={() => setLeaving(false)} className="house-sheet" title={text.houseRoom.leaveAsk} closeLabel={copy.close}
          footer={<>
            <button type="button" className="primary" data-stay onClick={() => setLeaving(false)}>{text.houseRoom.stay}</button>
            <button type="button" className="mode-secondary" data-leave onClick={() => { setLeaving(false); onLeaveRoom?.() }}>{text.houseRoom.leave}</button>
          </>}>
          <p className="house-why">{text.houseRoom.leaveWhy}</p>
        </Sheet>
      )}
      {panel === 'friends' && <Friends view={view} text={text} locale={locale} mine={mine} onClose={close} onPick={(id) => { onPick(id); close() }} onGo={onGo} onMore={() => onPanel('light')} />}
      {panel === 'levels' && (
        <LevelMap text={text} door={door} now={view.level} walk={won?.walk ?? null} onLevel={(level) => { onLevel(level); close() }} onClose={close} onTogether={onRoom} />
      )}
      {panel === 'light' && <More view={view} text={text} locale={locale} mine={mine} onClose={close} onGo={onGo} />}
      {panel === 'help' && <GuardHelp text={text} onClose={close} onTour={view.phase === 'calm' ? () => { close(); onTour() } : undefined} onDemo={view.phase === 'calm' && !view.together ? onDemo : undefined} />}
      {panel === 'won' && won && (
        <Sheet open onClose={close} className="house-sheet house-won" title={text.door.level(view.level)} closeLabel={copy.close}
          footer={<>
            <button type="button" className="primary" data-go onClick={won.first ? onPark : goOn}>{won.first ? text.door.park : text.door.next}</button>
            {won.first && <button type="button" className="mode-secondary" onClick={goOn}>{text.door.next}</button>}
          </>}>
          <div role="img" aria-label={text.door.stars(won.stars)}><Stars count={won.stars} /></div>
          <p role="img" aria-label={text.city.xuBalance(won.xu)}><CoinIcon /><b aria-hidden="true">{won.xu}</b></p>
        </Sheet>
      )}
    </>
  )
}

/** The one button that glows, where it always stands, so that it is found again later: the friends, and Start. Whom to take and where to put them is up to the player. */
type Focus = 'friends' | 'act' | 'start' | null
const fights = (id: FighterId) => id !== 'sen' && id !== 'animal:trau'
function focusOf(view: GuardView, learning: boolean): Focus {
  if (view.look || view.down) return null
  // The lesson lights its one button itself.
  if (view.demo) return null
  if (view.needs) return view.carrying ? null : 'friends'
  if (!learning) return null
  if (view.phase === 'wave') return view.rush === 0 && view.act === 'swing' ? 'act' : null
  return view.phase === 'calm' && !view.carrying ? 'start' : null
}

/** Who can be put down now; the whole book is a button away. */
function Friends({ view, text, locale, mine, onClose, onPick, onGo, onMore }: { view: GuardView; text: Copy; locale: Locale; mine: FriendsSave; onClose: () => void; onMore: () => void } & Pick<GuardHudProps, 'onPick' | 'onGo'>) {
  const [book, setBook] = useState<boolean | FriendId>(false)
  if (book) return <FriendBook start={book === true ? undefined : book} save={mine} locale={locale} text={text} onClose={() => setBook(false)} onGo={onGo} />
  return (
    <Sheet open onClose={onClose} className="house-sheet" title={text.house.friends} closeLabel={text.house.close} badge={<span className="house-light"><Light />{view.light}</span>}
      footer={mine.open && !view.demo && <button type="button" data-book onClick={() => setBook(true)}><Art kind="book" />{text.friends.title}</button>}>
      {!view.demo && view.mates.some(({ id }) => prices[id] > view.light) && <button type="button" data-book data-more onClick={onMore}><Light />{text.house.more.title}</button>}
      <Tray view={view} text={text} locale={locale} onPick={onPick} onMissing={setBook} />
    </Sheet>
  )
}

/** How to get more light; the lotus is a page of the book away for whoever has not met it. */
function More({ view, text, locale, mine, onClose, onGo }: { view: GuardView; text: Copy; locale: Locale; mine: FriendsSave; onClose: () => void } & Pick<GuardHudProps, 'onGo'>) {
  const [find, setFind] = useState(false)
  if (find) return <FriendBook start="plant:sen" save={mine} locale={locale} text={text} onClose={() => setFind(false)} onGo={onGo} />
  return <LightHelp text={text} drop={dropOf(levels[view.level - 1] ?? levels[0])} onClose={onClose} onFind={mine.open && !view.mates.some(({ id }) => id === 'sen') ? () => setFind(true) : undefined} />
}

function Standing({ view, text, together, onHelp, onRoom, onMore }: { view: GuardView; text: Copy; together: boolean; onHelp: () => void; onRoom?: () => void; onMore: () => void }) {
  return (
    <>
    {/* Outside the row: its drop shadow would hold a fixed frame inside itself. */}
    {(view.struck || view.hit >= 0) && <div className="house-struck" data-through={view.struck || undefined} aria-hidden="true" />}
    <div className="house-top">
      {!view.demo && <div className="house-waves" role="img" aria-label={text.house.round(fallen(view))}>
        <i><s style={{ width: `${fallen(view)}%` }} /><b style={{ left: `${fallen(view)}%` }}><ZombieMark /></b></i>
      </div>}
    </div>
    {!view.demo && !view.down && <button type="button" className="house-ask" data-help aria-haspopup="dialog" aria-label={text.house.help.title} onClick={onHelp}>?</button>}
    {/* Beside it and always there: into a room, or out of the one that is being played in. */}
    {!view.demo && !view.down && onRoom && <button type="button" className="house-ask house-meet" data-room={together ? 'leave' : 'join'} aria-haspopup="dialog" aria-label={together ? text.houseRoom.leave : text.houseRoom.title} onClick={onRoom}>{together ? <Leave /> : <People />}</button>}
    {view.down
      ? <div className="house-light house-purse" role="img" aria-label={text.door.light(view.light)}><Light />{view.light}</div>
      : <button type="button" className="house-light house-purse" data-more aria-haspopup="dialog" aria-label={text.door.light(view.light)} title={text.house.more.title} onClick={onMore}>
        <Light />{view.light}<svg className="house-plus" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M12 6.5v11M6.5 12h11" /></svg>
      </button>}
    </>
  )
}

/** How much of the round has fallen, in percent. */
function fallen({ level, phase, left, crowd }: GuardView): number {
  if (phase !== 'wave') return phase === 'won' ? 100 : 0
  const size = crowd ?? levels.find(({ id }) => id === level)?.crowd.size ?? left
  return size ? Math.round(Math.max(0, Math.min(1, 1 - left / size)) * 100) : 0
}

const Skip = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l9-7zM13 5v14l9-7z" /></svg>

const ZombieMark = () => (
  <svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="11" /><path d="M-6-4l4 4M-2-4l-4 4M2-4l4 4M6-4L2 0M-5 6q5-4 10 0" /></svg>
)

function Buttons({ view, focus, text, desktop, onDo, onUse, onShoot, onPull, onDrop, onPanel, onRoom, onTransform, transforming }: { view: GuardView; focus: Focus; text: Copy; desktop: boolean } & Pick<GuardHudProps, 'onDo' | 'onUse' | 'onShoot' | 'onPull' | 'onDrop' | 'onPanel' | 'onRoom' | 'onTransform' | 'transforming'>) {
  const copy = text.house, stuck = view.act === 'put' && !view.room, kind = view.act === 'swing' ? view.blow : view.act, shoots = view.blow === 'shots'
  // Space does what E does, and Q is the small button for what one stands beside, C the one of a second skill; E itself is looked after by the app, like every action button.
  useEffect(() => {
    if (!desktop) return
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.code !== 'KeyQ' && event.code !== 'KeyC' || event.repeat || event.defaultPrevented || event.target instanceof HTMLButtonElement || document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (event.code === 'KeyQ') document.getElementById('house-here')?.click()
      else if (event.code === 'KeyC') document.getElementById('house-side')?.click()
      else houseButton()?.click()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [desktop])
  return (
    <>
    {/* Not for fighting, so not among these: at the top beside the room and the question mark, in one place for both. */}
    {onRoom && !view.carrying && <button type="button" className="house-ask house-level-key" data-open="room" aria-haspopup="dialog" aria-label={text.houseRoom.title} onClick={() => onRoom()}><People /></button>}
    {view.phase === 'calm' && !onRoom && !view.demo && !view.carrying && <button type="button" className="house-ask house-level-key" data-open="levels" aria-haspopup="dialog" aria-label={copy.levels} onClick={() => onPanel('levels')}><Art kind="table" /></button>}
    <div className="house-acts" role="group" aria-label={copy.actions}>
      {view.carrying
        ? <button type="button" data-arc="top" data-drop aria-label={copy.drop} onClick={onDrop}><Art kind="close" /></button>
        : <button type="button" data-arc="top" data-open="friends" data-focus={focus === 'friends' || undefined} aria-haspopup="dialog" aria-label={focus === 'friends' ? copy.place : copy.friends} onClick={() => onPanel('friends')}><Art kind="friends" />{desktop && (view.demo === 1 || view.demo === 4) && <kbd aria-hidden="true">{text.gta.interactKey}</kbd>}{focus === 'friends' && !view.demo && <span className="house-tip" aria-hidden="true">{copy.place}</span>}</button>}
      {/* Between what one does with a guardian at hand and where they come from: it comes and goes, and no other button may move for it. */}
      {view.pullable && <button type="button" data-arc="slant" data-pull aria-label={copy.pull} title={copy.pull} onClick={onPull}><Art kind="pull" /></button>}
      {/* Only for whoever wears Goku, farthest from the thumb, for it is pressed once in a level; his beam is the big button. */}
      {onTransform && !view.demo && <button type="button" data-arc="over" data-transform aria-label={text.goku.transform} title={text.goku.transform} disabled={transforming} onClick={onTransform}><Art kind="transform" /></button>}
      {/* The same place for whoever wears Harry: one bullet at any time, while the three golden ones of the big button come back (owner, 2027-01-02). */}
      {view.side && !view.carrying && <button type="button" id="house-side" data-arc="over" data-side={view.side} aria-label={copy.sides[view.side]} title={copy.sides[view.side]}
        onPointerDown={(event) => { if (!event.button) onShoot() }}
        onClick={(event) => { if (!event.detail) onShoot() }}>
        <Art kind={view.side} />{desktop && <kbd aria-hidden="true">{text.gta.sideKey}</kbd>}
      </button>}
      {/* What one stands beside never takes the place of the blow: pressed in a fight, that dug up a guardian (owner, 2027-01-02). Left of it, for
          whoever one wears. */}
      {view.here && <button type="button" id="house-here" data-arc="side" data-here={view.here} aria-label={copy.acts[view.here]} title={copy.acts[view.here]}
        onPointerDown={(event) => { if (!event.button) onUse() }}
        onClick={(event) => { if (!event.detail) onUse() }}>
        <Art kind={view.here} />{desktop && <kbd aria-hidden="true">{text.gta.hereKey}</kbd>}
      </button>}
      {/* A second finger never makes a click while the first one walks, so this answers as the finger lands. Only a key makes a click without
          a finger (`detail` 0); what the finger did is never remembered, for the dark may close over the button before it is lifted. */}
      <button type="button" id="house-act" data-main data-act={view.act} data-blow={view.act === 'swing' ? view.blow : undefined} data-focus={focus === 'act' || undefined} aria-label={view.act === 'swing' ? copy.blows[view.blow] : copy.acts[view.act]} aria-disabled={stuck || view.act === 'swing' && view.resting || undefined}
        onPointerDown={(event) => { if (!event.button) onDo() }}
        onClick={(event) => { if (!event.detail) onDo() }}>
        {/* The three bullets charge along the edge, and the button is pale until they are back. */}
        {shoots && <svg className="house-charge" key={`${view.resting} ${view.charging}`} data-full={!view.resting || undefined} viewBox="0 0 48 48" aria-hidden="true" style={{ '--again': `${gun.again}s` } as CSSProperties}><circle cx="24" cy="24" r="22.300" pathLength="1" /></svg>}
        <Art kind={kind} />{desktop && <kbd aria-hidden="true">{text.gta.interactKey}</kbd>}
      </button>
{/* What one sees of it hangs over the head (guardArt.hot.ts). */}
      <span className="visually-hidden" role="img" aria-label={copy.power(view.power)} />
    </div>
    </>
  )
}

const Reach = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></svg>
const Clock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l4 2" /></svg>

/** Those who suit the map first, the ones still to be befriended as black shapes, then those from later maps, then everybody else one has. */
function Tray({ view, text, locale, onPick, onMissing }: { view: GuardView; text: Copy; locale: Locale; onPick: (id: FighterId) => void; onMissing: (id: FriendId) => void }) {
  const names = locale === 'vi' ? friendCopyVi : friendCopyEn
  const copy = text.house, level = levels.find((l) => l.id === view.level) ?? levels[0], number = (n: number) => n.toLocaleString(locale)
  const best = view.mates.filter(({ id }) => atHome(id, level)), ahead = ({ id, lent }: GuardView['mates'][number]) => lent ? 0 : mapsAhead(id, level)
  const further = view.mates.filter((mate) => ahead(mate) > 0), others = view.mates.filter((mate) => !atHome(mate.id, level) && !ahead(mate))
  const missing = mapFriends[level.map - 1].filter((id) => atHome(fighterOf(id), level) && !best.some((mate) => friendOf(mate.id) === id))
  // In the lesson one card glows; in the game nobody is told whom to take.
  const pointed = view.demo === 1 || view.demo === 4 ? view.mates.find(({ id }) => fights(id) && prices[id] <= view.light)?.id : undefined
  // In the lesson the rest lies in the dark and cannot be pressed.
  const dark = !!pointed
  const card = (mate: GuardView['mates'][number]) => {
    const { id, hearts, lent } = mate, { name, effect } = names[friendOf(id)], quicker = ahead(mate) ? aheadBy(id, level) : 0
    return (
      <button key={id} type="button" data-pick={id} data-focus={id === pointed || undefined} disabled={view.light < prices[id] || dark && id !== pointed} aria-label={text.door.seed(name, prices[id])} onClick={() => onPick(id)}>
        <img src={friendPictures[friendOf(id)]} alt="" draggable={false} />
        {!lent && <Hearts count={hearts} />}
        <b>{name}</b>
        {atHome(id, level) && <em data-home>{copy.suits}</em>}
        {quicker > 0 && <em data-ahead>{copy.stronger(quicker)}</em>}
        <small>{effect}</small>
        <span className="house-stats">
          {id !== 'sen' && id !== 'animal:trau' && <span role="img" aria-label={copy.reach(number(reachOf(id, hearts)))}><Reach />{copy.metres(number(reachOf(id, hearts)))}</span>}
          {id !== 'animal:trau' && id !== 'animal:cay' && <span role="img" aria-label={copy.rest(number(Math.round(restOf(id, level, lent) * 100) / 100))}><Clock />{copy.seconds(number(Math.round(restOf(id, level, lent) * 100) / 100))}</span>}
        </span>
        <span className="house-light"><Light />{prices[id]}</span>
      </button>
    )
  }
  return (
    <>
      <section data-best>
        <h3>{copy.best}</h3>
        <div className="house-tray">
          {best.map(card)}
          {!dark && missing.map((id) => {
            const { home } = friends.find((friend) => friend.id === id)!
            return (
              <button key={id} type="button" data-missing={id} aria-label={`${text.friends.unknown}, ${text.friends.homes[home]}`} onClick={() => onMissing(id)}>
                <img src={friendPictures[id]} alt="" draggable={false} />
                <b>? ? ?</b>
                <small>{text.friends.homes[home]}</small>
              </button>
            )
          })}
        </div>
      </section>
      {further.length > 0 && !dark && (
        <section data-further>
          <h3>{copy.further}</h3>
          <p>{copy.furtherNote(Math.round(later * 100))}</p>
          <div className="house-tray">{further.map(card)}</div>
        </section>
      )}
      {others.length > 0 && !dark && (
        <section data-others>
          <h3>{copy.others}</h3>
          <p>{copy.othersNote}{level.map === 9 && ` ${copy.othersStorm}`}</p>
          <div className="house-tray">{others.map(card)}</div>
        </section>
      )}
    </>
  )
}
