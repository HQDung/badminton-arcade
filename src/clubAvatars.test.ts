import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { stepClubAvatars, stepCrew, type ClubAvatar, type CrewAvatar } from './clubAvatars.hot'
import { createGuard, join } from './games/zombie-door/gameplay/guard'
import { heroes, plain, wear } from './games/zombie-door/gameplay/heroes'
import { levels } from './games/zombie-door/gameplay/levels'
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

it('shows the skill of everybody in the room once for each blow, and the racket only for the plain player', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine), g = createGuard(levels[0], [], 1), other = join(g, [])!
    for (const [hero, casts] of [[heroes.harry, 2], [heroes.goku, 2], [plain, 0]] as const) {
      const cast = vi.fn(), act = vi.fn()
      const one: CrewAvatar = {
        root: new TransformNode('mate', scene), cup: new TransformNode('cup', scene), distance: 0, sipStart: -1, walk: vi.fn(), removeTag: vi.fn(), who: 1, struck: 9, cast, act,
        target: { playerId: '1', name: 'Linh', music: null, x: 0, z: 0, yaw: 0, moving: false, action: 'idle' },
      }
      wear(other, hero)
      for (const swing of [9, 0.05, 0.1, 0.3, 0.6, 2, 0.05, 0.2]) {
        other.swing = swing
        stepCrew([one], g)
      }
      expect(cast).toHaveBeenCalledTimes(casts)
      expect(act.mock.calls.some(([swing]) => swing >= 0)).toBe(hero === plain)
    }
  } finally {
    engine.dispose()
  }
})
