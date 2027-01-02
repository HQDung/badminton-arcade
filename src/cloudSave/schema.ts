import { isValidPlayerName, normalizePlayerName } from '../multiplayer/clubProtocol.ts'

export const groups = {
  profile: ['character.v1', 'clubName', 'goku-character'],
  // 'quest' and 'stamps' are no longer read; saves that still carry them stay valid.
  park: ['xu', 'pho-progress', 'owned', 'quest', 'stamps', 'onboarded', 'safari-pass'],
  badminton: ['best-score', 'best-streak', 'quick-play-best-streak'],
  race: ['gp-progress', 'gp-ghost', 'gp-ghosts', 'gp-bests', 'gp-daily', 'gp-parts', 'gp-best'],
  circus: ['circus'],
  cemetery: ['ghosts-met'],
  safari: ['safari-met'],
  arcade: ['five.v1', 'skyline.v1', 'flappy-bird-best'],
} as const

export type Group = keyof typeof groups
export const groupIds = Object.keys(groups) as Group[]
export const storagePrefix = 'badminton-arcade.'
export const playerNameKey = storagePrefix + 'clubName'
export const playerNameChanged = 'arcade-player-name-changed'
export type Snapshot = Record<string, string>
export type CloudSave = { group: Group; revision: number; values: Snapshot }

export function isGroup(value: unknown): value is Group {
  return typeof value === 'string' && Object.hasOwn(groups, value)
}

export function validSnapshot(group: Group, value: unknown): value is Snapshot {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.entries(value).every(([key, item]) => (groups[group] as readonly string[]).includes(key) && typeof item === 'string')
}

export function profileName(raw: string): string | null {
  const name = normalizePlayerName(raw)
  return isValidPlayerName(name) ? name : null
}
