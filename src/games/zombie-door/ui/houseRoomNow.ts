// What the app keeps of a room without loading its screen.
import { keptFor } from '../app/houseClient'
import type { HouseRoomEvent } from '../gameplay/houseProtocol'

export type HouseInvite = { code: string; ticket?: string; resume?: string }
/** How the screen opens: into a room one is asked to, or straight into a new one for the level one is stuck at. */
export type HouseOpening = { invite?: HouseInvite; level?: number }
/** Who is in the room, for the HUD. */
export type HouseRoomNow = Pick<HouseRoomEvent, 'phase' | 'seats' | 'level'> & { me: string }

export const backKey = 'badminton-arcade.house-room'
/** The room one was in a moment ago, before the page was loaded anew. Read once. */
export function roomLeftOpen(now = Date.now()): HouseInvite | null {
  try {
    const { code, seat, at } = JSON.parse(sessionStorage.getItem(backKey) ?? '') as { code: string; seat: string; at: number }
    sessionStorage.removeItem(backKey)
    return now - at < keptFor && code && seat ? { code, resume: seat } : null
  } catch { return null }
}
