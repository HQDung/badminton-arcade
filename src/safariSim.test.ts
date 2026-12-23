import { describe, expect, it } from 'vitest'
import { animalIds, animalKinds, cars, emptyBag, emptyPass, entryCost, orderCost, readPass, takeOrder, type RideId } from './safariKinds'
import { groundY, habitatAt, nearestRoad, safariGateX, safariLand, safariMiddleZ, setSafariOpen, stepOnLand, wadeY } from './safariLand'
import { giveRide, honk, makeSafari, pet, setDecoy, shock, stepIn, stepOut, stepSafari, throwFood, type Safari } from './safariSim'
import { canStand } from './safariSim.hot'

const run = (safari: Safari, seconds: number, each?: () => void, dt = 1 / 30) => {
  for (let t = 0; t < seconds; t += dt) {
    stepSafari(safari, dt)
    each?.()
  }
}
// Puts the visitor beside one animal, on foot or in a car, everyone else asleep.
function meet(id: Safari['animals'][number]['id'], ride: RideId = 'foot', gap = 6) {
  const safari = makeSafari()
  // One with open ground on the side where the visitor will stand.
  const animal = safari.animals.find((a) => a.id === id
    && [0, 1, 2, 3, 4].every((k) => canStand(a.kind, a.x + gap * k / 4, a.z) && Math.abs(groundY(a.x + gap * k / 4, a.z) - a.y) < 1.5))!
  safari.animals = [animal]
  safari.visitor.x = animal.x + gap
  safari.visitor.z = animal.z
  safari.visitor.y = groundY(animal.x + gap, animal.z)
  if (ride !== 'foot') {
    giveRide(safari, ride)
    Object.assign(safari.own!, { x: animal.x + gap, z: animal.z })
    stepIn(safari, safari.own)
    safari.drive.auto = false
  }
  return { safari, animal }
}

describe('the safari ticket desk', () => {
  it('charges the ticket once a day and a car once ever', () => {
    const order = { ride: 'volt' as const, packs: { ...emptyBag(), fruit: 2, shoes: 1 } }
    expect(orderCost(order, emptyPass(), 'a')).toBe(entryCost + 320 + 30 + 60)
    const pass = takeOrder(order, emptyPass(), 'a')
    expect(pass.bag).toMatchObject({ fruit: 10, shoes: 1 })
    expect(orderCost({ ride: 'volt', packs: emptyBag() }, pass, 'a')).toBe(0)
    expect(orderCost({ ride: 'volt', packs: emptyBag() }, pass, 'b')).toBe(entryCost)
    expect(orderCost({ ride: 'foot', packs: emptyBag() }, emptyPass(), 'a')).toBe(entryCost)
    expect(readPass(JSON.stringify(pass))).toEqual(pass)
  })
  it('reads a broken or hand-edited pass as owning nothing', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{"cars":"volt","ride":"volt","bag":{"fruit":-4,"fish":"x"}}']) expect(readPass(raw)).toEqual(emptyPass())
  })
})

describe('life on the safari', () => {
  it('fills every habitat with its own animals', () => {
    const { animals } = makeSafari()
    expect(animals.length).toBeGreaterThan(400)
    expect(new Set(animals.map(({ id }) => id)).size).toBe(animalIds.length)
    const home = animals.filter((a) => habitatAt(a.x, a.z) === animalKinds[a.id].home)
    expect(home.length).toBe(animals.length)
  })

  it('sends a predator after a walker, who is tossed, lands on dry ground and is let go', () => {
    const { safari, animal } = meet('sutu')
    let tossed = 0
    let hunted = false
    run(safari, 5, () => { hunted ||= safari.visitor.hunted; if (safari.visitor.inAir) tossed++ })
    expect(hunted).toBe(true)
    expect(tossed).toBeGreaterThan(10)
    expect(safari.visitor.inAir).toBe(false)
    expect(safari.visitor.y).toBeCloseTo(groundY(safari.visitor.x, safari.visitor.z), 3)
    expect(groundY(safari.visitor.x, safari.visitor.z)).toBeGreaterThan(wadeY - 0.05)
    expect(animal.mode).not.toBe('hunt')
  })

  it('lets every predator claw at a car, never the truck, and leaves the one inside alone', () => {
    for (const id of animalIds.filter((name) => animalKinds[name].fierce && !animalKinds[name].rams)) {
      const { safari } = meet(id, 'jeep', 4)
      run(safari, 9, () => expect(safari.visitor.inAir).toBe(false))
      expect(safari.own!.scars, id).toBeGreaterThan(2)
      const armoured = meet(id, 'truck', 4).safari
      run(armoured, 9)
      expect(armoured.own!.scars, id).toBe(0)
    }
  })

  it('has rhinos shove a jeep but bounce off the truck', () => {
    const moved = (ride: 'jeep' | 'truck') => {
      const { safari } = meet('tegiac', ride, 5)
      const { x, z } = safari.own!
      run(safari, 4)
      return Math.hypot(safari.own!.x - x, safari.own!.z - z)
    }
    expect(moved('jeep')).toBeGreaterThan(0.8)
    expect(moved('truck')).toBeLessThan(0.05)
  })

  it('drives predators off with the shock and the horn, and gives the shock time to recharge', () => {
    const { safari, animal } = meet('ho', 'volt', 5)
    run(safari, 1)
    expect(shock(safari)).toBe(true)
    expect(animal.mode).toBe('flee')
    expect(animal.puff).toBeGreaterThan(1)
    expect(shock(safari)).toBe(false)
    run(safari, 7.2)
    expect(shock(safari)).toBe(true)
    const walker = meet('gaunau')
    expect(honk(walker.safari)).toBe(false)
    walker.safari.bag.air = 1
    expect(honk(walker.safari)).toBe(true)
    expect(walker.animal.mode).toBe('flee')
    expect(walker.safari.bag.air).toBe(0)
  })

  it('leads predators away with fish and the blow-up zebra', () => {
    const toy = meet('ho', 'foot', 9)
    toy.safari.bag.zebra = 1
    expect(setDecoy(toy.safari)).toBe(true)
    run(toy.safari, 6, () => expect(toy.safari.visitor.inAir).toBe(false))
    expect(toy.animal.mode).toBe('play')
    const fed = meet('sutu', 'foot', 12)
    fed.safari.bag.fish = 1
    fed.safari.visitor.yaw = Math.PI / 2
    throwFood(fed.safari, true)
    let ate = false
    run(fed.safari, 3, () => { ate ||= fed.animal.mode === 'food' })
    expect(ate).toBe(true)
    expect(throwFood(fed.safari, true)).toBe(false)
  })

  it('tames plant eaters with fruit, after which they can be petted', () => {
    const { safari, animal } = meet('vang', 'foot', 12)
    safari.bag.fruit = 1
    safari.visitor.yaw = -Math.PI / 2
    throwFood(safari, false)
    run(safari, 8)
    expect(animal.tame).toBeGreaterThan(0)
    Object.assign(safari.visitor, { x: animal.x + 2, z: animal.z })
    expect(pet(safari)).toBe(true)
    expect(pet(meet('sutu', 'foot', 2).safari)).toBe(false)
  })

  it('has monkeys on the roof, and elephants that wash a scratched car', () => {
    const monkey = meet('khi', 'jeep', 5)
    run(monkey.safari, 4)
    expect(monkey.animal.mode).toBe('ride')
    expect(monkey.safari.own!.riders).toBe(1)
    stepOut(monkey.safari)
    run(monkey.safari, 0.2)
    expect(monkey.safari.cars.find((one) => one.id === 'jeep')!.riders).toBe(0)
    const elephant = meet('voi', 'jeep', 8)
    elephant.safari.own!.scars = 6
    run(elephant.safari, 3)
    expect(elephant.safari.own!.scars).toBe(0)
  })

  it('has penguins follow a walker in a line', () => {
    const { safari, animal } = meet('canhcut', 'foot', 5)
    run(safari, 8, () => { stepOnLand(safari.visitor, 0.05, 0, false) })
    expect(animal.place).toBe(0)
    expect(Math.hypot(animal.x - safari.visitor.x, animal.z - safari.visitor.z)).toBeLessThan(5)
  })

  it('drives itself from the desk over the bridge and all the way round, in every car', () => {
    const { road } = safariLand()
    for (const id of ['jeep', 'buggy', 'truck', 'volt'] as const) {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, id)
      stepIn(safari, safari.own)
      const seen = new Set<number>()
      let still = 0
      run(safari, 330, () => {
        const { x, z, speed } = safari.own!
        still = speed < 0.8 ? still + 1 : 0
        expect(still, `${id} stuck at ${x.toFixed()} ${z.toFixed()}`).toBeLessThan(90)
        if (x < safariGateX - 10) seen.add(Math.floor(nearestRoad(x, z) / road.length * 20))
      }, 1 / 20)
      expect(seen.size, id).toBe(20)
    }
  })

  it('limps when scratched too often and is mended at a hut', () => {
    const top = (scars: number) => {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, 'jeep')
      const [bend] = [safariLand().road[30]]
      Object.assign(safari.own!, { x: bend.x, z: bend.z, scars })
      stepIn(safari, safari.own)
      let best = 0
      run(safari, 8, () => { best = Math.max(best, safari.own!.speed) })
      return best
    }
    expect(top(0)).toBeGreaterThan(cars.jeep.speed * 0.9)
    expect(top(6)).toBeLessThan(cars.jeep.speed * 0.5)
    const safari = makeSafari()
    safari.animals = []
    giveRide(safari, 'jeep')
    const { stop } = safariLand().huts[2]
    Object.assign(safari.own!, { x: stop.x, z: stop.z, scars: 4 })
    stepIn(safari, safari.own)
    safari.drive.auto = false
    run(safari, 0.3)
    expect(safari.own!.scars).toBe(0)
  })

  it('keeps the bridge shut without a ticket, and cars out of the city', () => {
    setSafariOpen(false)
    const at = { x: -184, z: safariMiddleZ }
    for (let i = 0; i < 60; i++) stepOnLand(at, -0.2, 0, false)
    expect(at.x).toBeGreaterThan(-186.01)
    setSafariOpen(true)
    for (let i = 0; i < 60; i++) stepOnLand(at, -0.2, 0, false)
    expect(at.x).toBeLessThan(-190)
    const car = { x: -178, z: safariMiddleZ }
    for (let i = 0; i < 90; i++) stepOnLand(car, 0.2, 0, true)
    expect(car.x).toBeLessThan(-171)
  })
})
