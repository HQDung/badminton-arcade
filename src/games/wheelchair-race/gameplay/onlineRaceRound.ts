import type { RaceRoomState } from './raceRoomClient'

/** One server round, shared by the socket and the scene without React frame updates. */
export type OnlineRaceRound = {
  active: boolean
  seat: string
  snapshot: RaceRoomState
  itemEventsBaseline?: boolean
  useItem: () => void
  trick: () => void
  steer: (value: number, now: number, throttle?: number, brake?: number, drift?: boolean, driftCancel?: boolean) => void
}

export function onlineItemUsed(previous: number | undefined, current: number | undefined, item: unknown): boolean {
  return previous !== undefined && current !== undefined && current > previous && typeof item === 'string' && item.length > 0
}

export function raceRenderOrder(state: RaceRoomState, seat: string) {
  const player = state.cars.findIndex(car => car.id === seat)
  if (player < 0) return []
  return [player, ...state.cars.map((_, index) => index).filter(index => index !== player)]
}
