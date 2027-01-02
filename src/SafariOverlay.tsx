import { createPortal } from 'react-dom'
import { CareIcon, careOf } from './careArt'
import { befriend, canBefriend, heartsOf, type FriendId, type FriendsSave } from './friends'
import { nearAnimal, nearPlant, type Plant } from './safariFriends'
// The safari's screen layer: the ticket desk, and picture buttons for whatever can
// be done right now. The safari itself runs in the scene; this only looks at it a
// few times a second.
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { canAfford, localDay, type Wallet } from './cityGame'
import type { GameController } from './court'
import type { Copy } from './i18n'
import { CheckIcon, CoinIcon } from './icons'
import { ActionIcon } from './actionIcons'
import { albumIds, animalKinds, cars, emptyBag, emptyPass, goodIds, goods, hasTicket, orderCost, metStorageKey, owedForOldCars, passStorageKey, readMet, readPass, rideBars, rideCost, rideTraits, rideIds, takeOrder, type AnimalId, type Bag, type GoodId, type Order, type Pass, type RideId, type RideTrait } from './safariKinds'
import { backAtGate, offBridge, roadPart, safariBooth, safariBoomX, safariGateX, tripDone, wentOut, safariLand, setSafariOpen , groundY } from './safariLand'
import { type Animal, answerOffer, endTrip, giveRide, headHome, honk, nearCar, setDecoy, shock, stepIn, stepOffer, stepOut, throwFood, wear, brokenDown, spareCar, type CarState, type Safari } from './safariSim'
import { animalPictures } from './safariPictures'
import { Sheet } from './Sheet'

const shopPictures: Record<RideId | GoodId, string> = {
  foot: new URL('./assets/safari/shop/foot.webp', import.meta.url).href,
  jeep: new URL('./assets/safari/shop/jeep.webp', import.meta.url).href,
  buggy: new URL('./assets/safari/shop/buggy.webp', import.meta.url).href,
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
  // Red with a yellow bell, as at the ticket desk, so that nobody takes it for the horn of a car.
  air: line(<><rect x="4" y="10.5" width="8.5" height="11" rx="2" fill="#e8442f" /><path d="M4 16h8.5M8.300 10.500V7.200" /><path d="M7 7.200h4.500c4.500 0 6.500-2 9.500-4.700v11.400c-3-2.700-5-3.700-9.500-3.700z" fill="#ffc53d" /></>),
  fruit: line(<path d="M12 7.5c-2-1.5-7-1-7 5 0 4.5 3 8 5 8 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-3.5 5-8 0-6-5-6.5-7-5zM12 7.5c0-2 1-4 3.5-4.5" />),
  fish: line(<path d="M3 7l4.5 5L3 17c5 0 6-.5 8-.5 5 0 8.5-2.5 10-4.5-1.5-2-5-4.5-10-4.5C9 7.5 8 7 3 7zM17 11v.1M12.5 9.5c1 1.5 1 3.5 0 5" />),
  zebra: line(<path d="M5 20v-8c0-2 1-3 3-3h5l2-5 4 2 1 3-3.5 1L15 14v6M8.5 9v4M11.5 9v4M8 20v-4h4M16.5 4.5V2.5" />),
  shock: line(<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" fill="currentColor" />),
  shoes: line(<path d="M3 7v9.5h18c0-3-2.5-3.6-5-4.4-2.6-.9-3.6-3-4.6-5.1-2 1.6-5.4 1.6-8.4 0zM3 19.5h18M12.5 9.5l-1.8 1M14.2 11.4l-1.6 1.2" />),
  bag: line(<path d="M8.5 9C5 11.5 3.8 14.5 3.8 17c0 3 2.7 4 8.2 4s8.2-1 8.2-4c0-2.5-1.2-5.5-4.7-8M7.5 9h9M9 9L7.3 4.3l2.5 1.2L12 3.8l2.2 1.7 2.5-1.2L15 9" />),
}

// What a ride can do, moving a little on the one that is picked: grass to hide in, a wide view, a burst of speed
// while a key is held, a horn that bounces off, a shock.
const traitArt: Record<RideTrait, ReactNode> = {
  hide: line(<><path d="M9 12.5V11a3 3 0 0 1 6 0v1.5" /><path d="M10.6 10.6v.1M13.4 10.6v.1" strokeWidth="2.2" /><path data-move d="M3 20c0-3 .5-5 2-7 .6 2 1 3.5 1.5 5C7 16 8 14.5 9.5 13.5c0 2 .5 3.5 1.2 4.5.7-1.5 1.8-3 3.3-4 .2 1.7.5 3 1.2 4.2.8-2 1.8-3.7 3.6-5.2.8 2 1.7 4 2.2 7z" /></>),
  view: line(<><path d="M2.5 12c2.5-4.5 5.7-6.5 9.5-6.5s7 2 9.5 6.5c-2.5 4.5-5.7 6.5-9.5 6.5S5 16.5 2.5 12z" /><circle data-move cx="12" cy="12" r="3" fill="currentColor" /></>),
  rush: line(<><path data-move d="M12.5 5l7 7-7 7M5.5 5l7 7-7 7" strokeWidth="2.6" /></>),
  steady: line(<><path d="M14.5 4l6.5 2.3c0 6.5-2.2 10.5-6.5 13.2C10.2 16.8 8 12.8 8 6.3z" fill="currentColor" /><path data-move d="M2.5 6.5l2.8 1.7M1.8 12.5h3.5M3.5 18.5l2.7-2" strokeWidth="2.2" /></>),
  shock: line(<><path data-move d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" fill="currentColor" /></>),
}

const wrenchArt = line(<path d="M14.5 6.5a4 4 0 0 1 5-3.8l-2.6 2.6 1.8 1.8 2.6-2.6a4 4 0 0 1-5.3 4.8L8 17.5a2 2 0 0 1-3-3l8.3-8z" />)

const carLeft = (car: CarState) => Math.max(0, Math.ceil(5 * (1 - wear(car))))
type Note = {
  // The car the visitor is in, or got out of.
  car: CarState['id'] | ''
  // How whole it is, out of five.
  left: number
  state: 'ok' | 'broken'
  // The way to the hut that mends it, or to another car that runs: degrees clockwise from
  // straight ahead on the screen, and metres.
  turn: number
  metres: number
}
const noNote: Note = { car: '', left: 5, state: 'ok', turn: 0, metres: 0 }
// What the bar in the corner tells about the car the visitor is in or, on foot, the one
// they got out of (`last`): the same car in the same state, in it and beside it.
export function carNote(safari: Safari, heading: number, last: CarState | null): Note {
  const car = safari.visitor.car ?? last
  if (!car) return noNote
  const from = safari.visitor.car ?? safari.visitor
  const way = (x: number, z: number) => {
    const dx = x - from.x
    const dz = z - from.z
    const ahead = -dx * Math.sin(heading) - dz * Math.cos(heading)
    const right = dx * Math.cos(heading) - dz * Math.sin(heading)
    return { turn: Math.round(Math.atan2(right, ahead) * 18 / Math.PI) * 10, metres: Math.round(Math.hypot(dx, dz) / 5) * 5 }
  }
  if (brokenDown(car)) {
    const next = spareCar(safari)
    return { ...noNote, car: car.id, left: 0, state: 'broken', ...next && way(next.x, next.z) }
  }
  const left = carLeft(car)
  if (left > 2) return { ...noNote, car: car.id, left }
  const far = ({ stop }: { stop: { x: number; z: number } }) => Math.hypot(stop.x - from.x, stop.z - from.z)
  const { stop } = safariLand().huts.reduce((a, b) => far(b) < far(a) ? b : a)
  return { car: car.id, left, state: 'ok', ...way(stop.x, stop.z) }
}

type Act = Exclude<keyof typeof art, 'bag' | 'air'>
const offerKeys = { yes: 'KeyY', no: 'KeyX' }
const keyOf: Partial<Record<Act, string>> = { getIn: 'KeyV', getOut: 'KeyV', halt: 'Space', drive: 'Space', horn: 'KeyH', fruit: 'KeyF', fish: 'KeyG', zebra: 'KeyT', shock: 'KeyR', shoes: 'KeyC' }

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
    if (bag.air) acts.push('horn')
    if (safari.shoes) acts.push('shoes')
  }
  for (const id of ['fruit', 'fish', 'zebra'] as const) if (bag[id]) acts.push(id)
  return acts
}

// Every button has one place and keeps it, as in the zombie game (owner, 2027-01-02): none moves up or takes another's when one comes or goes.
// In the corner what one does, in a car the one thing it can do itself; getting in or out to its left, stopping and driving on over the
// stick, and the bag on the slant, where every thing has its own place too.
// What is in the bag: what runs out on the near arc, the shoes, which one has or has not, on a second one behind it.
export const bagSlots = { fan: ['fruit', 'fish', 'zebra', 'horn'], far: ['shoes'] } as const satisfies Record<string, readonly Act[]>
export function layActs(acts: readonly Act[]): { main: Act | null; car: Act | null; drive: Act | null } {
  const one = (...any: Act[]) => acts.find((what) => any.includes(what)) ?? null
  return { main: acts.includes('getOut') ? one('shock') ?? one('horn') : null, car: one('getIn', 'getOut'), drive: one('halt', 'drive') }
}

// The desk opens by itself once on every arrival, with a ticket or without, on foot or
// in a car, from the city or from the island.
export const deskAsks = (atDesk: boolean, active: boolean, asked: boolean) => atDesk && active && !asked

function loadPass(): Pass {
  try { return readPass(localStorage.getItem(passStorageKey)) } catch { return readPass(null) }
}

export function SafariOverlay({ controller, atDesk, active, desktop, wallet, onSpend, onRefund, onPill, keyTaken, friends, onFriend, openDeskRequest = 0, sought = null, onTicket, words, text }: {
  controller: { readonly current: GameController | null }
  atDesk: boolean
  // False while a trip, a sheet, a race or a match owns the screen.
  active: boolean
  desktop: boolean
  wallet: Wallet
  onSpend: (xu: number) => void
  onRefund: (xu: number) => void
  // Told when getting in or out of a car takes the place of the App's action button.
  onPill: (taken: boolean) => void
  /** Whom the visitor is looking for. */
  sought?: FriendId | null
  /** Everything is paid for and the boom is up: on to whatever they came for. */
  onTicket?: () => void
  // Where the car and a new animal are told, in the column at the top (`.hud-words`).
  words?: HTMLElement | null
  // Keys the player has given to walking or the city's own actions.
  keyTaken: (code: string) => boolean
  /** Who has been befriended, and where a new heart is kept. */
  friends: FriendsSave
  onFriend: (change: (save: FriendsSave) => FriendsSave) => void
  /** Incremented by the Play menu when choosing Safari while already standing at the desk. */
  openDeskRequest?: number
  text: Copy
}) {
  const copy = text.city.safari
  const held = useRef({ friends, onFriend })
  held.current = { friends, onFriend }
  const [seed, setSeed] = useState<Plant | null>(null)
  const [beast, setBeast] = useState<Animal | null>(null)
  /** A fierce one stands near that has not eaten: the big button feeds it, as long as there is fish. Without any it is the walker's own blow. */
  const [hungry, setHungry] = useState(false)
  const [pass, setPass] = useState(loadPass)
  const passNow = useRef(pass)
  const [deskOpen, setDeskOpen] = useState(false)
  const [met, setMet] = useState<readonly AnimalId[]>(() => { try { return readMet(localStorage.getItem(metStorageKey)) } catch { return [] } })
  const metNow = useRef(met)
  const [found, setFound] = useState<AnimalId | null>(null)
  // The car that broke down, until the visitor is in another one.
  const last = useRef<CarState | null>(null)
  const roamed = useRef(new Set<number>())
  const [view, setView] = useState({ acts: '', bag: '', hunted: false, frost: false, worn: true, waiting: false, ...noNote, offer: '' as CarState['id'] | '', offerLeft: 0 })
  const dressed = useRef<Safari | null>(null)
  // Bought before the island was there: they are put in their car once it is.
  const boards = useRef(false)

  const keep = (next: Pass) => {
    passNow.current = next
    setPass(next)
    try { localStorage.setItem(passStorageKey, JSON.stringify(next)) } catch { /* the pass lasts this visit only */ }
  }

  // Pays back a car bought twice under two names. The pass is saved first: if that fails, nothing is paid, or it would be paid again each visit.
  useEffect(() => {
    try {
      const owed = owedForOldCars(localStorage.getItem(passStorageKey))
      if (!owed) return
      localStorage.setItem(passStorageKey, JSON.stringify(passNow.current))
      onRefund(owed)
    } catch { /* tried again next time */ }
  }, [])

  // Hands a newly built island what the visitor already has, once. Never after they
  // have bought something there, or it would take them out of their car again.
  const dress = (safari: Safari, paid: boolean) => {
    dressed.current = safari
    safari.sound = (name) => controller.current?.safariSound?.(name)
    if (paid) Object.assign(safari.bag, passNow.current.bag)
    for (const id of metNow.current) safari.met.add(id)
    if (paid) giveRide(safari, passNow.current.ride)
    if (boards.current && safari.own) stepIn(safari, safari.own)
    boards.current = false
  }

  // The island is built when someone first walks west, so it is looked for as it goes.
  useEffect(() => {
    const look = () => {
      const game = controller.current
      const safari = game?.safari?.()
      // Back in the city after a reload, before the island is there: that visit is over.
      if (game && !safari && passNow.current.inside) keep(emptyPass())
      const paid = hasTicket(passNow.current, localDay())
      // A ticket that runs out at midnight never locks anyone in.
      if (paid || !safari || safari.visitor.x > safariBoomX) setSafariOpen(paid)
      if (!safari) return
      if (dressed.current !== safari) dress(safari, paid)
      if (safari.met.size > metNow.current.length) {
        const next = [...safari.met] as AnimalId[]
        metNow.current = next
        setMet(next)
        setFound(next[next.length - 1])
        try { localStorage.setItem(metStorageKey, JSON.stringify(next)) } catch { /* the album lasts this visit only */ }
      }
      if (goodIds.some((id) => safari.bag[id] !== passNow.current.bag[id])) keep({ ...passNow.current, bag: { ...safari.bag } })
      const { visitor } = safari
      if (visitor.x < safariGateX) {
        roamed.current.add(roadPart(visitor.x, visitor.z))
        if (!passNow.current.inside) keep({ ...passNow.current, inside: true })
      }
      // Ticket, shoes, cars and goods are all used up.
      const finish = () => {
        roamed.current.clear()
        last.current = null
        keep(emptyPass())
        Object.assign(safari.bag, emptyBag())
        endTrip(safari)
        setSafariOpen(false)
      }
      const out = passNow.current.inside && wentOut(visitor.x, visitor.car !== null)
      // On foot they just walk on, wherever they were going.
      if (out && !visitor.car) finish()
      const home = active && backAtGate(visitor.x, visitor.z) && tripDone(roamed.current)
      headHome(safari, home && visitor.car !== null)
      if (visitor.car ? out || (home && offBridge(visitor.x)) : home) {
        // The trip is over. The visitor is put at the desk, which opens by itself and offers the next.
        finish()
        game?.clearLobbyKeys()
        game?.setLobbyMove(0, 0)
        game?.leaveSafari?.()
        return
      }
      if (active) stepOffer(safari)
      const there = visitor.x < safariBoomX || visitor.car !== null || nearCar(safari) !== null
      if (visitor.car) last.current = visitor.car
      // The plants to befriend: a seed is picked on foot, and food thrown by the mother calls a helper.
      const { friends: known } = held.current
      const plant = active && !visitor.car && visitor.x < safariGateX ? nearPlant(safariLand(), visitor.x, visitor.z, (id) => canBefriend(known, `plant:${id}`), sought) : null
      setSeed((now) => now?.id === plant?.id && now?.x === plant?.x && now?.z === plant?.z ? now : plant)
      setBeast(active && !visitor.car ? nearAnimal(known, safari.animals, visitor) : null)
      setHungry(active && !visitor.car && !visitor.inAir && safari.animals.some((one) => one.kind.fierce && one.tame <= 0 && Math.hypot(one.x - visitor.x, one.z - visitor.z) < 9))
      const next = {
        acts: active && there ? safariActs(safari).join() : '',
        bag: goodIds.map((id) => safari.bag[id]).join(),
        hunted: active && visitor.hunted,
        worn: safari.worn,
        frost: active && (visitor.car?.frost ?? 0) > 0,
        waiting: (visitor.car?.shockIn ?? 0) > 0,
        ...active ? carNote(safari, game?.getCameraHeading() ?? 0, last.current) : noNote,
        offer: (active && safari.offer?.id) || '' as const,
        offerLeft: safari.offer ? carLeft(safari.offer) : 0,
      }
      setView((now) => (Object.keys(next) as (keyof typeof next)[]).every((key) => now[key] === next[key]) ? now : next)
    }
    look()
    const id = window.setInterval(look, 200)
    return () => window.clearInterval(id)
  }, [controller, active, atDesk, sought])
  // Never again while they stay there: it would come back each time it is closed.
  const asked = useRef(false)
  const lastDeskRequest = useRef(0)
  useEffect(() => {
    if (!atDesk) asked.current = false
    if (!atDesk || !active) { setDeskOpen(false); return }
    const requested = openDeskRequest > lastDeskRequest.current
    if (requested) lastDeskRequest.current = openDeskRequest
    if (!requested && !deskAsks(atDesk, active, asked.current)) return
    asked.current = true
    const game = controller.current
    const safari = game?.safari?.()
    if (safari?.visitor.car) {
      safari.visitor.car.speed = 0
      safari.drive.auto = safari.drive.goal = false
    }
    game?.stopLobbyWalk()
    game?.clearLobbyKeys()
    game?.setLobbyMove(0, 0)
    setDeskOpen(true)
  }, [atDesk, active, controller, openDeskRequest])
  // The one just met shows for a moment.
  useEffect(() => {
    if (!found) return
    const id = window.setTimeout(() => setFound(null), 2600)
    return () => window.clearTimeout(id)
  }, [found])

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
    else if (what === 'shoes') {
      safari.worn = !safari.worn
      setView((now) => ({ ...now, worn: safari.worn }))
    }
  }
  const answer = (yes: boolean) => {
    const safari = controller.current?.safari?.()
    if (!safari?.offer) return
    controller.current?.unlockAudio()
    answerOffer(safari, yes)
    setView((now) => ({ ...now, offer: '' }))
  }
  const answerNow = useRef(answer)
  answerNow.current = answer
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
      if (safari?.offer && (event.code === offerKeys.yes || event.code === offerKeys.no)) {
        event.preventDefault()
        answerNow.current(event.code === offerKeys.yes)
        return
      }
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
    if (!canAfford(wallet, cost)) return
    if (safari && dressed.current !== safari) dress(safari, false)
    onSpend(cost)
    const next = takeOrder(order, passNow.current, day)
    keep(next)
    setSafariOpen(true)
    if (safari) {
      Object.assign(safari.bag, next.bag)
      stepOut(safari)
      giveRide(safari, next.ride)
      if (safari.own) stepIn(safari, safari.own)
    } else boards.current = true
    controller.current?.unlockAudio()
    setDeskOpen(false)
    if (safari) onTicket?.()
  }

  const bag = Object.fromEntries(goodIds.map((id, i) => [id, Number(view.bag.split(',')[i] ?? 0)])) as Bag
  const acts = view.acts ? view.acts.split(',') as Act[] : []
  const { main, car, drive } = layActs(acts)
  // In the bag it is the air horn, pale in a car, whose own horn is the big button. Only where that is the shock does the car's horn stand here.
  const honks = main === 'shock'
  const left: Partial<Record<Act, number>> = { fruit: bag.fruit, fish: bag.fish, zebra: bag.zebra, horn: honks ? undefined : bag.air }
  const nameOf = (what: Act) => what === 'horn' && !honks ? copy.airHorn : copy[what]
  const button = (what: Act, arc: 'side' | 'stick' | 'fan' | 'far', i = 0) => (
    <button key={arc === 'fan' || arc === 'far' ? what : arc} type="button" data-act={what} data-arc={arc} style={arc === 'fan' || arc === 'far' ? { '--i': i } as CSSProperties : undefined} data-urgent={(what === 'getOut' && view.state === 'broken') || undefined}
      aria-label={left[what] === undefined ? nameOf(what) : `${nameOf(what)}, ${left[what]}`} title={nameOf(what)} aria-pressed={what === 'shoes' ? view.worn : undefined}
      disabled={!acts.includes(what) || what === main} onClick={() => { setUsed(used + 1); act(what) }}>
      {art[what === 'horn' && !honks ? 'air' : what]}
      {left[what] !== undefined && <b aria-hidden="true">{left[what]}</b>}
      {desktop && <kbd aria-hidden="true">{keyOf[what]?.replace('Key', '').replace('Space', '␣')}</kbd>}
    </button>
  )
  // The bag closes by itself a while after its last use.
  const [bagOpen, setBagOpen] = useState(false)
  const [used, setUsed] = useState(0)
  useEffect(() => {
    if (!bagOpen) return
    const id = window.setTimeout(() => setBagOpen(false), 5000)
    return () => window.clearTimeout(id)
  }, [bagOpen, used])
  const feeds = hungry && bag.fish > 0 && !beast && !(seed && `plant:${seed.id}` === sought)
  const taken = acts.length > 0 && (main !== null || beast !== null || seed !== null || feeds)
  useEffect(() => {
    onPill(taken)
    return () => onPill(false)
  }, [taken, onPill])
  // Somebody to care for has the big button.
  const care = !feeds && (beast || seed) && (() => {
    const id = beast ? `animal:${beast.id}` as const : `plant:${seed!.id}` as const, kind = careOf(friends, id), first = !heartsOf(friends, id)
    const label = first ? text.friends.befriend : text.friends.care[kind]
    return (
      <button key="care" id="city-action-pill" type="button" data-main data-befriend aria-label={label} title={label} onClick={() => {
        const game = controller.current
        if (beast) game?.befriend?.(kind, beast.x, beast.y, beast.z)
        else if (seed) game?.befriend?.(kind, seed.x, groundY(seed.x, seed.z), seed.z)
        onFriend((save) => befriend(save, id))
        setBeast(null)
        setSeed(null)
      }}>
        <CareIcon care={kind} first={first} />
        {desktop && <kbd aria-hidden="true">E</kbd>}
      </button>
    )
  })()
  const notes = (
    <div className="safari-notes">
      {view.car && (
        <CarBar note={view} offer={view.offer} offerLeft={view.offerLeft} onAnswer={answer} text={text} />
      )}
      {/* Whoever they came for wants fish, and there is none. */}
      {hungry && !bag.fish && sought?.startsWith('animal:') && animalKinds[sought.slice(7) as AnimalId].fierce && (
        <div className="safari-found safari-wants" role="img" aria-label={`${copy.fish}, 0`}>{art.fish}<b>0</b></div>
      )}
      {found && active && (
        <div key={found} className="safari-found" data-rare={animalKinds[found].rare} role="status">
          <img src={animalPictures[found]} alt={copy.animal[found]} width="34" height="34" />
          <b aria-hidden="true">{met.length}/{albumIds.length}</b>
        </div>
      )}
    </div>
  )
  return (
    <>
      {view.frost && <div className="safari-frost" aria-hidden="true" />}
      {view.hunted && <div className="safari-chase" aria-hidden="true" />}
      {atDesk && active && !taken && (
        <button id="city-action-pill" className="action-pill gta-prompt safari-pill" type="button" aria-haspopup="dialog" onClick={() => setDeskOpen(true)}>
          <span className="gta-prompt-main"><span className="city-action-verb">{text.city.stops.safari.pill}</span></span>
          <span className="gta-keycap" aria-hidden="true"><ActionIcon kind="ticket" />{desktop && <kbd>{text.gta.interactKey}</kbd>}</span>
        </button>
      )}
      {acts.length > 0 && (
        <div className="safari-acts" role="group" aria-label={copy.actions}>
          {care}
          {feeds && (
            <button id="city-action-pill" type="button" data-main aria-label={`${copy.fish}, ${bag.fish}`} title={copy.fish} onClick={() => act('fish')}>
              {art.fish}
              <b aria-hidden="true">{bag.fish}</b>
              {desktop && <kbd aria-hidden="true">E</kbd>}
            </button>
          )}
          {main && (
            <button id="city-action-pill" type="button" data-main data-quiet={!view.hunted || undefined} disabled={main === 'shock' && view.waiting} aria-label={copy[main]} title={copy[main]} onClick={() => act(main)}>
              {art[main]}
              {desktop && <kbd aria-hidden="true">E</kbd>}
            </button>
          )}
          {car && button(car, 'side')}
          <button type="button" data-bag data-arc="slant" aria-label={copy.bag} title={copy.bag} aria-expanded={bagOpen} onClick={() => setBagOpen(!bagOpen)}>{art.bag}</button>
          {bagOpen && <div className="safari-bag">{bagSlots.fan.map((what, i) => button(what, 'fan', i))}{bagSlots.far.map((what, i) => acts.includes(what) ? button(what, 'far', i) : null)}</div>}
        </div>
      )}
      {drive && <div className="safari-acts safari-drive">{button(drive, 'stick')}</div>}
      {words ? createPortal(notes, words) : notes}
      {deskOpen && <SafariDesk pass={pass} wallet={wallet} onBuy={buy} onClose={() => setDeskOpen(false)} text={text} />}
    </>
  )
}

// One slim bar for everything about cars: the one the visitor is in and how whole it is,
// a better one close by to swap for, and the way to one once it has broken down.
export function CarBar({ note, offer, offerLeft, onAnswer, text }: {
  note: Note
  offer: CarState['id'] | ''
  offerLeft: number
  onAnswer: (yes: boolean) => void
  text: Copy
}) {
  const copy = text.city.safari
  const { car, left, state, turn, metres } = note
  // A car in good order needs no word.
  if (!car || (state === 'ok' && left === 5 && !offer)) return null
  const picture = (id: CarState['id'], whole: number) => (
    <>
      <img src={shopPictures[id === 'parked' ? 'jeep' : id]} alt="" width="38" height="24" data-parked={id === 'parked' || undefined} />
      <span className="safari-car-left" role="img" aria-label={copy.condition(whole)}>{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= whole} />)}</span>
    </>
  )
  const arrow = <svg viewBox="0 0 24 24" width="16" height="16" style={{ rotate: `${turn}deg` }} aria-hidden="true"><path d="M12 2l7 18-7-4-7 4z" fill="currentColor" /></svg>
  const swap = offer && copy.swapAsk(copy.ride[offer === 'parked' ? 'jeep' : offer].name)
  return (
    <div className="safari-car" role="group" data-state={state} data-left={left}>
      <span className="visually-hidden" role="status">{swap ? copy.swapCar : state === 'broken' ? copy.broken : left <= 2 ? copy.repair : ''}</span>
      {picture(car, left)}
      {state === 'broken' && !swap && <b title={copy.broken} aria-hidden="true">{arrow}{metres} m</b>}
      {state === 'ok' && !swap && left <= 2 && <b title={copy.repair} aria-hidden="true">{wrenchArt}{arrow}</b>}
      {swap && (
        <>
          <button type="button" data-yes aria-label={swap} aria-keyshortcuts="Y" onClick={() => onAnswer(true)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" /></svg>
          </button>
          {picture(offer as CarState['id'], offerLeft)}
          <button type="button" aria-label={copy.stay} aria-keyshortcuts="X" onClick={() => onAnswer(false)}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </>
      )}
    </div>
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
  // Someone with today's ticket keeps their ride, swaps it for one they own, or pays for more.
  const inside = hasTicket(pass, localDay())
  const [ride, setRide] = useState<RideId>(inside ? pass.ride : 'foot')
  const [packs, setPacks] = useState<Bag>(emptyBag)
  const cost = orderCost({ ride, packs }, pass, localDay())
  const enough = canAfford(wallet, cost)
  const rides = inside ? [pass.ride, ...rideIds.filter((id) => id !== pass.ride)] : rideIds
  const enter = !inside ? copy.enter(cost) : cost ? copy.pay(cost) : ride === pass.ride ? copy.keepOn : copy.swap(copy.ride[ride].name)
  const change = (id: GoodId, by: number) => setPacks((now) => ({ ...now, [id]: Math.max(0, Math.min(goods[id].max, now[id] + by)) }))
  const bar = (label: string, picture: ReactNode, full: number) => (
    <span className="safari-bar" role="img" aria-label={`${label} ${full}/5`}>{picture}{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= full} />)}</span>
  )
  return (
    <Sheet className="safari-desk" title={copy.desk} closeLabel={copy.close} onClose={onClose}
      badge={<span className="city-xu"><CoinIcon /> {wallet.xu}</span>}
      footer={(
        <button className="safari-enter" type="button" disabled={!enough} onClick={() => onBuy({ ride, packs })}>
          {enough ? enter : copy.short(cost - wallet.xu)}
        </button>
      )}>
      <h3>{copy.rides}</h3>
      <div className="safari-rides" role="radiogroup" aria-label={copy.rides}>
        {rides.map((id) => (
          <label key={id} data-using={(inside && id === pass.ride) || undefined}>
            <input type="radio" name="safari-ride" checked={ride === id} onChange={() => setRide(id)} />
            <img src={shopPictures[id]} alt="" width="144" height="90" />
            <b>{copy.ride[id].name}</b>
            <em>{inside && id === pass.ride ? <><CheckIcon /> {copy.using}</> : id === 'foot' ? copy.free : pass.paid.includes(id) && inside ? copy.owned : <><CoinIcon /> {rideCost(id)}</>}</em>
            {bar(copy.speed, speedArt, rideBars[id][0])}
            {bar(copy.safety, shieldArt, rideBars[id][1])}
            <span className="safari-traits" role="img" aria-label={copy.ride[id].note} title={copy.ride[id].note}>{rideTraits[id].map((trait) => <i key={trait} data-trait={trait}>{traitArt[trait]}</i>)}</span>
          </label>
        ))}
      </div>
      <h3>{copy.goods}</h3>
      <div className="safari-goods">
        {goodIds.map((id) => (
          <article key={id}>
            <img src={shopPictures[id]} alt="" width="72" height="45" />
            <div><b>{copy.good[id].name}</b><small>{copy.good[id].note}</small></div>
            <em><CoinIcon /> {goods[id].cost}</em>
            <span className="safari-count">
              <button type="button" aria-label={copy.less(copy.good[id].name)} disabled={packs[id] === 0} onClick={() => change(id, -1)}>−</button>
              <output>{packs[id]}</output>
              <button type="button" aria-label={copy.more(copy.good[id].name)} disabled={packs[id] >= goods[id].max} onClick={() => change(id, 1)}>+</button>
            </span>
          </article>
        ))}
      </div>
    </Sheet>
  )
}
