import { existsSync } from 'node:fs'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { CarOffer, opensAtDesk, SafariDesk, safariActs } from './SafariOverlay'
import { localDay } from './cityGame'
import { cityStopHasAction } from './cityStops'
import { copyFor } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { albumIds, animalIds, animalKinds, emptyPass, goodIds, rareIds, readMet, rideIds } from './safariKinds'
import { safariLand, safariLanding } from './safariLand'
import { onIslandSheet, rareSpots, SafariMap } from './SafariMap'
import { giveRide, makeSafari, stepIn } from './safariSim'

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
  expect(desk(5)).toContain(copyFor.en.city.safari.short(15))
  expect(desk(20)).toContain(copyFor.en.city.safari.enter(20))
  expect(desk(0, { ...emptyPass(), day: localDay() })).toContain(copyFor.en.city.safari.keepOn)
})

it('shows a ticket holder the ride in use first, and keeps it unless they choose another', () => {
  const copy = viCopy.city.safari
  const html = desk(0, { ...emptyPass(), day: localDay(), ride: 'buggy', cars: ['jeep', 'buggy'] }, viCopy)
  expect(html.match(/data-using/g)).toHaveLength(1)
  expect(html.indexOf(copy.using)).toBeLessThan(html.indexOf(copy.ride.jeep.name))
  expect(html).toContain(copy.owned)
  expect(html).toContain(copy.keepOn)
  // Yesterday's ticket is not a ticket: the car is still owned, the way in is not.
  const late = desk(100, { ...emptyPass(), day: 'x', ride: 'buggy', cars: ['buggy'] }, viCopy)
  expect(late).not.toContain('data-using')
  expect(late).toContain(copy.enter(20))
})

it('shows only what can be done now', () => {
  const safari = makeSafari()
  safari.cars.length = 0
  safari.animals.length = 0
  expect(safariActs(safari)).toEqual(['map'])
  safari.bag.fruit = 2
  safari.bag.air = 1
  expect(safariActs(safari)).toEqual(['horn', 'fruit', 'map'])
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
  const html = renderToString(<SafariMap safari={safari} met={['tete']} onClose={() => {}} text={viCopy} />)
  const { x, y } = onIslandSheet(hut)
  expect(html).toContain(`translate(${x.toFixed(0)} ${y.toFixed(0)})`)
  // Facing east, which is to the left on this map.
  expect(html).toContain('rotate(-90)')
  expect(html).toContain('Tê tê')
  expect(html).not.toContain('Sao la')
  expect(html.match(/data-met="true"/g)).toHaveLength(2)
  expect(html.match(/<li /g)).toHaveLength(animalIds.length)
  expect([...albumIds].sort()).toEqual([...animalIds].sort())
  for (const id of animalIds) expect(existsSync(`src/assets/safari/album/${id}.webp`), id).toBe(true)
  expect(rareIds).toEqual(animalIds.filter((id) => animalKinds[id].rare))
  expect(new Set(rareSpots.map((spot) => `${spot.x},${spot.y}`)).size).toBe(rareIds.length)
})

it('reads a broken album as empty', () => {
  for (const raw of [null, '', '{', '{}', '["x",3]']) expect(readMet(raw)).toEqual([])
  expect(readMet('["okapi","tete","x","voi"]')).toEqual(['tete', 'okapi', 'voi'])
})

it('opens the desk again for ticket holders walking up from the city, not for those coming back', () => {
  const safari = makeSafari()
  expect(opensAtDesk(undefined)).toBe(true)
  safari.visitor.x = safariLanding.x1 - 1
  expect(opensAtDesk(safari.visitor)).toBe(true)
  safari.visitor.x = safariLanding.x0
  expect(opensAtDesk(safari.visitor)).toBe(false)
  safari.visitor.x = safariLanding.x1 - 1
  giveRide(safari, 'jeep')
  stepIn(safari, safari.own!)
  expect(opensAtDesk(safari.visitor)).toBe(false)
})

it('leaves the action button of the ticket desk to the safari', () => {
  expect(cityStopHasAction('safari')).toBe(true)
})

it('asks about another car in both languages, with a yes and a no a thumb can hit', () => {
  for (const text of [copyFor.en, viCopy]) {
    const html = renderToString(<CarOffer id="parked" left={3} desktop={false} onAnswer={() => {}} text={text} />)
    expect(html).toContain(text.city.safari.swapCar)
    expect(html).toContain(text.city.safari.stay)
    expect(html.match(/<button/g)).toHaveLength(2)
    expect(html.match(/data-on="true"/g)).toHaveLength(3)
    expect(html).not.toContain('<kbd')
  }
  expect(renderToString(<CarOffer id="volt" left={5} desktop onAnswer={() => {}} text={copyFor.en} />).match(/<kbd/g)).toHaveLength(2)
})
