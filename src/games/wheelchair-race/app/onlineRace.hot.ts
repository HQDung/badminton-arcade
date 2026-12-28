import { streetHalfWidth } from '../track/grandPrix'
import { onlineRaceLat } from '../gameplay/raceRules'

type Position = { total: number; lat: number; speed: number }

export function interpolateRaceCar(view: Position, target: Position, alpha: number, steer = 0, dt = 0) {
  view.total += (target.total - view.total) * alpha
  view.lat += (target.lat - view.lat) * alpha
  view.speed += (target.speed - view.speed) * alpha
  if (steer) {
    const predicted = onlineRaceLat(view.lat, 0, steer, dt, view.speed)
    view.lat = Math.max(-streetHalfWidth, target.lat - 0.45,
      Math.min(streetHalfWidth, target.lat + 0.45, predicted))
  }
}
