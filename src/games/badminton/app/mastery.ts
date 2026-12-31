import type { CareerProgress } from './career'

export const masterySelectionKey = 'badminton-arcade.mastery-style-v1'
export const masteryStyles = ['kiki', 'bruno', 'daily'] as const
export type MasteryStyle = typeof masteryStyles[number]
export type MasteryProgress = Record<MasteryStyle, boolean>

export function masteryProgress(career: CareerProgress, dailyCompleted: boolean): MasteryProgress {
  return { kiki: career.kiki.wins > 0, bruno: career.bruno.wins > 0, daily: dailyCompleted }
}

export function readMasteryStyle(raw: string | null, progress: MasteryProgress): MasteryStyle | undefined {
  return masteryStyles.find(style => style === raw && progress[style])
}
