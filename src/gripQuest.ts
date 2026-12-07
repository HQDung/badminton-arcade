import type { Side } from './game'

export const gripQuestKey = 'badminton-arcade.grip-quest'
export const lilacGrip = '#d899ff'

export type GripQuest = { status: 'available' | 'active' | 'ready' | 'equipped'; corners: readonly Side[] }

const cornersIn = (corners: readonly unknown[]): Side[] =>
  (['left', 'right'] as const).filter((side) => corners.includes(side))

export function readGripQuest(raw: string | null): GripQuest {
  if (raw) {
    try {
      const { status, corners } = JSON.parse(raw)
      if (status === 'active' && Array.isArray(corners)) return { status, corners: cornersIn(corners) }
      if ((status === 'ready' || status === 'equipped') && Array.isArray(corners) && cornersIn(corners).length === 2) {
        return { status, corners: ['left', 'right'] }
      }
    } catch {
      // The stall can still offer the quest if saved data is unreadable.
    }
  }
  return { status: 'available', corners: [] }
}

export function acceptOrEquip(quest: GripQuest): GripQuest {
  if (quest.status === 'available') return { status: 'active', corners: [] }
  if (quest.status === 'ready') return { ...quest, status: 'equipped' }
  return quest
}

export function switchUnlockedGrip(quest: GripQuest): GripQuest {
  if (quest.status === 'equipped') return { ...quest, status: 'ready' }
  if (quest.status === 'ready') return acceptOrEquip(quest)
  return quest
}

export function finishGripMatch(quest: GripQuest, sides: readonly Side[]): GripQuest {
  if (quest.status !== 'active') return quest
  const corners = cornersIn(sides)
  return { status: corners.length === 2 ? 'ready' : 'active', corners }
}

export type TrailPalette = { rim: [number, number, number]; core: [number, number, number] }

// Pure mapping from equipped grip hex color to custom shuttle trail RGB palette (0..1).
// Returns undefined when default grip is equipped so classic amber/gold trail is preserved.
export function trailPaletteForGrip(hex?: string): TrailPalette | undefined {
  if (!hex) return undefined
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return undefined
  const value = Number.parseInt(clean, 16)
  if (Number.isNaN(value)) return undefined
  const r = ((value >> 16) & 255) / 255
  const g = ((value >> 8) & 255) / 255
  const b = (value & 255) / 255
  return {
    rim: [r * 0.92, g * 0.72, Math.min(1, b * 1.05)],
    core: [Math.min(1, r * 0.6 + 0.4), Math.min(1, g * 0.6 + 0.4), Math.min(1, b * 0.6 + 0.4)],
  }
}
