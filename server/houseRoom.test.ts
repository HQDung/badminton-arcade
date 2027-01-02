import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HouseRoomEngine } from './houseRoom.ts'
import type { PvpSocket } from './roomCore.ts'
import { levels } from '../src/games/zombie-door/gameplay/levels.ts'
import { goodSpot, placeOpen, type Guard } from '../src/games/zombie-door/gameplay/guard.ts'
import { heroes, heroOf, plain } from '../src/games/zombie-door/gameplay/heroes.ts'
import { type HouseCommand, type HouseEvent } from '../src/games/zombie-door/gameplay/houseProtocol.ts'
import { encodeAppearance, readAppearance } from '../src/characterAppearance.ts'

let engine: HouseRoomEngine
beforeEach(() => {
  vi.useFakeTimers()
  engine = new HouseRoomEngine({ identify: async (token) => `p${Number.parseInt(token, 16)}`, links: async () => [], change: async () => false })
})
afterEach(() => { engine.dispose(); vi.useRealTimers() })

type Of<T extends HouseEvent['type']> = Extract<HouseEvent, { type: T }>
function phone(n: number, open = 1, mates: { id: string; hearts: number }[] = [{ id: 'duaHau', hearts: 1 }]) {
  const events: HouseEvent[] = []
  let up = true
  const socket: PvpSocket = { isOpen: () => up, send: (data) => { events.push(JSON.parse(data)) }, close: () => { up = false } }
  const last = <T extends HouseEvent['type']>(type: T) => [...events].reverse().find((event): event is Of<T> => event.type === type)
  const guest = { token: n.toString(16).padStart(64, '0'), name: `P${n}`, mates, open }
  return {
    socket, events, last, all: <T extends HouseEvent['type']>(type: T) => events.filter((event): event is Of<T> => event.type === type),
    say: (command: HouseCommand | object) => engine.handleRawMessage(socket, JSON.stringify(command)),
    create: () => engine.handleRawMessage(socket, JSON.stringify({ type: 'house_create', ...guest })),
    join: (code: string, more: object = {}) => engine.handleRawMessage(socket, JSON.stringify({ type: 'house_join', code, ...guest, ...more })),
    cut: () => { up = false; engine.handleClose(socket) },
    room: () => last('house_room')!, state: () => last('house_state')!, error: () => last('house_error')?.code,
  }
}
type Phone = ReturnType<typeof phone>
/** What only the server knows, to bring a fight to its end without playing it. */
const inside = (code: string) => (engine as unknown as { rooms: Map<string, { guard: Guard; seats: { id: string }[] }> }).rooms.get(code)!
async function gather(count: number, open = [3, 1, 1, 1], level?: number): Promise<{ phones: Phone[]; code: string }> {
  const phones = Array.from({ length: count }, (_, i) => phone(i + 1, open[i]))
  await phones[0].create()
  const { code } = phones[0].last('house_joined')!
  for (const one of phones.slice(1)) await one.join(code)
  if (level) await phones[0].say({ type: 'house_level', level })
  return { phones, code }
}
async function begin(count: number, level = 1) {
  const { phones, code } = await gather(count, [Math.max(3, level), 1, 1, 1], level)
  for (const one of phones) await one.say({ type: 'house_ready', ready: true })
  return { phones, code, guard: () => inside(code).guard, round: () => phones[0].room().round }
}
/** Everybody's phone goes on talking, as it does while the game is on screen. */
async function wait(ms: number, talking: Phone[]) {
  for (let t = 0; t < ms; t += 500) {
    for (const one of talking) await one.say({ type: 'house_pose', round: one.room().round, at: 0, x: 0, z: 0, yaw: 0 })
    await vi.advanceTimersByTimeAsync(500)
  }
}
/** Sets one melon up where it does well. */
async function melon(one: Phone, i: number, guard: Guard, seq = 1) {
  const at = goodSpot(guard)!
  Object.assign(guard.people[i], { x: at.x, z: at.z + 1.35, yaw: 0 })
  const { round } = one.room()
  await one.say({ type: 'house_do', round, seq, what: 'pick', id: 'duaHau' })
  await one.say({ type: 'house_do', round, seq: seq + 1, what: 'put' })
}

it('lets up to eight in and refuses the ninth', async () => {
  const { phones, code } = await gather(8)
  expect(phones[0].room().seats.map(({ name }) => name)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'])
  const ninth = phone(9)
  await ninth.join(code)
  expect(ninth.error()).toBe('full')
})

it.each([2, 3, 4, 8])('starts only once all %i have pressed Start', async (count) => {
  const { phones } = await gather(count)
  for (const one of phones.slice(0, -1)) await one.say({ type: 'house_ready', ready: true })
  await phones[0].say({ type: 'house_ready', ready: false })
  await phones.at(-1)!.say({ type: 'house_ready', ready: true })
  expect(phones[0].last('house_laid')).toBeUndefined()
  await phones[0].say({ type: 'house_ready', ready: true })
  const laid = phones.map((one) => one.last('house_laid')!)
  expect(laid[0].people).toHaveLength(count)
  expect(laid.every((one) => JSON.stringify(one) === JSON.stringify(laid[0]))).toBe(true)
})

it('never starts alone', async () => {
  const { phones: [one] } = await gather(1)
  await one.say({ type: 'house_ready', ready: true })
  expect(one.last('house_laid')).toBeUndefined()
})

it('lets only the host pick, from what is open to them, and asks everybody again', async () => {
  const { phones: [host, guest] } = await gather(2, [2, 3])
  expect(host.room()).toMatchObject({ level: 2, open: 2 })
  await guest.say({ type: 'house_ready', ready: true })
  await guest.say({ type: 'house_level', level: 1 })
  await host.say({ type: 'house_level', level: 3 })
  expect(host.room().level).toBe(2)
  await host.say({ type: 'house_level', level: 1 })
  expect(guest.room()).toMatchObject({ level: 1, seats: [{ ready: false }, { ready: false }] })
})

it('hands the room to the next in line, with the levels open to them', async () => {
  const { phones: [host, guest] } = await gather(2, [3, 1])
  expect(guest.room().level).toBe(3)
  await host.say({ type: 'house_leave' })
  expect(guest.room()).toMatchObject({ level: 1, open: 1, seats: [{ name: 'P2' }] })
})

it('takes invitations and keeps the seat for whoever was asked', async () => {
  const seats = engine.reserveParkMatch({ host: 'p1', guest: 'p2' })!, a = phone(1), b = phone(2), stranger = phone(3)
  await stranger.join(seats.code)
  expect(stranger.error()).toBe('unauthorized')
  await a.join(seats.code, { ticket: seats.host })
  await b.join(seats.code, { ticket: seats.guest })
  expect(a.room().seats).toHaveLength(2)
  expect(engine.canInvite(seats.code, 'p1', 'p3')).toBe(true)
  expect(engine.canInvite(seats.code, 'p1', 'p2')).toBe(false)
})

it('keeps blocked people apart', async () => {
  engine.dispose()
  engine = new HouseRoomEngine({ identify: async (token) => `p${Number.parseInt(token, 16)}`, change: async () => false,
    links: async (profile) => profile === 'p2' ? [{ source: 'p2', target: 'p1', status: 'blocked' }] : [] })
  const { code } = await gather(1), b = phone(2)
  await b.join(code)
  expect(b.error()).toBe('unauthorized')
})

it('gives each only their own friends, from later maps as well', async () => {
  const a = phone(1, 3, [{ id: 'duaHau', hearts: 3 }, { id: 'chuoi', hearts: 2 }, { id: 'ot', hearts: 2 }]), b = phone(2, 1, [])
  await a.create()
  await b.join(a.last('house_joined')!.code)
  await a.say({ type: 'house_level', level: 2 })
  for (const one of [a, b]) await one.say({ type: 'house_ready', ready: true })
  const { people } = a.last('house_laid')!
  expect(people.map(({ mates }) => mates.map(({ id, hearts }) => `${id}${hearts}`).sort())).toEqual([['chuoi2', 'duaHau3', 'ot2'], ['duaHau1']])
  const { round } = b.room()
  await b.say({ type: 'house_do', round, seq: 1, what: 'pick', id: 'chuoi' })
  expect(b.state().people[1][10]).toBe('')
})

it('gives the beam to whoever came in as Goku, the pistol to Harry, and a place to hold to each of four', async () => {
  const look = encodeAppearance({ ...readAppearance(null), character: 'goku' }), phones = [phone(1, 5), phone(2), phone(3), phone(4)]
  await phones[0].create()
  const { code } = phones[0].last('house_joined')!
  const harry = encodeAppearance({ ...readAppearance(null), character: 'harry' })
  for (const one of phones.slice(1)) await one.join(code, one === phones[2] ? { look } : one === phones[1] ? { look: harry } : {})
  await phones[0].say({ type: 'house_level', level: 5 })
  for (const one of phones) await one.say({ type: 'house_ready', ready: true })
  const { guard } = inside(code)
  expect(guard.people.map(({ hero }) => hero)).toEqual([plain, heroes.harry, heroes.goku, plain])
  expect(heroOf(phones[0].last('house_laid')!.people[2].look)).toBe(heroes.goku)
  expect(guard.areas.filter((_, i) => placeOpen(guard, i))).toHaveLength(4)
  Object.assign(guard.foes[0], { on: true, hp: 50, armor: 0, x: guard.people[2].x, z: guard.people[2].z - 6, still: 99 })
  guard.people[2].yaw = 0
  // Harry's small button: one bullet, and the three golden ones are still there.
  await phones[1].say({ type: 'house_do', round: phones[1].room().round, seq: 1, what: 'shoot' })
  expect([guard.people[1].swing < 1, guard.people[1].triple, guard.people[1].charge >= 6]).toEqual([true, false, true])
  await phones[2].say({ type: 'house_do', round: phones[2].room().round, seq: 1, what: 'swing' })
  expect(guard.people[2].swing).toBeLessThan(0.1)
  expect(phones[0].state().areas).toHaveLength(4)
})

it('begins the round with the last Start of those who are here', async () => {
  const { phones, guard, round } = await begin(3), [a, b, c] = phones
  await a.say({ type: 'house_start', round: round() })
  expect(a.room().seats[0].start).toBe(false)
  await melon(b, 1, guard())
  for (const one of [a, b]) await one.say({ type: 'house_start', round: round() })
  expect([guard().phase, c.room().seats.map(({ start }) => start)]).toEqual(['calm', [true, true, false]])
  await c.say({ type: 'house_start', round: round() })
  await c.say({ type: 'house_start', round: round() })
  expect(guard().phase).toBe('wave')
  expect(a.state().phase).toBe('wave')
})

it('does not wait for the Start of somebody who is away', async () => {
  const { phones: [a, b], guard, round } = await begin(2)
  await melon(a, 0, guard())
  await wait(500, [b])
  await wait(3500, [a])
  expect(a.room().seats.map(({ here }) => here)).toEqual([true, false])
  await a.say({ type: 'house_start', round: round() })
  expect(guard().phase).toBe('wave')
  await b.say({ type: 'house_pose', round: round(), at: 0, x: 0, z: 0, yaw: 0 })
  await vi.advanceTimersByTimeAsync(100)
  expect(guard().people[1].here).toBe(true)
})

it('never spends more light than there is', async () => {
  const { phones: [a, b], guard } = await begin(2)
  guard().light = 60
  Object.assign(guard().people[1], { x: 400, z: -40, yaw: 0 })
  await melon(a, 0, guard())
  await b.say({ type: 'house_do', round: b.room().round, seq: 1, what: 'pick', id: 'duaHau' })
  await b.say({ type: 'house_do', round: b.room().round, seq: 2, what: 'put' })
  expect(guard().light).toBe(10)
  expect(guard().posts.filter(({ on }) => on)).toHaveLength(1)
})

it('takes a step at the speed one can run and puts back whoever jumps', async () => {
  const { phones: [a], guard, round } = await begin(2), me = guard().people[0], { at } = { at: Number(a.state().people[0][15]) }
  await vi.advanceTimersByTimeAsync(200)
  await a.say({ type: 'house_pose', round: round(), at, x: me.x, z: me.z - 1.2, yaw: 1 })
  expect(me.z).toBeCloseTo(-8.2)
  await a.say({ type: 'house_pose', round: round(), at, x: me.x, z: me.z - 30, yaw: 1 })
  expect(me.z).toBeCloseTo(-8.2)
  await vi.advanceTimersByTimeAsync(200)
  expect(a.state().people[0][15]).toBe(at + 1)
  // What was walked from the wrong place does not count any more.
  await a.say({ type: 'house_pose', round: round(), at, x: me.x, z: me.z - 0.5, yaw: 1 })
  expect(me.z).toBeCloseTo(-8.2)
})

it('does nothing for a message of an old round', async () => {
  const { phones: [a], guard, round } = await begin(2)
  await a.say({ type: 'house_do', round: round() - 1, seq: 1, what: 'pick', id: 'duaHau' })
  expect(guard().people[0].carrying).toBeNull()
})

it('keeps a seat for fifteen seconds, and what was left then belongs to whoever stays', async () => {
  const { phones: [a, b], guard, code } = await begin(2)
  await melon(b, 1, guard())
  const seat = b.last('house_joined')!.seat
  b.cut()
  await wait(14_000, [a])
  const again = phone(2)
  await again.join(code, { resume: seat })
  expect(again.last('house_joined')?.seat).toBe(seat)
  expect(again.last('house_laid')?.round).toBe(a.room().round)
  expect(again.state().posts).toHaveLength(1)
  again.cut()
  await wait(16_000, [a])
  expect(guard().people[1].gone).toBe(true)
  const late = phone(2)
  await late.join(code, { resume: seat })
  expect(late.error()).toBe('unavailable')
  Object.assign(guard().people[0], { x: guard().posts[0].x, z: guard().posts[0].z + 1 })
  await a.say({ type: 'house_do', round: a.room().round, seq: 9, what: 'lift' })
  expect(guard().people[0].carrying).toBe('duaHau')
})

it('goes on after a win for all as soon as one presses, with whoever stood there', async () => {
  const { phones: [a, b], guard, round } = await begin(2)
  await melon(b, 1, guard())
  guard().phase = 'won'
  const before = round()
  await b.say({ type: 'house_next', round: before })
  expect(a.last('house_laid')).toMatchObject({ level: 2, round: before + 1 })
  expect(guard().posts.filter(({ on }) => on)).toMatchObject([{ id: 'duaHau', by: 1 }])
  // The second press belongs to the round before.
  await a.say({ type: 'house_next', round: before })
  expect(round()).toBe(before + 1)
})

it('comes back to the waiting room after the last level a room can play', async () => {
  const { phones: [a], guard, round } = await begin(2, levels.length)
  guard().phase = 'won'
  await a.say({ type: 'house_next', round: round() })
  expect(a.room()).toMatchObject({ phase: 'lobby', level: levels.length })
})

it('tells everybody of the same victims, and waits for all of them before it is tried again', async () => {
  const { phones: [a, b], guard, round } = await begin(2)
  await melon(a, 0, guard())
  for (const one of [a, b]) await one.say({ type: 'house_start', round: round() })
  for (const area of guard().areas) area.hold = 0
  await vi.advanceTimersByTimeAsync(100)
  expect(a.all('house_lost')).toHaveLength(1)
  expect(b.last('house_lost')).toEqual(a.last('house_lost'))
  const before = round()
  await a.say({ type: 'house_next', round: before })
  expect(round()).toBe(before)
  await b.say({ type: 'house_next', round: before })
  expect(b.last('house_laid')).toMatchObject({ level: 1, round: before + 1 })
})

it('drops what is said more often than twenty-five times a second', async () => {
  const { phones: [a, b], guard, round } = await begin(2)
  await vi.advanceTimersByTimeAsync(1000)
  for (let i = 0; i < 40; i++) await b.say({ type: 'nonsense' })
  expect(b.all('house_error')).toHaveLength(25)
  await melon(a, 0, guard())
  expect([guard().posts[0].on, round()]).toEqual([true, 1])
})

it('keeps two rooms apart', async () => {
  const first = await begin(2, 1), others = Array.from({ length: 2 }, (_, i) => phone(i + 11, 3))
  await others[0].create()
  await others[1].join(others[0].last('house_joined')!.code)
  for (const one of others) await one.say({ type: 'house_ready', ready: true })
  await wait(1000, [...first.phones, ...others])
  const wall = first.guard().people[0]
  await melon(first.phones[0], 0, first.guard())
  expect([first.phones[0].state().areas.length, others[0].state().posts.length, others[0].room().level]).toEqual([3, 0, 3])
  expect(wall.carrying).toBeNull()
  expect(first.guard().posts[0].on).toBe(true)
})

it('cuts nobody\'s film short, though a phone says nothing while it is shown', async () => {
  const { phones, guard, round } = await begin(3)
  guard().phase = 'wave'
  guard().areas.forEach((area) => { area.hold = 0 })
  await wait(1000, phones)
  expect(guard().phase).toBe('lost')
  const lost = round()
  for (const one of phones.slice(1)) await one.say({ type: 'house_next', round: lost })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(round()).toBe(lost)
  await phones[0].say({ type: 'house_next', round: lost })
  expect(round()).toBe(lost + 1)
})

it('plays every level there is, with somebody along to whom it is not open', async () => {
  for (const { id, map } of levels) {
    const { phones: [a, b], guard, round } = await begin(2, id)
    expect(guard().level).toMatchObject({ id, map })
    // Whoever has only met the melon has only the melon, however late the level.
    expect(b.last('house_laid')!.people[1].mates.map(({ id: one }) => one)).toContain('duaHau')
    guard().phase = 'wave'
    await wait(2000, [a, b])
    expect([a.state().phase, a.state().round], `level ${id}`).toEqual(['wave', round()])
    for (const one of [a, b]) await one.say({ type: 'house_leave' })
  }
})
