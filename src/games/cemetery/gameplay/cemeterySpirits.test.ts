import { cemeteryGateX } from '../../../walkmap'
import { describe, expect, it } from 'vitest'
import { EMERGE, LEAVING, makeSpirits, spiritCast, spiritIds, spiritTricks, TRICK, type SpiritEvent, type SpiritId } from './cemeterySpirits'
import { cemeteryPond, cemeteryStopZone } from '../../../walkmap'

function game() {
  const events: SpiritEvent[] = []
  const spirits = makeSpirits((event) => events.push(event))
  // Stand at (x, z) for `seconds`, looking along (vx, vz).
  const stay = (seconds: number, x: number, z: number, vx = 0, vz = -1) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) spirits.tick(0.05, x, z, vx, vz)
  }
  const met = () => events.flatMap((e) => e.type === 'met' ? [e.id] : [])
  const of = (id: SpiritId) => spirits.visits[spiritIds.indexOf(id)]
  return { spirits, events, stay, met, of }
}
// By the urn, out of the pond's reach, so that the incense seller comes alone.
const by = (id: SpiritId, dz = id === 'nhang' ? 1 : 3) => ({ x: spiritCast[id].home.x, z: spiritCast[id].home.z + dz })
const gap = (s: { x: number; z: number }, x: number, z: number) => Math.hypot(s.x - x, s.z - z)

describe('quiet spirits', () => {
  it('each comes out by itself to one who walks near its place, and to nobody else', () => {
    for (const id of spiritIds) {
      const { stay, met } = game()
      const { x, z } = by(id)
      stay(0.1, x, z)
      expect(met(), id).toEqual([id])
    }
    const { stay, met } = game()
    stay(5, cemeteryGateX, -19.5)
    expect(met()).toEqual([])
  })

  it('raises the white dress from the pond, whichever way one walks up to it', () => {
    const { x: px, z: pz, rx, rz } = cemeteryPond
    for (let i = 0; i < 24; i++) {
      const [ux, uz] = [Math.sin(i * Math.PI / 12), Math.cos(i * Math.PI / 12)]
      // Walk in from 14 m to a metre from the water.
      const { of, stay, met } = game()
      for (let d = 14; d > 7; d -= 0.2) stay(0.05, px + ux * d, pz + uz * d, -ux, -uz)
      stay(1.1, px + ux * 7, pz + uz * 7, -ux, -uz)
      expect(met(), `${i}`).toContain('trang')
      expect(of('trang').on, `${i}`).toBe(true)
      const up = game()
      up.stay(0.05, px + ux * 8, pz + uz * 8)
      expect(Math.hypot((up.of('trang').x - px) / rx, (up.of('trang').z - pz) / rz), `${i}`).toBeLessThan(0.8)
      expect(gap(up.of('trang'), px + ux * 8, pz + uz * 8), `${i}`).toBeLessThan(8)
    }
  })

  it('has the white dress back soon for one who leaves the pond and returns', () => {
    const { stay, met } = game()
    const { x, z } = cemeteryPond
    stay(2, x, z + 8)
    stay(5, x + 5, z + 17)
    stay(0.1, x, z + 8)
    expect(met().filter((id) => id === 'trang')).toHaveLength(2)
  })

  it('goes after the visitor and plays its trick without being asked', () => {
    for (const id of spiritIds) {
      const { spirits, of, stay } = game()
      const state = of(id)
      const { x, z } = by(id)
      stay(spiritCast[id].emerge + 0.1, x, z)
      // Walk a few metres off, looking the other way.
      stay(2, x + 4, z, 1, 0)
      if (spiritCast[id].gait !== 'water') expect(gap(state, x + 4, z), id).toBeLessThan(5.2)
      for (let i = 0; i < 80 && state.phase !== TRICK; i++) spirits.tick(0.05, x + 4, z, 1, 0)
      expect(state.phase, id).toBe(TRICK)
    }
  })

  it('is gone once the visitor is far enough from its place', () => {
    for (const id of spiritIds) {
      const { of, stay } = game()
      const state = of(id)
      const { x, z } = by(id)
      stay(3, x, z)
      expect(state.on, id).toBe(true)
      const out = Math.max(cemeteryStopZone.x0 + 1, x - spiritCast[id].far - 1)
      const away = x - out >= spiritCast[id].far ? out : x + spiritCast[id].far + 1
      stay(0.1, away, z)
      expect(state.phase, id).toBe(LEAVING)
      stay(1.1, away, z)
      expect(state.on, id).toBe(false)
    }
  })

  it('tires after a few tricks and waits for the visitor to go and return', () => {
    const { of, stay, met } = game()
    const state = of('chuong')
    const { x, z } = by('chuong')
    stay(30, x, z)
    expect(state.tricks).toBe(spiritTricks)
    expect(met()).toEqual(['chuong'])
    stay(40, x, z)
    expect(met()).toEqual(['chuong'])
    stay(1, x + 9, z)
    stay(1, x, z)
    expect(met()).toEqual(['chuong', 'chuong'])
  })

  it('creeps up as paper only while it is not looked at', () => {
    const still = game()
    const { x, z } = by('giay', 5)
    still.stay(1.05, x, z)
    const from = gap(still.of('giay'), x, z)
    still.stay(1, x, z)
    const watched = from - gap(still.of('giay'), x, z)
    const turned = game()
    turned.stay(1.05, x, z)
    turned.stay(1, x, z, 0, 1)
    expect(from - gap(turned.of('giay'), x, z)).toBeGreaterThan(watched + 1)
  })

  it('comes at once whoever else is out, each to a spot of its own', () => {
    const { spirits, stay, met } = game()
    // Past the child, the pond, the lantern walk, the urn and the old tree in 12 s.
    const walk = [[-151, -27], [-147.5, -26], [-138, -24.5], [-131, -30], [-130, -37], [-134, -41], [-128, -42], [-124, -42]]
    let most = 0
    for (const [x, z] of walk) {
      stay(1.5, cemeteryGateX + (x + 140), z)
      most = Math.max(most, spirits.visits.filter((v) => v.on).length)
    }
    expect(new Set(met())).toEqual(new Set(['em', 'trang', 'ruoc', 'nhang', 'thay']))
    expect(most).toBeGreaterThanOrEqual(3)
    // Stand still a while: those beside the visitor keep apart, one trick at a time.
    for (let i = 0; i < 100; i++) {
      stay(0.05, cemeteryGateX + 9, -38)
      expect(spirits.visits.filter((v) => v.on && v.phase === TRICK).length).toBeLessThanOrEqual(1)
      const spots = spirits.visits.filter((v) => v.on && spiritCast[spiritIds[v.who]].gait === 'beside').map((v) => `${v.hand} ${v.row}`)
      expect(new Set(spots).size).toBe(spots.length)
    }
  })

  it('can be poked into its trick early', () => {
    const { spirits, of, stay } = game()
    const state = of('em')
    const { x, z } = by('em')
    stay(0.1, x, z)
    expect(state.phase).toBe(EMERGE)
    expect(spirits.poke()).toBe(false)
    stay(1, x, z)
    expect(spirits.offers()).toBe(true)
    expect(spirits.poke()).toBe(true)
    stay(0.05, x, z)
    expect(state.phase).toBe(TRICK)
  })

  it('leaves the ferry on its water', () => {
    const { of, stay } = game()
    const state = of('do')
    const { home } = spiritCast.do
    for (let i = 0; i < 10; i++) {
      stay(1, home.x - 5 + i, home.z + 2)
      expect(state.z).toBeCloseTo(home.z - 3, 5)
      expect(Math.abs(state.x - home.x)).toBeLessThan(5)
    }
  })

  it('makes no sudden sound for a visitor who wants it soft', () => {
    const { spirits, events, stay } = game()
    spirits.setSoft(true)
    const { x, z } = by('trang')
    stay(12, x, z)
    expect(events).not.toContainEqual({ type: 'sound', name: 'sting' })
  })
})
