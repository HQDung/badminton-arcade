import { afterEach, expect, it } from 'vitest'
import { friends } from './friends'
import { friendSpot, friendStop } from './friendPlaces'
import { spiritCast, spiritIds } from './games/cemetery/gameplay/cemeterySpirits'
import { habitatAt, setSafariOpen } from './safariLand'
import { makeSafari } from './safariSim'
import { tripRoute } from './streetTrip'
import { atCemetery, cityArrival } from './walkmap'

const from = cityArrival('square')
const endOf = (to: { x: number; z: number }) => tripRoute(from, to, true).at(-1)
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
afterEach(() => setSafariOpen(false))

it('runs to every one of the 77 friends, with a way that ends there', () => {
  setSafariOpen(true)
  for (const { id } of friends) {
    const spot = friendSpot(id), end = endOf(spot), spirit = spiritIds.find((one) => id === `ghost:${one}`)
    expect(end, id).toBeDefined()
    // A spirit comes out for whoever is this near its place; its well or tree may stand in the way.
    expect(apart(end!, spot), id).toBeLessThan(spirit ? spiritCast[spirit].near : 0.5)
  }
}, 30_000)

it('goes in past the cemetery gate for a ghost', () => {
  for (const { id } of friends.filter(({ home }) => home === 'cemetery')) expect(atCemetery(friendSpot(id)), id).toBe(true)
})

it('brings one within sight of an animal, on its own land', () => {
  setSafariOpen(true)
  const { animals } = makeSafari()
  for (const { id, home } of friends.filter(({ kind }) => kind === 'animal')) {
    const spot = friendSpot(id)
    expect(habitatAt(spot.x, spot.z), id).toBe(home)
    expect(Math.min(...animals.filter((animal) => id === `animal:${animal.id}`).map((animal) => apart(animal, spot))), id).toBeLessThan(35)
  }
})

it('stops at the ticket desk while the boom of the safari is down', () => {
  for (const { id } of friends.filter(({ home }) => friendStop(home) === 'safari')) expect(friendSpot(id), id).toEqual(cityArrival('safari'))
  expect(endOf(cityArrival('safari'))).toBeDefined()
})
