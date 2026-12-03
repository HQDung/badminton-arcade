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
