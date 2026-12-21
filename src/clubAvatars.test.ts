import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { stepClubAvatars, type ClubAvatar } from './clubAvatars.hot'
import { juiceSipDurationMs } from './outdoor'
import { walkSurfaceY } from './walkmap'

it('snaps a distant idle target directly to rest without another frame', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const root = new TransformNode('walker', scene)
    root.position.z = 32
    const walk = vi.fn()
    const avatars: ClubAvatar[] = [{
      root, cup: new TransformNode('cup', scene), distance: 0, sipStart: -1, walk, removeTag: vi.fn(),
      target: { playerId: '1', name: 'Linh', music: null, x: 5, z: 32, yaw: 0, moving: false, action: 'idle' },
    }]
    stepClubAvatars(avatars, .016, 100)
    expect(root.position.x).toBe(5)
    expect(walk).toHaveBeenLastCalledWith(5, false)
    expect(stepClubAvatars(avatars, .016, 116)).toBe(false)
  } finally {
    engine.dispose()
  }
})

it('interpolates across the yaw seam, lifts and lowers the cup, and settles at rest', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const root = new TransformNode('walker', scene)
    root.rotation.y = Math.PI - .1
    root.position.z = 32
    const cup = new TransformNode('cup', scene)
    const avatar: ClubAvatar = {
      root, cup, distance: 0, sipStart: 0, walk: vi.fn(), removeTag: vi.fn(),
      target: { playerId: '1', name: 'Linh', music: null, x: 1, z: 32, yaw: -Math.PI + .1, moving: true, action: 'sipJuice' },
    }
    const avatars = [avatar]
    stepClubAvatars(avatars, .016, juiceSipDurationMs / 4)
    expect(root.rotation.y).toBeGreaterThan(Math.PI - .1)
    expect(root.position.x).toBeGreaterThan(0)
    expect(root.position.x).toBeLessThan(1)
    expect(cup.position.y).toBeCloseTo(1.39)
    expect(avatar.walk).toHaveBeenCalledWith(avatar.distance, true)
    avatar.target.moving = false
    for (let frame = 1; frame <= 90; frame++) stepClubAvatars(avatars, .016, 275 + frame * 16)
    expect(root.position.asArray()).toEqual([1, walkSurfaceY(1, 32), 32])
    expect(cup.isEnabled()).toBe(false)
    expect(stepClubAvatars(avatars, .016, 2000)).toBe(false)
  } finally {
    engine.dispose()
  }
})
