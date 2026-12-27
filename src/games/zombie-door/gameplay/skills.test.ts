import { describe, expect, it } from 'vitest'
import { fighterOf, friends, mapFriends, type FighterId } from '../../../friends'
import { ways } from '../../../otherSide'
import { createGuard, pick, putDown, ring, type Guard, type Level } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor, prices } from './levels'
import { skillOf } from './skills'

const ids = friends.map(({ id }) => fighterOf(id))
const level: Level = { id: 1, map: 1, ways: [0, 1], light: 1000, gap: 0.4, lotus: 6, waves: [{ size: 8, tough: 1, bucket: 2, big: 1 }, { size: 8, tough: 1 }, { size: 8, tough: 1 }] }

/** A wave met by one friend standing by the way, the player hurt and lying close. */
function fight(id: FighterId | null, seconds = 40): string {
  const mate = { id: 'duaHau' as FighterId, hearts: 3 as const, lent: false }
  const g: Guard = createGuard(level, [mate, ...(id ? [{ id, hearts: 3 as const, lent: false }] : [])], 7)
  const at = ways[0][2]
  const stand = (who: FighterId, dx: number, dz: number) => {
    expect(pick(g, who), who).toBe(true)
    for (let r = 0; r < 6; r += 0.2) for (let a = 0; a < 6.3; a += 0.4) if (putDown(g, at.x + dx + Math.sin(a) * r, at.z + dz + Math.cos(a) * r, 0)) return
    throw new Error(`no room for ${who}`)
  }
  // A melon stands by for those that only help others.
  stand('duaHau', -3, 0)
  if (id) stand(id, 1.2, 0)
  Object.assign(g.me, { x: at.x, z: at.z - 2, power: 2 })
  g.areas[0].hold = 0
  ring(g)
  let seen = ''
  for (let t = 0; t < seconds * 20; t++) {
    g.me.power = Math.max(2, g.me.power)
    if (g.phase === 'calm') ring(g)
    stepGuard(g, 0.05)
    if (t % 20 === 0) seen += [g.light, g.fallen, g.me.power, g.rest.toFixed(0), g.areas[0].hold, ...g.foes.map((f) => f.on ? `${f.x.toFixed(1)},${f.z.toFixed(1)},${f.hp.toFixed(1)},${f.armor}` : ''), ...g.posts.map((p) => p.on ? `${p.x.toFixed(1)},${p.asleep},${p.wait.toFixed(1)}` : '')].join('|')
  }
  return seen
}

describe('everyone in the book fights', () => {
  it('has a price, a reach and a rest for every friend', () => {
    for (const id of ids) {
      expect(skillOf(id), id).toBeDefined()
      expect(prices[id], id).toBeGreaterThanOrEqual(25)
    }
  })

  it('changes the fight, each of them', () => {
    const alone = fight(null)
    const idle = ids.filter((id) => !['duaHau', 'animal:trau', 'animal:cay'].includes(id) && fight(id) === alone)
    expect(idle).toEqual([])
  }, 120000)

  it('lists for a map only friends met on it or before', () => {
    const save = { open: true, plays: 0, watered: {}, chapter: 9, hearts: Object.fromEntries(mapFriends.flat().map((id) => [id, 1 as const])) }
    const first = matesFor(save, 1).map(({ id }) => id)
    expect(first).toContain('animal:cuu')
    expect(first).not.toContain('animal:trau')
    expect(matesFor(save, levels.find((l) => l.map === 2)!.id).map(({ id }) => id)).toContain('animal:trau')
  })

  it('takes less light where the buffalo ploughed, and gives back only what was paid', () => {
    const g = createGuard(level, [{ id: 'animal:trau', hearts: 3, lent: false }, { id: 'duaHau', hearts: 1, lent: false }], 1)
    const at = ways[0][2]
    pick(g, 'animal:trau')
    expect(putDown(g, at.x + 1.5, at.z, 0)).toBe(true)
    const before = g.light
    pick(g, 'duaHau')
    expect(putDown(g, at.x - 0.5, at.z, 0)).toBe(true)
    expect(before - g.light).toBe(prices.duaHau - 30)
  })
})
