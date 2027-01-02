import type { CareerProgress } from './career'

export const masterySelectionKey = 'badminton-arcade.mastery-style-v1'
export const masteryStyles = ['kiki', 'bruno', 'lilac'] as const
export type MasteryStyle = typeof masteryStyles[number]
export type MasteryProgress = Record<MasteryStyle, boolean>

/** Lilac is there for everybody; it was the prize of a daily challenge that is gone. */
export function masteryProgress(career: CareerProgress): MasteryProgress {
  return { kiki: career.kiki.wins > 0, bruno: career.bruno.wins > 0, lilac: true }
}

export function readMasteryStyle(raw: string | null, progress: MasteryProgress): MasteryStyle | undefined {
  // Whoever chose lilac while it was still called after the daily challenge keeps it.
  const chosen = raw === 'daily' ? 'lilac' : raw
  return masteryStyles.find(style => style === chosen && progress[style])
}
