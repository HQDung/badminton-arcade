import { describe, expect, it } from 'vitest'
import { animalIds, animalKinds, carIds, cars, emptyBag, emptyPass, entryCost, goodIds, goods, orderCost, pacing, owedForOldCars, readPass, rideCost, rideIds, shoesCost, takeOrder, type RideId } from './safariKinds'
import { groundY, habitatAt, safariBoomX, safariLanding, wentOut, habitats, nearestRoad, safariGateX, safariLand, safariMiddleZ, backAtGate, offBridge, roadPart, tripDone, setSafariOpen, stepOnLand, wadeY, surfaceAt } from './safariLand'
import { ford, surfaces } from './safariSurface'
import { answerOffer, endTrip, giveRide, headHome, honk, makeSafari, pet, setDecoy, shock, stepIn, stepOffer, stepOut, stepSafari, throwFood, wear, type Safari } from './safariSim'
import { canStand, onFoot, waterY } from './safariSim.hot'

const run = (safari: Safari, seconds: number, each?: () => void, dt = 1 / 30) => {
  for (let t = 0; t < seconds; t += dt) {
    stepSafari(safari, dt)
    each?.()
  }
}
// Puts the visitor beside one animal, on foot or in a car, everyone else asleep.
function meet(id: Safari['animals'][number]['id'], ride: RideId = 'foot', gap = 6) {
  const safari = makeSafari()
  // One with open ground on the side where the visitor will stand, or brought to such a
  // place close by when its kind lives on a slope.
  const open = (kind: Safari['animals'][number]['kind'], x: number, z: number) =>
    [0, 1, 2, 3, 4].every((k) => canStand(kind, x + gap * k / 4, z) && Math.abs(groundY(x + gap * k / 4, z) - groundY(x, z)) < 1.5)
  const all = safari.animals.filter((a) => a.id === id)
  // Level on its other side too, if there is such a one.
  const level = (x: number, z: number) => [-6, -4, -2].every((k) => Math.abs(groundY(x + k, z) - groundY(x, z)) < 1.5)
  let animal = all.find((a) => open(a.kind, a.x, a.z) && level(a.x, a.z)) ?? all.find((a) => open(a.kind, a.x, a.z))
  for (let k = 1; !animal && k < 4000; k++) {
    const x = all[0].homeX + Math.cos(k) * k * 0.03, z = all[0].homeZ + Math.sin(k) * k * 0.03
    if (habitatAt(x, z) === all[0].kind.home && open(all[0].kind, x, z)) animal = Object.assign(all[0], { x, z, y: groundY(x, z), homeX: x, homeZ: z, goalX: x, goalZ: z })
  }
  if (!animal) throw new Error(`no open ground for ${id}`)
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
  it('sells cars for less than 100 coins, and what every trip needs for next to nothing', () => {
    for (const id of carIds) expect(cars[id].cost, id).toBeLessThan(100)
    expect(entryCost).toBeLessThanOrEqual(10)
    for (const id of goodIds) expect(goods[id].cost, id).toBeLessThanOrEqual(10)
  })

  it('charges the ticket, the shoes and every car again on each visit', () => {
    const order = { ride: 'volt' as const, packs: { ...emptyBag(), fruit: 2 } }
    const full = entryCost + cars.volt.cost + 2 * goods.fruit.cost
    expect(orderCost(order, emptyPass(), 'a')).toBe(full)
    const pass = takeOrder(order, emptyPass(), 'a')
    expect(pass).toMatchObject({ ride: 'volt', paid: ['volt'], bag: { fruit: 10 }, inside: false })
    expect(readPass(JSON.stringify(pass))).toEqual(pass)
    // On the same visit what is paid for is theirs, and one can change between them.
    const none = emptyBag()
    expect(orderCost({ ride: 'volt', packs: none }, pass, 'a')).toBe(0)
    const both = takeOrder({ ride: 'shoes', packs: none }, pass, 'a')
    expect(both).toMatchObject({ ride: 'shoes', paid: ['volt', 'shoes'], bag: { fruit: 10 } })
    expect(orderCost({ ride: 'volt', packs: none }, both, 'a')).toBe(0)
    // Nothing outlasts its ticket.
    expect(orderCost(order, both, 'b')).toBe(full)
    expect(takeOrder({ ride: 'foot', packs: none }, both, 'b')).toEqual({ ...emptyPass(), day: 'b' })
  })

  it('sells running shoes as the cheapest ride', () => {
    expect(rideIds).toEqual(['foot', 'shoes', ...carIds])
    expect(rideCost('shoes')).toBeLessThan(entryCost)
    expect(orderCost({ ride: 'shoes', packs: emptyBag() }, emptyPass(), 'a')).toBe(entryCost + shoesCost)
  })

  it('reads a pass saved when shoes were in the bag and cars were kept', () => {
    const old = { day: 'a', ride: 'foot', cars: ['truck'], bag: { fruit: 5, shoes: 1 } }
    expect(readPass(JSON.stringify(old))).toEqual({ day: 'a', ride: 'shoes', paid: ['shoes', 'buggy'], bag: { ...emptyBag(), fruit: 5 }, inside: false })
    // A car kept from an earlier trip is paid for like any other.
    const kept = readPass(JSON.stringify({ day: '', ride: 'volt', cars: ['volt'], bag: {} }))
    expect(orderCost({ ride: 'volt', packs: emptyBag() }, kept, 'a')).toBe(entryCost + cars.volt.cost)
  })

  it('counts someone as out past the boom on foot, and off the bridge in a car', () => {
    expect(wentOut(safariGateX + 5, false)).toBe(false)
    expect(wentOut(safariBoomX - 1, false)).toBe(false)
    expect(wentOut(safariBoomX + 1.5, false)).toBe(true)
    expect(wentOut(safariBoomX + 1.5, true)).toBe(false)
    expect(wentOut(safariBoomX + 4, true)).toBe(true)
  })

  it('reads a broken or hand-edited pass as owning nothing', () => {
    for (const raw of [null, '', '{', 'null', '[]', '{"cars":"volt","ride":"volt","bag":{"fruit":-4,"fish":"x"}}']) expect(readPass(raw)).toEqual(emptyPass())
  })
})

describe('life on the safari', () => {
  it('has company by the road in every habitat', () => {
    const { road } = safariLand()
    const { animals } = makeSafari()
    for (const { id } of habitats) {
      const close = animals.filter((a) => habitatAt(a.x, a.z) === id && road.some((p) => Math.hypot(p.x - a.x, p.z - a.z) < 14))
      expect(close.length, id).toBeGreaterThan(5)
    }
    // And on both sides of it, all the way in and out again.
    for (const side of [-1, 1]) {
      let empty = 0
      let longest = 0
      road.forEach((p, i) => {
        const next = road[(i + 1) % road.length]
        const seen = p.x > safariGateX - 30 || animals.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 22 && ((a.x - p.x) * (next.z - p.z) - (a.z - p.z) * (next.x - p.x)) * side > 0)
        empty = seen ? 0 : empty + 2
        longest = Math.max(longest, empty)
      })
      expect(longest, `metres without an animal, side ${side}`).toBeLessThan(40)
    }
  })

  it('plays its tricks for a car that drives by, not only for one that stands', () => {
    for (const id of ['gautruc', 'trau', 'canhcut', 'cong', 'okapi'] as const) {
      const { safari, animal } = meet(id, 'jeep', 11)
      animal.wait = 0
      safari.own!.speed = 9
      let played = false
      run(safari, 0.6, () => { played ||= animal.act > 0 })
      expect(played, id).toBe(true)
    }
  })

  it('fills every habitat with its own animals', () => {
    const { animals } = makeSafari()
    expect(animals.length).toBeGreaterThan(260)
    expect(new Set(animals.map(({ id }) => id)).size).toBe(animalIds.length)
    const home = animals.filter((a) => habitatAt(a.x, a.z) === animalKinds[a.id].home)
    // A few gentle ones visit a neighbour, where the road would be empty without them.
    expect(home.length).toBeGreaterThan(animals.length * 0.9)
    expect(animals.filter((a) => a.kind.fierce && !home.includes(a))).toEqual([])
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

  it('lets every predator claw at a car, wears a dearer one less, and leaves the one inside alone', () => {
    for (const id of animalIds.filter((name) => animalKinds[name].fierce && !animalKinds[name].rams)) {
      const { safari } = meet(id, 'jeep', 4)
      run(safari, 9, () => expect(safari.visitor.inAir).toBe(false))
      expect(safari.own!.scars, id).toBeGreaterThanOrEqual(pacing.enough)
      // Then it has had its fun, and is gone for a good while.
      expect(safari.own!.scars, id).toBeLessThan(pacing.enough + 2)
    }
    // The price is what a car can take.
    const dearer = [...carIds].sort((a, b) => cars[a].cost - cars[b].cost)
    const worn = dearer.map((ride) => {
      const { safari } = meet('sutu', ride, 4)
      run(safari, 6)
      return wear(safari.own!)
    })
    for (let i = 1; i < worn.length; i++) {
      expect(cars[dearer[i]].armour, dearer[i]).toBeGreaterThan(cars[dearer[i - 1]].armour)
      expect(worn[i], dearer[i]).toBeGreaterThan(0)
      expect(worn[i], dearer[i]).toBeLessThan(worn[i - 1])
    }
  })

  it('sends a gentle animal in the way of a moving car flying, and it lands on its feet and runs', () => {
    for (const id of ['nai', 'voi', 'canhcut'] as const) {
      const { safari, animal } = meet(id, 'jeep', 2)
      const car = safari.own!
      const ram = (speed: number) => {
        Object.assign(animal, { x: car.x + Math.sin(car.yaw) * 2, z: car.z + Math.cos(car.yaw) * 2 })
        car.speed = speed
        run(safari, 1 / 60)
      }
      ram(0)
      expect(animal.inAir, `${id} beside a parked car`).toBe(false)
      ram(8)
      expect(animal.inAir, id).toBe(true)
      const from = { x: animal.x, z: animal.z }
      let top = 0
      run(safari, 0.6, () => { top = Math.max(top, animal.y - groundY(animal.x, animal.z)) })
      expect(top, id).toBeGreaterThan(1.2)
      run(safari, 1.2)
      expect(animal.inAir, id).toBe(false)
      expect(animal.over, id).toBe(0)
      expect(Math.hypot(animal.x - from.x, animal.z - from.z), id).toBeGreaterThan(2)
      expect(canStand(animal.kind, animal.x, animal.z), id).toBe(true)
    }
    const { safari, animal } = meet('sutu', 'jeep', 2)
    safari.own!.speed = 8
    run(safari, 0.5)
    expect(animal.inAir).toBe(false)
  })

  it('has rhinos shove a jeep but bounce off the buggy', () => {
    const moved = (ride: 'jeep' | 'buggy') => {
      const { safari } = meet('tegiac', ride, 5)
      const { x, z } = safari.own!
      run(safari, 4)
      return Math.hypot(safari.own!.x - x, safari.own!.z - z)
    }
    expect(moved('jeep')).toBeGreaterThan(0.8)
    expect(moved('buggy')).toBeLessThan(0.05)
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
    for (const id of carIds) {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, id)
      stepIn(safari, safari.own)
      const seen = new Set<number>()
      let still = 0
      run(safari, 540, () => {
        const { x, z, speed } = safari.own!
        still = speed < 0.8 ? still + 1 : 0
        expect(still, `${id} stuck at ${x.toFixed()} ${z.toFixed()}`).toBeLessThan(90)
        if (x < safariGateX - 10) seen.add(Math.floor(nearestRoad(x, z) / road.length * 20))
      }, 1 / 20)
      expect(seen.size, id).toBe(20)
    }
  })

  it('drives on over the bridge after a lap, whole or worn out, and only then', () => {
    for (const [id, scars] of [['jeep', 0], ['jeep', 6], ['buggy', 0], ['volt', 0], ['volt', 70]] as const) {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, id)
      const own = safari.own!
      const { road } = safariLand()
      const from = road.length - 40
      const [a, b] = [road[from], road[from + 2]]
      Object.assign(own, { x: a.x, z: a.z, y: a.y, yaw: Math.atan2(b.x - a.x, b.z - a.z), scars })
      stepIn(safari, own)
      const seen = new Set(Array.from({ length: 30 }, (_, i) => i))
      expect(tripDone(seen)).toBe(true)
      let still = 0
      let frame = 0
      run(safari, 120, () => {
        if (offBridge(own.x)) return
        if (frame++ % 5 === 0) headHome(safari, backAtGate(own.x, own.z) && tripDone(seen.add(roadPart(own.x, own.z))))
        still = own.speed < 0.5 ? still + 1 : 0
        expect(still, `${id} stuck at ${own.x.toFixed()} ${own.z.toFixed()}`).toBeLessThan(90)
      }, 1 / 20)
      expect(offBridge(own.x), `${id} ${scars}`).toBe(true)
      expect(Math.abs(own.z - safariMiddleZ), id).toBeLessThan(2)
    }
    // Stopped on the bridge it stays there.
    const safari = makeSafari()
    giveRide(safari, 'jeep')
    Object.assign(safari.own!, { x: safariGateX + 10, z: safariMiddleZ, yaw: Math.PI / 2 })
    stepIn(safari, safari.own)
    headHome(safari, true)
    safari.drive.auto = false
    headHome(safari, true)
    run(safari, 3)
    expect(safari.own!.x).toBeLessThan(safariGateX + 12)
    endTrip(safari)
    expect(safari.drive.home).toBe(false)
  })

  it('cruises a little faster than the jeep and pulls away only while a key is held', () => {
    const { road } = safariLand()
    const pace = (id: RideId, gas: number) => {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, id)
      const from = road.findIndex((_, i) => Array.from({ length: 26 }, (_, k) => road[(i + k) % road.length]).every(({ x, z }) => surfaces[surfaceAt(x, z)].id === 'earth'))
      const [a, b] = [road[from], road[from + 1]]
      Object.assign(safari.own!, { x: a.x, z: a.z, y: a.y, yaw: Math.atan2(b.x - a.x, b.z - a.z) })
      stepIn(safari, safari.own)
      let top = 0
      run(safari, 4, () => { safari.drive.gas = gas; top = Math.max(top, safari.own!.speed) })
      return top
    }
    const cruise = carIds.map((id) => pace(id, 0)), held = carIds.map((id) => pace(id, 1))
    expect(cruise[1]).toBeGreaterThan(cruise[0])
    expect(cruise[2]).toBeGreaterThan(cruise[1])
    expect(cruise[2]).toBeLessThan(cruise[0] * 1.15)
    expect(held[1]).toBeGreaterThan(cruise[1] * 1.15)
    expect(held[2]).toBeGreaterThan(cruise[2] * 1.25)
  })

  it('turns a paid truck into a buggy, and pays one back to whoever had both, once', () => {
    const saved = (cars: string[], ride: string) => JSON.stringify({ day: 'today', ride, cars, bag: emptyBag() })
    const both = readPass(saved(['jeep', 'buggy', 'truck'], 'truck'))
    expect(both).toEqual({ ...emptyPass(), day: 'today', ride: 'buggy', paid: ['jeep', 'buggy'] })
    expect(readPass(saved(['truck'], 'truck'))).toEqual({ ...emptyPass(), day: 'today', ride: 'buggy', paid: ['buggy'] })
    expect(owedForOldCars(saved(['buggy', 'truck'], 'truck'))).toBe(40)
    for (const kept of [JSON.stringify(both), saved(['truck'], 'truck'), saved(['buggy'], 'buggy'), null, '', '{', 'null', '{"cars":"buggy"}']) expect(owedForOldCars(kept)).toBe(0)
  })

  it('goes slower through mud, water, snow and sand than on dry earth, and fast again after', () => {
    const { road } = safariLand()
    const pace = (id: string) => {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, 'jeep')
      // The longest stretch of it.
      const kinds = road.map(({ x, z }) => surfaces[surfaceAt(x, z)].id)
      let best = 0, at = 0
      kinds.forEach((_, i) => { let k = 0; while (kinds[(i + k) % kinds.length] === id && k < 90) k++; if (k > best) { best = k; at = i } })
      const [a, b] = [road[at], road[at + 1]]
      Object.assign(safari.own!, { x: a.x, z: a.z, y: a.y, yaw: Math.atan2(b.x - a.x, b.z - a.z) })
      stepIn(safari, safari.own)
      let top = 0
      run(safari, 5, () => { top = Math.max(top, safari.own!.speed) })
      return top / cars.jeep.speed
    }
    expect(pace('earth')).toBeGreaterThan(0.95)
    expect(pace('mud')).toBeLessThan(0.6)
    expect(pace('snow')).toBeLessThan(0.75)
    expect(pace('sand')).toBeLessThan(0.8)
    expect(surfaces[ford].pace).toBeLessThan(0.6)
  })

  it('limps on slowly when scratched too often and is mended at a hut', () => {
    const top = (scars: number, ride: RideId = 'jeep') => {
      const safari = makeSafari()
      safari.animals = []
      giveRide(safari, ride)
      const [bend] = [safariLand().road[30]]
      Object.assign(safari.own!, { x: bend.x, z: bend.z, scars })
      stepIn(safari, safari.own)
      let best = 0
      run(safari, 8, () => { best = Math.max(best, safari.own!.speed) })
      return best
    }
    expect(top(0)).toBeGreaterThan(cars.jeep.speed * 0.9)
    expect(top(5)).toBeGreaterThan(cars.jeep.speed * 0.9)
    expect(top(6)).toBeGreaterThan(cars.jeep.speed * 0.3)
    expect(top(6)).toBeLessThan(cars.jeep.speed * 0.45)
    // Worn out, the two dearest are about as fast as a whole jeep.
    for (const id of ['buggy', 'volt'] as const) expect(top(cars[id].armour, id), id).toBeGreaterThan(cars.jeep.speed * 0.9)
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

describe('what each animal does by itself', () => {
  // Alone with a visitor who stands still beside it, ready to begin.
  const alone = (id: Safari['animals'][number]['id'], gap: number, ride: RideId = 'foot') => {
    const met = meet(id, ride, gap)
    met.animal.wait = 0
    met.animal.cool = 0
    return met
  }

  it('gives every plant eater or friend a trick or a habit of its own', () => {
    for (const id of animalIds) {
      const { trick, rides, races, sprays, follows, rams, bank } = animalKinds[id]
      expect(trick || rides || races || sprays || follows || rams || bank, id).toBeTruthy()
    }
  })

  it('keeps crocodiles in the swamp or on its edge, even on a hunt', () => {
    const wet = (a: Safari['animals'][number]) => groundY(a.x, a.z) - waterY(a.x, a.z)
    for (const a of makeSafari().animals) if (a.id === 'casau') expect(wet(a)).toBeLessThan(0.13)
    const { safari, animal } = alone('casau', 4)
    run(safari, 20, () => {
      Object.assign(safari.visitor, { x: safari.visitor.x + 0.05 })
      expect(wet(animal)).toBeLessThan(0.13)
    })
  })

  it('curls the pangolin into a ball that a kick sends rolling', () => {
    const { safari, animal } = alone('tete', 4)
    run(safari, 1)
    expect(animal.tuck).toBeGreaterThan(0.9)
    const from = { x: animal.x, z: animal.z }
    Object.assign(safari.visitor, { x: animal.x + 1, z: animal.z })
    run(safari, 2)
    expect(Math.hypot(animal.x - from.x, animal.z - from.z)).toBeGreaterThan(2)
    expect(animal.over).not.toBe(0)
    Object.assign(safari.visitor, { x: animal.x + 40 })
    run(safari, 6)
    expect(animal.tuck).toBeLessThan(0.1)
  })

  it('lets a shy saola come only to someone who stands still', () => {
    const { safari, animal } = alone('saola', 11)
    let near = Infinity
    run(safari, 12, () => { near = Math.min(near, Math.hypot(animal.x - safari.visitor.x, animal.z - safari.visitor.z)) })
    expect(near).toBeLessThan(3)
    expect(safari.met.has('saola')).toBe(true)
    const second = alone('saola', 7)
    run(second.safari, 1, () => { second.safari.visitor.x += second.safari.visitor.x > second.animal.x ? 0.05 : -0.05 })
    expect(second.animal.mode).toBe('flee')
  })

  it('has the kangaroo bounce a walker up, harmlessly', () => {
    const { safari } = alone('chuottui', 5)
    let up = false
    run(safari, 8, () => { up ||= safari.visitor.inAir })
    expect(up).toBe(true)
    run(safari, 3)
    expect(safari.visitor.inAir).toBe(false)
  })

  it('has the langur bring one piece of fruit, then wait a good while', () => {
    const { safari, animal } = alone('vooc', 5)
    run(safari, 10)
    expect(safari.bag.fruit).toBe(1)
    expect(animal.wait).toBeGreaterThan(40)
  })

  it('turns a predator belly up only after it was fed', () => {
    const { safari, animal } = alone('hotrang', 6)
    Object.assign(animal, { cool: 60 })
    run(safari, 1)
    expect(animal.over).toBe(0)
    animal.tame = 25
    animal.wait = 0
    run(safari, 1.5)
    expect(animal.over).toBeGreaterThan(2.5)
  })

  it('puts every kind into the album once a visitor is near, on foot or in a car', () => {
    const safari = makeSafari()
    const everyone = safari.animals
    giveRide(safari, 'buggy')
    const buggy = safari.own!
    for (const car of [null, buggy]) {
      for (const id of animalIds) {
        const animal = everyone.find((a) => a.id === id)!
        safari.animals = [animal]
        safari.met.clear()
        safari.visitor.car = car
        for (const at of [safari.visitor, buggy]) Object.assign(at, { x: animal.x + 30, z: animal.z })
        stepSafari(safari, 1 / 30)
        expect(safari.met.size, id).toBe(0)
        for (const at of [safari.visitor, buggy]) Object.assign(at, { x: animal.x + 15, z: animal.z })
        stepSafari(safari, 1 / 30)
        expect([...safari.met], id).toEqual([id])
      }
    }
  })

  it('ends every trick with the animal back on its feet', () => {
    for (const id of animalIds) {
      // Penguins hop only for a car.
      if (!animalKinds[id].trick || animalKinds[id].follows) continue
      const { safari, animal } = alone(id, Math.max(3, animalKinds[id].shy + 1.5))
      if (animalKinds[id].fierce) Object.assign(animal, { tame: 40, cool: 60 })
      let began = false
      run(safari, 12, () => { began ||= animal.act > 0 || animal.wait > 1 })
      expect(began, id).toBe(true)
      safari.visitor.x += 60
      run(safari, 3)
      expect([animal.act, animal.over, Math.round(animal.tuck), Math.round(animal.rear)].map(Math.abs), id).toEqual([0, 0, 0, 0])
    }
  })
})

it('drives itself round without jerking the wheel or the speed, worn or not', () => {
  for (const scars of [0, 5]) {
    const safari = makeSafari()
    safari.animals.length = 0
    giveRide(safari, 'jeep')
    const car = safari.own!
    const { road } = safariLand()
    Object.assign(car, { x: road[20].x, z: road[20].z, y: groundY(road[20].x, road[20].z), yaw: Math.atan2(road[22].x - road[20].x, road[22].z - road[20].z) })
    stepIn(safari, car)
    let { yaw, speed } = car
    let rate = 0
    let kicks = 0
    let off = 0
    for (let i = 0; i < 60 * 90; i++) {
      car.scars = scars
      stepSafari(safari, 1 / 60)
      const now = (car.yaw - yaw) * 60
      if (i > 120) {
        if (Math.abs(now - rate) > 0.15) kicks++
        expect(Math.abs(car.speed - speed)).toBeLessThan(0.3)
        const bend = road[nearestRoad(car.x, car.z)]
        off = Math.max(off, Math.hypot(bend.x - car.x, bend.z - car.z))
      }
      rate = now
      yaw = car.yaw
      speed = car.speed
    }
    expect(kicks).toBeLessThan(5)
    expect(off).toBeLessThan(6)
  }
})

describe('another car on the way', () => {
  // Drives itself towards the first hut and its parked jeep.
  const driving = () => {
    const safari = makeSafari()
    safari.animals.length = 0
    giveRide(safari, 'buggy')
    const own = safari.own!
    // Badly scratched, so that a whole jeep is the better car.
    own.scars = cars.buggy.armour - 2
    const parked = safari.cars[0]
    const { road } = safariLand()
    const at = nearestRoad(parked.x, parked.z) + road.length - 14
    const [a, b] = [road[at % road.length], road[(at + 2) % road.length]]
    Object.assign(own, { x: a.x, z: a.z, y: groundY(a.x, a.z), yaw: Math.atan2(b.x - a.x, b.z - a.z) })
    stepIn(safari, own)
    const go = (seconds: number, until = () => false) => {
      let frames = 0
      for (; frames < seconds * 60 && !until(); frames++) {
        stepSafari(safari, 1 / 60)
        if (frames % 12 === 0) stepOffer(safari)
      }
      return frames / 60
    }
    return { safari, own, parked, go }
  }

  it('asks early enough to answer, once each time it comes by, and then lets go', () => {
    const { safari, own, parked, go } = driving()
    go(20, () => safari.offer !== null)
    expect(safari.offer).toBe(parked)
    expect(Math.hypot(own.x - parked.x, own.z - parked.z)).toBeGreaterThan(15)
    expect(go(20, () => safari.offer === null)).toBeGreaterThan(2.5)
    // Not again while it is still near.
    for (let i = 0; i < 10; i++) stepOffer(safari)
    expect(safari.offer).toBeNull()
    expect(safari.visitor.car).toBe(own)
  })

  it('pulls up and swaps on yes, drives on by itself, and does not ask to swap back', () => {
    const { safari, own, parked, go } = driving()
    go(20, () => safari.offer !== null)
    answerOffer(safari, true)
    expect(safari.offer).toBeNull()
    expect(safari.visitor.car).toBe(own)
    expect(go(9, () => safari.visitor.car === parked)).toBeLessThan(8.5)
    expect(safari.visitor.car).toBe(parked)
    expect(safari.drive.auto).toBe(true)
    expect(safari.cars).toContain(own)
    go(1)
    expect(safari.offer).toBeNull()
  })

  it('asks in a limping car too, and swaps it', () => {
    const { safari, own, parked, go } = driving()
    own.scars = cars.buggy.armour
    go(40, () => safari.offer !== null)
    expect(safari.offer).toBe(parked)
    answerOffer(safari, true)
    go(12, () => safari.visitor.car === parked)
    expect(safari.visitor.car).toBe(parked)
  })

  it('asks only when the other car is worth it', () => {
    const { safari, own, go } = driving()
    own.scars = 0
    let asked = false
    go(12, () => (asked ||= safari.offer !== null))
    expect(asked).toBe(false)
  })

  it('leaves the predators behind with the old car, and nothing harms the new one for a while', () => {
    const { safari, animal } = meet('sutu', 'jeep', 5)
    const old = safari.own!
    old.scars = 5
    const other = safari.cars[0]
    Object.assign(other, { x: old.x + 3, z: old.z, y: old.y })
    run(safari, 1)
    expect(animal.mode).toBe('hunt')
    stepOffer(safari)
    expect(safari.offer).toBe(other)
    answerOffer(safari, true)
    stepOffer(safari)
    expect(safari.visitor.car).toBe(other)
    expect(animal.mode).not.toBe('hunt')
    // Even standing still right there.
    safari.drive.auto = false
    run(safari, pacing.show - 1, () => expect(safari.visitor.hunted).toBe(false))
    run(safari, pacing.fresh - pacing.show - 1, () => expect(other.scars).toBe(0))
  })

  it('stays in the car on no, and when the visitor steers away after a yes', () => {
    const no = driving()
    no.go(20, () => no.safari.offer !== null)
    answerOffer(no.safari, false)
    no.go(5)
    expect(no.safari.visitor.car).toBe(no.own)
    expect(no.safari.offer).toBeNull()
    const away = driving()
    away.go(20, () => away.safari.offer !== null)
    answerOffer(away.safari, true)
    Object.assign(away.safari.drive, { steer: 0, gas: -1 })
    away.go(3)
    expect(away.safari.swapTo).toBeNull()
    expect(away.safari.visitor.car).toBe(away.own)
  })

  it('never asks on foot or at the ticket desk, and ends the trip in any car', () => {
    const safari = makeSafari()
    const [parked] = safari.cars
    Object.assign(safari.visitor, { x: parked.x + 6, z: parked.z })
    stepOffer(safari)
    expect(safari.offer).toBeNull()
    giveRide(safari, 'jeep')
    const home = { x: parked.x, z: parked.z }
    Object.assign(parked, { x: -183, z: 30.2, scars: 3 })
    stepIn(safari, safari.own!)
    stepOffer(safari)
    expect(safari.offer).toBeNull()
    stepOut(safari)
    stepIn(safari, parked)
    endTrip(safari)
    expect(safari.visitor.car).toBeNull()
    expect(safari.own).toBeNull()
    expect(parked).toMatchObject({ ...home, scars: 0 })
  })
})

describe('the pace of a trip', () => {
  it('lets a visitor look round after the gate, then sends one predator at a time with a rest between', () => {
    const safari = makeSafari()
    giveRide(safari, 'buggy')
    stepIn(safari, safari.own!)
    let inside = -1, first = -1, ended = -1, rest = Infinity, meetings = 0, before = false
    let running = 0
    run(safari, 170, () => {
      if (inside < 0 && safari.visitor.x < safariGateX) inside = safari.time
      if (inside < 0) return
      const hunted = safari.visitor.hunted && !safari.mock
      const hunters = safari.animals.filter((a) => a.kind.fierce && (a.mode === 'hunt' || a.mode === 'ride'))
      expect(hunters.length).toBeLessThanOrEqual(hunters.every(({ id }) => id === 'sutu') ? 3 : 1)
      if (hunted && !before) {
        meetings++
        if (first < 0) first = safari.time - inside
        if (ended >= 0) rest = Math.min(rest, safari.time - ended)
      }
      if (before && !hunted) ended = safari.time
      before = hunted
      const beside = safari.animals.filter((a) => a.race > 0).length
      expect(beside).toBeLessThanOrEqual(pacing.racers)
      if (safari.time - inside < pacing.settle - 1) running = Math.max(running, beside)
    })
    expect(running, 'running along at the gate').toBe(0)
    expect(first).toBeGreaterThan(pacing.arrival - 1)
    expect(meetings, 'still an adventure').toBeGreaterThan(1)
    expect(rest).toBeGreaterThan(pacing.peace - 1)
  }, 30000)
})
describe('a hunt for show in a quiet while', () => {
  it('has every predator go for the car, which takes no harm and drives on as if alone', () => {
    for (const id of animalIds.filter((name) => animalKinds[name].fierce)) {
      const trip = (alone: boolean) => {
        const { safari, animal } = meet(id, 'jeep', 6)
        Object.assign(safari, { truce: 60, showIn: 0 })
        if (alone) safari.animals = []
        const car = safari.own!
        car.scars = 3
        let shows = 0, before = false
        run(safari, 25, () => {
          if (safari.visitor.hunted && !before) shows++
          before = safari.visitor.hunted
          if (before) expect(safari.mock, id).toBe(true)
          expect([car.scars, car.grip, car.whirl, car.frost, car.pushX, car.pushZ], id).toEqual([3, 1, 0, 0, 0, 0])
        })
        return { shows, animal, x: car.x, z: car.z }
      }
      const [show, alone] = [trip(false), trip(true)]
      expect(show.shows, id).toBe(1)
      expect(show.animal.mode, id).not.toBe('hunt')
      expect([show.x, show.z], id).toEqual([alone.x, alone.z])
    }
  })

  it('bites and claws beside a car at full speed', () => {
    const { safari, animal } = meet('sutu', 'jeep', 5)
    Object.assign(safari, { truce: 60, showIn: 0 })
    let scratches = 0
    safari.sound = (name) => { if (name === 'scratch') scratches++ }
    let fastest = 0
    safari.own!.speed = 9
    safari.drive.auto = true
    run(safari, 12, () => { if (animal.claw > 0 && Math.hypot(animal.x - safari.own!.x, animal.z - safari.own!.z) < 3.2) fastest = Math.max(fastest, safari.own!.speed) })
    expect(scratches).toBeGreaterThan(2)
    expect(fastest).toBeGreaterThan(5)
    expect(safari.own!.scars).toBe(0)
  })

  it('leaves someone on foot in peace', () => {
    const { safari } = meet('sutu', 'foot', 5)
    Object.assign(safari, { truce: 60, showIn: 0 })
    run(safari, 10, () => expect(safari.visitor.hunted || safari.visitor.inAir).toBe(false))
  })
})
describe('a way of its own for every predator', () => {
  const hunt = (id: Safari['animals'][number]['id'], ride: RideId, gap: number) => {
    const met = meet(id, ride, gap)
    Object.assign(met.animal, { mode: 'hunt', timer: 14, cool: 0 })
    met.animal.yaw = Math.PI / 2
    return met
  }
  it('has a lion stand in the way of the car', () => {
    const { safari, animal } = hunt('sutu', 'jeep', 6)
    animal.index = 0
    let held = false
    run(safari, 3.5, () => { held ||= safari.own!.grip < 1 || Math.hypot(animal.x - safari.own!.x - Math.sin(safari.own!.yaw) * 6.5, animal.z - safari.own!.z - Math.cos(safari.own!.yaw) * 6.5) < 2 })
    expect(held).toBe(true)
  })
  it('has a tiger leap on the roof, and let go when honked at or left alone', () => {
    const { safari, animal } = hunt('ho', 'jeep', 5)
    run(safari, 1)
    expect(animal.mode).toBe('ride')
    expect(animal.y).toBeGreaterThan(safari.own!.y + 1)
    expect(safari.visitor.hunted).toBe(true)
    run(safari, 2)
    expect(safari.own!.scars).toBeGreaterThan(0)
    honk(safari)
    run(safari, 2)
    expect(animal.mode).not.toBe('ride')
    expect(safari.own!.riders).toBe(0)
    expect(canStand(animal.kind, animal.x, animal.z)).toBe(true)
    const again = hunt('ho', 'jeep', 5)
    run(again.safari, 11)
    expect(again.safari.own!.riders).toBeLessThan(2)
  })
  it('has a polar bear throw a snowball at the windscreen, or at a walker', () => {
    const { safari } = hunt('gautrang', 'jeep', 8)
    let snowed = 0
    run(safari, 2.5, () => { snowed = Math.max(snowed, safari.own!.frost) })
    expect(snowed).toBeGreaterThan(3)
    expect(safari.own!.scars).toBe(0)
    const walk = hunt('gautrang', 'foot', 8)
    let tossed = false
    run(walk.safari, 1.8, () => { tossed ||= walk.safari.visitor.inAir })
    expect(tossed).toBe(true)
  })
  it('has a brown bear hold the car, and let it go again', () => {
    const { safari, animal } = hunt('gaunau', 'jeep', 2.8)
    let held = 0
    run(safari, 3, () => { if (animal.move > 0) held += 1 / 30 })
    expect(held).toBeGreaterThan(1)
    expect(animal.move).toBe(0)
  })
  it('has a crocodile drag the car, and a dragon spin it round', () => {
    const croc = hunt('casau', 'jeep', 3)
    const from = { ...croc.safari.own! }
    run(croc.safari, 1.4)
    expect(Math.hypot(croc.safari.own!.x - from.x, croc.safari.own!.z - from.z)).toBeGreaterThan(0.7)
    const dragon = hunt('rongdat', 'jeep', 3.2)
    const { yaw } = dragon.safari.own!
    run(dragon.safari, 2)
    expect(Math.abs(dragon.safari.own!.yaw - yaw)).toBeGreaterThan(1)
  })
  it('has a rhino run past one who steps out of its way', () => {
    const { safari, animal } = hunt('tegiac', 'foot', 9)
    run(safari, 1.15)
    safari.visitor.z += 6
    const { x } = animal
    let tossed = false
    run(safari, 1, () => { tossed ||= safari.visitor.inAir })
    expect(tossed).toBe(false)
    expect(Math.abs(animal.x - x)).toBeGreaterThan(5)
  })
  it('has a snow leopard pounce from far off', () => {
    const { safari, animal } = hunt('baotuyet', 'jeep', 7)
    let high = 0
    run(safari, 1.5, () => { high = Math.max(high, animal.up) })
    expect(high).toBeGreaterThan(0.8)
    expect(safari.own!.scars).toBeGreaterThan(0)
  })
})

it('is much faster on foot in running shoes, from the ticket desk on, and only while they are on', () => {
  const safari = makeSafari()
  const inside = safariGateX - 50, bridge = safariGateX + 20
  const bare = onFoot(safari, inside)
  expect(onFoot(safari, bridge)).toBe(0)
  giveRide(safari, 'shoes')
  expect(safari.own).toBeNull()
  expect(onFoot(safari, inside)).toBeGreaterThan(bare * 1.8)
  expect(onFoot(safari, bridge)).toBeGreaterThan(6)
  expect(onFoot(safari, safariLanding.x0 + 5)).toBeGreaterThan(6)
  expect(onFoot(safari, 0)).toBe(0)
  safari.worn = false
  expect(onFoot(safari, inside)).toBe(bare)
  // A new pair is on, even if the last one was taken off, and is gone when the trip is over.
  giveRide(safari, 'shoes')
  expect(onFoot(safari, inside)).toBeGreaterThan(bare * 1.8)
  endTrip(safari)
  expect(onFoot(safari, inside)).toBe(bare)
})

it('sends someone over to the visitor in every habitat, on foot and in a car', () => {
  const { road } = safariLand()
  for (const { id } of habitats) {
    const here = road.map((p, i) => ({ ...p, i })).filter(({ x, z }) => habitatAt(x, z) === id && x < safariGateX - 30)
    const came = (at: typeof here[number], ride: boolean) => {
      const safari = makeSafari()
      const next = road[(at.i + 2) % road.length]
      Object.assign(safari.visitor, { x: at.x, z: at.z, y: at.y })
      if (ride) {
        giveRide(safari, 'buggy')
        Object.assign(safari.own!, { x: at.x, z: at.z, y: at.y, yaw: Math.atan2(next.x - at.x, next.z - at.z) })
        stepIn(safari, safari.own)
      }
      const met = new Set<string>()
      const coming = new Set<Safari['animals'][number]>()
      run(safari, ride ? 14 : 24, () => {
        for (const a of safari.animals) {
          if (a.mode === 'visit') coming.add(a)
          else if (coming.delete(a) && a.tame > 5) met.add(a.id)
        }
      })
      return met.size
    }
    const spots = [0.2, 0.5, 0.8].map((k) => here[Math.floor(here.length * k)])
    expect(spots.reduce((sum, at) => sum + came(at, false), 0), `${id} on foot`).toBeGreaterThan(1)
    expect(spots.reduce((sum, at) => sum + came(at, true), 0), `${id} by car`).toBeGreaterThan(0)
  }
}, 60000)

describe('a quick run', () => {
  it('is never broken off by a predator, a monkey, a skunk or another car, in a car or on foot', () => {
    for (const id of animalIds) {
      for (const ride of ['jeep', 'foot'] as const) {
        const { safari, animal } = meet(id, ride, 5)
        Object.assign(safari, { truce: 0, showIn: 0 })
        const car = safari.own
        if (car) {
          Object.assign(safari.drive, { goal: true, goalX: car.x + 40, goalZ: car.z })
          car.speed = 6
        } else safari.run = true
        const before = car ? [car.scars, car.grip, car.whirl, car.frost, car.pushX, car.pushZ] : []
        run(safari, 10, () => {
          if (car) safari.drive.goal = true
          if (!car) expect(safari.visitor.inAir, id).toBe(false)
          expect(safari.visitor.hunted, id).toBe(false)
          expect(animal.mode, id).not.toBe('hunt')
          expect(animal.mode, id).not.toBe('ride')
          expect(safari.offer, id).toBeNull()
          if (car) expect([car.scars, car.grip, car.whirl, car.frost, car.pushX, car.pushZ], id).toEqual(before)
        })
      }
    }
  })

  it('is not asked about another car, and the pending question is dropped', () => {
    const { safari } = meet('sutu', 'jeep', 5)
    safari.animals = []
    const other = safari.cars.find((one) => one !== safari.own)!
    Object.assign(other, { x: safari.own!.x + 8, z: safari.own!.z })
    safari.own!.scars = 6
    stepOffer(safari)
    expect(safari.offer).toBe(other)
    safari.drive.goal = true
    stepOffer(safari)
    expect(safari.offer).toBeNull()
  })

  it('does not slow a car down for an animal in its way', () => {
    const speedAfterRam = (goal: boolean) => {
      const { safari, animal } = meet('nai', 'jeep', 2)
      const car = safari.own!
      Object.assign(animal, { x: car.x + Math.sin(car.yaw) * 2, z: car.z + Math.cos(car.yaw) * 2 })
      car.speed = 8
      safari.drive.goal = goal
      run(safari, 1 / 60)
      expect(animal.inAir).toBe(true)
      return car.speed
    }
    expect(speedAfterRam(false)).toBeLessThan(7)
    expect(speedAfterRam(true)).toBeGreaterThan(7.5)
  })
})
