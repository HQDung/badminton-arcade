import { describe, expect, it } from 'vitest'
import { emptyFriends, openHearts, parkPlantIds, shakePlant, waterPlant, type ParkPlantId } from '../../../friends'
import { canPlant, createBattle, lanes, plantAt, plantCost, shoot, takeDrop, type Battle, type Foe, type LevelRules } from './battle'
import { stepBattle } from './battle.hot'
import { laneLevels, teamFor } from './levels'

const run = (b: Battle, seconds: number) => { for (let i = Math.round(seconds * 60); i > 0; i--) stepBattle(b, 1 / 60) }

// A field of zombies that hold still, with plenty of life, and one plant's fruit.
function range(id: ParkPlantId, hearts: 1 | 2 | 3, at: readonly (readonly [lane: number, z: number])[]) {
  const b = createBattle({ id: 1, gap: 999, waves: [{ size: 3, tough: 0 }] }, [{ id, hearts }])
  b.wait = 999
  const foes = at.map(([lane, z], i): Foe => Object.assign(b.foes[i], { on: true, lane, x: lanes[lane], z, hp: 40, still: 0, kind: 'thuong' as const }))
  return { b, foes }
}
const hold = (foes: Foe[]) => foes.forEach((f) => { f.still = 99 })
const lost = (foes: Foe[]) => foes.map((f) => Math.round(40 - f.hp))
const throwAt = (b: Battle, lane: number, z: number) => shoot(b, { lane, x: lanes[lane], z })

describe('the six park plants', () => {
  it.each([[1, 3], [2, 5], [3, 7]] as const)('melon at %i hearts bursts into %i pieces over three lanes', (hearts, pieces) => {
    const { b, foes } = range('duaHau', hearts, [[1, -8], [0, -8], [2, -8], [0, -14]])
    hold(foes)
    throwAt(b, 1, -8)
    run(b, 0.8)
    const all = lost(foes)
    expect(all.reduce((a, c) => a + c, 0)).toBe(2 + pieces)
    expect(all[0]).toBeGreaterThanOrEqual(3)
    expect(Math.min(all[1], all[2])).toBeGreaterThanOrEqual(1)
    expect(all[3]).toBe(0)
  })

  it.each([[1, 3], [2, 4], [3, 5]] as const)('chilli at %i hearts burns its lane for %i seconds', (hearts, seconds) => {
    const { b, foes } = range('ot', hearts, [[1, -8], [1, -15], [0, -8]])
    hold(foes)
    throwAt(b, 1, -8)
    run(b, 7)
    expect(lost(foes)).toEqual([2 + seconds, seconds, 0])
    expect(b.fire[1]).toBeLessThanOrEqual(0)
  })

  it.each([[1, 1], [2, 2], [3, 3]] as const)('durian at %i hearts makes them stop for four seconds, farther each time', (hearts, stopped) => {
    const { b, foes } = range('sauRieng', hearts, [[1, -8], [1, -12], [1, -19]])
    throwAt(b, 1, -8)
    run(b, 0.72)
    expect(foes.filter((f) => f.still > 3.8)).toHaveLength(stopped)
    expect(lost(foes)).toEqual([2, 0, 0])
    const z = foes[0].z
    run(b, 3.5)
    expect(foes[0].z).toBe(z)
    run(b, 1)
    expect(foes[0].z).toBeGreaterThan(z)
  })

  it.each([1, 2, 3] as const)('banana at %i hearts hits as many on the way back as on the way out', (hearts) => {
    const { b, foes } = range('chuoi', hearts, [[1, -6], [1, -9], [1, -12], [0, -6]])
    hold(foes)
    throwAt(b, 1, -6)
    run(b, 0.8)
    expect(lost(foes).filter((n) => n === 2)).toHaveLength(hearts)
    run(b, 0.8)
    expect(lost(foes).reduce((a, c) => a + c, 0)).toBe(hearts * 4)
    expect(lost(foes)[3]).toBe(0)
  })

  it('banana hits a lone zombie twice', () => {
    const { b, foes } = range('chuoi', 1, [[1, -6]])
    hold(foes)
    throwAt(b, 1, -6)
    run(b, 1.6)
    expect(lost(foes)).toEqual([4])
  })

  it.each([[1, 3], [2, 4], [3, 5]] as const)('rambutan at %i hearts sticks %i together, and one hit hurts them all', (hearts, stuck) => {
    const { b, foes } = range('chomChom', hearts, [[1, -8], [0, -8], [2, -9], [1, -11], [0, -14], [2, -19]])
    hold(foes)
    throwAt(b, 1, -8)
    run(b, 0.8)
    expect(foes.filter((f) => f.linked > 0)).toHaveLength(stuck)
    expect(lost(foes).reduce((a, c) => a + c, 0)).toBe(2)
    // The second bunch lands on one of them, and every one of them feels it once.
    run(b, 0.1)
    throwAt(b, 1, -8)
    run(b, 0.72)
    expect(lost(foes).filter((n) => n >= 2)).toHaveLength(stuck)
    expect(lost(foes)[0]).toBe(4)
    run(b, 6)
    expect(foes.some((f) => f.linked > 0)).toBe(false)
  })

  it('does not let a fire run round a bunch over and over', () => {
    const { b, foes } = range('chomChom', 1, [[1, -8], [1, -9], [0, -8]])
    hold(foes)
    foes.forEach((f) => { f.linked = 9 })
    b.fire[1] = 1
    run(b, 1.1)
    expect(lost(foes)).toEqual([1, 1, 1])
  })

  it.each([1, 2, 3] as const)('lotus at %i hearts lets go of that many drops every ten seconds', (hearts) => {
    const { b } = range('sen', hearts, [])
    b.glow = 999
    expect(b.sling.every((s) => s === null)).toBe(true)
    plantAt(b, 'sen', 0.4, 0.3)
    run(b, 9.8)
    expect(b.drops.filter((d) => d.on)).toHaveLength(0)
    run(b, 0.4)
    expect(b.drops.filter((d) => d.on)).toHaveLength(hearts)
  })
})

describe('who comes along', () => {
  const open = openHearts(emptyFriends())
  const onlyLotus = shakePlant(open, 'sen')
  it('lends a melon to whoever has no fruit', () => {
    expect(teamFor(emptyFriends(), [])).toEqual([{ id: 'duaHau', hearts: 1 }])
    expect(teamFor(onlyLotus, ['sen'])).toEqual([{ id: 'sen', hearts: 1 }, { id: 'duaHau', hearts: 1 }])
    expect(teamFor(emptyFriends(), ['ot'])).toEqual([{ id: 'duaHau', hearts: 1 }])
  })
  it('takes at most four, once each, with the hearts they have', () => {
    const all = parkPlantIds.reduce(shakePlant, open)
    expect(teamFor(waterPlant(all, 'ot'), ['ot', 'ot', 'sen', 'chuoi', 'duaHau', 'chomChom']))
      .toEqual([{ id: 'ot', hearts: 2 }, { id: 'sen', hearts: 1 }, { id: 'chuoi', hearts: 1 }, { id: 'duaHau', hearts: 1 }])
  })
})

// Players for trying the laneLevels out. Each acts every `every` seconds.
type Player = { every: number; miss: number; plants: boolean }
const ordinary: Player = { every: 2.5, miss: 0.35, plants: true }
const shooter: Player = { every: 2.5, miss: 0.35, plants: false }
const idle: Player = { every: 999, miss: 1, plants: false }

function play(level: LevelRules, player: Player, seed: number) {
  const b = createBattle(level, teamFor(emptyFriends(), []), seed)
  let state = seed * 7919 + 13, next = 2
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  for (let t = 0; b.phase === 'play' && t < 600; t += 0.05) {
    stepBattle(b, 0.05)
    if (t < next) continue
    next += player.every
    if (player.plants) {
      b.drops.forEach((_, i) => takeDrop(b, i))
      if (b.light >= plantCost.duaHau) {
        // Loosely in front of the lane with the fewest, never on a grid.
        const near = (lane: number) => b.beds.filter((p) => p.on && Math.abs(p.x - lanes[lane]) < 1.1).length
        const lane = [0, 1, 2].sort((p, q) => near(p) - near(q))[0]
        for (let z = 2.5; z > -6; z -= 0.6) {
          const x = lanes[lane] + (random() - 0.5) * 0.8
          if (canPlant(b, x, z)) {
            plantAt(b, 'duaHau', x, z)
            break
          }
        }
      }
    }
    const first = b.foes.filter((f) => f.on).sort((p, q) => q.z - p.z)[0]
    if (!first || player.every > 100) continue
    const lane = random() < player.miss ? (first.lane + 1) % 3 : first.lane
    shoot(b, { lane, x: lanes[lane], z: first.z + 0.3 })
  }
  return b
}
const wins = (level: LevelRules, player: Player, games: number) =>
  Array.from({ length: games }, (_, i) => play(level, player, i + 1)).filter((b) => b.phase === 'won').length

describe('the first three levels', () => {
  it('are three, and the tough ones only come in the third', () => {
    expect(laneLevels.map((l) => l.id)).toEqual([1, 2, 3])
    expect(laneLevels.map((l) => l.waves.some((w) => w.tough > 0))).toEqual([false, false, true])
    expect(laneLevels.every((l) => l.waves.length === 3)).toBe(true)
  })
  it.each(laneLevels)('level $id can be won with the lent melon alone', (level) => {
    expect(wins(level, ordinary, 30)).toBeGreaterThanOrEqual(27)
  })
  it.each(laneLevels)('level $id is lost by doing nothing', (level) => {
    expect(wins(level, idle, 10)).toBe(0)
  })
  it('needs plants by level 3', () => {
    expect(wins(laneLevels[2], shooter, 20)).toBeLessThanOrEqual(6)
  })
  it.each(laneLevels)('level $id lasts two to four minutes', (level) => {
    const times = Array.from({ length: 9 }, (_, i) => play(level, ordinary, i + 1).time).sort((a, c) => a - c)
    expect(times[4]).toBeGreaterThan(120)
    expect(times[4]).toBeLessThan(240)
  })
})
