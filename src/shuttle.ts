import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { dropDuration, falling, returnTime, returning, timingWindowFor } from './game'
import type { Feed, Point, Shot } from './game'

const turnoverDuration = 100

function serveSpin(age: number) {
  const seconds = age / 1000
  return 13 * (seconds + 0.17 * Math.expm1(-seconds / 0.17))
}

export function makeShuttleMotion() {
  const orientation = new Quaternion()
  const beforeHit = Vector3.Zero()
  const afterHit = Vector3.Zero()
  const corkAxis = new Vector3(0, -1, 0)
  const direction = Vector3.Zero()

  function aim(from: Point, to: Point, target: Vector3) {
    target.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize()
  }

  function receiveDirection(feed: Feed, at: number, landAt: number, target: Vector3) {
    // Average across the handoff into the steeper drop so the nose turns smoothly.
    aim(falling(feed, Math.max(feed.start, at - 45)),
      falling(feed, Math.min(landAt, at + 45)), target)
  }

  return {
    orientation,
    update(feed: Feed, at: number, hit?: Shot) {
      const landAt = feed.contact + timingWindowFor(feed) + dropDuration
      if (!hit) {
        const sampleAt = Math.min(at, landAt)
        receiveDirection(feed, sampleAt, landAt, direction)
        Quaternion.FromUnitVectorsToRef(corkAxis, direction, orientation)
        return serveSpin(sampleAt - feed.start)
      }

      const duration = returnTime(feed, hit)
      const turnover = feed.lessonWindow === undefined ? turnoverDuration : 32
      const age = Math.min(at - hit.at, duration)
      const sampleAt = hit.at + Math.max(turnover, age)
      aim(returning(feed, hit, sampleAt - 1),
        returning(feed, hit, Math.min(hit.at + duration, sampleAt + 1)), afterHit)
      if (age < turnover) {
        const progress = Math.max(0, age / turnover)
        receiveDirection(feed, hit.at, landAt, beforeHit)
        Vector3.SlerpToRef(beforeHit, afterHit, progress * progress * (3 - 2 * progress), direction)
      } else {
        direction.copyFrom(afterHit)
      }
      Quaternion.FromUnitVectorsToRef(corkAxis, direction, orientation)

      // The skirt rolls around the cork axis. The faster return spin decays as it travels.
      const seconds = Math.max(0, age - turnover) / 1000
      return serveSpin(hit.at - feed.start) + 16 * seconds - 6 * Math.expm1(-seconds / 0.16)
    },
  }
}
