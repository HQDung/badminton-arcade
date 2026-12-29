// The short lesson before the first level: one way, a few steps of it, and the real rules of
// guard.hot.ts all along. This only says who comes when, and when a step has been understood.
// Runs every frame, so nothing here may allocate.
import { otherGate, ways } from '../../../otherSide'
import { lampCount, news, togo, type Guard } from './guard'

/** What the player does now: 1 takes a friend, 2 puts it down, 3 watches it fight, 4 puts down a second one with the light
 *  that fell, 5 reads what the buttons are, 6 beats a zombie by hand, 7 is overrun. */
export type DemoStep = 1 | 2 | 3 | 4 | 5 | 6 | 7
/** `t` counts the seconds of a step, `wait` those to the next zombie; `from` is how many had fallen as it began, `foe` whom to go for. */
export type Demo = { step: DemoStep; t: number; wait: number; sent: number; from: number; stood: number; foe: number }

/** They come up the way a few steps before the friends, and the crowd from where they do. */
const near = 4, tough = 40, longest = 24, between = 2

function send(g: Guard, d: Demo, hp: number, fromLeg: number, fast: boolean) {
  for (let i = 0; i < g.foes.length; i++) {
    const foe = g.foes[i]
    if (foe.on) continue
    foe.on = true
    foe.kind = fast ? 'nhanh' : 'thuong'
    foe.hp = hp
    foe.way = g.level.ways[0]
    foe.leg = fromLeg + 1
    foe.side = 0
    foe.x = ways[foe.way][fromLeg].x + (d.sent % 3 - 1) * 0.8
    foe.z = ways[foe.way][fromLeg].z
    foe.yaw = Math.PI
    foe.armor = foe.bite = foe.still = foe.linked = foe.pushX = foe.pushZ = foe.stuck = 0
    foe.slow = foe.back = foe.ridden = foe.lure = foe.dance = foe.hung = foe.sting = foe.glow = foe.calm = foe.held = foe.miss = 0
    foe.mark = false
    foe.hurt = 9
    foe.far = togo[foe.way][fromLeg]
    foe.best = Infinity
    d.foe = i
    d.sent++
    return
  }
}

function stand(g: Guard) {
  let count = 0
  for (let i = 0; i < g.posts.length; i++) if (g.posts[i].on) count++
  return count
}
function out(g: Guard) {
  let count = 0
  for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on) count++
  return count
}

export function toStep(g: Guard, d: Demo, step: DemoStep) {
  d.step = step
  d.t = 0
  d.wait = 1.2
  d.sent = 0
  d.from = g.fallen
  d.stood = stand(g)
  d.foe = -1
  g.past = step < 7
  if (step === 3) {
    g.phase = 'wave'
    // Nobody comes by the rules of a level: only from here.
    g.wait = Infinity
    g.news |= news.rung
  }
  // The second friend can always be paid for.
  if (step === 4) g.light = Math.max(g.light, 75)
  if (step === 7) g.news |= news.rung
}

/** One frame, before the rules take theirs. */
export function stepDemo(g: Guard, d: Demo, dt: number) {
  if (g.phase !== 'calm' && g.phase !== 'wave') return
  d.t += dt
  if (d.step < 7) {
    // Nothing is lost while one learns.
    g.lamps = lampCount
    g.me.safe = 1
    for (let i = 0; i < g.posts.length; i++) {
      g.posts[i].safe = 1
      // By hand means by hand: the friends look on.
      if (d.step === 6) g.posts[i].wait = Math.max(g.posts[i].wait, 0.3)
    }
  }
  if (d.step === 1) {
    if (g.carrying) toStep(g, d, 2)
    // Taken and put down between two frames of a slow phone.
    else if (stand(g)) toStep(g, d, 3)
  } else if (d.step === 2) {
    if (!g.carrying) toStep(g, d, stand(g) > d.stood ? 3 : 1)
  } else if (d.step === 3) {
    d.wait -= dt
    if (d.sent < 2 && d.wait <= 0) {
      send(g, d, 3, near, false)
      d.wait = 2.2
    }
    if (d.sent < 2 || out(g)) return
    // Whoever stood too far away sees two more come, and then goes on all the same.
    if (g.fallen > d.from || d.t > 45) {
      if (d.wait < 0.6) toStep(g, d, 4)
    } else d.sent = 0
  } else if (d.step === 4) {
    if (stand(g) > d.stood) toStep(g, d, 5)
    else d.stood = stand(g)
  } else if (d.step === 6) {
    if (g.fallen > d.from) return toStep(g, d, 7)
    d.wait -= dt
    if (d.wait <= 0 && !out(g)) send(g, d, 3, near, false)
  } else if (d.step === 7) {
    // More than anybody could hold, and they run straight for the gate. They crowd before the arch for a moment
    // after one is through, so that each lamp is seen going out.
    if (g.struck < between) for (let i = 0; i < g.foes.length; i++) if (g.foes[i].on) g.foes[i].z = Math.min(g.foes[i].z, otherGate.z - 1)
    g.hidden = 1
    d.wait -= dt
    if (d.wait <= 0) {
      send(g, d, tough, near, d.sent % 3 === 1)
      d.wait = 0.45
    }
    if (d.t > longest && g.struck > between) g.lamps = 0
  }
}
