// The drums of the panda, in every frame: golden notes come down on the two drums, and each skin flashes as it is struck. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { sides, turned, turnsAt, type Drums } from '../../gameplay/drums'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** Metres where the rules count 1, how high a note hits, and how far it comes. */
export const half = 2.4, hitY = 2.05, high = 4.2
/** The panda sits up high behind, to be seen over the player. */
export const stool = 1.9
export type DrumsScene = { stage: Stage; who: Performer; panda: Beast; drums: Mesh[]; skins: Light[]; rings: Light[]; lanes: Light[]; notes: Light[]; /** The notes in the colours of the two drums, and the red ones. */ own: Light[][]; reds: Light[]; crosses: Light[]; wrong: Light; time: number }
const ready: Pose = { arm: [0.8, -0.2, 0.55], foot: [0.14, 0, 0], head: [0, 0] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const oh: Pose = { arm: [0.35, 0.8, 0.45], foot: [0.14, 0, 0], head: [0.2, 0.15] }
const left: Pose = { arm: [1.25, 0.1, 0.2], other: [0.7, -0.3, 0.5], foot: [0.14, 0, 0], head: [0, 0] }
const right: Pose = { arm: [0.7, -0.3, 0.5], other: [1.25, 0.1, 0.2], foot: [0.14, 0, 0], head: [0, 0] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawDrums(s: DrumsScene, show: Show<Drums>, seconds: number) {
  const { act } = show, { stage, who, panda } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const l = act.clock - act.struck[0], r = act.clock - act.struck[1]
  who.pose(fallen ? oh : won ? cheer : l < 0.15 && l <= r ? left : r < 0.15 ? right : ready, seconds, 22)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(0, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : 0, 0.1)
  // The panda behind nods to the beat.
  const nod = Math.min(l, r) < 0.25 ? Math.sin(Math.min(l, r) / 0.25 * Math.PI) : 0
  panda.root.position.set(0, stool + (won ? Math.abs(Math.sin(show.at * 4)) * 0.3 : nod * 0.12), -1.8)
  panda.root.rotation.z = Math.sin(s.time * 2.4) * 0.05

  for (let i = 0; i < 2; i++) {
    const x = sides[i] * half, since = act.clock - act.struck[i], bang = clamp(1 - since * 6)
    s.drums[i].position.set(x, 0, 0.5)
    s.drums[i].scaling.set(1.35, 2.4 - bang * 0.18, 1.35)
    s.skins[i].mesh.position.set(x, hitY - 0.18, 0.95)
    s.skins[i].glow(bang)
    s.rings[i].mesh.position.set(x, hitY, 0.9)
    s.rings[i].mesh.scaling.setAll(1 + bang * 0.25)
    s.rings[i].glow(playing ? 0.75 + bang * 0.25 : 0.2)
    s.lanes[i].mesh.position.set(x, hitY, 0.6)
    s.lanes[i].glow(playing && act.way !== 2 ? 0.14 : 0)
  }
  let n = 0, a = 0, b = 0, bad = 0
  for (let i = 0; i < act.notes.length && n < s.notes.length; i++) {
    const note = act.notes[i], away = (note.at - act.clock) / act.fall
    if (note.hit >= 0 || away > 1 || !playing) continue
    const home = sides[note.side] * half
    if (act.way === 2) {
      // From the other side of the ring, low over the other drum and up, then down onto its own.
      const light = note.side ? s.own[1][b < 7 ? b++ : 7] : s.own[0][a < 7 ? a++ : 7]
      light.mesh.position.set(home - Math.sign(home) * away * 4.3, hitY + Math.sin(Math.min(1, away) * Math.PI) * 1.5, 1)
      light.glow(clamp((1 - away) * 6))
      continue
    }
    if (note.red) {
      if (bad >= s.reds.length) continue
      s.reds[bad].mesh.position.set(home, hitY + away * high, 1); s.crosses[bad].mesh.position.set(home, hitY + away * high, 1.02)
      s.reds[bad].glow(1); s.crosses[bad++].glow(1)
      continue
    }
    const light = s.notes[n++], t = clamp((turnsAt - away) / (turnsAt - turned)), k = t * t * (3 - 2 * t)
    light.mesh.position.set(note.over ? -home + 2 * home * k : home, hitY + away * high, 1)
    light.glow(1)
  }
  for (; n < s.notes.length; n++) s.notes[n].glow(0)
  for (; a < 8; a++) s.own[0][a].glow(0)
  for (; b < 8; b++) s.own[1][b].glow(0)
  for (; bad < s.reds.length; bad++) { s.reds[bad].glow(0); s.crosses[bad].glow(0) }
  const missed = act.clock - act.missedAt
  s.wrong.mesh.position.set(0, hitY, 0.3)
  s.wrong.glow(playing ? clamp(1 - missed * 2) * 0.7 : 0)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (l < 0.25) stage.sparks[0].place(sides[0] * half, hitY, 1, 1.4, (0.25 - l) * 3)
  if (r < 0.25) stage.sparks[1].place(sides[1] * half, hitY, 1, 1.4, (0.25 - r) * 3)
  stage.follow(0, 2.6)
  who.root.computeWorldMatrix(true)
  who.settle()
}
