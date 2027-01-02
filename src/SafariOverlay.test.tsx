import { existsSync } from 'node:fs'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CarBar, carNote, deskAsks, layActs, SafariDesk, safariActs } from './SafariOverlay'
import { localDay } from './cityGame'
import { cityStopHasAction } from './cityStops'
import { copyFor } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { emptyFriends, openHearts } from './friends'
import { albumIds, animalIds, animalKinds, emptyPass, entryCost, goodIds, rareIds, readMet, rideIds } from './safariKinds'
import { safariLand, safariLanding } from './safariLand'
import { friendPins, fromIslandSheet, onIslandSheet, SafariMap } from './SafariMap'
import { giveRide, makeSafari, petTarget, stepIn, stepOut } from './safariSim'

const desk = (xu: number, pass = emptyPass(), text = copyFor.en) =>
  renderToString(<SafariDesk pass={pass} wallet={{ xu }} onBuy={() => {}} onClose={() => {}} text={text} />)

it('offers every ride and good, in both languages, each with a picture', () => {
  for (const text of [copyFor.en, viCopy]) {
    const html = desk(500, emptyPass(), text)
    for (const id of rideIds) expect(html).toContain(text.city.safari.ride[id].name)
    for (const id of goodIds) expect(html).toContain(text.city.safari.good[id].name)
    expect(html).not.toContain('Bình Minh')
  }
  for (const id of [...rideIds, ...goodIds]) expect(existsSync(`src/assets/safari/shop/${id}.webp`), id).toBe(true)
})

it('keeps the door shut to anyone short of the ticket, and lets a holder in for free', () => {
  expect(desk(entryCost - 3)).toContain(copyFor.en.city.safari.short(3))
  expect(desk(entryCost)).toContain(copyFor.en.city.safari.enter(entryCost))
  expect(desk(0, { ...emptyPass(), day: localDay() })).toContain(copyFor.en.city.safari.keepOn)
})

it('shows a ticket holder the ride in use first, and keeps it unless they choose another', () => {
  const copy = viCopy.city.safari
  const html = desk(0, { ...emptyPass(), day: localDay(), ride: 'buggy', paid: ['jeep', 'buggy'] }, viCopy)
  expect(html.match(/data-using/g)).toHaveLength(1)
  expect(html.indexOf(copy.using)).toBeLessThan(html.indexOf(copy.ride.jeep.name))
  expect(html).toContain(copy.owned)
  expect(html).toContain(copy.keepOn)
  // Yesterday's ticket is not a ticket: neither the way in nor the car is theirs, and nothing dear is picked for them.
  const late = desk(100, { ...emptyPass(), day: 'x', ride: 'buggy', paid: ['buggy'] }, viCopy)
  expect(late).not.toContain('data-using')
  expect(late).not.toContain(copy.owned)
  expect(late).toContain(copy.enter(entryCost))
})

it('shows only what can be done now', () => {
  const safari = makeSafari()
  safari.cars.length = 0
  safari.animals.length = 0
  expect(safariActs(safari)).toEqual(['map'])
  safari.bag.fruit = 2
  safari.bag.air = 1
  expect(safariActs(safari)).toEqual(['horn', 'fruit', 'map'])
  // Running shoes always have a button of their own on foot, never in the bag.
  giveRide(safari, 'shoes')
  expect(safariActs(safari)).toEqual(['horn', 'shoes', 'fruit', 'map'])
  expect(layActs(safariActs(safari))).toEqual({ main: null, car: null, drive: null })
  giveRide(safari, 'volt')
  stepIn(safari, safari.own!)
  expect(safariActs(safari)).toEqual(['getOut', 'halt', 'horn', 'shock', 'fruit', 'map'])
  safari.drive.auto = false
  expect(safariActs(safari)).toContain('drive')
  safari.visitor.inAir = true
  expect(safariActs(safari)).toEqual([])
})

it('maps the island with the visitor on it, and hides rare animals not met yet', () => {
  const safari = makeSafari()
  const hut = safariLand().huts[3]
  Object.assign(safari.visitor, { x: hut.x, z: hut.z, yaw: Math.PI / 2 })
  const html = renderToString(<SafariMap safari={safari} met={['tete']} friends={emptyFriends()} onClose={() => {}} text={viCopy} />)
  const { x, y } = onIslandSheet(hut)
  expect(html).toContain(`translate(${x.toFixed(0)} ${y.toFixed(0)})`)
  // Facing east, which is to the left on this map.
  expect(html).toContain('rotate(-90)')
  expect(html).toContain('Tê tê')
  expect(html).not.toContain('Sao la')
  expect(html.match(/data-met="true"/g)).toHaveLength(1)
  // The map itself carries no animals but guardians to be found; the album below has them all.
  expect(html.slice(0, html.indexOf('safari-album'))).not.toContain('<image')
  expect(html.match(/<li /g)).toHaveLength(animalIds.length)
  expect([...albumIds].sort()).toEqual([...animalIds].sort())
  for (const id of animalIds) expect(existsSync(`src/assets/safari/album/${id}.webp`), id).toBe(true)
  expect(rareIds).toEqual(animalIds.filter((id) => animalKinds[id].rare))
})

it('reads a broken album as empty', () => {
  for (const raw of [null, '', '{', '{}', '["x",3]']) expect(readMet(raw)).toEqual([])
  expect(readMet('["okapi","tete","x","voi"]')).toEqual(['tete', 'okapi', 'voi'])
})

it('opens the ticket desk by itself once on every arrival, ticket or not', () => {
  expect(deskAsks(true, true, false)).toBe(true)
  // Not over a trip, a sheet or a race, not twice in one stay, and not elsewhere.
  expect(deskAsks(true, false, false)).toBe(false)
  expect(deskAsks(true, true, true)).toBe(false)
  expect(deskAsks(false, true, false)).toBe(false)
})

it('leaves the action button of the ticket desk to the safari', () => {
  expect(cityStopHasAction('safari')).toBe(true)
})

it('gives every button a place of its own, and the big one never to a car', () => {
  const driving = ['getOut', 'halt', 'horn', 'shock', 'fruit', 'fish', 'map'] as const
  expect(layActs(driving)).toEqual({ main: 'shock', car: 'getOut', drive: 'halt' })
  // A car at hand never has the big button: that is for a heart, a fish or a blow.
  expect(layActs(['getIn', 'fruit', 'map'])).toEqual({ main: null, car: 'getIn', drive: null })
  expect(layActs(['getOut', 'halt', 'horn', 'map'])).toEqual({ main: 'horn', car: 'getOut', drive: 'halt' })
})

describe('the one bar about cars', () => {
  const ok = { car: 'volt', left: 5, state: 'ok', turn: 0, metres: 0 } as const
  const bar = (props: Partial<Parameters<typeof CarBar>[0]>) =>
    renderToString(<CarBar note={ok} offer="" offerLeft={0} onAnswer={() => {}} text={copyFor.en} {...props} />)

  it('shows how whole the car is, and next to it another one to swap for', () => {
    expect(bar({ note: { ...ok, car: '' } })).toBe('')
    expect(bar({}), 'nothing to tell').toBe('')
    expect(bar({ note: { ...ok, left: 3 } })).not.toContain('<button')
    expect(bar({ note: { ...ok, left: 3 } }).match(/data-on="true"/g)).toHaveLength(3)
    for (const text of [copyFor.en, viCopy]) {
      const html = bar({ offer: 'parked', offerLeft: 3, text })
      expect(html).toContain(text.city.safari.swapCar)
      expect(html).toContain(text.city.safari.stay)
      expect(html.match(/<button/g)).toHaveLength(2)
      expect(html.match(/<img/g)).toHaveLength(2)
      expect(html.match(/data-on="true"/g)).toHaveLength(8)
      // The two round buttons say it all: no key letters on them.
      expect(html).not.toContain('<kbd')
    }
  })

  it('leads the visitor from a broken car to another one, which still drives on', () => {
    const safari = makeSafari()
    giveRide(safari, 'jeep')
    const car = safari.own!
    const { car: parked, stop } = safariLand().huts[3]
    Object.assign(car, { x: stop.x + 40, z: stop.z, scars: 6 })
    stepIn(safari, car)
    expect(safariActs(safari)).toContain('halt')
    const broken = carNote(safari, 0, car)
    expect(broken).toMatchObject({ car: 'jeep', state: 'broken', left: 0 })
    expect(Math.abs(broken.metres - Math.hypot(parked.x - car.x, parked.z - car.z))).toBeLessThan(3)
    for (const text of [copyFor.en, viCopy]) {
      const html = bar({ note: broken, text })
      expect(html).toContain(text.city.safari.broken)
      expect(html.replaceAll('<!-- -->', '')).toContain(`${broken.metres} m`)
      // The way out is the one button by the thumb.
      expect(html).not.toContain('<button')
    }
    expect(bar({ note: broken, offer: 'jeep', offerLeft: 5 }).match(/<button/g), 'swap at once').toHaveLength(2)
    stepOut(safari)
    // Beside it the bar tells the same as in it, and so it does when the car is only worn.
    expect(carNote(safari, 0, car)).toMatchObject({ car: 'jeep', state: 'broken', left: 0 })
    car.scars = 4
    expect(carNote(safari, 0, car)).toMatchObject({ car: 'jeep', state: 'ok', left: 2 })
    stepIn(safari, car)
    expect(carNote(safari, 0, car)).toMatchObject({ car: 'jeep', state: 'ok', left: 2 })
    stepOut(safari)
    expect(carNote(safari, 0, null).car).toBe('')
  })
})

// Petting gave nothing back, and its heart pushed the bag aside whenever an animal came near.
it('has no button for petting, however near a gentle animal stands', () => {
  const safari = makeSafari()
  const animal = safari.animals.find((one) => !one.kind.fierce)!
  Object.assign(safari.visitor, { car: null, inAir: false, x: animal.x + 1, z: animal.z })
  expect(petTarget(safari)).not.toBeNull()
  expect(safariActs(safari) as string[]).not.toContain('pet')
})

it('pins the guardians one has not yet of the newest map that is open, few at a time and none over another', () => {
  const early = { ...openHearts(emptyFriends()), chapter: 3 as const }, late = { ...early, chapter: 16 as const }
  const first = friendPins(early), all = friendPins(late)
  expect(first.map(({ id }) => id)).toEqual(expect.arrayContaining(['plant:lau', 'plant:duoc']))
  for (const pins of [first, all]) expect(pins.length).toBeLessThanOrEqual(5)
  // Once those are found, the map before shows what is still missing there.
  const found = { ...early, hearts: Object.fromEntries(first.map(({ id }) => [id, 1 as const])) }
  expect(friendPins(found).length).toBeGreaterThan(0)
  for (const pins of [first, all]) for (const a of pins) for (const b of pins) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} ${b.id}`).toBeGreaterThan(34)
  expect(friendPins({ ...early, hearts: { 'plant:lau': 1 } }).some(({ id }) => id === 'plant:lau')).toBe(false)
  expect(friendPins(emptyFriends())).toEqual([])
  const back = fromIslandSheet(onIslandSheet({ x: -300, z: 20 }))
  expect([back.x, back.z]).toEqual([-300, 20])
})
