// The order of the evening: in by the wrong door, two rounds, a ball pit for the
// caught, and a loaf for everybody. No DOM or Babylon.
import { disguiseLayers, mended, type RoundStatus } from './disguise'

export type RoundId = 'classroom' | 'museum'
export type PassageId = 'intro' | 'pit' | 'end'
export type ShowScene = PassageId | RoundId
export type Show = { scene: ShowScene; round: RoundId; layers: number; left: number }

export const filmSetKey = 'badminton-arcade.phim-truong.v1'
export const rounds: readonly RoundId[] = ['classroom', 'museum']
// Contestants still in, before the first round and after each one.
const left = [24, 13, 5]

export const isRound = (scene: ShowScene): scene is RoundId => (rounds as readonly string[]).includes(scene)

export function startShow(): Show {
  return { scene: 'intro', round: rounds[0], layers: disguiseLayers.length, left: left[0] }
}

export function afterRound(show: Show, status: RoundStatus, layers: number): Show {
  if (status !== 'won') return { ...show, scene: 'pit', layers: disguiseLayers.length }
  const next = rounds.indexOf(show.round) + 1
  const round = rounds[next]
  return { scene: round ?? 'end', round: round ?? show.round, layers: mended(layers), left: left[next] }
}

// Null once the evening is over.
export function afterPassage(show: Show): Show | null {
  return show.scene === 'end' ? null : { ...show, scene: show.round }
}

export const rewardFor = (round: RoundId, cleared: readonly RoundId[]) => (cleared.includes(round) ? 5 : 20)

export function readCleared(raw: string | null): readonly RoundId[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(saved) ? rounds.filter((round) => saved.includes(round)) : []
  } catch {
    return []
  }
}
