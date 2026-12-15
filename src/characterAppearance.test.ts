import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeAthlete } from './athlete'
import {
  defaults, encodeAppearance, normalizeAppearance, normalizePresenceLook,
  randomAppearance, readAppearance, styleId, styles,
} from './characterAppearance'
import { thumbnails } from './characterThumbnails'
import { makeGeometry } from './geometry'
import { parseClubClientMessage, parseClubServerMessage } from './multiplayer/clubProtocol'

describe('Character Studio appearance', () => {
  it('restores the original for absent, corrupt and unsupported saves', () => {
    for (const input of [null, '{', '[]', 'null', JSON.stringify({ version: 2 }), ' '.repeat(1025)]) {
      expect(readAppearance(input)).toBe(defaults)
    }
    expect(readAppearance(JSON.stringify(defaults))).toBe(defaults)
  })

  it('normalizes individual IDs, palette colors and boolean toggles without accepting arbitrary fields', () => {
    expect(normalizeAppearance({
      version: 1, original: false, skin: '#CB8A5B', eyeColor: '#000', hair: 'ponytail',
      shoes: 'prototype', backpack: true, freckles: 1, unrelated: 'value',
    })).toEqual({ ...defaults, original: false, hair: 'ponytail', backpack: true })
    expect(normalizeAppearance({ version: 1, original: 'false', hair: 'short' })).toBe(defaults)
  })

  it('round-trips randomized picks across the catalog and keeps every style thumbnail available', () => {
    for (const draw of [0, .17, .5, .99]) {
      const appearance = randomAppearance(() => draw)
      expect(appearance.original).toBe(false)
      expect(readAppearance(JSON.stringify(appearance))).toEqual(appearance)
      expect(appearance).not.toEqual(defaults)
    }
    for (const field of Object.keys(styles) as (keyof typeof styles)[]) {
      for (const label of styles[field]) expect(thumbnails[field][styleId(label)]).toBeTruthy()
    }
  })

  it('keeps older club packets valid and bounds the optional look across snapshots and updates', () => {
    const pose = { x: 0, z: 3, yaw: .4, moving: false, action: 'idle' }
    const look = encodeAppearance(randomAppearance(() => .84))
    const state = { type: 'club_state', ...pose }
    expect(JSON.stringify({ ...state, look }).length).toBeLessThan(1024)
    expect(parseClubClientMessage(JSON.stringify(state))).not.toHaveProperty('look')
    expect(parseClubClientMessage(JSON.stringify({ ...state, look }))).toMatchObject({ look })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: null }))).toMatchObject({ look: null })
    expect(parseClubClientMessage(JSON.stringify({ ...state, look: '<unsafe>' }))).toMatchObject({ look: null })
    expect(normalizePresenceLook('x'.repeat(1025))).toBeNull()
    expect(parseClubServerMessage(JSON.stringify({
      type: 'club_player_joined', player: { playerId: 'x', name: 'Player', ...pose, look },
    }))).toMatchObject({ player: { look } })
  })

  it('keeps the playing pose and equipped racket while rebuilding and disposing cosmetic meshes', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const root = new TransformNode('player', scene)
      root.position.set(2, 0, 1)
      const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
      const equip = new TransformNode('equipped racket', scene)
      equip.parent = athlete.racketMount
      const grip = () => equip.computeWorldMatrix(true).getTranslation().asArray()
      const fallback = scene.getMeshByName('jersey chest')!
      const arm = scene.getMeshByName('forearm')!
      const armMaterial = arm.material
      const baseline = [scene.meshes.length, scene.materials.length, scene.transformNodes.length]
      expect(fallback.isVisible).toBe(true)
      expect(scene.getTransformNodeByName('cosmetic head')).toBeNull()
      athlete.walk(2, true)
      const before = grip()
      const first = randomAppearance(() => .71)
      athlete.setAppearance(first)
      expect(grip()).toEqual(before)
      expect(root.position.asArray()).toEqual([2, 0, 1])
      expect(fallback.isVisible).toBe(false)
      expect(arm.isVisible).toBe(true)
      expect(arm.material).not.toBe(armMaterial)
      const facing = scene.getTransformNodeByName('cosmetic head')!
      athlete.setExpression('normal', .2, -.1)
      expect(facing.rotation.asArray()).toEqual([-.1, .2, 0])
      athlete.pose(-1000)
      expect(grip()).not.toEqual(before)
      athlete.setAppearance(randomAppearance(() => .21))
      expect(facing.isDisposed()).toBe(true)
      athlete.setAppearance(defaults)
      expect(equip.parent).toBe(athlete.racketMount)
      expect(arm.material).toBe(armMaterial)
      expect(fallback.isVisible).toBe(true)
      expect([scene.meshes.length, scene.materials.length, scene.transformNodes.length]).toEqual(baseline)
    } finally {
      engine.dispose()
    }
  })
})
