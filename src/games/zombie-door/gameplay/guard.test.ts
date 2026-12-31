import { describe, expect, it } from 'vitest'
import { parkPlantIds, emptyFriends, openHearts, shakePlant, type ParkPlantId } from '../../../friends'
import { areas, bedSide, house, otherGate, otherRoute, otherX, settleOver, ways } from '../../../otherSide'
import { pace, rushesBegun, callOff, canStand, createGuard, restOf, restNow, drop, keep, lift, lostLand, mostCamped, placesLeft, toughOf, dropLight, dropOf, news, pick, putDown, reachOf, ring, stars, swing, type Foe, type Guard, type Level, type Mate } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor, prices } from './levels'

const all: Mate[] = parkPlantIds.map((id) => ({ id, hearts: 1, lent: false }))
const lent = matesFor(emptyFriends(), 1)
const run = (g: Guard, seconds: number) => { for (let i = Math.round(seconds * 60); i > 0; i--) stepGuard(g, 1 / 60) }
/** Places nobody can bring down. */
const sturdy = (g: Guard) => { g.tough = 1e6; for (const place of g.areas) place.hold = 1e6 }
const rich = (level: Level = levels[0]): Level => ({ ...level, light: 9999 })
/** Out of everybody's way, on the grass behind the house. */
const hide = (g: Guard) => { g.me.x = otherX + 12; g.me.z = -1.5 }
const out = (g: Guard) => g.foes.filter((f) => f.on && f.hp > 0).length

/** Zombies that hold still in the garden, with plenty of life, and one friend at its side. */
const spot = { x: otherX - 24.5, z: -44 }
function range(id: ParkPlantId, hearts: 1 | 2 | 3, at: readonly (readonly [dx: number, dz: number])[]) {
  const g = createGuard(rich({ ...levels[0], gap: 999, crowd: { size: 14, tough: 0 } }), [{ id, hearts, lent: false }])
  hide(g)
  pick(g, id)
  expect(putDown(g, spot.x, spot.z, 0)).toBe(true)
  ring(g)
  g.wait = 999
  const foes = at.map(([dx, dz], i): Foe => Object.assign(g.foes[i], { on: true, x: spot.x + dx, z: spot.z + dz, hp: 40, still: 99, way: 0, leg: 3, far: 20, kind: 'thuong' as const }))
  return { g, foes, post: g.posts[0] }
}
const lost = (foes: readonly Foe[]) => foes.map((f) => Math.round(40 - f.hp))

describe('the start of a wave', () => {
  it('nobody comes before it is started', () => {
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

  it('a level is one round: once the last has fallen it is won, with no count and nothing to press', () => {
    const g = createGuard({ ...levels[0], gap: 0.1 }, lent)
    hide(g)
    ring(g)
    run(g, 4)
    expect(g.sent).toBe(levels[0].crowd.size)
    for (const foe of g.foes) foe.hp = 0
    run(g, 2)
    expect(g.phase).toBe('won')
    expect(g.news & news.won).toBeTruthy()
    expect(ring(g)).toBe(false)
  })

  it('leaving calls the wave off, and it can be tried again', () => {
    const g = createGuard(rich(), all)
    pick(g, 'chuoi')
    putDown(g, otherX, -5, 0)
    const light = g.light
    ring(g)
    hide(g)
    run(g, 12)
    g.areas[1].hold = 0
    g.light += 100
    callOff(g)
    expect([g.phase, g.turn, placesLeft(g), g.light, out(g)]).toEqual(['calm', 0, 1, light, 0])
    expect(g.areas.every(({ hold }) => hold === g.tough)).toBe(true)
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
    for (const [x, z] of [[-3, -11.5], [9, -17], [-2.5, -35.6], [0, -58.6], [-21.5, -14], [24, -33]]) expect(canStand(g, otherX + x, z), `${x} ${z}`).toBe(true)
    // In a wall, on the bed, across the street, back in the city, and nowhere.
    for (const [x, z] of [[otherX - 5.5, -24], [otherX - 15.2, -16.2], [otherX, -70], [-47, -27], [NaN, -20]]) expect(canStand(g, x, z), `${x} ${z}`).toBe(false)
    pick(g, 'chuoi')
    expect(putDown(g, otherX, -25, 0)).toBe(true)
    pick(g, 'ot')
    expect(putDown(g, otherX + 1.1, -25, 0)).toBe(false)
    expect(g.carrying).toBe('ot')
    expect(putDown(g, otherX + 1.25, -25, 0)).toBe(true)
    expect(g.carrying).toBeNull()
  })

  it('stand as many as the light pays for, with something to throw for each of them', () => {
    const g = createGuard({ ...levels[0], light: 60 }, all)
    expect(pick(g, 'ot')).toBe(false)
    expect(pick(g, 'duaHau')).toBe(true)
    expect(g.light).toBe(60)
    putDown(g, otherX, -25, 0)
    expect(g.light).toBe(10)
    g.light = 9999
    for (let z = -20, n = 0; n < 40; z -= 1.3) for (let x = otherX - 26; n < 40 && x < otherX + 26; x += 1.3) {
      if (!canStand(g, x, z)) continue
      expect(pick(g, 'duaHau')).toBe(true)
      expect(putDown(g, x, z, 0)).toBe(true)
      n++
    }
    expect(keep(g)).toHaveLength(41)
    expect(g.shots.length).toBeGreaterThanOrEqual(82)
    expect(g.fires.length).toBeGreaterThanOrEqual(41)
    expect(g.drops.length).toBeGreaterThanOrEqual(123)
    expect(createGuard(rich(), all, 1, keep(g)).posts.filter((p) => p.on)).toHaveLength(41)
    expect(canStand(g, otherX, -5)).toBe(true)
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

  it('rest longer the more of one kind stand, much longer far from their own map, and alone as ever', () => {
    const g = createGuard({ ...levels[3], light: 1000 }, all)
    const place = (id: ParkPlantId, z: number) => { expect(pick(g, id)).toBe(true); expect(putDown(g, otherX - 3, z, 0)).toBe(true) }
    place('duaHau', -20)
    expect(restNow(g, 'duaHau')).toBe(restOf('duaHau', g.level))
    place('duaHau', -23); place('duaHau', -26)
    expect(restNow(g, 'duaHau')).toBeCloseTo(restOf('duaHau', g.level) * 1.6)
    // The price stays what it was, and another kind is not slowed by them.
    expect(g.light).toBe(1000 - 3 * prices.duaHau)
    place('ot', -29)
    expect(restNow(g, 'ot')).toBe(restOf('ot', g.level))
  })

  it('come back to where they were kept, while the light lasts', () => {
    const g = createGuard({ ...levels[0], light: 90 }, all.filter(({ id }) => id !== 'sen'), 1, [
      { id: 'chuoi', x: NaN, z: -25, yaw: 0 }, { id: 'duaHau', x: otherX - 5.5, z: -24, yaw: 0 }, { id: 'sen', x: otherX, z: -30, yaw: 0 },
      { id: 'chomChom', x: otherX, z: -25, yaw: 1 }, { id: 'chomChom', x: otherX, z: -28, yaw: 1 }, { id: 'ot', x: otherX + 5, z: -25, yaw: 0 }, { id: 'chuoi', x: otherX - 3.5, z: -25, yaw: 2 },
    ])
    expect(keep(g)).toEqual([{ id: 'chomChom', x: otherX, z: -25, yaw: 1 }, { id: 'chuoi', x: otherX - 3.5, z: -25, yaw: 2 }])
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

  it('aim at the one nearest themselves, not the one nearest the gate', () => {
    const { g, foes, post } = range('duaHau', 1, [[0, 5.5], [1, 0], [-7, 0]])
    Object.assign(foes[0], { far: 3 })
    run(g, 0.2)
    expect([post.aimX, post.aimZ].map((v) => +v.toFixed(2))).toEqual([foes[1].x, foes[1].z])
  })
})

describe('what each of them does', () => {
  it.each([[1, 3], [2, 5], [3, 7]] as const)('melon at %i hearts bursts into %i pieces, one zombie each', (hearts, pieces) => {
    const near = Array.from({ length: 9 }, (_, i) => [3 + i % 3 * 0.8, (i / 3 | 0) * 0.8 - 0.8] as const)
    const { g, foes, post } = range('duaHau', hearts, [...near, [7.2, 0]])
    // One throw, that is what is counted.
    while (!g.shots.some((shot) => shot.on)) run(g, 1 / 60)
    post.wait = 99
    run(g, 1.6)
    expect(lost(foes).reduce((a, b) => a + b, 0)).toBe(pieces)
    expect(Math.max(...lost(foes))).toBe(1)
    expect(lost(foes)[9]).toBe(0)
  })

  it.each([[1, 3], [2, 4], [3, 5]] as const)('chilli at %i hearts burns a ring of four metres round it for %i seconds', (hearts, seconds) => {
    const { g, foes, post } = range('ot', hearts, [[3.8, 0], [-3.8, 0], [0, -3.8], [1, 1], [4.3, 0], [0, 4.3]])
    run(g, 0.3)
    post.wait = 99
    run(g, 6)
    expect(lost(foes)).toEqual([seconds, seconds, seconds, seconds, 0, 0])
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

  it.each([[1, 2], [2, 3], [3, 4]] as const)('banana at %i hearts goes for the nearest, on to %i zombies in all, each the nearest to the last, and home', (hearts, many) => {
    // Nearest first: a bend no ring and no straight line would follow. The last stands outside its circle, right by the fifth.
    const { g, foes, post } = range('chuoi', hearts, [[2, 0], [3, 1], [2, 2.5], [0, 3.5], [-2, 4], [-3.5, 4]])
    run(g, 0.3)
    post.wait = 99
    run(g, 4)
    expect(lost(foes)).toEqual(foes.map((_, i) => i < many ? 1 : 0))
    expect(g.shots.some((shot) => shot.on)).toBe(false)
  })

  it('banana comes home after the only one there is, and follows whoever walks on', () => {
    const { g, foes, post } = range('chuoi', 3, [[3, 0]])
    while (!g.shots.some((shot) => shot.on)) run(g, 1 / 60)
    post.wait = 99
    foes[0].z += 2
    run(g, 0.3)
    expect(lost(foes)).toEqual([1])
    expect(g.shots.find((shot) => shot.on)?.back).toBe(true)
    run(g, 1)
    expect(lost(foes)).toEqual([1])
    expect(g.shots.some((shot) => shot.on)).toBe(false)
  })

  it('banana misses nobody on a slow phone', () => {
    const { g, foes, post } = range('chuoi', 3, [[4, 0], [-4, 0], [0, 4]])
    for (let t = 0; t < 5; t += 0.1) { stepGuard(g, 0.1); post.wait = 99 }
    expect(lost(foes)).toEqual([1, 1, 1])
  })

  it.each([['duaHau', 7], ['chomChom', 6], ['chuoi', 5], ['ot', 4]] as const)('%s touches nobody beyond its own circle of %i metres', (id, wide) => {
    expect(reachOf(id, 3)).toBe(wide)
    // One at the very edge draws it out; the others stand just beyond, close to the first.
    const { g, foes } = range(id, 3, [[wide - 0.1, 0], [wide + 0.2, 0.2], [wide + 0.3, -0.3]])
    run(g, 6)
    foes.forEach((f, i) => expect(f.hp < 40 || f.linked > 0, `${id} ${i}`).toBe(i === 0))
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
    run(g, 3.8)
    expect(g.drops.some((d) => d.on)).toBe(false)
    run(g, 0.4)
    expect(g.drops.filter((d) => d.on)).toHaveLength(hearts)
    const calm = createGuard(rich(), [{ id: 'sen', hearts, lent: false }])
    pick(calm, 'sen')
    putDown(calm, spot.x, spot.z, 0)
    run(calm, 30)
    expect(calm.drops.some((d) => d.on)).toBe(false)
  })
})

describe('a level from its start to its end', () => {
  it('gives more light to set up with at an easy level than at a hard one', () => {
    expect(levels.slice(0, 3).map((level) => level.light)).toEqual([475, 225, 200])
  })

  it('they trickle in, rush and leave a breath, more often the later the level of a map', () => {
    for (const level of levels) {
      const { gaps, ends, rushAt } = pace(level, () => 0.5)
      expect(gaps, `level ${level.id}`).toHaveLength(level.crowd.size)
      expect(ends.at(-1)).toBe(level.crowd.size)
      ends.forEach((end, i) => {
        const from = ends[i - 1] ?? 0, mean = (list: number[]) => list.reduce((sum, gap) => sum + gap, 0) / list.length
        // In the rush they come at least twice as fast as before it.
        // Out of holes they come in packs, each told of first; only those of a pack come closer in a rush.
        const within = (list: number[], first: number) => level.holes ? list.filter((_, k) => (first + k) % 5) : list
        expect(mean(within(gaps.slice(rushAt[i] + 1, end), rushAt[i] + 1)), `level ${level.id}`).toBeLessThan(mean(within(gaps.slice(from + 1, rushAt[i]), from + 1)) / (level.holes ? 1.5 : 2))
        if (i) expect(gaps[from]).toBeGreaterThan(level.holes ? 5 : level.gap * 4)
      })
    }
    expect(levels.slice(0, 3).map(({ rushes }) => rushes)).toEqual([1, 2, 3])
    for (const level of levels) expect(level.rushes, `level ${level.id}`).toBe(Math.max(1, Math.min(4, level.rushes)))
  })

  it('sends every strong one there is, in the rushes, and the chief last of all', () => {
    for (const level of levels) {
      const { kinds, ends, rushAt } = createGuard(level, []), { size, tough, hat = 0, bucket = 0, fast = 0, big = 0, boss = 0 } = level.crowd, many = (kind: string) => kinds.filter((one) => one === kind).length
      expect([kinds.length, many('toc'), many('non'), many('xo'), many('nhanh'), many('to'), many('trum')], `level ${level.id}`).toEqual([size, tough, hat, bucket, fast, big, boss])
      if (boss) expect(kinds.at(-1)).toBe('trum')
      const strong = (list: readonly string[]) => list.filter((kind) => kind !== 'thuong').length / list.length
      ends.forEach((end, i) => expect(strong(kinds.slice(rushAt[i], end)), `level ${level.id}`).toBeGreaterThanOrEqual(strong(kinds.slice(ends[i - 1] ?? 0, rushAt[i]))))
    }
  })

  it('grows harder for one alone from level 2 on, and leaves the first level as it was', () => {
    for (const level of levels.slice(0, 1)) expect([level.drop, level.bites, level.thick, level.weary]).toEqual([undefined, undefined, undefined, undefined])
    for (const level of levels.slice(1)) {
      expect(level.thick, `level ${level.id}`).toBeGreaterThan(1.5)
      expect(level.weary, `level ${level.id}`).toBeGreaterThan(1.5)
      expect(dropOf(level)).toBeLessThan(dropLight)
      expect(createGuard(level, []).areas[0].hold).toBe(level.bites)
    }
  })

  it('a tougher zombie takes more and is pushed less far', () => {
    const push = (thick: number) => {
      const g = createGuard({ ...levels[3], thick }, [])
      hide(g)
      ring(g)
      while (!g.foes[0].on) stepGuard(g, 0.05)
      const foe = g.foes[0], from = foe.x
      Object.assign(foe, { still: 9, pushX: 7, pushZ: 0 })
      for (let i = 0; i < 20; i++) stepGuard(g, 0.05)
      return [foe.hp, Math.abs(foe.x - from)]
    }
    const [soft, tough] = [push(1), push(2)]
    expect(tough[0]).toBe(soft[0] * 2)
    expect(tough[1]).toBeCloseTo(soft[1] / 2)
  })

  it('says when a rush begins, and after it wakes friends and pays for what is held', () => {
    const g = createGuard(rich({ ...levels[1], gap: 0.5 }), all)
    hide(g)
    pick(g, 'chuoi')
    putDown(g, otherX - 24, -44, 0)
    sturdy(g)
    ring(g)
    while (g.sent <= g.rushAt[0]) run(g, 0.05)
    expect(g.news & news.rush).toBeTruthy()
    expect(rushesBegun(g)).toBe(1)
    g.posts[0].asleep = true
    while (g.sent < g.ends[0]) run(g, 0.05)
    const { light } = g
    expect(g.turn).toBe(0)
    while (!g.turn) run(g, 0.05)
    expect([g.posts[0].asleep, g.phase, g.light]).toEqual([false, 'wave', light + 30])
  })

  it('comes on while one has a friend in hand, who stays in hand, and stops when one walks out', () => {
    const g = createGuard(rich(), lent)
    hide(g)
    ring(g)
    pick(g, 'chuoi')
    run(g, 6)
    expect([g.phase, g.carrying]).toEqual(['wave', 'chuoi'])
    drop(g)
    callOff(g)
    run(g, 30)
    expect(g.phase).toBe('calm')
  })
})

describe('what the screen needs to know', () => {
  it('when a place has just fallen', () => {
    const g = createGuard({ ...levels[1], gap: 999 }, lent)
    hide(g)
    ring(g)
    for (const place of g.areas) place.hold = 1
    expect(g.struck).toBeGreaterThan(5)
    while (placesLeft(g) === 3) stepGuard(g, 1 / 30)
    expect(g.struck).toBeLessThan(0.1)
    run(g, 2)
    expect(g.struck).toBeGreaterThan(1.9)
  })

  it('how long each friend needs before its next go', () => {
    const rests = ['duaHau', 'chuoi', 'chomChom', 'sauRieng', 'ot', 'sen'].map((id) => restOf(id as ParkPlantId, levels[0]))
    ;[0.8 * 0.35, 1 * 0.35, 1.2 * 0.35 / 1.05, 2.6, 1.6 * 0.35 / 1.05, 4].forEach((rest, i) => expect(rests[i]).toBeCloseTo(rest))
    // The smell stops them for two seconds, so it leaves them a moment to walk on: a wave always ends.
    expect(restOf('sauRieng', levels[1])).toBeGreaterThan(2)
  })
})

describe('a chilli that burns again and again', () => {
  it('keeps the one ring alight and does not pile up fires', () => {
    const { g } = range('ot', 3, [[2, 0]])
    run(g, 7)
    expect(g.fires.filter((fire) => fire.on)).toHaveLength(1)
  })
})

describe('light', () => {
  it('comes sooner from the lotus at an easy level than at a hard one', () => {
    expect(levels.slice(0, 3).map((level) => level.lotus)).toEqual([4, 5, 6])
    const g = createGuard({ ...levels[2], light: 500 }, [{ id: 'sen', hearts: 1, lent: false }])
    pick(g, 'sen')
    putDown(g, spot.x, spot.z, 0)
    expect(g.posts[0].wait).toBe(6)
  })

  it('every zombie leaves a drop, which comes by itself from anywhere', () => {
    const { g, foes } = range('sen', 1, [[3, 0], [4, 1], [5, 2], [6, 3]])
    const light = g.light
    foes.forEach((f) => { f.hp = 0 })
    run(g, 0.1)
    const drops = g.drops.filter((d) => d.on)
    expect(drops).toHaveLength(4)
    // Far off in the garden, even knocked down: it lies a moment to be seen, then flies over.
    Object.assign(g.me, { x: otherX - 25, z: -55, down: 4 })
    const from = drops.map(({ x, z }) => [x, z])
    run(g, 0.3)
    expect(drops.map(({ x, z }) => [x, z])).toEqual(from)
    expect(g.light).toBe(light)
    run(g, 2.5)
    expect(g.light).toBe(light + 100)
    expect(g.news & news.drop).toBeTruthy()
    expect(drops.some((d) => d.on)).toBe(false)
  })

  it('still on its way is gathered when the wave is over', () => {
    const { g, foes } = range('sen', 1, [[3, 0], [4, 1]]), light = g.light
    foes.forEach((f) => { f.hp = 0 })
    run(g, 0.1)
    g.sent = 14
    run(g, 1)
    // And ten for the one lane this level holds.
    expect(g.light).toBe(light + 50 + 10)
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

  it('goes to bed after three bites, and the places stay as they are', () => {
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
    expect([g.me.down, g.me.power, g.me.x, g.me.z, placesLeft(g)]).toEqual([0, 3, bedSide.x, bedSide.z, 1])
    expect(g.news & news.woke).toBeTruthy()
  })

  it('mends indoors only', () => {
    const g = createGuard(levels[0], lent)
    g.me.power = 1
    hide(g)
    run(g, 10)
    expect(g.me.power).toBe(1)
    Object.assign(g.me, { x: otherX, z: -18 })
    run(g, 2.6)
    expect(g.me.power).toBe(2)
    run(g, 9)
    expect(g.me.power).toBe(3)
  })

  it('is not bitten through a wall', () => {
    const g = createGuard(levels[0], lent)
    ring(g)
    g.wait = 999
    Object.assign(g.me, { x: house.outer.x0 + 0.45, z: -19.5 })
    Object.assign(g.foes[0], { on: true, x: house.outer.x0 - 0.45, z: -19.5, hp: 99, way: 1, leg: 4 })
    run(g, 3)
    expect(g.me.power).toBe(3)
  })
})

describe('winning and losing', () => {
  it('stars say how little the places were bitten', () => {
    for (const [held, of] of [[1, 3], [0.7, 3], [0.5, 2], [0.2, 1]] as const) {
      const g = createGuard({ ...levels[1], crowd: { size: 1, tough: 0 } }, lent)
      ring(g)
      g.sent = 1
      for (const place of g.areas) place.hold = g.tough * held
      stepGuard(g, 1 / 60)
      expect([g.phase, stars(g)], `${held}`).toEqual(['won', of])
    }
  })

  it('there are as many places as the level says, and each of few takes more', () => {
    expect([0, 1, 2, 3].map((i) => placesLeft(createGuard(levels[i], [])))).toEqual([1, 3, 3, 2])
    expect(toughOf(levels[0], 1)).toBeGreaterThan(toughOf(levels[0], 2))
    expect(toughOf(levels[0], 2)).toBeGreaterThan(toughOf(levels[0], 3))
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

describe('the places to hold', () => {
  const [middle, left] = areas
  /** A wave under way with nobody of it sent yet. */
  function wave(level: Level = levels[1], mates: readonly Mate[] = []) {
    const g = createGuard(rich(level), mates)
    hide(g)
    ring(g)
    g.wait = 999
    return g
  }
  const foe = (g: Guard, at: { x: number; z: number }, way: number, leg: number, n = 0) => Object.assign(g.foes[n], { on: true, x: at.x, z: at.z, hp: 99, way, leg, side: 0, best: Infinity, stuck: 0, kind: 'thuong' as const })

  /** One zombie beside the left place, which is one bite from falling. */
  function falling(g: Guard) {
    g.areas[1].hold = 1
    return foe(g, { x: left.lamp.x + 0.6, z: left.lamp.z - 0.6 }, 1, 7)
  }

  it('a zombie on its way bites a place until it falls, and stays there', () => {
    const g = wave(), z = foe(g, { x: left.lamp.x + 1, z: left.lamp.z - 1 }, 1, 7)
    run(g, 3)
    expect(g.areas[1].hold).toBeGreaterThan(0)
    expect(g.areas[1].hold).toBeLessThan(g.tough)
    expect(g.news & news.taken).toBe(0)
    run(g, 8)
    expect(g.areas.map(({ hold }) => hold > 0)).toEqual([true, false, true])
    expect(g.news & news.taken).toBe(news.taken)
    expect(g.phase).toBe('wave')
    run(g, 6)
    expect(z.camp).toBe(1)
    expect(Math.hypot(z.x - left.lamp.x, z.z - left.lamp.z)).toBeLessThan(2)
  })

  it('a few stay at a fallen place, all others go for one that still stands and never for the gate', () => {
    const g = wave(), crowd = [falling(g), ...[1, 2, 3, 4].map((n) => foe(g, { x: left.lamp.x + 0.6 - n * 0.3, z: left.lamp.z - 1 - n * 0.3 }, 1, 7, n))]
    run(g, 2)
    expect(crowd.filter(({ camp }) => camp === 1)).toHaveLength(mostCamped)
    for (let t = 0; t < 60 && g.areas[0].hold === g.tough && g.areas[2].hold === g.tough; t += 1 / 60) {
      stepGuard(g, 1 / 60)
      expect(crowd.every(({ on, z }) => on && z < -1)).toBe(true)
    }
    expect(Math.min(g.areas[0].hold, g.areas[2].hold)).toBeLessThan(g.tough)
  })

  it('a lost lane is lost for good: friends come home with their light, none can be put there, and no blow lands', () => {
    const g = createGuard(rich(levels[1]), all), { light } = g
    hide(g)
    pick(g, 'duaHau')
    expect(putDown(g, spot.x, spot.z, 0)).toBe(true)
    ring(g)
    g.wait = 999
    const z = falling(g)
    Object.assign(z, { still: 0 })
    g.posts[0].wait = 99
    run(g, 2)
    expect(g.areas[1].hold).toBe(0)
    expect([g.posts.some(({ on }) => on), g.light]).toEqual([false, light])
    expect(lostLand(g, left.lamp.x, left.lamp.z - 5)).toBe(true)
    expect(canStand(g, spot.x, spot.z)).toBe(false)
    // Neither a racket nor whoever throws from the next lane can do anything to them.
    const { hp } = z
    Object.assign(g.me, { x: z.x, z: z.z + 1, yaw: 0 })
    for (let i = 0; i < 5; i++) { swing(g); run(g, 0.7); g.me.power = 3 }
    expect(z.hp).toBe(hp)
    // Standing by it brings nothing back.
    z.on = false
    Object.assign(g.me, { x: left.lamp.x + 1, z: left.lamp.z })
    run(g, 5)
    expect(g.areas[1].hold).toBe(0)
  })

  it('is lost with the last place, whoever is ahead goes first, and nobody passes the gate before', () => {
    const g = wave(), z = falling(g)
    g.areas[0].hold = g.areas[2].hold = 0
    run(g, 0.3)
    expect(g.phase).toBe('wave')
    run(g, 2)
    expect([g.phase, g.through, stars(g), z.on]).toEqual(['lost', 0, 0, true])
  })

  it('the round ends though some still stand at a place they took', () => {
    const g = wave()
    falling(g)
    run(g, 2)
    g.sent = g.level.crowd.size
    run(g, 0.1)
    expect(g.phase).toBe('won')
  })

  it('whoever is still to come sets out from the street, though their lane was taken', () => {
    const g = wave()
    g.areas[1].hold = 0
    g.order.fill(1)
    g.wait = 0
    stepGuard(g, 1 / 60)
    expect(g.foes.find((f) => f.on)!.z).toBeCloseTo(ways[1][0].z, 0)
  })

  it('every place stands again when the round is over, and each that held brings ten light', () => {
    const g = wave()
    g.areas[0].hold = 0
    g.areas[2].hold = 1
    g.sent = g.level.crowd.size
    const { light } = g
    stepGuard(g, 1 / 60)
    expect(g.phase).toBe('won')
    expect(g.light).toBe(light + 20)
    expect(g.areas.every(({ hold }) => hold === g.tough)).toBe(true)
  })

  it('leaving in the middle lights them all again', () => {
    const g = wave()
    g.areas[0].hold = 0
    callOff(g)
    expect(g.areas.every(({ hold }) => hold === g.tough)).toBe(true)
  })

  it('come by one lane at first, then by all three, and at last by none: each by itself', () => {
    const by = (level: Level) => [...new Set(createGuard(level, [], 5).order)].sort()
    expect(by(levels[0])).toEqual([0])
    expect(by(levels[1])).toEqual([0, 1, 2])
    expect(by(levels[2])).toHaveLength(levels[2].crowd.size)
  })
})

describe('a whole level', () => {
  it.each(levels)('level $id ends, whoever stands in the doors', (level) => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = createGuard(rich(level), all, seed)
      const later: Record<number, number[][]> = { 3: [[0, -10], [0, -20], [-18, -9], [18, -9], [-24, -40], [24, -40]], 4: [[0, -10], [0, -20], [-11, -24], [11, -24], [0, -40], [0, -50]], 5: [[0, -6], [0, -20], [-14, -18], [14, -18], [-20, -34], [20, -34]], 11: [[0, -24], [0, -40], [4, -16], [0, -12], [-12, -20], [8, -28]] }
      const at = later[level.map] ?? [[0, -33], [0, -36], [0, -15], [0, -12], level.map === 1 ? [-11, -24.2] : [-11, -20], level.map === 1 ? [11, -14.6] : [8, -30]]
      all.forEach(({ id }, i) => { pick(g, id); putDown(g, otherX + at[i][0], at[i][1], 0) })
      expect(keep(g)).toHaveLength(6)
      g.me.x = otherX
      g.me.z = -31
      expect(ring(g)).toBe(true)
      for (let t = 0; t < 300 && g.phase === 'wave'; t += 1 / 30) stepGuard(g, 1 / 30)
      expect(g.phase, `level ${level.id} seed ${seed}: ${JSON.stringify(g.foes.filter((f) => f.on).map((f) => [f.x - otherX, f.z, f.way, f.leg]))}`).not.toBe('wave')
    }
  }, 60_000)

  it('level 1 can be held with the friends one is lent', () => {
    expect(lent.map(({ id }) => id)).toEqual(['duaHau', 'chuoi', 'ot'])
    for (let seed = 1; seed <= 10; seed++) {
      const g = createGuard(levels[0], lent, seed)
      for (const [id, x, z] of [['chuoi', -2, -5], ['duaHau', 2, -5], ['ot', 0, -8]] as const) { expect(pick(g, id)).toBe(true); expect(putDown(g, otherX + x, z, Math.PI)).toBe(true) }
      ring(g)
      play(g, 300)
      expect(stars(g), `seed ${seed}: ${g.phase}`).toBeGreaterThanOrEqual(2)
    }
  }, 60_000)

  it('level 1 is lost when nobody does anything', () => {
    const g = createGuard(levels[0], lent)
    Object.assign(g.me, { x: otherX - 4, z: -15 })
    for (let wave = 0; wave < 2 && ring(g); wave++) { for (let t = 0; t < 180 && g.phase === 'wave'; t += 1 / 30) stepGuard(g, 1 / 30) }
    expect(g.phase).toBe('lost')
  })
})

describe('who may come along', () => {
  it('keeps the melon from the start, and lends the other two of the first three at level 1', () => {
    expect(matesFor(emptyFriends(), 2)).toEqual([{ id: 'duaHau', hearts: 1, lent: false }])
    const won = { ...openHearts(emptyFriends()), chapter: 2 as const }
    const withChilli = shakePlant(won, 'ot')
    expect(matesFor(withChilli, 4)).toEqual([{ id: 'ot', hearts: 1, lent: false }, { id: 'duaHau', hearts: 1, lent: false }])
    expect(matesFor(withChilli, 1).map(({ id }) => id)).toEqual(['duaHau', 'chuoi', 'ot'])
  })
})
