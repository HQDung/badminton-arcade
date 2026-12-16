export const gestures = ['Jump', 'Punch', 'Slap', 'Dance', 'Spin', 'Push-up', 'Middle finger'] as const
export type Gesture = (typeof gestures)[number]
export type Pose = { x: number; y: number; z: number; yaw: number; action: Gesture | null; seq: number; look?: string | null }
export const roundMs = 4000
export const floorWidth = 100
export function newTower() {
  return { score: 0, lives: 3, centers: 0, combo: 0, floors: [0], last: 'Ready' }
}
export type Tower = ReturnType<typeof newTower>
export type Pair = {
  code: string
  kind: 'city' | 'duel'
  phase: 'city' | 'ready' | 'playing' | 'result'
  ready: boolean[]
  online: boolean[]
  towers: Tower[]
  seed: number
  round: number
  start: number
  dropped: boolean[]
  result: string
  invite: number
  paused: boolean
}
export function wind(seed: number, round: number) {
  return Math.sin(seed + round * 13) * 12
}
export function position(seed: number, round: number, elapsed: number) {
  return (
    Math.sin(seed + round * 7 + elapsed * Math.min(0.005, 0.002 + 0.00025 * Math.floor(round / 5))) * 91 +
    wind(seed, round)
  )
}
export function land(t: Tower, x: number | null): Tower {
  const offset = x === null ? Infinity : Math.abs(x - t.floors.at(-1)!)
  if (x === null || offset > floorWidth / 2)
    return { ...t, lives: Math.max(0, t.lives - 1), combo: 0, last: 'Miss' }
  const perfect = offset <= 5
  const points = perfect ? 20 + Math.min(10, t.combo * 2) : 10
  return {
    ...t,
    floors: [...t.floors, x],
    score: t.score + points,
    combo: perfect ? t.combo + 1 : 0,
    centers: t.centers + Number(perfect),
    last: `${perfect ? 'Perfect' : 'Built'} +${points}`,
  }
}
export function verdict(a: Tower, b: Tower) {
  const diff = a.score - b.score || a.centers - b.centers
  return diff > 0 ? 'Host wins' : diff < 0 ? 'Guest wins' : 'Draw'
}
