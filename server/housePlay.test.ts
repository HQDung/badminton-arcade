// Phones as they are in the game, against the real room: what each draws and what each may do.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HouseRoomEngine } from './houseRoom.ts'
import type { PvpSocket } from './roomCore.ts'
import { lostFor } from '../src/games/zombie-door/app/keyFilm.hot'
import { makeHouseGuard, type GuardView } from '../src/games/zombie-door/app/houseGuard'
import { goodSpot, news, type Guard, type Kept } from '../src/games/zombie-door/gameplay/guard.ts'
import type { HouseEvent } from '../src/games/zombie-door/gameplay/houseProtocol.ts'
import { levels, matesFor } from '../src/games/zombie-door/gameplay/levels.ts'
import { emptyFriends } from '../src/friends.ts'

let engine: HouseRoomEngine
beforeEach(() => {
  vi.useFakeTimers()
  engine = new HouseRoomEngine({ identify: async (token) => token, links: async () => [], change: async () => false })
})
afterEach(() => { engine.dispose(); vi.useRealTimers() })

function phone(n: number) {
  const views: (GuardView | null)[] = [], kept: Kept[][] = [], events: HouseEvent[] = [], walker = { x: 0, z: 0, yaw: 0 }
  let up = true, seat = '', heard = 0, sent = 0
  const house = makeHouseGuard({ view: (view) => { views.push(view) }, kept: (list) => { kept.push(list) }, happened: (flags) => { heard |= flags } })
  const socket: PvpSocket = {
    isOpen: () => up, close: () => { up = false },
    send(data) {
      const event: HouseEvent = JSON.parse(data)
      events.push(event)
      if (event.type === 'house_joined') seat = event.seat
      if (event.type === 'house_laid') house.room(event, seat, link)
      if (event.type === 'house_state') house.hear(event)
    },
  }
  const say = (command: object) => { sent++; return engine.handleRawMessage(socket, JSON.stringify(command)) }
  const link = { send: (command: object) => { void say(command) } }
  const guest = { token: n.toString(16).padStart(64, '0'), mates: [{ id: 'duaHau', hearts: 1 }], open: 3 }
  return {
    house, walker, views, kept, events, say, view: () => views.at(-1)!, heard: () => heard, sent: () => sent,
    create: () => say({ type: 'house_create', ...guest }), join: (code: string) => say({ type: 'house_join', code, ...guest }),
    code: () => (events.find(({ type }) => type === 'house_joined') as { code: string }).code,
  }
}
type Phone = ReturnType<typeof phone>
const inside = () => [...(engine as unknown as { rooms: Map<string, { guard: Guard }> }).rooms.values()][0]
async function frames(phones: Phone[], seconds: number, each?: () => void) {
  for (let i = 0; i < seconds * 50; i++) {
    for (const one of phones) one.house.step(0.02, one.walker)
    each?.()
    await vi.advanceTimersByTimeAsync(20)
  }
}
async function together() {
  const a = phone(1), b = phone(2)
  for (const one of [a, b]) one.house.enter()
  await a.create()
  await b.join(a.code())
  await a.say({ type: 'house_level', level: 1 })
  for (const one of [a, b]) await one.say({ type: 'house_ready', ready: true })
  await frames([a, b], 0.3)
  return { a, b, server: () => inside().guard }
}
/** Walks somebody there by the straight way, as fast as one runs. */
async function walk(one: Phone, all: Phone[], x: number, z: number) {
  for (let i = 0; i < 2000; i++) {
    const dx = x - one.walker.x, dz = z - one.walker.z, d = Math.hypot(dx, dz)
    if (d < 0.05) return
    const step = Math.min(d, 6 * 0.02)
    one.walker.x += dx / d * step
    one.walker.z += dz / d * step
    one.walker.yaw = 0
    await frames(all, 0.02)
  }
  throw new Error('never came there')
}

it('starts everybody beside one another and shows each where the other walks, without a jump', async () => {
  const { a, b, server } = await together()
  expect(a.walker.x).not.toBe(b.walker.x)
  const seen: number[] = []
  const from = a.walker.z
  for (let i = 0; i < 60; i++) {
    a.walker.z -= 0.1
    await frames([a, b], 0.02)
    seen.push(b.house.guard!.people[0].z)
  }
  await frames([a, b], 0.5)
  expect(a.walker.z).toBeCloseTo(from - 6, 1)
  expect(server().people[0].z).toBeCloseTo(a.walker.z, 1)
  expect(b.house.guard!.people[0].z).toBeCloseTo(a.walker.z, 1)
  const steps = seen.slice(1).map((z, i) => z - seen[i])
  expect(Math.max(...steps)).toBeLessThan(0.001)
  expect(Math.min(...steps)).toBeGreaterThan(-0.4)
})

it('puts a friend down for both, keeps it out of ones own house and lets only its owner take it', async () => {
  const { a, b } = await together(), at = goodSpot(a.house.guard!)!
  await walk(a, [a, b], at.x, at.z + 1.35)
  expect(a.house.pick('duaHau')).toBe(true)
  await frames([a, b], 0.3)
  expect([a.view().carrying, b.view().carrying, b.house.guard!.people[0].carrying]).toEqual(['duaHau', null, 'duaHau'])
  expect(a.house.act()).toBe('put')
  await frames([a, b], 0.3)
  for (const one of [a, b]) expect(one.view()).toMatchObject({ carrying: null, placed: ['duaHau'], light: levels[0].light - 50, together: true })
  await walk(b, [a, b], at.x + 0.8, at.z + 1)
  await frames([a, b], 0.3)
  expect([a.view().pullable, b.view().pullable]).toEqual([true, false])
  a.house.pull()
  await frames([a, b], 0.3)
  expect(b.view().placed).toEqual([])
  expect([...a.kept, ...b.kept]).toEqual([])
})

it('swings at once, moves zombies smoothly, and all see the same end', async () => {
  const { a, b, server } = await together(), at = goodSpot(a.house.guard!)!
  await walk(a, [a, b], at.x, at.z + 1.35)
  a.house.pick('duaHau')
  a.house.act()
  await frames([a, b], 0.3)
  a.house.begin()
  await frames([a, b], 0.2)
  expect(a.view().phase).toBe('calm')
  b.house.begin()
  await frames([a, b], 0.2)
  expect([a.view().phase, b.view().phase]).toEqual(['wave', 'wave'])
  expect(a.view().crowd).toBe(16)
  a.house.act()
  expect(a.house.guard!.me.swing).toBe(0)
  const last = new Map<number, { x: number; z: number }>()
  let far = 0, back = 0, moved = 0
  await frames([a, b], 12, () => a.house.guard!.foes.forEach((foe, i) => {
    const was = last.get(i)
    if (foe.on && was) {
      const step = Math.hypot(foe.x - was.x, foe.z - was.z)
      far = Math.max(far, step)
      if (step > 0.001) moved++
      // Where it walks to is where the room says it is, never back again.
      if (step > 0.001 && (foe.x - was.x) * Math.sin(foe.yaw) + (foe.z - was.z) * Math.cos(foe.yaw) > 0.03 && foe.hurt > 1) back++
    }
    if (foe.on) last.set(i, { x: foe.x, z: foe.z })
    else last.delete(i)
  }))
  expect(moved).toBeGreaterThan(500)
  expect(far).toBeLessThan(0.35)
  expect(back === 0 || back === moved || back / moved < 0.02 || back / moved > 0.98).toBe(true)
  for (const area of server().areas) area.hold = 0
  // The room says it at once; one's own view says it when the film at the gate is over.
  await frames([a, b], 4)
  for (const one of [a, b]) expect([one.view().phase, one.view().look]).toEqual(['wave', 2])
  await frames([a, b], lostFor - 3)
  for (const one of [a, b]) expect([one.view().phase, one.view().look]).toEqual(['lost', 2])
  expect(a.events.find(({ type }) => type === 'house_lost')).toEqual(b.events.find(({ type }) => type === 'house_lost'))
})

it('shoves whoever is bitten, lays them down and wakes them where the room says, whatever menu is open', async () => {
  const { a, b, server } = await together(), me = () => server().people[0]
  a.house.setPaused(true)
  me().down = 1
  me().power = 0
  await frames([a, b], 0.3)
  expect(a.house.down()).toBe(true)
  await frames([a, b], 1.2)
  expect(a.house.down()).toBe(false)
  expect(a.heard() & news.woke).toBeTruthy()
  expect(a.walker).toMatchObject({ x: me().x, z: me().z })
})

it('says little while nobody moves, and enough never to seem away', async () => {
  const { a, b } = await together(), before = a.sent()
  await frames([a, b], 10)
  expect(a.sent() - before).toBeGreaterThanOrEqual(9)
  expect(a.sent() - before).toBeLessThan(14)
})

it('drops what belongs to an old round, and gives back ones own house', async () => {
  const { a, b } = await together(), old = [...a.events].reverse().find(({ type }) => type === 'house_state')
  if (old?.type !== 'house_state') throw new Error('nothing said')
  a.house.hear({ ...old, round: old.round - 1, light: 1 })
  expect(a.house.guard!.light).toBe(levels[0].light)
  a.house.room(null)
  expect(a.house.together()).toBe(false)
  const own = [{ id: 'duaHau' as const, x: goodSpot(b.house.guard!)!.x, z: goodSpot(b.house.guard!)!.z, yaw: 0 }]
  a.house.start(levels[0], matesFor(emptyFriends(), 1), own, 3)
  expect(a.view()).toMatchObject({ together: false, placed: ['duaHau'] })
  expect(a.house.guard!.people).toHaveLength(1)
})
