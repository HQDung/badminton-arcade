// The room behind the ring in every frame: costumes that swing a little, and the player who changes. Nothing is made here.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Performer } from './performer'
import type { Pose } from './performer.hot'
import type { Halo } from './stage'

export type WingsState = {
  time: number
  own: Performer
  hooks: TransformNode[]
  glows: Halo[]
  /** The first costume that was not passed yet, or -1. */ next: number
  chosen: number
  at: number
  /** The same person in the clothes of the act, and where they belong. */
  other: Performer | null
  home: TransformNode | null
  done: (() => void) | null
}
const waiting: Pose = { arm: [0.24, -0.95, 0.08], other: [0.55, 0.35, 0.35], foot: [0.09, 0, 0], head: [0, 0.12] }
const spinning: Pose = { arm: [0.4, -0.5, 0.35], foot: [0.07, 0, 0], head: [0, 0] }
const presenting: Pose = { arm: [0.8, 0.55, 0.25], foot: [0.11, 0, 0], head: [0, 0.08] }
export const swapAt = 0.55, changed = 1.75
const front = 2.1, rug = 0.04

export function drawWings(s: WingsState, seconds: number) {
  s.time += seconds
  for (let i = 0; i < s.hooks.length; i++) {
    const picked = i === s.chosen
    s.hooks[i].rotation.set(0, Math.sin(s.time * 0.9 + i * 2) * 0.1, Math.sin(s.time * 1.3 + i * 1.7) * 0.018)
    s.hooks[i].setEnabled(!picked || s.at < 0.2)
    const glow = s.chosen < 0 && i === s.next ? 0.34 + 0.16 * Math.sin(s.time * 2.6) : 0
    s.glows[i].place(s.hooks[i].position.x, 2.6, -0.95, 1.05, glow)
  }
  let who = s.own, pose = waiting, yaw = Math.PI + Math.sin(s.time * 0.7) * 0.12, up = Math.abs(Math.sin(s.time * 1.8)) * 0.012
  if (s.chosen >= 0 && s.other) {
    s.at += seconds
    const turned = Math.min(1, s.at / 1.1), swapped = s.at >= swapAt
    if (swapped) who = s.other
    s.own.root.setEnabled(!swapped)
    s.other.root.setEnabled(swapped)
    pose = s.at < 0.95 ? spinning : presenting
    // Three times round, quickest in the middle, where the clothes change.
    yaw = Math.PI + turned * turned * (3 - 2 * turned) * Math.PI * 6
    up = Math.sin(turned * Math.PI) * 0.16
  }
  who.pose(pose, seconds, 12)
  who.root.position.set(0, rug + up, front)
  who.turn(0, yaw)
  who.root.computeWorldMatrix(true)
  who.settle()
  if (s.done && s.at >= changed) {
    const done = s.done
    s.done = null
    done()
  }
}
