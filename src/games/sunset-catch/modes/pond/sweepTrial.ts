export const sweepDuration = 25_000
export const sweepCenter = 50
export const sweepRadius = 13
export const sweepDiveMs = 1_000
export const shallowMs = 390
const cycle = 3_200

export type SweepTarget = 'shallow' | 'deep'
type SweepStatus = 'ready' | 'fishing' | 'paused' | 'done'
export type SweepTrial = {
  duration: number
  phaseOffset: number
  status: SweepStatus
  time: number
  castAt: number | null
  fish: number
  biggestHaul?: number
  missed: SweepTarget | null
  blocked: boolean
  preview: boolean
  shallowSchool?: number
  deepSchool?: number
}

export function newSweepTrial(duration = sweepDuration, phaseOffset = 0): SweepTrial {
  return { duration, phaseOffset, status: 'ready', time: 0, castAt: null, fish: 0, missed: null, blocked: false, preview: true }
}

export function stepSweep(trial: SweepTrial, delta: number): SweepTrial {
  if (trial.status !== 'fishing' || delta <= 0) return trial
  const time = Math.min(trial.duration, trial.time + delta)
  if (time === trial.duration) {
    return { ...trial, time, status: 'done', castAt: null, missed: trial.castAt === null ? trial.missed : sweepLayer({ ...trial, time }) }
  }
  return { ...trial, time }
}

export function sweepLayer(trial: SweepTrial): SweepTarget {
  return trial.castAt !== null && trial.time - trial.castAt >= sweepDiveMs ? 'deep' : 'shallow'
}

export function sweepSchool(time: number) {
  return Math.floor(time / cycle)
}

export function sweepPositions(time: number) {
  const phase = (time % cycle) / cycle
  const shallow = 50 + Math.sin(phase * Math.PI * 2) * 19
  const deep = 50 + Math.sin(phase * Math.PI * 2 + 2.7) * 29
  const obstacle = 50 + Math.sin(phase * Math.PI * 2 + 0.6) * 32
  return { shallow, deep, obstacle }
}

export function toggleSweepPause(trial: SweepTrial): SweepTrial {
  if (trial.status === 'fishing') return { ...trial, status: 'paused' }
  if (trial.status === 'paused') return { ...trial, status: 'fishing' }
  return trial
}

export function sweepAction(trial: SweepTrial): SweepTrial {
  if (trial.status === 'ready') return { ...trial, status: 'fishing' }
  if (trial.status !== 'fishing') return trial
  if (trial.castAt === null) return { ...trial, castAt: trial.time, blocked: false }
  const depth = trial.time - trial.castAt
  const layer = sweepLayer(trial)
  const positions = sweepPositions(trial.time + trial.phaseOffset)
  const school = sweepSchool(trial.time + trial.phaseOffset)
  const shallow = trial.shallowSchool !== school && depth >= shallowMs && withinSweep(positions.shallow)
  const deep = trial.deepSchool !== school && layer === 'deep' && withinSweep(positions.deep)
  const blocked = layer === 'deep' && Math.abs(positions.obstacle - sweepCenter) <= 10
  const caught = Number(shallow || deep) + (blocked || !deep ? 0 : 1 + Number(shallow))
  return {
    ...trial,
    castAt: null,
    shallowSchool: shallow ? school : trial.shallowSchool,
    deepSchool: deep ? school : trial.deepSchool,
    fish: trial.fish + caught,
    biggestHaul: Math.max(trial.biggestHaul ?? 0, caught),
    missed: layer === 'deep' ? !deep || blocked ? 'deep' : trial.missed
      : !shallow ? 'shallow' : trial.missed,
    blocked,
    preview: false,
  }
}

function withinSweep(x: number) {
  return Math.abs(x - sweepCenter) <= sweepRadius
}
