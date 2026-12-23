import { existsSync } from 'node:fs'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { SafariDesk, safariActs } from './SafariOverlay'
import { localDay } from './cityGame'
import { cityStopHasAction } from './cityStops'
import { copyFor } from './i18n'
import { vi as viCopy } from './i18n.vi'
import { emptyPass, goodIds, rideIds } from './safariKinds'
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
  expect(desk(0, { ...emptyPass(), day: localDay() })).toContain(copyFor.en.city.safari.enter(0))
})

it('shows only what can be done now', () => {
  const safari = makeSafari()
  safari.cars.length = 0
  safari.animals.length = 0
  expect(safariActs(safari)).toEqual(['photo'])
  safari.bag.fruit = 2
  safari.bag.air = 1
  expect(safariActs(safari)).toEqual(['horn', 'fruit', 'photo'])
  giveRide(safari, 'volt')
  stepIn(safari, safari.own!)
  expect(safariActs(safari)).toEqual(['getOut', 'halt', 'horn', 'shock', 'fruit', 'photo'])
  safari.drive.auto = false
  expect(safariActs(safari)).toContain('drive')
  safari.visitor.inAir = true
  expect(safariActs(safari)).toEqual([])
})

it('leaves the action button of the ticket desk to the safari', () => {
  expect(cityStopHasAction('safari')).toBe(true)
})
