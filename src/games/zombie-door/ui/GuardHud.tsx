// The screen over the walk in the other world: how the fight stands, one button for whatever
// can be done where one stands, the tray of friends, the levels and the stars of a held one.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { friendCopyEn } from '../../../friendCopy.en'
import { friendCopyVi } from '../../../friendCopy.vi'
import { plantFriend, type ParkPlantId } from '../../../friends'
import type { Copy, Locale } from '../../../i18n'
import { CoinIcon } from '../../../icons'
import { Sheet } from '../../../Sheet'
import type { GuardView } from '../app/houseGuard'
import type { HouseStore } from '../app/houseStore'
import { fullPower, lampCount } from '../gameplay/guard'
import { prices } from '../gameplay/levels'
import type { DoorSave } from '../save/doorSave'
import { plantPictures } from './doorPictures'
import { Art, Hearts, Light, Stars } from './houseArt'
import { LevelTable } from './LevelTable'
import './guardHud.css'

export type HousePanel = 'friends' | 'levels' | 'won' | null
export type HouseWon = { stars: 0 | 1 | 2 | 3; xu: number; first: boolean }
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
  onPick: (id: ParkPlantId) => void
  onDrop: () => void
  onPanel: (panel: HousePanel) => void
  onLevel: (level: number) => void
  onPark: () => void
}

export default function GuardHud({ text, locale, desktop, store, hud, panel, door, won, onDo, onPick, onDrop, onPanel, onLevel, onPark }: GuardHudProps) {
  const view = useSyncExternalStore(store.subscribe, store.get)
  if (!view) return null
  const copy = text.house, close = () => onPanel(null)
  return (
    <>
      {hud && !panel && <>
        <Standing view={view} text={text} />
        {!view.down && <Buttons view={view} text={text} desktop={desktop} onDo={onDo} onDrop={onDrop} onPanel={onPanel} />}
      </>}
      {panel === 'friends' && (
        <Sheet open onClose={close} className="house-sheet" title={text.house.friends} closeLabel={copy.close} badge={<span className="house-light"><Light />{view.light}</span>}>
          <Tray view={view} text={text} locale={locale} onPick={(id) => { onPick(id); close() }} />
        </Sheet>
      )}
      {panel === 'levels' && (
        <Sheet open onClose={close} className="house-sheet" title={copy.levels} closeLabel={copy.close}>
          <LevelTable text={text} door={door} now={view.level} onLevel={(level) => { onLevel(level); close() }} />
        </Sheet>
      )}
      {panel === 'won' && won && (
        <Sheet open onClose={close} className="house-sheet house-won" title={text.door.level(view.level)} closeLabel={copy.close}
          footer={<>
            <button type="button" className="primary" data-go onClick={won.first ? onPark : close}>{won.first ? text.door.park : text.door.next}</button>
            {won.first && <button type="button" className="mode-secondary" onClick={close}>{text.door.next}</button>}
          </>}>
          <div role="img" aria-label={text.door.stars(won.stars)}><Stars count={won.stars} /></div>
          <p role="img" aria-label={text.city.xuBalance(won.xu)}><CoinIcon /><b aria-hidden="true">{won.xu}</b></p>
        </Sheet>
      )}
    </>
  )
}

function Standing({ view, text }: { view: GuardView; text: Copy }) {
  return (
    <div className="house-top">
      <div className="house-lamps" role="img" aria-label={text.door.lamps(view.lamps)}>
        {Array.from({ length: lampCount }, (_, i) => <svg key={i} viewBox="0 0 24 28" data-on={i < view.lamps || undefined}><path d="M3 27V12a9 9 0 0 1 18 0v15Z" /></svg>)}
      </div>
      <div className="house-waves" role="img" aria-label={text.house.wave(Math.min(view.wave + 1, view.waves), view.waves)}>
        {Array.from({ length: view.waves }, (_, i) => <i key={i} data-on={i < view.wave ? 'done' : i === view.wave && view.phase === 'wave' ? 'now' : undefined} />)}
      </div>
      <div className="house-light" role="img" aria-label={text.door.light(view.light)}><Light />{view.light}</div>
    </div>
  )
}

function Buttons({ view, text, desktop, onDo, onDrop, onPanel }: { view: GuardView; text: Copy; desktop: boolean } & Pick<GuardHudProps, 'onDo' | 'onDrop' | 'onPanel'>) {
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
      {view.phase === 'calm' && !view.carrying && <button type="button" data-open="levels" aria-haspopup="dialog" aria-label={copy.levels} onClick={() => onPanel('levels')}><Art kind="table" /></button>}
      {view.carrying
        ? <button type="button" data-drop aria-label={copy.drop} onClick={onDrop}><Art kind="close" /></button>
        : <button type="button" data-open="friends" aria-haspopup="dialog" aria-label={text.house.friends} onClick={() => onPanel('friends')}><Art kind="friends" /></button>}
      {/* A second finger never makes a click while the first one walks, so this answers as the finger lands. */}
      <button type="button" id="house-act" data-main data-act={view.act} aria-label={copy.acts[view.act]} aria-disabled={stuck || undefined}
        onPointerDown={(event) => { if (event.button) return; pressed.current = true; onDo() }}
        onClick={() => { if (!pressed.current) onDo(); pressed.current = false }}>
        <Art kind={view.act} />{desktop && <kbd aria-hidden="true">{text.gta.interactKey}</kbd>}
      </button>
      <div className="house-power" role="img" aria-label={copy.power(view.power)}>{Array.from({ length: fullPower }, (_, i) => <i key={i} data-on={i < view.power || undefined} />)}</div>
    </div>
  )
}

function Tray({ view, text, locale, onPick }: { view: GuardView; text: Copy; locale: Locale; onPick: (id: ParkPlantId) => void }) {
  const names = locale === 'vi' ? friendCopyVi : friendCopyEn
  return (
    <div className="house-tray">
      {view.mates.map(({ id, hearts, lent }) => {
        const { name, effect } = names[plantFriend(id)]
        return (
          <button key={id} type="button" data-pick={id} disabled={view.placed.includes(id) || view.light < prices[id]} aria-label={text.door.seed(name, prices[id])} onClick={() => onPick(id)}>
            <img src={plantPictures[id]} alt="" draggable={false} />
            {!lent && <Hearts count={hearts} />}
            <b>{name}</b><small>{effect}</small>
            <span className="house-light"><Light />{prices[id]}</span>
          </button>
        )
      })}
    </div>
  )
}
