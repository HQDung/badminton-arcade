import { hitWindow, perfectWindow } from './game.ts'

export const pressureStreakStart = 10
export const goodWindowFloor = 100
export const perfectWindowFloor = 28

export function streakTimingWindows(streak: number) {
  if (streak < pressureStreakStart) {
    return { goodWindow: hitWindow, perfectWindow }
  }
  const tier = streak - (pressureStreakStart - 1)
  return {
    goodWindow: goodWindowFloor + (hitWindow - goodWindowFloor) / (1 + tier / 9),
    perfectWindow: perfectWindowFloor + (perfectWindow - perfectWindowFloor) / (1 + tier / 7.5),
  }
}

export function shooterPerfectWindowMs(perfect: number, compensation: number) {
  return Math.max(0, Math.floor(perfect + compensation))
}
