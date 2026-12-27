import { describe, expect, it } from 'vitest'
import { APPEAR, FOLLOW, poseGhost } from './cemeteryGhosts.hot'
import { blankPose, blankVisitor, ghostCast, ghostIds, makeGhosts, paradeSeconds, visitLength, type GhostEvent } from './cemeteryGhosts'
import { cemeteryGateX, cemeteryLand } from '../../../walkmap'

const inside = { x: cemeteryGateX, z: cemeteryLand.z1 - 6 }

function visit(seconds: number, soft = false) {
  const events: GhostEvent[] = []
  let seed = 1
  const ghosts = makeGhosts((event) => events.push(event), () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  ghosts.setSoft(soft)
  const visitors: number[] = []
  let parades = 0
  let previous = -1
  let now = 1000
  for (let step = 0; step < seconds * 20; step++) {
    ghosts.tick(now += 50, inside.x, inside.z)
    const { who, parade } = ghosts.state
    if (who >= 0 && who !== previous) visitors.push(who)
    if (parade === paradeSeconds) parades++
    previous = who
  }
  return { ghosts, events, visitors, parades }
}

describe('cemetery ghosts', () => {
  it('sends every ghost once before anyone comes back, then a parade', () => {
    const { visitors, parades } = visit(150)
    expect(new Set(visitors.slice(0, ghostIds.length)).size).toBe(ghostIds.length)
    expect(parades).toBeGreaterThanOrEqual(1)
  })

  it('stays away from the city and leaves with the visitor', () => {
    const { ghosts, events } = visit(6)
    expect(ghosts.state.who).toBeGreaterThanOrEqual(0)
    ghosts.tick(99_000, 0, 0)
    expect(ghosts.state).toMatchObject({ inside: false, who: -1, parade: 0 })
    expect(events.at(-1)).toEqual({ type: 'ambience', level: 0 })
  })

  it('plays the trick at once when poked, and only offers a poke before it', () => {
    const { ghosts } = visit(4)
    expect(ghosts.offers()).toBe(true)
    expect(ghosts.poke()).toBe(true)
    expect(ghosts.state.t).toBe(APPEAR + FOLLOW)
    expect(ghosts.poke()).toBe(false)
  })

  it('waits while paused', () => {
    const { ghosts } = visit(4)
    const t = ghosts.state.t
    ghosts.tick(1e6, inside.x, inside.z, true)
    ghosts.tick(1e6 + 50, inside.x, inside.z)
    expect(ghosts.state.t - t).toBeCloseTo(0.05)
  })

  it('swaps the loud sting for a giggle when frights are off', () => {
    const loud = (events: GhostEvent[]) => events.filter((event) => event.type === 'sound' && event.name === 'sting').length
    expect(loud(visit(150).events)).toBeGreaterThan(0)
    expect(loud(visit(150, true).events)).toBe(0)
  })

  it('gives finite poses through every visit and puts the visitor back down', () => {
    const pose = blankPose()
    const visitor = blankVisitor()
    ghostIds.forEach((id, kind) => {
      for (let t = 0; t <= visitLength(id); t += 0.05) {
        poseGhost(pose, visitor, kind, ghostCast[id].prank, t, t, 0)
        for (const value of [...Object.values(pose), ...Object.values(visitor)]) expect(Number.isFinite(value), `${id} @${t}`).toBe(true)
      }
      expect(visitor, id).toEqual({ x: 0, y: 0, roll: 0, spin: 0 })
    })
  })

  it('does what each ghost promises', () => {
    const at = (id: (typeof ghostIds)[number], u: number) => {
      const pose = blankPose()
      const visitor = blankVisitor()
      poseGhost(pose, visitor, ghostIds.indexOf(id), ghostCast[id].prank, APPEAR + FOLLOW + u, 0, 0)
      return { pose, visitor }
    }
    expect(at('phong', 1.3).pose.headY).toBeGreaterThan(2.5)
    expect(at('phong', 2.4).pose.headZ).toBeGreaterThan(1.5)
    expect(at('dinh', 2).pose.ly).toBeGreaterThan(1.5)
    expect(at('nhai', 1.2).pose.disguise).toBe(1)
    expect(at('luoi', 2).pose.tongue).toBeGreaterThan(0.9)
    expect(at('chui', 2.4).visitor.y).toBeGreaterThan(2)
    expect(at('den', 2).pose.lamp).toBeLessThan(0.1)
  })
})
