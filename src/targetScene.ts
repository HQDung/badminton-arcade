import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { lessonTargetHeight, type Side } from './game'
import type { makeGeometry } from './geometry'
import { isBrokenTarget, type TargetKind, type TargetOutcome } from './targets'

export function makeTargetScene(scene: Scene, { box, paint }: ReturnType<typeof makeGeometry>) {
  const root = new TransformNode('breakable target', scene)
  const face = new TransformNode('target face', scene)
  face.parent = root
  const teal = paint('target ceramic', '#7af2dc', 0.45)
  const gold = paint('gold target ceramic', '#ffd66e', 0.55)
  const enamel = paint('target center enamel', '#163d40')
  const faded = paint('intact target after attempt', '#749889')
  const disk = CreateCylinder('target plate', {
    height: 0.04, diameter: 1.12, tessellation: 24,
  }, scene)
  disk.position.y = 0.035
  disk.parent = face
  const center = CreateCylinder('target bullseye', {
    height: 0.008, diameter: 0.62, tessellation: 20,
  }, scene)
  center.position.y = 0.059
  center.material = enamel
  center.parent = face
  const ring = CreateTorus('target inner ring', {
    diameter: 0.48, thickness: 0.036, tessellation: 20,
  }, scene)
  ring.position.y = 0.063
  ring.parent = face
  const rim = CreateTorus('target contrast rim', { diameter: 1.12, thickness: 0.061, tessellation: 28 }, scene)
  rim.position.y = 0.055
  rim.material = enamel
  rim.parent = face
  const diamond = box('precision diamond', 0, 0.066, 0, 0.27, 0.013, 0.27, gold)
  diamond.rotation.y = Math.PI / 4
  diamond.parent = face
  const shards = Array.from({ length: 8 }, (_, index) => {
    const mesh = box('target shard', 0, 0, 0, 0.12 + (index % 3) * 0.034, 0.026, 0.077, teal)
    mesh.parent = root
    const angle = index * Math.PI / 4
    return { mesh, x: Math.cos(angle), z: Math.sin(angle), distance: 0.58 + (index % 3) * 0.17 }
  })
  let material = teal
  let outcome: TargetOutcome | undefined
  let impactAt = 0
  let lesson = false
  root.setEnabled(false)

  return {
    hide() { root.setEnabled(false) },
    show(side: Side, kind: TargetKind, isLesson: boolean) {
      lesson = isLesson
      material = kind === 'regular' ? teal : gold
      outcome = undefined
      root.position.set(side === 'left' ? -2.25 : 2.25, 0, -5.45)
      face.position.set(0, lesson ? lessonTargetHeight - 0.036 : 0, lesson ? -0.05 : 0)
      face.rotation.x = lesson ? 1.04 : 0
      face.scaling.setAll(lesson ? (kind === 'bonus' ? 1.03 : 1.3) : 1)
      disk.material = ring.material = material
      disk.setEnabled(true)
      center.setEnabled(true)
      ring.setEnabled(true)
      rim.setEnabled(lesson)
      diamond.setEnabled(kind === 'bonus')
      ring.scaling.setAll(1)
      for (const { mesh } of shards) {
        mesh.setEnabled(false)
        mesh.material = material
      }
      root.setEnabled(true)
    },
    impact(value: TargetOutcome, at: number) {
      outcome = value
      impactAt = at
      if (isBrokenTarget(value)) {
        disk.setEnabled(false)
        center.setEnabled(false)
        rim.setEnabled(false)
        diamond.setEnabled(false)
      } else if (value !== 'graze') {
        disk.material = ring.material = faded
      }
    },
    draw(at: number, reduced: boolean) {
      if (!outcome) return
      const age = Math.max(0, at - impactAt)
      const progress = Math.min(1, age / 420)
      if (outcome === 'graze') {
        ring.scaling.setAll(reduced ? 1 : 1 + 0.23 * Math.sin(progress * Math.PI))
        if (progress === 1) disk.material = ring.material = faded
        return
      }
      if (!isBrokenTarget(outcome)) return
      ring.setEnabled(progress < 1)
      ring.scaling.setAll(reduced ? 1.7 : 1 + 1.8 * progress)
      for (const { mesh, x, z, distance } of shards) {
        mesh.setEnabled(!reduced && progress < 1)
        if (reduced || progress === 1) continue
        const radius = 0.19 + distance * progress
        const surface = lesson ? lessonTargetHeight * (1 - progress) : 0.045
        mesh.position.set(x * radius, surface + 0.28 * Math.sin(progress * Math.PI), z * radius)
        mesh.rotation.set(progress * 5, x * 2 + progress * 3, z * progress * 5)
        mesh.scaling.setAll(1 - 0.65 * progress)
      }
    },
  }
}
