// The magic cards, in every frame: they lie face up, turn over, and open again two by two. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { inRow, swapTime, type Pairs } from '../../gameplay/pairs'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres where the rules count 1, and the height that counts as 0. */
export const half = 2.4, middle = 3.9
export type CardView = { node: TransformNode; pictures: Mesh[]; glow: Light; ring: Light; face: number }
export type PairsScene = { stage: Stage; who: Performer; cards: CardView[]; time: number }
const show_: Pose = { arm: [0.75, 0.35, 0.35], foot: [0.12, 0, 0], head: [0, -0.2] }
/** Where a place is: the very numbers of `spotAt`, without making a pair of them. */
const across = (act: Pairs, place: number) => (place % inRow(act) - (inRow(act) - 1) / 2) * 0.62
const highUp = (act: Pairs, place: number) => act.cards.length > 6 ? 0.52 - Math.floor(place / 3) * 0.5 : 0.36 - Math.floor(place / inRow(act)) * 0.72
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const oh: Pose = { arm: [0.35, 0.8, 0.45], foot: [0.14, 0, 0], head: [0, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawPairs(s: PairsScene, show: Show<Pairs>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  who.pose(fallen ? oh : won ? cheer : show_, seconds, 12)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(Math.sin(s.time * 1.5) * 0.05, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : 0, -0.3)
  who.root.scaling.setAll(0.88)
  let found = -1
  for (let i = 0; i < s.cards.length; i++) {
    const view = s.cards[i], card = i < act.cards.length ? act.cards[i] : null
    view.node.setEnabled(!!card)
    if (!card) { view.glow.glow(0); view.ring.glow(0); continue }
    // Two that change places go round one another, one before and one behind.
    const to = act.places[i], from = act.before[i], t = act.stage === 'swap' ? clamp((act.clock - act.since) / swapTime) : 1, go = t * t * (3 - 2 * t), off = from === to ? 0 : Math.sin(go * Math.PI) * (from < to ? 1 : -1), size = act.cards.length > 6 ? 0.68 : 1
    const x = (across(act, from) + (across(act, to) - across(act, from)) * go) * half, y = middle + (highUp(act, from) + (highUp(act, to) - highUp(act, from)) * go) * half + off * 0.45
    view.node.scaling.setAll(size * (1 + off * 0.08))
    view.glow.mesh.scaling.setAll(size); view.ring.mesh.scaling.setAll(size)
    // All that are lost or won lie face up.
    const up = fallen || won || card.got || act.stage === 'peek' || act.open.indexOf(i) >= 0, k = clamp((act.clock - card.at) / 0.25)
    view.node.position.set(x, y + (won ? Math.abs(Math.sin(show.at * 6 + i)) * 0.14 : Math.sin(k * Math.PI) * 0.1), off * 0.35)
    view.node.rotation.y = up ? Math.PI * (1 - (card.got || fallen || won ? 1 : k)) : Math.PI * (act.clock - card.at < 0.25 && !playing ? 1 : k)
    for (let f = 0; f < view.pictures.length; f++) view.pictures[f].setEnabled(f === card.face)
    view.glow.mesh.position.set(x, y, -0.2)
    view.glow.glow(card.got ? 0.6 : act.open.indexOf(i) >= 0 ? 0.4 : 0)
    view.ring.mesh.position.set(x, y - 0.82 * size, 0.3)
    view.ring.glow(playing && act.keyed && act.cursor === to ? 0.95 : 0)
    if (card.got && act.clock - card.at < 0.9) found = i
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (found >= 0) { const at = act.places[found]; stage.sparks[0].place(across(act, at) * half, middle + highUp(act, at) * half + 0.6, 0.6, 1.5, 0.4) }
  stage.follow(0, 2.6)
  who.root.computeWorldMatrix(true)
  who.settle()
}
