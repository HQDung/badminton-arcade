import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeAthlete, trackedPoint } from './athlete'
import { incoming, judge, makeFeeds, timingWindowFor } from './game'
import { makeGeometry } from './geometry'
import { incomingContact, makeRallyMatch, rallyShuttle, receiveX } from './rally'
import type { RallyState } from './rally'
import { baseZ, strokePhases } from './stroke'

// Undo the body offsets `pose` applies at the strike frame so the shuttle point it tracked is readable.
function trackedTarget(pelvis: Vector3, feed: ReturnType<typeof makeFeeds>[number], rooted: boolean) {
  const window = timingWindowFor(feed)
  const { swing, recover } = strokePhases(0, window, 0, 'hit', 'standing')
  const turn = 1 - recover
  const trackedX = (pelvis.x + 0.035) / turn + 0.10 * swing
  const trackedZ = (pelvis.z - baseZ) / turn + 0.12 * swing + baseZ - 0.28
  return { x: rooted ? trackedX / 0.35 : trackedX + 0.58, z: trackedZ, turn }
}

const laneStates = (state: RallyState) => ([-1, 0, 1] as const).flatMap(receive =>
  (['short', 'drive', 'lift'] as const).map(reply => ({ ...state, receive, reply } as RallyState)))

describe('athlete shuttle tracking', () => {
  it('tracks the contact the court renders on every lane and depth, not the lane-less feed contact', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const player = makeAthlete(scene, makeGeometry(scene))
      const pelvis = scene.getTransformNodeByName('pelvis')!
      const match = makeRallyMatch()
      for (const state of laneStates(match.state)) {
        const feed = state.feed
        const rendered = incomingContact(state)
        // rally.ts incomingPoint arrives at exactly this contact when the timing window opens.
        expect(rallyShuttle(state, feed.contact)).toEqual(rendered)
        player.pose(0, judge(feed, feed.contact, 'right'), 0, undefined, 'standing', feed, 0, false, 0, false, 0, rendered)
        const target = trackedTarget(pelvis.position, feed, false)
        expect(target.turn).toBeCloseTo(1, 12)
        expect(target.x).toBeCloseTo(rendered.x, 10)
        expect(target.z).toBeCloseTo(rendered.z, 10)
      }
    } finally {
      engine.dispose()
    }
  })

  it('shifts the lane-less feed path onto the rendered contact for the court rig', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const receiver = new TransformNode('receiver', scene)
      const player = makeAthlete(scene, makeGeometry(scene), receiver, true)
      const pelvis = scene.getTransformNodeByName('pelvis')!
      const state = { ...makeRallyMatch().state, receive: 1, reply: 'lift' } as RallyState
      const rendered = incomingContact(state)
      receiver.position.set(receiveX(1), 0, 0)
      // The court hands the rig the rendered contact in its own root space.
      player.pose(0, judge(state.feed, state.feed.contact, 'right'), 0, undefined, 'standing', state.feed,
        0, false, 0, false, 0, new Vector3(rendered.x - receiveX(1), rendered.y, rendered.z - receiver.position.z))
      const target = trackedTarget(pelvis.position, state.feed, true)
      expect(target.x).toBeCloseTo(rendered.x - receiveX(1), 10)
      expect(target.z).toBeCloseTo(rendered.z, 10)
    } finally {
      engine.dispose()
    }
  })

  it('leaves the centred feed path untouched when no rendered contact is supplied', () => {
    const feed = makeFeeds(428)[1]
    for (const at of [feed.start, feed.start + 700, feed.contact]) {
      expect(trackedPoint(feed, at)).toEqual(incoming(feed, at))
    }
    const arrival = incoming(feed, feed.contact)
    for (const track of [{ x: -2.25, y: 1.95, z: 1.58 }, { x: 2.25, y: 1.95, z: 5.89 }]) {
      expect(trackedPoint(feed, feed.contact, track)).toEqual(track)
      const mid = trackedPoint(feed, feed.start + 700, track)
      expect(mid.x).toBeCloseTo(incoming(feed, feed.start + 700).x + track.x - arrival.x, 12)
      expect(mid.z).toBeCloseTo(incoming(feed, feed.start + 700).z + track.z - arrival.z, 12)
    }
  })
})
