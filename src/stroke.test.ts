import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeAthlete } from './athlete'
import { makeBlockRival } from './blockPeople'
import { incoming, judge, makeFeeds, returning, timingWindowFor } from './game'
import { makeGeometry, vector } from './geometry'
import { aimGiantShuttle } from './giantShuttle.hot'
import { makeRallyMatch, rallyContact, rallyShuttle, receiveX, returnLaunchAt } from './rally'
import { makeShuttleMotion } from './shuttle'
import { gripFromWrist, recoverBy, strokePhases } from './stroke'
import { makeTargetFeeds } from './targets'

describe('court stroke', () => {
  it.each(['kiki', 'bruno'] as const)('keeps the %s racket and exposed paw outside the chest through the swing', kind => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const root = new TransformNode('rival placement', scene)
      const rig = makeBlockRival(scene, makeGeometry(scene), root, kind, true)
      const racket = rig.parts.find(part => part.name === `${kind}-racket`)!
      const wrist = racket.socket.parent as TransformNode
      const shoulder = wrist.parent as TransformNode
      const hoop = racket.fallback[0].getChildren().find(node => node.name === 'opponent racket hoop') as TransformNode
      const marker = vector(0, kind === 'kiki' ? 0.727 : 0.734, 0)
      const hand = wrist.getChildMeshes(true).find(mesh => mesh.name === 'square rival racket hand')!
      const forearm = shoulder.getChildMeshes(true).find(mesh => mesh.name === 'square rival forearm')!
      const handHalfHeight = hand.getBoundingInfo().boundingBox.maximum.y
      const forearmTip = forearm.position.y + forearm.getBoundingInfo().boundingBox.minimum.y
      expect(wrist.position.y).toBeLessThan(forearmTip)
      expect(wrist.position.y + handHalfHeight).toBeGreaterThan(forearmTip)
      expect(racket.socket.position.asArray()).toEqual(hand.position.asArray())
      for (const swing of [0.18, 0.36, 0.55, 0.77, 0.40]) {
        rig.apply(undefined, swing, 0, 0)
        const face = Vector3.TransformCoordinates(marker, racket.socket.computeWorldMatrix(true))
        const grip = wrist.computeWorldMatrix(true).getTranslation()
        const elbow = shoulder.computeWorldMatrix(true).getTranslation()
        expect(grip.x).toBeLessThan(elbow.x - 0.1)
        expect(face.x).toBeLessThan(grip.x - 0.4)
        expect(Vector3.Dot(face.subtract(grip), grip.subtract(elbow))).toBeGreaterThan(0)
        expect(Vector3.Distance(face, hoop.computeWorldMatrix(true).getTranslation())).toBeLessThan(0.001)
      }
      rig.apply(undefined, 0.55, 0, 0)
      const face = Vector3.TransformCoordinates(marker, racket.socket.computeWorldMatrix(true))
      expect(Vector3.Distance(face, rig.contactOffset)).toBeLessThan(0.001)
      racket.socket.setEnabled(false)
      expect(hand.isEnabled()).toBe(true)
      expect(hoop.isEnabled()).toBe(true)
    } finally {
      engine.dispose()
    }
  })

  it.each(['left', 'right'] as const)('aligns the giant cork along the %s Fire Smash path', side => {
    const match = makeRallyMatch()
    for (let i = 0; i < 3; i++) {
      const incoming = match.state
      const lane = receiveX(incoming.receive)
      const shot = match.swing(incoming.feed.contact, side, lane)
      if (shot.phase !== 'return') throw new Error('Expected a return')
      if (i < 2) {
        match.advance(shot.until, lane)
        continue
      }
      expect(shot.fireSmash).toBe(true)
      const corkAxis = vector(0, -1, 0)
      const corkDirection = Vector3.Zero()
      const rotation = Quaternion.Identity()
      const launch = returnLaunchAt(shot)
      for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
        const at = launch + (shot.until - launch) * progress
        const before = rallyShuttle(shot, at - 0.01)
        const after = rallyShuttle(shot, at + 0.01)
        const direction = vector(after.x - before.x, after.y - before.y, after.z - before.z).normalize()
        aimGiantShuttle(shot, at, rotation)
        corkAxis.rotateByQuaternionToRef(rotation, corkDirection)
        expect(Vector3.Dot(corkDirection, direction)).toBeGreaterThan(0.99999)
      }
    }
  })

  it('hides all procedural racket meshes when the Forma racket equips', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      const receiver = new TransformNode('receiver', scene)
      const player = makeAthlete(scene, makeGeometry(scene), receiver, true)
      const fallback = scene.getTransformNodeByName('procedural racket artwork')!.getChildMeshes(true)
      expect(fallback).toHaveLength(4)
      expect(fallback.every(mesh => mesh.isEnabled())).toBe(true)
      player.replaceRacket(() => {})
      player.setGripColor('#ff44aa')
      expect(fallback.every(mesh => !mesh.isEnabled())).toBe(true)
    } finally {
      engine.dispose()
    }
  })
  it('starts jump motion only after a hit and returns to ready', () => {
    for (const tapAt of [-170, 0, 140, 170]) {
      expect(strokePhases(tapAt, 170, 0, undefined, 'jump').jump).toBe(0)
      expect(strokePhases(tapAt + recoverBy, 170, recoverBy, 'hit', 'jump'))
        .toMatchObject({ recover: 1, swing: 1, jump: 0 })
    }
    expect(strokePhases(0, 170, 0, 'hit', 'jump').jump).toBeGreaterThan(0)
  })

  it('keeps the player planted until a hit, including early and missed shots', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const player = makeAthlete(scene, makeGeometry(scene))
      const feet = scene.transformNodes.filter((node) => node.name === 'shoe pivot')
      expect(feet).toHaveLength(2)
      const nodes = [scene.getTransformNodeByName('pelvis')!, ...feet]
      const positions = () => nodes.map((node) => node.position.asArray())
      const initialPositions = positions()
      const feed = makeFeeds(428)[0]
      for (const age of [-900, -650, -340, -170, 0, 170, 480]) {
        player.pose(age, undefined, 0, undefined, 'jump', feed)
        expect(positions()).toEqual(initialPositions)
      }
      for (const offset of [-300, 300, 480]) {
        const shot = judge(feed, feed.contact + offset, 'right')
        player.pose(offset + 80, shot, 80, undefined, 'jump', feed)
        expect(positions()).toEqual(initialPositions)
      }
      player.pose(0, judge(feed, feed.contact, 'right'), 0, undefined, 'jump', feed)
      expect(positions()).not.toEqual(initialPositions)
    } finally {
      engine.dispose()
    }
  })

  it('connects the oversized match racket to the cork across all three symmetric lanes (< 0.05 m)', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const receiver = new TransformNode('receiver', scene)
      const player = makeAthlete(scene, makeGeometry(scene), receiver, true)
      const strings = scene.getMeshByName('racket strings')!
      const feed = makeFeeds(428)[0]
      const face = Vector3.Zero()
      const normal = vector(0.24, 0.05, -1).normalize()
      for (const zone of [-1, 0, 1] as const) {
        const playerX = receiveX(zone)
        receiver.position.set(playerX, 0, 0)
        const { x, y, z } = rallyContact(zone)
        const localCork = vector(x - playerX, y, z)
        const worldCork = vector(x, y, z)
        for (const side of ['left', 'right'] as const) {
          const shot = judge(feed, feed.contact, side)
          player.pose(0, shot, 0, { cork: localCork, normal, age: 0 })
          player.racketHead(face)
          expect(Vector3.Distance(face, worldCork)).toBeLessThan(0.05)
          const stringsWorld = strings.computeWorldMatrix(true).getTranslation()
          expect(Vector3.Distance(stringsWorld, worldCork)).toBeLessThan(0.05)
        }
      }
    } finally {
      engine.dispose()
    }
  })

  it('keeps the racket fixed in the hand and reaches the cork at valid timings', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const player = makeAthlete(scene, makeGeometry(scene))
      const hand = scene.getTransformNodeByName('racket wrist')!
      const racket = scene.getTransformNodeByName('racket')!
      const strings = scene.getMeshByName('racket strings')!
      player.follow(() => {}, { keepRacket: true })
      expect(strings.isVisible).toBe(true)
      expect(scene.getMeshByName('gripping hand')?.isVisible).toBe(false)
      const motion = makeShuttleMotion()
      const arcade = makeFeeds(428)
      let maxError = 0
      for (const [feeds, scale] of [[arcade, 1], [makeTargetFeeds(arcade), 1.13]] as const) {
        for (const feed of feeds) {
          const window = timingWindowFor(feed)
          for (const offset of [-window, 0, window]) {
            for (const side of ['left', 'right'] as const) {
              const at = feed.contact + offset
              const shot = judge(feed, at, side)
              const point = incoming(feed, at)
              motion.update(feed, at)
              const nose = vector(0, -1, 0).applyRotationQuaternion(motion.orientation)
              const cork = vector(point.x, point.y, point.z).addInPlace(nose.scaleInPlace(0.14 * scale))
              const next = returning(feed, shot, at + 40)
              const normal = vector(next.x - point.x, (next.y - point.y) * 0.45, next.z - point.z).normalize()
              player.pose(offset, shot, 0, { cork, normal, age: 0 }, 'standing', feed)
              maxError = Math.max(maxError, Vector3.Distance(strings.computeWorldMatrix(true).getTranslation(), cork))
              player.pose(offset + 125, shot, 125, { cork, normal, age: 125 }, 'standing', feed)
              expect(racket.parent).toBe(hand)
              expect(racket.position.asArray()).toEqual([...gripFromWrist])
            }
          }
        }
      }
      expect(maxError).toBeLessThan(0.05)
    } finally {
      engine.dispose()
    }
  })

  it('keeps rigid Minecraft arm segment lengths fixed (never stretched) across all 3 lanes and Clutch Save lunge', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const receiver = new TransformNode('receiver', scene)
      const player = makeAthlete(scene, makeGeometry(scene), receiver, true)
      const upper = scene.getMeshByName('upper arm')!
      const lower = scene.getMeshByName('forearm')!
      const feed = makeFeeds(428)[0]
      const normal = vector(0.2, 0.05, -1).normalize()

      player.pose(-1000)
      const restUpperLen = upper.scaling.y
      const restLowerLen = lower.scaling.y

      for (const zone of [-1, 0, 1] as const) {
        const playerX = receiveX(zone)
        receiver.position.set(playerX, 0, 0)
        const { x, y, z } = rallyContact(zone)
        const shot = judge(feed, feed.contact, 'right')
        // Standard hit & wide Clutch Save lunge
        for (const lunge of [0, -0.85, 0.85]) {
          player.pose(0, shot, 40, { cork: vector(x - playerX, y, z), normal, age: 40 }, 'standing', feed, 0, false, zone, false, lunge)
          expect(upper.scaling.y).toBeCloseTo(restUpperLen, 2)
          expect(lower.scaling.y).toBeCloseTo(restLowerLen, 2)
        }
      }
    } finally {
      engine.dispose()
    }
  })
})
