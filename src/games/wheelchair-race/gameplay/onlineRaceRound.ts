import type { RaceRoomState } from './raceRoomClient'

/** One server round, shared by the socket and the scene without React frame updates. */
export type OnlineRaceRound = {
  active: boolean
  seat: string
  snapshot: RaceRoomState
  useItem: () => void
  steer: (value: number, now: number) => void
}

export function raceRenderOrder(state: RaceRoomState, seat: string) {
  const player = state.cars.findIndex(car => car.id === seat)
  if (player < 0) return []
  return [player, ...state.cars.map((_, index) => index).filter(index => index !== player)]
}
