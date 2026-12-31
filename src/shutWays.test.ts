import { afterEach, describe, expect, it } from 'vitest'
import { closedWays, createGuard } from './games/zombie-door/gameplay/guard'
import { levels } from './games/zombie-door/gameplay/levels'
import { blocksOf, layouts, otherRoute, otherSolids, otherX, settleOver, shutNow, shutWays, useMap, ways, type MapId } from './otherSide'
import { blockBox } from './shutWays'

const apart = (x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))
afterEach(() => { shutWays([]); useMap(1) })

describe('a way a level does not come by', () => {
  it('is shut in every such level, and only there', () => {
    for (const level of levels) {
      createGuard(level, [])
      const closed = closedWays(level)
      expect(shutNow(), `level ${level.id}`).toEqual(closed)
      if (level.free || level.ways.length === 3) expect(closed, `level ${level.id}`).toEqual([])
      for (const way of closed) expect(blocksOf(level.map).filter((block) => block.way === way).length, `level ${level.id} way ${way}`).toBeGreaterThan(0)
      // The garden in ruins has solids of its own.
      if (!level.broken) expect(otherSolids.length).toBe(layouts[level.map].solids.length + blocksOf(level.map).filter(({ way }) => closed.includes(way)).length)
    }
  })

  it('leaves the other ways and every place to hold clear', () => {
    for (const level of levels) {
      createGuard(level, [])
      const boxes = blocksOf(level.map).filter(({ way }) => shutNow().includes(way)).map(blockBox)
      for (const w of level.free ? [] : level.ways) for (let i = 1; i < ways[w].length; i++) for (let t = 0; t <= 1; t += 0.05) {
        const a = ways[w][i - 1], b = ways[w][i]
        for (const box of boxes) expect(apart(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, box), `level ${level.id} way ${w}`).toBeGreaterThan(1.5)
      }
      for (const { lamp } of layouts[level.map].areas) {
        for (const box of boxes) expect(apart(lamp.x, lamp.z, box), `level ${level.id}`).toBeGreaterThan(1.5)
        const way = otherRoute({ x: otherX, z: -3 }, { x: lamp.x + 1.2, z: lamp.z })
        expect(Math.hypot(way.at(-1)!.x - lamp.x, way.at(-1)!.z - lamp.z), `level ${level.id}`).toBeLessThan(2)
      }
    }
  })

  it('locks nobody in, wherever they stand as the level begins', () => {
    for (const level of levels.filter((one) => closedWays(one).length)) {
      createGuard(level, [])
      for (let dx = -34; dx <= 34; dx += 4) for (let z = -74; z <= -4; z += 5) {
        const from = settleOver({ x: otherX + dx, z })
        // Inside a shop house nobody can stand.
        if (otherSolids.some((r) => apart(from.x, from.z, r) < 0.2)) continue
        const end = otherRoute(from, { x: otherX, z: -3 }).at(-1)
        expect(end && Math.hypot(end.x - otherX, end.z + 3), `level ${level.id} from ${dx} ${z}`).toBeLessThan(0.5)
      }
    }
  }, 30000)

  it('in the garden the wall runs on without a gap and both doors of the wing are shut', () => {
    createGuard(levels[0], [])
    for (const dx of [-10, 10]) for (const z of [-62, -30, -14]) for (let x = dx - 1.7; x <= dx + 1.7; x += 0.2) expect(otherSolids.some((r) => apart(otherX + x, z, r) === 0), `${x} ${z}`).toBe(true)
    createGuard(levels[1], [])
    for (const dx of [-10, 10]) expect(otherSolids.some((r) => apart(otherX + dx, -62, r) === 0)).toBe(false)
  })

  it('puts nothing on the ways of a map where they turn', () => {
    expect(([0, 8] as MapId[]).flatMap((map) => blocksOf(map))).toEqual([])
  })
})
