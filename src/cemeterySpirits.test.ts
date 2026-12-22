import { describe, expect, it } from 'vitest'
import { EMERGE, LEAVING, makeSpirits, spiritCast, spiritIds, spiritTricks, TRICK, type SpiritEvent, type SpiritId } from './cemeterySpirits'
import { cemeteryStopZone } from './walkmap'

function game() {
  const events: SpiritEvent[] = []
  const spirits = makeSpirits((event) => events.push(event))
  // Stand at (x, z) for `seconds`, looking along (vx, vz).
  const stay = (seconds: number, x: number, z: number, vx = 0, vz = -1, crowded = false) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) spirits.tick(0.05, x, z, vx, vz, false, crowded)
  }
  const met = () => events.flatMap((e) => e.type === 'met' ? [e.id] : [])
  return { spirits, events, stay, met, state: spirits.state }
}
const by = (id: SpiritId, dz = 3) => ({ x: spiritCast[id].home.x, z: spiritCast[id].home.z + dz })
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
    stay(5, -140, -21)
    expect(met()).toEqual([])
  })

  it('goes after the visitor and plays its trick without being asked', () => {
    for (const id of spiritIds) {
      const { spirits, state, stay } = game()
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
      const { state, stay } = game()
      const { x, z } = by(id)
      stay(3, x, z)
      expect(state.who, id).toBe(spiritIds.indexOf(id))
      const out = Math.max(cemeteryStopZone.x0 + 1, x - spiritCast[id].far - 1)
      const away = x - out >= spiritCast[id].far ? out : x + spiritCast[id].far + 1
      stay(0.1, away, z)
      expect(state.phase, id).toBe(LEAVING)
      stay(1.1, away, z)
      expect(state.who, id).not.toBe(spiritIds.indexOf(id))
    }
  })

  it('tires after a few tricks and waits for the visitor to go and return', () => {
    const { state, stay, met } = game()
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
    const from = gap(still.state, x, z)
    still.stay(1, x, z)
    const watched = from - gap(still.state, x, z)
    const turned = game()
    turned.stay(1.05, x, z)
    turned.stay(1, x, z, 0, 1)
    expect(from - gap(turned.state, x, z)).toBeGreaterThan(watched + 1)
  })

  it('waits for a prankster to leave, and holds back the next', () => {
    const { state, stay, met } = game()
    const { x, z } = by('nhang')
    stay(5, x, z, 0, -1, true)
    expect(met()).toEqual([])
    expect(state.waiting).toBe(true)
    stay(0.1, x, z)
    expect(met()).toEqual(['nhang'])
  })

  it('can be poked into its trick early', () => {
    const { spirits, state, stay } = game()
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
    const { state, stay } = game()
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
