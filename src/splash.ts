export interface Particle { x: number; y: number; vx: number; vy: number; size: number; landed: boolean; rippleAt: number }
export interface Splash { tracked?: object | null; previousY?: number; crossed?: boolean; event?: number; particles: Particle[]; count: number; started: number; originX: number; reduced: boolean; active: boolean }
export function createSplash(): Splash {
  return { particles: Array.from({ length: 28 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 0, landed: false, rippleAt: -1 })), count: 0, started: 0, originX: 0, reduced: false, active: false }
}
/** Invoke once when the fish crosses the surface. Coordinates use canvas units. */
export function startSplash(pool: Splash, now: number, seed: number, x: number, mass: number, reduced: boolean): void {
  let state = seed >>> 0
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 }
  pool.event = (pool.event ?? 0) + 1
  pool.count = reduced ? 0 : 16 + Math.round(Math.max(0, Math.min(1, mass)) * 12)
  pool.started = now; pool.originX = x; pool.reduced = reduced; pool.active = true
  for (let i = 0; i < pool.count; i++) {
    const p = pool.particles[i]; const angle = (random() * 70 - 35) * Math.PI / 180; const speed = 90 + random() * 100
    p.x = x; p.y = 0; p.vx = Math.sin(angle) * speed; p.vy = -Math.cos(angle) * speed; p.size = 3 + random() * 3; p.landed = false; p.rippleAt = -1
  }
}
