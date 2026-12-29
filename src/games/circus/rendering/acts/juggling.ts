import type { Juggling } from '../../gameplay/juggling'
import type { Show } from '../../gameplay/show'
import { tub, tubPieces } from '../kit'
import { drawJuggling, type JugglingScene } from './juggling.hot'
import { bowlerHat } from './costumes'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

export async function makeJuggling(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'juggling'), root = actRoot(stage)
  who.root.parent = root
  const hat = stage.geometry.item('clown hat', bowlerHat(), 0, 0, 0, white)
  hat.parent = who.peg
  const stand = stage.geometry.item('tub', tubPieces(), 0, 0, 0, white)
  stand.parent = root
  const things = [props.ball.coral, props.ball.teal, props.ball.pink, props.shoe.shoe, props.chicken.chicken].map((shape, i) => {
    const mesh = layShape(stage, 'juggled', shape, root, white)
    mesh.scaling.setAll(i < 3 ? 1.15 : 1.1)
    mesh.setEnabled(false)
    return mesh
  })
  stage.keepLit([...root.getChildMeshes()])
  const s: JugglingScene = { stage, who, hat, things, floor: tub.height, time: 0, place: new Float32Array(15), speed: new Float32Array(15), was: 'play', hatUp: 0, hatSpeed: 0, bounced: false, spin: 0, part: 'learn', way: 1, old: new Float32Array(15), blend: 1, headTop: who.overHead(0.4) }
  return {
    who, root, width: 5,
    hues: ['#ffd45c', '#ff9f5c', '#ffe3a0', '#ffb84c', '#ff8a5c', '#ffd45c'],
    draw(show, seconds) { drawJuggling(s, show as Show<Juggling>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
