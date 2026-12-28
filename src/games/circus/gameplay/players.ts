// Players of every act, each with a hand that is a tenth of a second late. Only the tests use them.
import { createBeams } from './beams'
import { createBubble } from './bubble'
import { createCannon, fireNow } from './cannon'
import { createChairs, hangingX, nearWidth } from './chairs'
import { createChest, gapTo } from './chest'
import { createDoves } from './doves'
import { createElephant } from './elephant'
import { createGiraffe } from './giraffe'
import { createDrums, sides } from './drums'
import { createGlobe, way } from './globe'
import { createHats, hatX } from './hats'
import { createHoops, wanted } from './hoops'
import { createJuggling, nextBall } from './juggling'
import { createLady, nextRing } from './lady'
import { createLion, walkNow } from './lion'
import { createMirror, slots } from './mirror'
import { createMonkey, jumpNow } from './monkey'
import { createOstrich } from './ostrich'
import { createPenguins, nextLanding } from './penguins'
import { createPairs, spotOf } from './pairs'
import { createPlates } from './plates'
import { createRabbits, holes } from './rabbits'
import { createRope } from './rope'
import { askedSeal, createSeals, seatAt } from './seals'
import { calling, createSeesaw, ways } from './seesaw'
import type { Act, Input, Show } from './show'
import { createSilks, onWay } from './silks'
import { createSpinning, stickX } from './spinning'
import { createStrong, toBeat } from './strong'
import { createTrapeze, grabNow, offBeat, ready } from './trapeze'
import { createWheel, throwNow } from './wheel'

export const dt = 1 / 60, late = 0.1
export type Send = (x: number, kind?: Input['kind'], y?: number) => void
/** A player of one act: looks at it, and may send what a hand would. */
export type Player<A extends Act> = (act: A, send: Send, show: Show<A>) => void
// Each player knows only its own act.
export type Pair = { make: () => Act; player: () => Player<any> }
const one = <A extends Act>(make: () => A, player: () => Player<A>): Pair => ({ make, player })
/** Once every so often, by the player's own watch. */
const every = (seconds: number) => { let last = -9; return (clock: number) => { if (clock < last) last = -9; if (clock < last + seconds) return false; last = clock; return true } }

export const players: Record<string, Pair> = {
  juggling: one(createJuggling, () => { const seen = new Set<string>(); return (act, send, show) => {
    const ball = nextBall(act), key = ball && `${ball.look} ${ball.down} ${show.beats}`
    if (ball && act.clock >= ball.down - late * 0.6 && !seen.has(key!)) { seen.add(key!); send(ball.hand) }
  } }),
  plates: one(() => createPlates(1), () => (act, send) => { if (act.falling[0]) send(act.falling[0].x / 2.5, 'move') }),
  chairs: one(createChairs, () => { let sent = 0, before = 0; return (act, send) => {
    const x = hangingX(act) - act.topX
    if (sent > act.clock) sent = 0
    if (act.ready && Math.abs(x) < nearWidth * 0.6 && Math.abs(x) < Math.abs(before) && act.clock - sent > 0.5) { sent = act.clock; send(0) }
    before = x
  } }),
  rope: one(() => createRope(1), () => (act, send) => send(-act.tilt * 1.2, 'move')),
  spinning: one(() => createSpinning(1), () => { let busy = 0, clock = 0; return (act, send) => {
    if (act.clock < clock) busy = 0
    clock = act.clock
    const plate = act.plates.filter(({ asks }) => asks).sort((a, b) => a.left - b.left)[0]
    if (!plate || act.clock < busy || plate.left > 0.85) return
    send(stickX(act, plate.slot)); busy = act.clock + 0.35
  } }),
  hats: one(() => createHats(1), () => { let chose = -1; return (act, send) => { if (act.stage === 'choose' && act.clock - act.since > 0.4 && chose !== act.since) { chose = act.since; send(hatX(act, act.flower)) } } }),
  trapeze: one(createTrapeze, () => { let held = false; return (act, send) => {
    if (act.phase !== 'swing') { if (!held && grabNow(act)) { held = true; send(0) } else if (!act.took && act.at < 0.2) held = false; return }
    if (act.at < 0.05 && !act.took) { held = false; return }
    if (!held) { held = true; send(0) }
    else if (ready(act) && offBeat(act) > -0.13 && offBeat(act) < -0.08) send(0, 'up')
  } }),
  silks: one(() => createSilks(1), () => { let figure = -1, at = 0; const spot: [number, number] = [0, 0]; return (act, send) => {
    if (act.figure !== figure || act.gone === 0) { if (act.figure !== figure) at = -0.35; figure = act.figure; onWay(act, 0, spot); send(spot[0], 'down', spot[1]) }
    at = Math.min(act.long, act.gone + 0.3, at + 0.95 / 60)
    onWay(act, Math.max(0, at), spot)
    send(spot[0] + Math.sin(act.clock * 5) * 0.04, 'move', spot[1] + Math.cos(act.clock * 4) * 0.04)
  } }),
  seesaw: one(() => createSeesaw(1), () => { let since = 0, before = -1, sent = false; return (act, send) => {
    const way = calling(act)
    if (way !== before) { before = way; since = act.clock; sent = false }
    if (way < 0 || sent || act.clock - since < 0.35) return
    sent = true; send(0, 'down'); send(ways[way][0] * 0.2, 'move', ways[way][1] * 0.2); send(0, 'up')
  } }),
  chest: one(() => createChest(1), () => { let angle = 0; return (act, send) => {
    angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, Math.atan2(Math.sin(act.target - angle), Math.cos(act.target - angle))))
    send(Math.sin(angle) * 0.6, 'move', Math.cos(angle) * 0.6)
  } }),
  globe: one(() => createGlobe(1), () => { const due = every(late); return (act, send) => {
    if (!due(act.clock)) return
    const wave = act.waves[0]
    let goal = act.star
    if (act.mode === 3) {
      // Round the side on which the star comes before the one who follows.
      const turn = (a: number, d: number) => (((a - act.angle) * d) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
      const d = [1, -1].filter((k) => turn(act.star, k) < turn(act.chaser, k) - 0.35).sort((a, b) => turn(act.star, a) - turn(act.star, b))[0] ?? (turn(act.chaser, 1) > Math.PI ? 1 : -1)
      goal = act.angle + d * 0.9
    }
    if (wave && wave.at - act.clock < 1.1) {
      const free = (a: number) => wave.spots.every((spot) => Math.abs(way(a, spot)) > act.zone + 0.12)
      if (!free(goal)) for (let k = 1; k < 32; k++) { const a = act.angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2; if (free(a)) { goal = a; break } }
    }
    send(Math.cos(goal) * 0.8, 'move', Math.sin(goal) * 0.8)
  } }),
  hoops: one(() => createHoops(1), () => { let last = -9; return (act, send) => {
    if (act.clock < last) last = -9
    if (wanted(act) < 0 || act.clock < last + 0.45) return
    const [x, y] = ways[act.place[wanted(act)]]
    send(x, 'key', y); last = act.clock
  } }),
  monkey: one(() => createMonkey(1), () => { const due = every(0.3); return (act, send) => { const ring = act.rings.find((r) => !r.passed); if (ring && jumpNow(act) && (ring.tier === 2 || ring.at - act.clock < 0.42) && due(act.clock)) send(0) } }),
  elephant: one(() => createElephant(1), () => { let wet: unknown = null; return (act, send) => { const fire = act.on >= 0 ? act.fires[act.on] : act.fires.filter((f) => f.heat > 0).sort((a, b) => a.left - b.left)[0]; 
    if (act.way !== 3) { if (fire) send(fire.x, 'move'); return }
    // One torch, and off the glass before the next.
    const burns = fire && fire.heat > 0 && act.calm < 0 ? fire : null
    if (burns === wet) return
    if (wet) send(0, 'up')
    wet = burns
    if (burns) send(burns.x, 'down')
  } }),
  lady: one(() => createLady(1), () => { let up = false; return (act, send) => { const ring = nextRing(act), want = !!ring && act.y + act.speed * 0.2 < ring.y; if (want !== up) { up = want; send(0, want ? 'down' : 'up') } } }),
  wheel: one(() => createWheel(1), () => { const due = every(0.4); return (act, send) => { if (throwNow(act) && due(act.clock)) send(0) } }),
  cannon: one(() => createCannon(1), () => { const due = every(0.4); let down = false; return (act, send) => {
    if (act.way === 3) {
      if (act.flown >= 0 || act.clock < 0.1) down = false
      else if (!down && due(act.clock)) { down = true; send(0) }
      else if (down && fireNow(act)) { down = false; send(0, 'up') }
      return
    }
    if (fireNow(act) && due(act.clock)) send(0) } }),
  penguins: one(() => createPenguins(1), () => (act, send) => { const next = nextLanding(act); if (next) send(next.x, 'move') }),
  seals: one(() => createSeals(1), () => { const due = every(0.4); let ball: unknown = null; return (act, send) => {
    if (act.stage === 'toss') { if (act.flight && ball !== act.flight && act.clock > act.flight.at + 0.4) { ball = act.flight; send(seatAt(act.flight.to)) } return }
    if (act.stage === 'answer' && act.clock > act.since + 0.3 && due(act.clock)) send(seatAt(askedSeal(act))) } }),
  lion: one(() => createLion(1), () => { let held = false; return (act, send) => { const go = walkNow(act); if (go !== held) { held = go; send(0, go ? 'down' : 'up') } } }),
  strong: one(createStrong, () => { const due = every(0.17), slow = every(0.36); return (act, send) => {
    if (act.way === 2) { if (toBeat(act) < 0.12 && due(act.clock)) send(0); return }
    if (act.way === 3) { if (slow(act.clock)) send(act.side * 0.6); return }
    if (due(act.clock)) send(0) } }),
  doves: one(() => createDoves(1), () => { let on = false, x = 0, y = -0.98; return (act, send) => {
    if (act.stage !== 'out') { on = false; x = 0; y = -0.98; return }
    const left = act.birds.filter((b) => !b.dark && !b.got)
    if (!left.length) return
    const to = left.reduce((m, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(m.x - x, m.y - y) ? b : m)
    // Where a raven stands in the way, first to a point beside it, on the shorter side.
    let tx = to.x, ty = to.y
    for (const b of act.birds) if (b.dark) {
      const lx = tx - x, ly = ty - y, t = Math.max(0, Math.min(1, ((b.x - x) * lx + (b.y - y) * ly) / (lx * lx + ly * ly || 1)))
      if (Math.hypot(b.x - x - lx * t, b.y - y - ly * t) >= 0.3 || t <= 0) continue
      const far = Math.hypot(lx, ly) || 1, beside = [-1, 1].map((k) => [b.x - ly / far * 0.42 * k, b.y + lx / far * 0.42 * k]).filter(([px, py]) => Math.abs(px) <= 1 && Math.abs(py) <= 1)
      ;[tx, ty] = beside.sort((a, c) => Math.hypot(a[0] - x, a[1] - y) + Math.hypot(to.x - a[0], to.y - a[1]) - Math.hypot(c[0] - x, c[1] - y) - Math.hypot(to.x - c[0], to.y - c[1]))[0] ?? [tx, ty]
    }
    const far = Math.hypot(tx - x, ty - y) || 1
    let dx = (tx - x) / far, dy = (ty - y) / far
    for (const b of act.birds) if (b.dark) {
      const ax = x - b.x, ay = y - b.y, near = Math.hypot(ax, ay) || 1
      if (near < 0.27) { dx += ax / near * (0.27 - near) * 14; dy += ay / near * (0.27 - near) * 14 }
    }
    const long = Math.hypot(dx, dy) || 1, go = Math.min(Math.hypot(to.x - x, to.y - y), 2 / 60)
    x += dx / long * go; y += dy / long * go
    send(x, on ? 'move' : 'down', y); on = true
  } }),
  mirror: one(() => createMirror(1), () => { const due = every(0.26); return (act, send) => {
    if (act.stage !== 'dress') return
    const i = act.want.findIndex((w, k) => w !== act.wear[k])
    if (i >= 0 && act.clock - act.since > 0.4 && due(act.clock)) send(0, 'down', slots[i])
  } }),
  ostrich: one(() => createOstrich(1), () => { let sent = -1; return (act, send) => {
    if (act.flat) { if (act.lands !== sent && act.lands - act.clock < 0.42) { sent = act.lands; send(act.x) } return }
    if (!act.red.includes(act.lane) || act.lands === sent || act.clock < act.lands - act.warned + (act.way === 3 ? 0.62 : 0.3)) return
    sent = act.lands; send(act.at[[0, 1, 2].find((i) => !act.red.includes(i))!])
  } }),
  bubble: one(() => createBubble(1), () => { let down = false; const due = every(0.24); return (act, send) => {
    if (act.way === 3) { if (act.away < 0 && act.size < act.target && due(act.clock)) send(0, 'down'); return }
    // Let go a tenth of a second early, as one who knows the hand is slow.
    if (act.away >= 0) { down = false; return }
    if (!down) { down = true; send(0, 'down') }
    else if (act.way === 2 ? act.size > act.ringIn(late) - 0.09 : act.size >= act.target - 0.08) { down = false; send(0, 'up') }
  } }),
  rabbits: one(() => createRabbits(1), () => { const due = every(0.3); return (act, send) => {
    const pop = act.pops.find((p) => !p.raven && p.caught < 0 && act.clock > p.from + 0.2 && act.clock > p.hopped + 0.2 && act.clock < p.turns - 0.15)
    if (pop && due(act.clock)) send(holes[pop.hole][0], 'down', holes[pop.hole][1])
  } }),
  giraffe: one(() => createGiraffe(1), () => { let next = 0; return (act, send) => {
    if (act.clock < next - 2) next = 0
    if (act.thrown >= 0 || act.clock < next || !act.stays(0.7)) return
    next = act.clock + 0.6
    const [ahead, y] = act.where(act.flight + late * 1.2), x = ahead - act.wind
    send(x, 'down', y); send(x, 'up', y)
  } }),
  pairs: one(() => createPairs(1), () => { const due = every(0.45); return (act, send) => {
    if (act.stage !== 'pick' || !due(act.clock)) return
    const card = act.open.length ? act.cards.findIndex((c, i) => !act.open.includes(i) && c.face === act.cards[act.open[0]].face) : act.cards.findIndex((c) => !c.got)
    const [x, y] = spotOf(act, card)
    send(x, 'down', y)
  } }),
  drums: one(() => createDrums(1), () => { const done = new WeakSet<object>(); return (act, send) => { const n = act.notes.find((note) => !note.red && !done.has(note) && note.hit < 0 && act.clock > note.at - 0.1 && act.clock < note.at); if (n) { done.add(n); send(sides[n.side]) } } }),
  beams: one(() => createBeams(1), () => { const due = every(0.8); return (act, send) => {
    if (act.solvedAt >= 0 || !due(act.clock)) return
    const m = act.way === 2 ? act.mirrors[act.todo[0]] : act.mirrors.find((one) => one.need !== null && one.lean !== one.need)
    if (!m) return
    const [x, y] = act.spot(m.cell)
    send(x, 'down', y)
  } }),
}
