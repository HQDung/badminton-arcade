import { describe, expect, it } from 'vitest'
import { emptyFriends, openHearts, shakePlant, type ParkPlantId } from '../../../friends'
import { bedSide, house, otherGate, otherRoute, otherX, settleOver, ways } from '../../../otherSide'
import { callOff, canStand, createGuard, drop, keep, lampCount, lift, mostPosts, news, pick, putDown, ring, stars, swing, type Foe, type Guard, type Level, type Mate } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor, prices } from './levels'

const all: Mate[] = (Object.keys(prices) as ParkPlantId[]).map((id) => ({ id, hearts: 1, lent: false }))
const lent = matesFor(emptyFriends(), 1)
const run = (g: Guard, seconds: number) => { for (let i = Math.round(seconds * 60); i > 0; i--) stepGuard(g, 1 / 60) }
const rich = (level: Level = levels[0]): Level => ({ ...level, light: 9999 })
/** Out of everybody's way, on the grass behind the house. */
const hide = (g: Guard) => { g.me.x = otherX + 12; g.me.z = -1.5 }
const out = (g: Guard) => g.foes.filter((f) => f.on && f.hp > 0).length

/** Zombies that hold still in the garden, with plenty of life, and one friend at its side. */
const spot = { x: otherX - 6, z: -24 }
function range(id: ParkPlantId, hearts: 1 | 2 | 3, at: readonly (readonly [dx: number, dz: number])[]) {
  const g = createGuard(rich({ ...levels[0], gap: 999, waves: [{ size: 14, tough: 0 }] }), [{ id, hearts, lent: false }])
  hide(g)
  pick(g, id)
  expect(putDown(g, spot.x, spot.z, 0)).toBe(true)
  ring(g)
  g.wait = 999
  const foes = at.map(([dx, dz], i): Foe => Object.assign(g.foes[i], { on: true, x: spot.x + dx, z: spot.z + dz, hp: 40, still: 99, way: 0, leg: 3, far: 20, kind: 'thuong' as const }))
  return { g, foes, post: g.posts[0] }
}
const lost = (foes: readonly Foe[]) => foes.map((f) => Math.round(40 - f.hp))

describe('the bell', () => {
  it('nobody comes before the bell', () => {
    const g = createGuard(levels[0], lent)
    hide(g)
    run(g, 120)
    expect(out(g)).toBe(0)
    expect(g.phase).toBe('calm')
    expect(ring(g)).toBe(true)
    expect(g.news & news.rung).toBeTruthy()
    expect(ring(g)).toBe(false)
    run(g, 5)
    expect(out(g)).toBeGreaterThan(0)
  })

  it('the next wave waits for the bell again', () => {
    const g = createGuard({ ...levels[0], gap: 0.1 }, lent)
    hide(g)
    ring(g)
    run(g, 4)
    for (const foe of g.foes) foe.hp = 0
    run(g, 2)
    expect([g.phase, g.wave]).toEqual(['calm', 1])
    expect(g.news & news.waveDone).toBeTruthy()
    run(g, 60)
    expect(out(g)).toBe(0)
    expect(ring(g)).toBe(true)
  })

  it('leaving calls the wave off, and it can be tried again', () => {
    const g = createGuard(rich(), all)
    pick(g, 'chuoi')
    putDown(g, otherX, -5, 0)
    g.lamps = 2
    const light = g.light
    ring(g)
    hide(g)
    run(g, 12)
    g.lamps = 1
    g.light += 100
    callOff(g)
    expect([g.phase, g.wave, g.lamps, g.light, out(g)]).toEqual(['calm', 0, 2, light, 0])
    expect(keep(g).map(({ id }) => id)).toEqual(['chuoi'])
    expect(ring(g)).toBe(true)
  })

  it('a long pause moves nothing far', () => {
    const a = createGuard(levels[0], lent), b = createGuard(levels[0], lent)
    for (const g of [a, b]) { hide(g); ring(g); run(g, 3) }
    stepGuard(a, 60)
    stepGuard(b, 0.1)
    expect([a.foes[0].x, a.foes[0].z]).toEqual([b.foes[0].x, b.foes[0].z])
  })
})

describe('friends on guard', () => {
  it('stand anywhere, apart', () => {
    const g = createGuard(rich(), all)
    for (const [x, z] of [[-3, -11.5], [3, -17], [-2.5, -20.4], [0, -30], [-15.5, -20], [16, -30]]) expect(canStand(g, otherX + x, z), `${x} ${z}`).toBe(true)
    // In a wall, on the bed, across the street, back in the city, and nowhere.
    for (const [x, z] of [[otherX - 6.4, -12], [otherX - 4.9, -11], [otherX, -43], [-47, -27], [NaN, -20]]) expect(canStand(g, x, z), `${x} ${z}`).toBe(false)
    pick(g, 'chuoi')
    expect(putDown(g, otherX, -25, 0)).toBe(true)
    pick(g, 'ot')
    expect(putDown(g, otherX + 1.1, -25, 0)).toBe(false)
    expect(g.carrying).toBe('ot')
    expect(putDown(g, otherX + 1.25, -25, 0)).toBe(true)
    expect(g.carrying).toBeNull()
  })

  it('are one of each, twelve at most, and paid for', () => {
    const g = createGuard({ ...levels[0], light: 60 }, all)
    expect(pick(g, 'ot')).toBe(false)
    expect(pick(g, 'duaHau')).toBe(true)
    expect(g.light).toBe(60)
    putDown(g, otherX, -25, 0)
    expect(g.light).toBe(10)
    g.light = 500
    expect(pick(g, 'duaHau')).toBe(false)
    g.posts.forEach((p, i) => Object.assign(p, { on: true, x: otherX - 20 + i * 1.3, z: -30, id: 'sen' }))
    expect(g.posts).toHaveLength(mostPosts)
    expect(pick(g, 'ot')).toBe(false)
    expect(canStand(g, otherX, -5)).toBe(false)
  })

  it('give all the light back when lifted, and are not lifted during a wave', () => {
    const g = createGuard({ ...levels[0], light: 100 }, all)
    pick(g, 'ot')
    putDown(g, otherX, -25, 0)
    expect(lift(g, 0)).toBe(true)
    expect([g.light, g.carrying, g.posts[0].on]).toEqual([100, 'ot', false])
    putDown(g, otherX, -25, 0)
    ring(g)
    expect(lift(g, 0)).toBe(false)
    expect(g.posts[0].on).toBe(true)
  })

  it('go back when the one carrying them falls, leaves or lets go', () => {
    const g = createGuard({ ...levels[0], light: 100 }, all)
    pick(g, 'ot')
    drop(g)
    expect([g.carrying, g.light]).toEqual([null, 100])
    pick(g, 'ot')
    callOff(g)
    expect([g.carrying, g.light]).toEqual([null, 100])
    ring(g)
    pick(g, 'ot')
    g.me.power = 1
    Object.assign(g.foes[0], { on: true, x: g.me.x + 0.8, z: g.me.z, hp: 3 })
    run(g, 0.8)
    expect(g.me.down).toBeGreaterThan(0)
    expect([g.carrying, g.light]).toEqual([null, 100])
    expect(pick(g, 'ot')).toBe(false)
  })

  it('come back to where they were kept, while the light lasts', () => {
    const g = createGuard({ ...levels[0], light: 90 }, all.filter(({ id }) => id !== 'sen'), 1, [
      { id: 'chuoi', x: NaN, z: -25, yaw: 0 }, { id: 'duaHau', x: otherX - 6.4, z: -12, yaw: 0 }, { id: 'sen', x: otherX, z: -30, yaw: 0 },
      { id: 'chomChom', x: otherX, z: -25, yaw: 1 }, { id: 'chomChom', x: otherX, z: -28, yaw: 1 }, { id: 'ot', x: otherX + 5, z: -25, yaw: 0 }, { id: 'chuoi', x: otherX - 5, z: -25, yaw: 2 },
    ])
    expect(keep(g)).toEqual([{ id: 'chomChom', x: otherX, z: -25, yaw: 1 }, { id: 'chuoi', x: otherX - 5, z: -25, yaw: 2 }])
    expect(g.light).toBe(90 - prices.chomChom - prices.chuoi)
  })

  it('sleep after three bites and wake with the next calm', () => {
    const { g, foes, post } = range('sen', 1, [[0.8, 0]])
    foes[0].still = 0
    run(g, 6)
    expect(post.asleep).toBe(true)
    for (const foe of g.foes) foe.hp = 0
    g.sent = 14
    run(g, 0.5)
    expect([g.phase, post.asleep, post.hits]).toEqual(['won', false, 0])
  })

  it('aim at the one nearest the gate', () => {
    const { g, foes, post } = range('duaHau', 1, [[1, 0], [0, 5.5], [-7, 0]])
    Object.assign(foes[1], { far: 3 })
    run(g, 0.2)
    expect([post.aimX, post.aimZ].map((v) => +v.toFixed(2))).toEqual([foes[1].x, foes[1].z])
  })
})

describe('what each of them does', () => {
  it.each([[1, 3], [2, 5], [3, 7]] as const)('melon at %i hearts bursts into %i pieces, one zombie each', (hearts, pieces) => {
    const near = Array.from({ length: 9 }, (_, i) => [3 + i % 3 * 0.8, (i / 3 | 0) * 0.8 - 0.8] as const)
    const { g, foes } = range('duaHau', hearts, [...near, [7.2, 0]])
    run(g, 1.6)
    expect(lost(foes).reduce((a, b) => a + b, 0)).toBe(pieces)
    expect(Math.max(...lost(foes))).toBe(1)
    expect(lost(foes)[9]).toBe(0)
  })

  it.each([[1, 3], [2, 4], [3, 5]] as const)('chilli at %i hearts burns a line for %i seconds', (hearts, seconds) => {
    const { g, foes, post } = range('ot', hearts, [[3, 0], [7.5, 0], [5, 1], [-3, 0], [9, 0]])
    run(g, 0.3)
    post.wait = 99
    run(g, 6)
    expect(lost(foes)).toEqual([seconds, seconds, 0, 0, 0])
  })

  it.each([[1, 2], [2, 3], [3, 4]] as const)('durian at %i hearts stops everybody within %i metres for two seconds', (hearts, wide) => {
    const { g, foes, post } = range('sauRieng', hearts, [[wide - 0.2, 0], [0, -(wide - 0.2)], [wide + 0.3, 0]])
    foes.forEach((f) => { f.still = 0 })
    g.me.x = otherX + 12
    run(g, 0.12)
    post.wait = 99
    expect(foes.map((f) => f.still > 1.9)).toEqual([true, true, false])
    const x = foes[0].x
    run(g, 1.8)
    expect(foes[0].x).toBe(x)
    run(g, 0.6)
    expect(foes[0].x).not.toBe(x)
  })

  it.each([1, 2, 3] as const)('banana at %i hearts hits as many on the way home as on the way out', (hearts) => {
    const { g, foes, post } = range('chuoi', hearts, [[2, 0], [3.5, 0.3], [5, -0.3], [6.5, 0], [3, 2]])
    run(g, 0.3)
    post.wait = 99
    run(g, 0.7)
    expect(lost(foes).reduce((a, b) => a + b, 0)).toBe(hearts)
    run(g, 2)
    expect(lost(foes).reduce((a, b) => a + b, 0)).toBe(hearts * 2)
    expect(lost(foes)[4]).toBe(0)
  })

  it.each([[1, 3], [2, 4], [3, 5]] as const)('rambutan at %i hearts sticks %i together, and hurting one hurts them all', (hearts, bunch) => {
    const { g, foes, post } = range('chomChom', hearts, [[3, 0], [3.8, 0], [3, 0.8], [3.8, 0.8], [3, -0.8], [3.8, -0.8], [7, 0]])
    run(g, 0.3)
    post.wait = 99
    run(g, 0.7)
    const stuck = foes.filter((f) => f.linked > 0)
    expect(stuck).toHaveLength(bunch)
    expect(foes[6].linked).toBe(0)
    Object.assign(g.me, { x: stuck[0].x, z: stuck[0].z + 1.2, yaw: 0 })
    foes.filter((f) => f !== stuck[0]).forEach((f) => { f.x += f.linked > 0 ? 5 : 9 })
    swing(g)
    run(g, 0.3)
    expect(foes.map((f) => Math.round(40 - f.hp))).toEqual(foes.map((f) => f.linked > 0 ? 1 : 0))
    run(g, 5)
    expect(foes.some((f) => f.linked > 0)).toBe(false)
  })

  it.each([1, 2, 3] as const)('lotus at %i hearts lets go as many drops, and only while they come', (hearts) => {
    const { g } = range('sen', hearts, [])
    run(g, 9.2)
    expect(g.drops.filter((d) => d.on)).toHaveLength(hearts)
    const calm = createGuard(rich(), [{ id: 'sen', hearts, lent: false }])
    pick(calm, 'sen')
    putDown(calm, spot.x, spot.z, 0)
    run(calm, 30)
    expect(calm.drops.some((d) => d.on)).toBe(false)
  })
})

describe('light', () => {
  it('one in every two zombies leaves a drop, picked up by walking near', () => {
    const { g, foes } = range('sen', 1, [[3, 0], [4, 1], [5, 2], [6, 3]])
    const light = g.light
    foes.forEach((f) => { f.hp = 0 })
    run(g, 0.1)
    const drops = g.drops.filter((d) => d.on)
    expect(drops).toHaveLength(2)
    Object.assign(g.me, { x: drops[0].x + 1.1, z: drops[0].z })
    run(g, 0.05)
    expect(g.light).toBe(light + 25)
    expect(g.news & news.drop).toBeTruthy()
  })

  it('left on the ground is gathered when the wave is over', () => {
    const { g, foes } = range('sen', 1, [[3, 0], [4, 1]]), light = g.light
    foes.forEach((f) => { f.hp = 0 })
    run(g, 0.1)
    g.sent = 14
    run(g, 1)
    expect(g.light).toBe(light + 25)
    expect(g.drops.some((d) => d.on)).toBe(false)
  })
})

describe('the player', () => {
  it('hits half a ring in front with the racket', () => {
    const { g, foes } = range('sen', 1, [[8, -1.5], [8, 1.5], [8, -1.7], [9.4, -0.2]])
    Object.assign(g.me, { x: spot.x + 8, z: spot.z, yaw: 0 })
    expect(swing(g)).toBe(true)
    expect(swing(g)).toBe(false)
    run(g, 0.1)
    expect(lost(foes)).toEqual([0, 0, 0, 0])
    run(g, 0.1)
    expect(lost(foes)).toEqual([1, 0, 0, 1])
    expect(g.news & news.hit).toBeTruthy()
    run(g, 0.8)
    expect(spot.z - foes[0].z).toBeCloseTo(2.6, 1)
    expect(swing(g)).toBe(true)
  })

  it('goes to bed after three bites, and the lamps stay as they are', () => {
    const g = createGuard(levels[0], lent)
    ring(g)
    g.wait = 999
    Object.assign(g.me, { x: otherX + 10, z: -25 })
    Object.assign(g.foes[0], { on: true, x: otherX + 10.8, z: -25, hp: 99, way: 0, leg: 3 })
    let seconds = 0
    while (!g.me.down && seconds < 20) { run(g, 1 / 60); seconds += 1 / 60 }
    expect(seconds).toBeGreaterThan(3)
    expect(seconds).toBeLessThan(5)
    expect(g.news & news.knocked).toBeTruthy()
    g.foes[0].on = false
    g.news = 0
    run(g, 3.9)
    expect(g.me.down).toBeGreaterThan(0)
    expect(swing(g)).toBe(false)
    run(g, 0.2)
    expect([g.me.down, g.me.power, g.me.x, g.me.z, g.lamps]).toEqual([0, 3, bedSide.x, bedSide.z, lampCount])
    expect(g.news & news.woke).toBeTruthy()
  })

  it('mends indoors only', () => {
    const g = createGuard(levels[0], lent)
    g.me.power = 1
    hide(g)
    run(g, 10)
    expect(g.me.power).toBe(1)
    Object.assign(g.me, { x: otherX, z: -11 })
    run(g, 2.6)
    expect(g.me.power).toBe(2)
    run(g, 9)
    expect(g.me.power).toBe(3)
  })

  it('is not bitten through a wall', () => {
    const g = createGuard(levels[0], lent)
    ring(g)
    g.wait = 999
    Object.assign(g.me, { x: house.outer.x0 + 0.45, z: -13 })
    Object.assign(g.foes[0], { on: true, x: house.outer.x0 - 0.45, z: -13, hp: 99, way: 1, leg: 4 })
    run(g, 3)
    expect(g.me.power).toBe(3)
  })
})

describe('the gate', () => {
  it('loses one lamp for each that gets through', () => {
    for (const through of [0, 1, 2, 3] as const) {
      const g = createGuard({ ...levels[0], waves: [{ size: 3, tough: 0 }] }, lent)
      hide(g)
      ring(g)
      g.sent = 3
      for (let i = 0; i < 3; i++) Object.assign(g.foes[i], { on: true, x: otherGate.x, z: -1.6 - i, way: 0, leg: ways[0].length - 1, hp: i < through ? 3 : 0 })
      run(g, 6)
      expect(g.lamps).toBe(3 - through)
      expect(g.phase).toBe(through === 3 ? 'lost' : 'won')
      expect(stars(g)).toBe(through === 3 ? 0 : 3 - through)
      expect(!!(g.news & news.lamp)).toBe(through > 0)
    }
  })
})

/** Walks to the zombie nearest the gate and swings, as a player would. */
function play(g: Guard, seconds: number) {
  let way: { x: number; z: number }[] = [], ask = 0
  for (let t = 0; t < seconds && g.phase === 'wave'; t += 1 / 30) {
    const { me } = g
    if (!me.down) {
      let foe: Foe | undefined
      for (const f of g.foes) if (f.on && f.hp > 0 && (!foe || f.far < foe.far)) foe = f
      const goal = foe ?? { x: otherX, z: -6 }, off = Math.hypot(goal.x - me.x, goal.z - me.z)
      if ((ask -= 1 / 30) <= 0) { way = otherRoute({ x: me.x, z: me.z }, goal); ask = 0.4 }
      while (way.length > 1 && Math.hypot(way[0].x - me.x, way[0].z - me.z) < 0.2) way.shift()
      const to = off < 1.3 ? goal : way[0] ?? goal, dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz) || 1
      me.yaw = Math.atan2(-dx, -dz)
      if (off > 1.2) { const at = settleOver({ x: me.x + dx / d * Math.min(d, 4.1 / 30), z: me.z + dz / d * Math.min(d, 4.1 / 30) }); me.x = at.x; me.z = at.z }
      if (foe && off < 1.5) swing(g)
    }
    stepGuard(g, 1 / 30)
  }
}

describe('a whole level', () => {
  it('every wave ends, whoever stands in the doors', () => {
    for (const level of levels) for (let seed = 1; seed <= 20; seed++) {
      const g = createGuard(rich(level), all, seed)
      const at = [[0, -20.4], [0, -17.6], [0, -10.4], [0, -7.6], [2.6, -14.9], [-1.3, -21]]
      all.forEach(({ id }, i) => { pick(g, id); putDown(g, otherX + at[i][0], at[i][1], 0) })
      expect(keep(g)).toHaveLength(6)
      g.me.x = otherX
      g.me.z = -23
      for (let wave = 0; wave < level.waves.length; wave++) {
        g.lamps = 99
        expect(ring(g)).toBe(true)
        for (let t = 0; t < 180 && g.phase === 'wave'; t += 1 / 30) stepGuard(g, 1 / 30)
        expect(g.phase, `level ${level.id} seed ${seed} wave ${wave}: ${JSON.stringify(g.foes.filter((f) => f.on).map((f) => [f.x - otherX, f.z, f.way, f.leg]))}`).not.toBe('wave')
      }
      expect(g.phase).toBe('won')
    }
  }, 60_000)

  it('level 1 can be held with the friends one is lent', () => {
    expect(lent.map(({ id }) => id)).toEqual(['chuoi', 'duaHau', 'ot'])
    for (let seed = 1; seed <= 10; seed++) {
      const g = createGuard(levels[0], lent, seed)
      for (const [id, x, z] of [['chuoi', -2, -5], ['duaHau', 2, -5], ['ot', 0, -8]] as const) { expect(pick(g, id)).toBe(true); expect(putDown(g, otherX + x, z, Math.PI)).toBe(true) }
      for (let wave = 0; wave < 3 && ring(g); wave++) play(g, 180)
      expect(stars(g), `seed ${seed}: ${g.phase}, ${g.lamps} lamps`).toBeGreaterThanOrEqual(2)
    }
  }, 60_000)

  it('level 1 is lost when nobody does anything', () => {
    const g = createGuard(levels[0], lent)
    Object.assign(g.me, { x: otherX - 4, z: -15 })
    for (let wave = 0; wave < 3 && ring(g); wave++) { for (let t = 0; t < 180 && g.phase === 'wave'; t += 1 / 30) stepGuard(g, 1 / 30) }
    expect(g.phase).toBe('lost')
  })
})

describe('who may come along', () => {
  it('lends three at level 1, and a melon to whoever has nobody that fights', () => {
    expect(matesFor(emptyFriends(), 2)).toEqual([{ id: 'duaHau', hearts: 1, lent: true }])
    const won = openHearts(emptyFriends())
    const withChilli = shakePlant(won, 'ot')
    expect(matesFor(withChilli, 2)).toEqual([{ id: 'ot', hearts: 1, lent: false }])
    expect(matesFor(withChilli, 1).map(({ id, lent: l }) => [id, l])).toEqual([['ot', false], ['chuoi', true], ['duaHau', true]])
  })
})
