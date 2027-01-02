import { streetHalfWidth } from '../track/grandPrix'
import { turnDelta } from '../track/grandPrix'

type Position = { total: number; lat: number; speed: number; heading?: number; velLat?: number }

export function interpolateRaceCar(view: Position, target: Position, alpha: number, _steer = 0, _dt = 0) {
  view.total += (target.total - view.total) * alpha
  view.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, view.lat + (target.lat - view.lat) * alpha))
  view.speed += (target.speed - view.speed) * alpha
  if (target.heading !== undefined) {
    const cur = view.heading ?? 0
    view.heading = turnDelta(0, cur + turnDelta(cur, target.heading) * alpha)
  }
  if (target.velLat !== undefined) {
    const cur = view.velLat ?? 0
    view.velLat = cur + (target.velLat - cur) * alpha
  }
}
