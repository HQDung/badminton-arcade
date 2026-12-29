// The wilful mirror, in every frame: the one in it changes, and so does the player, piece by piece. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mirror } from '../../gameplay/mirror'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { mirrorFloor } from '../propSizes'
import type { Light, Stage } from '../stage'

export const aside = 1.12
/** Somebody who can wear every piece: for hat, face and coat a list of four. */
export type Wearer = { who: Performer; sets: Mesh[][] }
export type MirrorScene = {
  stage: Stage
  player: Wearer
  twin: Wearer
  /** The mirror turns round with whoever is in it. */ frame: TransformNode
  /** A line of light from piece to piece where both are the same. */ links: Light[]
  puffs: Light[]
  /** Level 3: where the one in the mirror has just changed. */ minds: Light[]
  /** Level 2: how far the mirror has turned its back, 0 to 1. */ turned: number
  clock: Light
  /** How high the hat, the face and the coat are. */ heights: number[]
  time: number
}
const stand: Pose = { arm: [0.32, -0.85, 0.2], foot: [0.11, 0, 0], head: [0, 0] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.1] }
const both: Pose = { arm: [0.7, 0.35, 0.25], foot: [0.13, 0, 0], head: [0, 0] }
const laugh: Pose = { arm: [0.3, -0.2, 0.6], foot: [0.12, 0, 0], head: [0, -0.22] }
const grope: Pose = { arm: [0.35, 0.2, 0.85], foot: [0.16, 0, 0], head: [0, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

function wear({ sets }: Wearer, worn: readonly number[]) {
  for (let i = 0; i < 3; i++) for (let k = 0; k < sets[i].length; k++) sets[i][k].setEnabled(worn[i] === k)
}

export function drawMirror(s: MirrorScene, show: Show<Mirror>, seconds: number) {
  const { act } = show, { stage, player, twin, frame } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', spent = act.clock - act.since
  s.time += seconds
  const spin = act.stage === 'spin' && playing ? clamp(spent / 0.62) : 1, same = act.stage === 'same' && playing
  wear(player, act.wear)
  // Behind its back the mirror has put on something else.
  if (spin > 0.45) wear(twin, act.want)
  const away = act.way === 2 && playing && act.stage === 'dress'
  s.turned += ((away ? 1 : 0) - s.turned) * (1 - Math.exp(-seconds * 11))
  twin.who.root.setEnabled(s.turned < 0.5)
  const hop = won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : same ? Math.sin(clamp(spent / 0.4) * Math.PI) * 0.12 : 0, sway = Math.sin(s.time * 2) * 0.02
  player.who.pose(fallen ? grope : won ? cheer : same ? both : stand, seconds, 14)
  twin.who.pose(fallen ? laugh : won ? cheer : same ? both : stand, seconds, 14)
  player.who.mood(fallen ? 'miss' : won || same || show.part === 'breath' ? 'fire' : 'normal')
  twin.who.mood(won || same ? 'fire' : 'normal')
  player.who.turn(sway + (fallen ? Math.sin(show.at * 5) * 0.06 : 0), Math.PI - 0.12)
  player.who.root.position.set(-aside, hop, 0.1)
  frame.position.set(aside, 0, 0)
  frame.rotation.y = -0.1 + (1 - spin) * (1 - spin) * Math.PI * 2 + s.turned * Math.PI
  twin.who.turn(-sway + (fallen ? Math.sin(show.at * 16) * 0.05 : 0), Math.PI)
  twin.who.root.position.set(0, mirrorFloor + hop, -0.12)
  // A piece that was just changed comes with a small jump.
  for (let i = 0; i < 3; i++) {
    const age = act.clock - act.changed[i], jump = age < 0.22 ? Math.sin(age / 0.22 * Math.PI) : 0, set = player.sets[i]
    for (let k = 0; k < set.length; k++) {
      set[k].scaling.setAll(1 + jump * (i === 2 ? 0.07 : 0.16))
      // Too late: the hat comes down over the eyes.
      if (i === 0) set[k].position.y = jump * 0.09 - (fallen ? 0.24 * clamp(show.at * 4) : 0)
    }
    s.puffs[i].mesh.position.set(-aside, s.heights[i], -0.25)
    s.puffs[i].glow(playing ? jump * 0.8 : 0)
    const mind = clamp(1 - (act.clock - act.minded[i]) / 0.5)
    s.minds[i].mesh.position.set(aside, s.heights[i], 0.4)
    s.minds[i].mesh.scaling.setAll(1 + (1 - mind) * 0.5)
    s.minds[i].glow(playing && act.way === 3 ? mind : 0)
    const alike = act.want[i] === act.wear[i] && spin > 0.6 && !fallen && !away
    s.links[i].mesh.position.set(0, s.heights[i], 0.25)
    s.links[i].mesh.scaling.y = 1 + (same || won ? 0.7 : 0.15) * (1 + Math.sin(s.time * 8 + i))
    s.links[i].glow(alike ? same || won ? 1 : 0.8 : 0)
  }
  const left = act.stage === 'dress' && playing && act.time < Infinity ? clamp(1 - spent / act.time) : 0
  s.clock.mesh.scaling.x = Math.max(0.001, left)
  s.clock.glow(left > 0 ? left < 0.3 ? 0.6 + 0.4 * Math.sin(s.time * 14) : 0.75 : 0)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (same || won) { stage.sparks[0].place(-aside, s.heights[1], 0.6, 1.8, 0.3); stage.sparks[1].place(aside, s.heights[1], 0.6, 1.8, 0.3) }
  stage.follow(0, 1.9)
  player.who.root.computeWorldMatrix(true); twin.who.root.computeWorldMatrix(true)
  player.who.settle(); twin.who.settle()
}
