// The safari's screen layer: the ticket desk, and picture buttons for whatever can
// be done right now. The safari itself runs in the scene; this only looks at it a
// few times a second.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { canAfford, localDay, type Wallet } from './cityGame'
import type { GameController } from './court'
import type { Copy } from './i18n'
import { CoinIcon } from './icons'
import { cars, emptyBag, goodIds, goods, hasTicket, orderCost, passStorageKey, readPass, rideBars, rideIds, takeOrder, type Bag, type GoodId, type Order, type Pass, type RideId } from './safariKinds'
import { safariBoomX, safariLand, setSafariOpen } from './safariLand'
import { giveRide, honk, nearCar, pet, petTarget, setDecoy, shock, stepIn, stepOut, throwFood, wear, type Safari } from './safariSim'
import { Sheet } from './Sheet'

const shopPictures: Record<RideId | GoodId, string> = {
  foot: new URL('./assets/safari/shop/foot.webp', import.meta.url).href,
  jeep: new URL('./assets/safari/shop/jeep.webp', import.meta.url).href,
  buggy: new URL('./assets/safari/shop/buggy.webp', import.meta.url).href,
  truck: new URL('./assets/safari/shop/truck.webp', import.meta.url).href,
  volt: new URL('./assets/safari/shop/volt.webp', import.meta.url).href,
  fruit: new URL('./assets/safari/shop/fruit.webp', import.meta.url).href,
  fish: new URL('./assets/safari/shop/fish.webp', import.meta.url).href,
  air: new URL('./assets/safari/shop/air.webp', import.meta.url).href,
  zebra: new URL('./assets/safari/shop/zebra.webp', import.meta.url).href,
  shoes: new URL('./assets/safari/shop/shoes.webp', import.meta.url).href,
}

const line = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>
)
const speedArt = line(<path d="M3 18a9 9 0 1 1 18 0M12 18l5-7" />)
const shieldArt = line(<path d="M12 3l8 3c0 8-3 12-8 15-5-3-8-7-8-15z" />)
const carBody = 'M3 16v-4l2.5-1L8 6h7l3.5 5 2.5 1v4zM8 6v5h10.5'
const art = {
  getIn: line(<><path d={carBody} /><circle cx="7.5" cy="17" r="1.8" /><circle cx="16.5" cy="17" r="1.8" /></>),
  getOut: line(<><circle cx="14" cy="4.5" r="1.8" /><path d="M13.5 8l-3 5 3.5 2.5V21M10.5 13l-1.5 4-3 2M10 9.5l3.5-1.5 2 3 3 1M3 7h4M3 11h3" /></>),
  halt: line(<path d="M8.5 5v14M15.5 5v14" strokeWidth="3" />),
  drive: line(<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" />),
  horn: line(<path d="M4 10v4h3l7 4.5v-13L7 10zM17.5 9a4 4 0 0 1 0 6M20 6.5a8 8 0 0 1 0 11" />),
  fruit: line(<path d="M12 7.5c-2-1.5-7-1-7 5 0 4.5 3 8 5 8 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-3.5 5-8 0-6-5-6.5-7-5zM12 7.5c0-2 1-4 3.5-4.5" />),
  fish: line(<path d="M3 7l4.5 5L3 17c5 0 6-.5 8-.5 5 0 8.5-2.5 10-4.5-1.5-2-5-4.5-10-4.5C9 7.5 8 7 3 7zM17 11v.1M12.5 9.5c1 1.5 1 3.5 0 5" />),
  zebra: line(<path d="M5 20v-8c0-2 1-3 3-3h5l2-5 4 2 1 3-3.5 1L15 14v6M8.5 9v4M11.5 9v4M8 20v-4h4M16.5 4.5V2.5" />),
  shock: line(<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" fill="currentColor" />),
  pet: line(<path d="M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 20 9.5C20 15 12 20 12 20z" />),
  photo: line(<><path d="M3 8h4l2-3h6l2 3h4v11H3z" /><circle cx="12" cy="13" r="3.5" /></>),
}

const wrenchArt = line(<path d="M14.5 6.5a4 4 0 0 1 5-3.8l-2.6 2.6 1.8 1.8 2.6-2.6a4 4 0 0 1-5.3 4.8L8 17.5a2 2 0 0 1-3-3l8.3-8z" />)

// How whole the visitor's car is, out of five, and the way to the nearest hut that
// mends it: degrees clockwise from straight ahead on the screen.
export function carHealth(safari: Safari, heading: number): { left: number; turn: number } | null {
  const { car } = safari.visitor
  if (!car || !car.scars) return null
  let near = Infinity
  let turn = 0
  for (const { stop } of safariLand().huts) {
    const dx = stop.x - car.x
    const dz = stop.z - car.z
    const d = Math.hypot(dx, dz)
    if (d >= near) continue
    near = d
    const ahead = -dx * Math.sin(heading) - dz * Math.cos(heading)
    const right = dx * Math.cos(heading) - dz * Math.sin(heading)
    turn = Math.round(Math.atan2(right, ahead) * 18 / Math.PI) * 10
  }
  return { left: Math.max(0, Math.ceil(5 * (1 - wear(car)))), turn }
}

type Act = keyof typeof art
const keyOf: Partial<Record<Act, string>> = { getIn: 'KeyE', getOut: 'KeyE', halt: 'Space', drive: 'Space', horn: 'KeyH', fruit: 'KeyF', fish: 'KeyG', zebra: 'KeyT', shock: 'KeyR', pet: 'KeyQ', photo: 'KeyP' }

// What the visitor can do at this moment, main action first.
export function safariActs(safari: Safari): Act[] {
  const { visitor, bag, drive } = safari
  if (visitor.inAir) return []
  const acts: Act[] = []
  const { car } = visitor
  if (car) {
    acts.push('getOut', drive.auto ? 'halt' : 'drive', 'horn')
    if (car.id !== 'parked' && cars[car.id].shock) acts.push('shock')
  } else {
    if (nearCar(safari)) acts.push('getIn')
    if (petTarget(safari)) acts.push('pet')
    if (bag.air) acts.push('horn')
  }
  for (const id of ['fruit', 'fish', 'zebra'] as const) if (bag[id]) acts.push(id)
  acts.push('photo')
  return acts
}

function loadPass(): Pass {
  try { return readPass(localStorage.getItem(passStorageKey)) } catch { return readPass(null) }
}

export function SafariOverlay({ controller, atDesk, active, desktop, wallet, onSpend, onPill, keyTaken, text }: {
  controller: { readonly current: GameController | null }
  atDesk: boolean
  // False while a trip, a sheet, a race or a match owns the screen.
  active: boolean
  desktop: boolean
  wallet: Wallet
  onSpend: (xu: number) => void
  // Told when getting in or out of a car takes the place of the App's action button.
  onPill: (taken: boolean) => void
  // Keys the player has given to walking or the city's own actions.
  keyTaken: (code: string) => boolean
  text: Copy
}) {
  const copy = text.city.safari
  const [pass, setPass] = useState(loadPass)
  const passNow = useRef(pass)
  const [deskOpen, setDeskOpen] = useState(false)
  const [view, setView] = useState({ acts: '', bag: '', hunted: false, waiting: false, left: 5, turn: 0 })
  const [photo, setPhoto] = useState('')
  const dressed = useRef<Safari | null>(null)

  const keep = (next: Pass) => {
    passNow.current = next
    setPass(next)
    try { localStorage.setItem(passStorageKey, JSON.stringify(next)) } catch { /* the pass lasts this visit only */ }
  }

  // The island is built when someone first walks west, so it is looked for as it goes.
  useEffect(() => {
    const look = () => {
      const game = controller.current
      const safari = game?.safari?.()
      const paid = hasTicket(passNow.current, localDay())
      // A ticket that runs out at midnight never locks anyone in.
      if (paid || !safari || safari.visitor.x > safariBoomX) setSafariOpen(paid)
      if (!safari) return
      if (dressed.current !== safari) {
        dressed.current = safari
        safari.sound = (name) => controller.current?.safariSound?.(name)
        Object.assign(safari.bag, passNow.current.bag)
        if (paid) giveRide(safari, passNow.current.ride)
      }
      if (goodIds.some((id) => safari.bag[id] !== passNow.current.bag[id])) keep({ ...passNow.current, bag: { ...safari.bag } })
      const { visitor } = safari
      const out = visitor.x < safariBoomX || visitor.car !== null || nearCar(safari) !== null
      const health = active ? carHealth(safari, game?.getCameraHeading() ?? 0) : null
      const next = {
        acts: active && out ? safariActs(safari).join() : '',
        bag: goodIds.map((id) => safari.bag[id]).join(),
        hunted: active && visitor.hunted,
        waiting: (visitor.car?.shockIn ?? 0) > 0,
        left: health?.left ?? 5,
        turn: health?.turn ?? 0,
      }
      setView((now) => now.acts === next.acts && now.bag === next.bag && now.hunted === next.hunted && now.waiting === next.waiting && now.left === next.left && now.turn === next.turn ? now : next)
    }
    look()
    const id = window.setInterval(look, 200)
    return () => window.clearInterval(id)
  }, [controller, active, atDesk])
  // Without a ticket the desk opens by itself, once each time someone comes up to it.
  useEffect(() => {
    if (!atDesk || !active) { setDeskOpen(false); return }
    if (hasTicket(passNow.current, localDay())) return
    const game = controller.current
    game?.stopLobbyWalk()
    game?.clearLobbyKeys()
    game?.setLobbyMove(0, 0)
    setDeskOpen(true)
  }, [atDesk, active, controller])
  useEffect(() => {
    if (!photo) return
    const id = window.setTimeout(() => setPhoto(''), 6000)
    return () => { window.clearTimeout(id); URL.revokeObjectURL(photo) }
  }, [photo])

  const act = (what: Act) => {
    const game = controller.current
    const safari = game?.safari?.()
    if (!game || !safari || !safariActs(safari).includes(what)) return
    game.unlockAudio()
    if (what === 'getIn') stepIn(safari)
    else if (what === 'getOut') stepOut(safari)
    else if (what === 'halt' || what === 'drive') {
      safari.drive.auto = what === 'drive'
      safari.drive.idle = 9
      safari.drive.goal = false
    } else if (what === 'horn') honk(safari)
    else if (what === 'fruit' || what === 'fish') throwFood(safari, what === 'fish')
    else if (what === 'zebra') setDecoy(safari)
    else if (what === 'shock') shock(safari)
    else if (what === 'pet') pet(safari)
    else void game.photograph?.().then((shot) => { if (shot) setPhoto(URL.createObjectURL(shot)) })
  }
  const actNow = useRef(act)
  actNow.current = act

  const showing = view.acts !== ''
  useEffect(() => {
    if (!showing) return
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.code === 'KeyE' || keyTaken(event.code) || document.querySelector('dialog[open]')) return
      const { target } = event
      if (target instanceof HTMLInputElement || (event.code === 'Space' && target instanceof HTMLButtonElement)) return
      const safari = controller.current?.safari?.()
      const what = safari && safariActs(safari).find((one) => keyOf[one] === event.code)
      if (!what) return
      event.preventDefault()
      actNow.current(what)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [showing, controller, keyTaken])

  const buy = (order: Order) => {
    const safari = controller.current?.safari?.()
    const day = localDay()
    const cost = orderCost(order, passNow.current, day)
    if (!safari || !canAfford(wallet, cost)) return
    onSpend(cost)
    const next = takeOrder(order, passNow.current, day)
    keep(next)
    Object.assign(safari.bag, next.bag)
    setSafariOpen(true)
    giveRide(safari, next.ride)
    if (safari.own) stepIn(safari, safari.own)
    controller.current?.unlockAudio()
    setDeskOpen(false)
  }

  const bag = Object.fromEntries(goodIds.map((id, i) => [id, Number(view.bag.split(',')[i] ?? 0)])) as Bag
  const left: Partial<Record<Act, number>> = { fruit: bag.fruit, fish: bag.fish, zebra: bag.zebra, horn: view.acts.includes('getOut') ? undefined : bag.air }
  const acts = view.acts ? view.acts.split(',') as Act[] : []
  const main = acts[0] === 'getIn' || acts[0] === 'getOut' ? acts[0] : null
  const taken = main !== null
  useEffect(() => {
    onPill(taken)
    return () => onPill(false)
  }, [taken, onPill])
  return (
    <>
      {view.hunted && <div className="safari-chase" aria-hidden="true" />}
      {atDesk && active && !main && (
        <button id="city-action-pill" className="action-pill gta-prompt safari-pill" type="button" aria-haspopup="dialog" onClick={() => setDeskOpen(true)}>
          <span className="gta-prompt-main"><span className="city-action-verb">{text.city.stops.safari.pill}</span></span>
          <span className="gta-keycap" aria-hidden="true">{desktop ? text.gta.interactKey : '›'}</span>
        </button>
      )}
      {main && (
        <button id="city-action-pill" className="action-pill gta-prompt safari-pill" type="button" aria-label={copy[main]} title={copy[main]} onClick={() => act(main)}>
          <span className="gta-prompt-main">{art[main]}</span>
          <span className="gta-keycap" aria-hidden="true">{desktop ? text.gta.interactKey : '›'}</span>
        </button>
      )}
      {acts.length > 0 && (
        <div className="safari-acts" role="group" aria-label={copy.actions}>
          {acts.filter((what) => what !== main).map((what) => (
            <button key={what === 'drive' ? 'halt' : what} type="button" data-act={what}
              aria-label={left[what] === undefined ? copy[what] : `${copy[what]}, ${left[what]}`} title={copy[what]}
              disabled={what === 'shock' && view.waiting} onClick={() => act(what)}>
              {art[what]}
              {left[what] !== undefined && <b aria-hidden="true">{left[what]}</b>}
              {desktop && <kbd aria-hidden="true">{keyOf[what]?.replace('Key', '').replace('Space', '␣')}</kbd>}
            </button>
          ))}
        </div>
      )}
      {view.left < 5 && (
        <div className="safari-health" data-left={view.left} role="img" title={copy.repair} aria-label={`${copy.condition(view.left)}. ${copy.repair}`}>
          {art.getIn}
          <span>{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= view.left} />)}</span>
          {view.left <= 2 && <b>{wrenchArt}<svg viewBox="0 0 24 24" width="20" height="20" style={{ rotate: `${view.turn}deg` }} aria-hidden="true"><path d="M12 2l7 18-7-4-7 4z" fill="currentColor" /></svg></b>}
        </div>
      )}
      {photo && (
        <a className="safari-photo" href={photo} download="safari.jpg" aria-label={copy.keep} title={copy.keep}>
          <img src={photo} alt="" />
        </a>
      )}
      {deskOpen && <SafariDesk pass={pass} wallet={wallet} onBuy={buy} onClose={() => setDeskOpen(false)} text={text} />}
    </>
  )
}

export function SafariDesk({ pass, wallet, onBuy, onClose, text }: {
  pass: Pass
  wallet: Wallet
  onBuy: (order: Order) => void
  onClose: () => void
  text: Copy
}) {
  const copy = text.city.safari
  const [ride, setRide] = useState<RideId>(pass.ride)
  const [packs, setPacks] = useState<Bag>(emptyBag)
  const cost = orderCost({ ride, packs }, pass, localDay())
  const enough = canAfford(wallet, cost)
  const most = (id: GoodId) => id === 'shoes' && pass.bag.shoes ? 0 : goods[id].max
  const change = (id: GoodId, by: number) => setPacks((now) => ({ ...now, [id]: Math.max(0, Math.min(most(id), now[id] + by)) }))
  const bar = (label: string, picture: ReactNode, full: number) => (
    <span className="safari-bar" role="img" aria-label={`${label} ${full}/5`}>{picture}{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= full} />)}</span>
  )
  return (
    <Sheet className="safari-desk" title={copy.desk} closeLabel={copy.close} onClose={onClose}
      badge={<span className="city-xu"><CoinIcon /> {wallet.xu}</span>}>
      <h3>{copy.rides}</h3>
      <div className="safari-rides" role="radiogroup" aria-label={copy.rides}>
        {rideIds.map((id) => (
          <label key={id}>
            <input type="radio" name="safari-ride" checked={ride === id} onChange={() => setRide(id)} />
            <img src={shopPictures[id]} alt="" width="144" height="90" />
            <b>{copy.ride[id].name}</b>
            <em>{id === 'foot' ? copy.free : pass.cars.includes(id) ? copy.owned : <><CoinIcon /> {cars[id].cost}</>}</em>
            {bar(copy.speed, speedArt, rideBars[id][0])}
            {bar(copy.safety, shieldArt, rideBars[id][1])}
            <small>{copy.ride[id].note}</small>
          </label>
        ))}
      </div>
      <h3>{copy.goods}</h3>
      <div className="safari-goods">
        {goodIds.map((id) => (
          <article key={id}>
            <img src={shopPictures[id]} alt="" width="72" height="45" />
            <div><b>{copy.good[id].name}</b><small>{copy.good[id].note}</small></div>
            <em>{id === 'shoes' && pass.bag.shoes ? copy.owned : <><CoinIcon /> {goods[id].cost}</>}</em>
            <span className="safari-count">
              <button type="button" aria-label={copy.less(copy.good[id].name)} disabled={packs[id] === 0} onClick={() => change(id, -1)}>−</button>
              <output>{packs[id]}</output>
              <button type="button" aria-label={copy.more(copy.good[id].name)} disabled={packs[id] >= most(id)} onClick={() => change(id, 1)}>+</button>
            </span>
          </article>
        ))}
      </div>
      <button className="safari-enter" type="button" disabled={!enough} onClick={() => onBuy({ ride, packs })}>
        {enough ? copy.enter(cost) : copy.short(cost - wallet.xu)}
      </button>
    </Sheet>
  )
}
