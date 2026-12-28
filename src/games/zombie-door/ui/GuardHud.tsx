// The screen over the walk in the other world: how the fight stands, one button for whatever
// can be done where one stands, the tray of friends, the levels and the stars of a held one.
import { useEffect, useRef, useSyncExternalStore, useState } from 'react'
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
import { atHome, fullPower, lampCount, reachOf, restOf } from '../gameplay/guard'
import { levels, prices } from '../gameplay/levels'
import type { DoorSave } from '../save/doorSave'
import { friendPictures } from '../../../friendPictures'
import { Art, Hearts, Light, Stars } from './houseArt'
import { DemoEnd, GuardHelp, LightHelp } from './GuardHelp'
import { LevelMap } from './LevelMap'
import './guardHud.css'

export type HousePanel = 'friends' | 'levels' | 'won' | 'help' | 'light' | 'demo' | null
export type HouseWon = { stars: 0 | 1 | 2 | 3; xu: number; first: boolean; /** The level, when the map shows the way on from it. */ walk: number | null }
export type GuardHudProps = {
  text: Copy
  locale: Locale
  desktop: boolean
  store: HouseStore
  /** False while a trip or somebody else's sheet owns the screen. */
  hud: boolean
  panel: HousePanel
  door: DoorSave
  won: HouseWon | null
  onDo: () => void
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
}

export default function GuardHud({ text, locale, desktop, store, hud, panel, door, won, onDo, onStart, onSkip, onTour, onDemo, onNext, onReal, onPick, onDrop, onPull, onPanel, mine, onGo, onLevel, onPark }: GuardHudProps) {
  const view = useSyncExternalStore(store.subscribe, store.get)
  if (!view) return null
  const copy = text.house, learning = !door.stars.length || view.demo > 0, focus = focusOf(view, learning), map = (levels.find(({ id }) => id === view.level) ?? levels[0]).map
  const close = () => onPanel(null), goOn = () => onPanel(won?.walk ? 'levels' : null)
  return (
    <>
      {hud && !panel && <>
        {!view.look && <Standing view={view} text={text} onHelp={() => onPanel('help')} onSkip={onReal} onMore={() => onPanel('light')} />}
        {view.look === 1 && <button type="button" className="house-skip" data-skip onClick={onSkip}>{copy.skip}<Skip /></button>}
        {view.demo > 0 && !view.look && <Lesson view={view} text={text} onNext={onNext} />}
        {view.rest > 0 && <b key={view.rest} className="house-count" role="timer">{view.rest}</b>}
        {view.phase === 'wave' && !view.demo && <div key={`wave ${view.wave}`} className="house-alarm" role="status"><ZombieMark />{copy.alarm}</div>}
        {view.storm && <div className="house-alarm house-storm" role="status">{copy.storm}</div>}
        {view.look === 1 && view.beat > 0 && <p key={view.beat} className="house-say" role="status"><small>{text.door.maps[map - 1]}</small>{copy.tour[view.beat - 1]}</p>}
        {learning && !view.demo && !view.look && !view.down && view.phase === 'wave' && (view.hit >= 0 || view.wave === 0) && <p className="house-say" data-low role="status">{view.hit >= 0 ? copy.rescue : copy.fight}</p>}
        {view.needs && view.carrying && !view.look && !view.demo && <p className="house-say" role="status">{copy.here}</p>}
        {view.phase === 'calm' && !view.demo && !view.needs && !view.rest && !view.down && !view.carrying && !view.look && (
          <button type="button" className="house-start" data-start data-focus={focus === 'start' || undefined} onClick={onStart}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
            <span>{copy.start}</span>
            {focus === 'start' && <small>{copy.ready}</small>}
          </button>
        )}
        {!view.down && !view.look && <Buttons view={view} focus={focus} text={text} desktop={desktop} onDo={onDo} onPull={onPull} onDrop={onDrop} onPanel={onPanel} />}
      </>}
      {panel === 'friends' && <Friends view={view} learning={learning} text={text} locale={locale} mine={mine} onClose={close} onPick={(id) => { onPick(id); close() }} onGo={onGo} onMore={() => onPanel('light')} />}
      {panel === 'levels' && (
        <LevelMap text={text} door={door} now={view.level} walk={won?.walk ?? null} onLevel={(level) => { onLevel(level); close() }} onClose={close} />
      )}
      {panel === 'light' && <More view={view} text={text} locale={locale} mine={mine} onClose={close} onGo={onGo} />}
      {panel === 'help' && <GuardHelp text={text} onClose={close} onTour={view.phase === 'calm' && !view.rest ? () => { close(); onTour() } : undefined} onDemo={view.phase === 'calm' && !view.rest ? onDemo : undefined} />}
      {panel === 'demo' && <DemoEnd text={text} onReal={onReal} onAgain={onDemo} />}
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

/** The one button that glows, where it always stands, so that it is found again later: whom to take, where to put them, and Start. */
type Focus = 'friends' | 'act' | 'start' | null
const fights = (id: FighterId) => id !== 'sen' && id !== 'animal:trau'
function focusOf(view: GuardView, learning: boolean): Focus {
  if (view.look || view.down) return null
  if (view.demo === 6) return view.act === 'swing' ? 'act' : null
  if (view.demo > 4 || view.demo === 3) return null
  if (view.needs || view.demo === 4) return !view.carrying ? 'friends' : view.act === 'put' && view.room && view.spot ? 'act' : null
  if (!learning) return null
  if (view.phase === 'wave') return view.wave === 0 && view.act === 'swing' ? 'act' : null
  return view.phase === 'calm' && !view.rest && !view.carrying ? 'start' : null
}

/** Who can be put down now; the whole book is a button away. */
function Friends({ view, learning, text, locale, mine, onClose, onPick, onGo, onMore }: { view: GuardView; learning: boolean; text: Copy; locale: Locale; mine: FriendsSave; onClose: () => void; onMore: () => void } & Pick<GuardHudProps, 'onPick' | 'onGo'>) {
  const [book, setBook] = useState<boolean | FriendId>(false)
  if (book) return <FriendBook start={book === true ? undefined : book} save={mine} locale={locale} text={text} onClose={() => setBook(false)} onGo={onGo} />
  return (
    <Sheet open onClose={onClose} className="house-sheet" title={text.house.friends} closeLabel={text.house.close} badge={<span className="house-light"><Light />{view.light}</span>}
      footer={mine.open && <button type="button" data-book onClick={() => setBook(true)}><Art kind="book" />{text.friends.title}</button>}>
      {view.mates.some(({ id }) => prices[id] > view.light) && <button type="button" data-book data-more onClick={onMore}><Light />{text.house.more.title}</button>}
      <Tray view={view} learning={learning} text={text} locale={locale} onPick={onPick} onMissing={setBook} />
    </Sheet>
  )
}

/** How to get more light; the lotus is a page of the book away for whoever has not met it. */
function More({ view, text, locale, mine, onClose, onGo }: { view: GuardView; text: Copy; locale: Locale; mine: FriendsSave; onClose: () => void } & Pick<GuardHudProps, 'onGo'>) {
  const [find, setFind] = useState(false)
  if (find) return <FriendBook start="plant:sen" save={mine} locale={locale} text={text} onClose={() => setFind(false)} onGo={onGo} />
  return <LightHelp text={text} onClose={onClose} onFind={mine.open && !view.mates.some(({ id }) => id === 'sen') ? () => setFind(true) : undefined} />
}

function Standing({ view, text, onHelp, onSkip, onMore }: { view: GuardView; text: Copy; onHelp: () => void; onSkip: () => void; onMore: () => void }) {
  // Too little left for anybody who fights: word of where more comes from.
  const short = !view.down && !view.carrying && !view.mates.some(({ id }) => fights(id) && prices[id] <= view.light)
  return (
    <>
    {/* Outside the row: its drop shadow would hold a fixed frame inside itself. */}
    {(view.struck || view.hit >= 0) && <div className="house-struck" data-through={view.struck || undefined} aria-hidden="true" />}
    <div className="house-top">
      <div className="house-lamps" role="img" aria-label={text.door.lamps(view.lamps)} data-struck={view.struck || undefined}>
        {Array.from({ length: lampCount }, (_, i) => <svg key={i} viewBox="0 0 24 28" data-on={i < view.lamps || undefined}><path d="M3 27V12a9 9 0 0 1 18 0v15Z" /></svg>)}
      </div>
      {!view.demo && <div className="house-waves" role="img" aria-label={text.house.wave(Math.min(view.wave + 1, view.waves), view.waves)}>
        {view.left > 0 && <b className="house-left" aria-label={text.house.left(view.left)}><ZombieMark />{view.left}</b>}
        {Array.from({ length: view.waves }, (_, i) => <i key={i} data-on={i < view.wave ? 'done' : i === view.wave && view.phase === 'wave' ? 'now' : undefined} />)}
      </div>}
      {view.demo > 0 ? <button type="button" className="house-skip" data-skip onClick={onSkip}>{text.house.demo.skip}<Skip /></button>
      : !view.down && <button type="button" className="house-ask" data-help aria-haspopup="dialog" aria-label={text.house.help.title} onClick={onHelp}>?</button>}
    </div>
    {view.down
      ? <div className="house-light house-purse" role="img" aria-label={text.door.light(view.light)}><Light />{view.light}</div>
      : <button type="button" className="house-light house-purse" data-more data-focus={short || undefined} aria-haspopup="dialog" aria-label={text.door.light(view.light)} title={text.house.more.title} onClick={onMore}>
        <Light />{view.light}<svg className="house-plus" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M12 6.5v11M6.5 12h11" /></svg>
      </button>}
    {short && <p className="house-short" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7" /></svg>{text.house.more.short}</p>}
    </>
  )
}

const Skip = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l9-7zM13 5v14l9-7z" /></svg>

/** What to do in this step of the lesson, how far it goes, and a button only where there is something to read. */
function Lesson({ view, text, onNext }: { view: GuardView; text: Copy; onNext: () => void }) {
  const copy = text.house.demo
  return (
    <div key={view.demo} className="house-say house-lesson" role="status">
      <small>{copy.name} {view.demo}/{copy.steps.length}</small>
      {copy.steps[view.demo - 1]}
      {view.demo === 5 && <button type="button" className="house-start" data-next data-focus onClick={onNext}>{copy.next}</button>}
    </div>
  )
}

const ZombieMark = () => (
  <svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="11" /><path d="M-6-4l4 4M-2-4l-4 4M2-4l4 4M6-4L2 0M-5 6q5-4 10 0" /></svg>
)

function Buttons({ view, focus, text, desktop, onDo, onPull, onDrop, onPanel }: { view: GuardView; focus: Focus; text: Copy; desktop: boolean } & Pick<GuardHudProps, 'onDo' | 'onPull' | 'onDrop' | 'onPanel'>) {
  const copy = text.house, pressed = useRef(false), stuck = view.act === 'put' && !view.room
  // Space does what E does; E itself is looked after by the app, like every action button.
  const act = useRef(onDo)
  act.current = onDo
  useEffect(() => {
    if (!desktop) return
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.defaultPrevented || event.target instanceof HTMLButtonElement || document.querySelector('dialog[open]')) return
      event.preventDefault()
      act.current()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [desktop])
  return (
    <div className="house-acts" role="group" aria-label={copy.actions}>
      {view.phase === 'calm' && !view.demo && !view.rest && !view.carrying && <button type="button" data-open="levels" aria-haspopup="dialog" aria-label={copy.levels} onClick={() => onPanel('levels')}><Art kind="table" /></button>}
      {view.carrying
        ? <button type="button" data-drop aria-label={copy.drop} onClick={onDrop}><Art kind="close" /></button>
        : <button type="button" data-open="friends" data-focus={focus === 'friends' || undefined} aria-haspopup="dialog" aria-label={focus === 'friends' ? copy.place : copy.friends} onClick={() => onPanel('friends')}><Art kind="friends" />{(focus === 'friends' || view.demo === 5) && <span className="house-tip" aria-hidden="true">{copy.place}</span>}</button>}
      {view.pullable && <button type="button" data-pull aria-label={copy.pull} title={copy.pull} onClick={onPull}><Art kind="pull" />{view.demo === 5 && <span className="house-tip" aria-hidden="true">{copy.help.does[2]}</span>}</button>}
      {/* A second finger never makes a click while the first one walks, so this answers as the finger lands. */}
      <button type="button" id="house-act" data-main data-act={view.act} data-focus={focus === 'act' || undefined} aria-label={copy.acts[view.act]} aria-disabled={stuck || undefined}
        onPointerDown={(event) => { if (event.button) return; pressed.current = true; onDo() }}
        onClick={() => { if (!pressed.current) onDo(); pressed.current = false }}>
        <Art kind={view.act} />{focus === 'act' && view.act === 'put' && <span className="house-tip" aria-hidden="true">{copy.putHere}</span>}{view.demo === 5 && <span className="house-tip" aria-hidden="true">{copy.help.does[0]}</span>}{desktop && <kbd aria-hidden="true">{text.gta.interactKey}</kbd>}
      </button>
      <div className="house-power" role="img" aria-label={copy.power(view.power)}>{Array.from({ length: fullPower }, (_, i) => <i key={i} data-on={i < view.power || undefined} />)}</div>
    </div>
  )
}

const Reach = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></svg>
const Clock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l4 2" /></svg>

/** Those who suit the map first, the ones still to be befriended as black shapes, then everybody else one has. */
function Tray({ view, learning, text, locale, onPick, onMissing }: { view: GuardView; learning: boolean; text: Copy; locale: Locale; onPick: (id: FighterId) => void; onMissing: (id: FriendId) => void }) {
  const names = locale === 'vi' ? friendCopyVi : friendCopyEn
  const copy = text.house, level = levels.find((l) => l.id === view.level) ?? levels[0], number = (n: number) => n.toLocaleString(locale)
  const best = view.mates.filter(({ id }) => atHome(id, level)), others = view.mates.filter(({ id }) => !atHome(id, level))
  const missing = mapFriends[level.map - 1].filter((id) => atHome(fighterOf(id), level) && !best.some((mate) => friendOf(mate.id) === id))
  // The first time one card glows, so that nobody stands before the tray not knowing whom to take.
  const pointed = learning && (view.needs || view.demo === 4) ? view.mates.find(({ id }) => fights(id) && prices[id] <= view.light)?.id : undefined
  const card = ({ id, hearts, lent }: GuardView['mates'][number]) => {
    const { name, effect } = names[friendOf(id)]
    return (
      <button key={id} type="button" data-pick={id} data-focus={id === pointed || undefined} disabled={view.light < prices[id]} aria-label={text.door.seed(name, prices[id])} onClick={() => onPick(id)}>
        <img src={friendPictures[friendOf(id)]} alt="" draggable={false} />
        {!lent && <Hearts count={hearts} />}
        <b>{name}</b>
        {atHome(id, level) && <em data-home>{copy.suits}</em>}
        <small>{effect}</small>
        <span className="house-stats">
          {id !== 'sen' && id !== 'animal:trau' && <span role="img" aria-label={copy.reach(number(reachOf(id, hearts)))}><Reach />{copy.metres(number(reachOf(id, hearts)))}</span>}
          {id !== 'animal:trau' && id !== 'animal:cay' && <span role="img" aria-label={copy.rest(number(restOf(id, level)))}><Clock />{copy.seconds(number(restOf(id, level)))}</span>}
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
          {missing.map((id) => {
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
      {others.length > 0 && (
        <section data-others>
          <h3>{copy.others}</h3>
          <p>{copy.othersNote}{level.map === 9 && ` ${copy.othersStorm}`}</p>
          <div className="house-tray">{others.map(card)}</div>
        </section>
      )}
    </>
  )
}
