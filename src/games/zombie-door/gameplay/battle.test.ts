import { beforeEach, describe, expect, it } from 'vitest'
import { aimFrom, cells, createBattle, field, lanes, plantAt, shoot, stars, takeDrop, type Battle, type LevelRules, type TeamPlant } from './battle'
import { stepBattle } from './battle.hot'

const team: TeamPlant[] = [{ id: 'duaHau', hearts: 1 }]
const level = (gap: number, size: number, tough = 0): LevelRules => ({ id: 1, gap, waves: [{ size, tough }] })
const run = (b: Battle, seconds: number) => {
  for (let i = Math.round(seconds * 60); i > 0; i--) stepBattle(b, 1 / 60)
}

describe('holding the door', () => {
  let b: Battle
  beforeEach(() => { b = createBattle(level(5, 6), team) })

  it('lets three through and then the door is lost', () => {
    b = createBattle(level(1, 6), team)
    run(b, 90)
    expect(b.phase).toBe('lost')
    expect(b.lamps).toBe(0)
    expect(stars(b)).toBe(0)
  })

  it('wins when the last one is gone, a star for each lamp still lit', () => {
    b = createBattle(level(1, 1), team)
    run(b, 9)
    expect(b.phase).toBe('play')
    b.foes[0].hp = 0
    run(b, 0.1)
    expect(b.phase).toBe('won')
    expect(stars(b)).toBe(3)
    b.lamps = 1
    expect(stars(b)).toBe(1)
  })

  it('sends the tough ones last in their wave', () => {
    b = createBattle(level(1, 4, 1), team)
    run(b, 12)
    expect(b.toCome).toBe(0)
    expect(b.foes.filter((f) => f.on).map((f) => f.kind)).toEqual(['thuong', 'thuong', 'thuong', 'toc'])
  })

  it('plants once in a free cell and only with enough light', () => {
    expect(plantAt(b, 'duaHau', 1, 0)).toBe(true)
    expect(b.light).toBe(0)
    b.light = 500
    expect(plantAt(b, 'duaHau', 1, 0)).toBe(false)
    expect(plantAt(b, 'ot', 0, 0)).toBe(false)
    expect(plantAt(b, 'duaHau', 3, 0)).toBe(false)
    expect(plantAt(b, 'duaHau', 0, 4)).toBe(false)
    expect(b.light).toBe(500)
    b.light = 49
    expect(plantAt(b, 'duaHau', 0, 0)).toBe(false)
  })

  it('stops a zombie at a plant until the plant is eaten', () => {
    b.light = 500
    plantAt(b, 'duaHau', 1, 2)
    run(b, 8.1)
    const foe = b.foes[0], bed = b.beds[1 * cells.length + 2]
    foe.lane = 1
    foe.z = cells[2] - 0.8
    run(b, 9)
    expect(foe.z).toBeCloseTo(cells[2] - 0.8)
    expect(bed.on).toBe(true)
    expect(bed.hp).toBeCloseTo(1, 1)
    run(b, 2)
    expect(bed.on).toBe(false)
    expect(foe.z).toBeGreaterThan(cells[2] - 0.8)
  })

  it('grows fruit on a plant and keeps at most five in the sling', () => {
    b.sling.fill(null)
    plantAt(b, 'duaHau', 0, 0)
    run(b, 6.1)
    expect(b.sling.filter(Boolean)).toHaveLength(1)
    run(b, 40)
    expect(b.sling.filter(Boolean)).toHaveLength(5)
  })

  it('brings a fruit from the door when there is nothing left to throw', () => {
    b.sling.fill(null)
    run(b, 3.8)
    expect(b.sling[0]).toBeNull()
    run(b, 0.4)
    expect(b.sling[0]).toBe('duaHau')
  })

  it('sends the light home by itself, or at once when it is touched', () => {
    run(b, 8.1)
    expect(b.light).toBe(50)
    run(b, 6.1)
    expect(b.light).toBe(75)
    run(b, 2)
    const at = b.drops.findIndex((d) => d.on)
    expect(takeDrop(b, at)).toBe(true)
    expect(takeDrop(b, at)).toBe(false)
    expect(takeDrop(b, -1)).toBe(false)
    expect(b.light).toBe(100)
  })

  it('does not shoot on a touch, with an empty sling or while loading', () => {
    expect(aimFrom(5, 10)).toBeNull()
    expect(aimFrom(0, -80)).toBeNull()
    expect(shoot(b, null)).toBe(false)
    expect(b.sling.filter(Boolean)).toHaveLength(3)
    expect(shoot(b, aimFrom(0, 90))).toBe(true)
    expect(shoot(b, aimFrom(0, 90))).toBe(false)
    expect(b.sling.filter(Boolean)).toHaveLength(2)
    run(b, 0.9)
    expect(shoot(b, aimFrom(0, 90))).toBe(true)
    b.sling.fill(null)
    b.reload = 0
    expect(shoot(b, aimFrom(0, 90))).toBe(false)
  })

  it('aims at the lane opposite the pull', () => {
    expect(aimFrom(0, 160)).toMatchObject({ lane: 1, z: -18 })
    expect(aimFrom(80, 24)).toMatchObject({ lane: 0, z: 3 })
    expect(aimFrom(-80, 400)).toMatchObject({ lane: 2, x: lanes[2], z: -18 })
  })

  it('hits the one nearest to where the fruit comes down', () => {
    run(b, 8.1)
    const foe = b.foes[0]
    foe.lane = 1
    foe.z = -10
    foe.still = 5
    shoot(b, { lane: 1, x: 0, z: -9 })
    run(b, 0.6)
    expect(foe.hp).toBe(4)
    run(b, 0.2)
    expect(foe.hp).toBeLessThanOrEqual(2)
  })

  it('does not leap after the game was away', () => {
    const at = b.time
    stepBattle(b, 40)
    expect(b.time - at).toBeCloseTo(0.1)
  })

  it('repeats exactly with the same seed', () => {
    const one = createBattle(level(2, 20, 3), team, 7), two = createBattle(level(2, 20, 3), team, 7)
    run(one, 60)
    run(two, 60)
    expect(one).toEqual(two)
    expect(new Set(one.foes.filter((f) => f.on).map((f) => f.lane)).size).toBe(3)
    expect(field.spawn).toBeLessThan(cells[cells.length - 1])
  })
})
