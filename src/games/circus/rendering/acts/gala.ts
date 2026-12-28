import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { programme, type Gala } from '../../gameplay/gala'
import type { Show } from '../../gameplay/show'
import type { ActId } from '../../save/circusSave'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** The grand show puts one act after the other into the ring. The next one is made while the tent cheers, and changes places with the last behind the velvet. */
export async function makeGala(back: Backstage, make: (id: ActId, back: Backstage) => Promise<ActView>): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'gala')
  who.root.parent = root
  const flowers: Mesh[] = Array.from({ length: 30 }, (_, i) => { const mesh = layShape(stage, 'flower', [props.crown.pink, props.crown.white, props.crown.blue][i % 3], root, white); mesh.scaling.setAll(1.3); mesh.setEnabled(false); return mesh })
  stage.keepLit([...root.getChildMeshes()])
  let now = { index: 0, view: await make(programme[0], back) }, next: typeof now | null = null, loading = -1, gone = false
  const sub: Show = { act: null!, level: 1, part: 'breath', phase: 'play', at: 0, bulbs: 9, falls: 0, fallsHere: 0, beat: null, beats: 0 }
  const load = async (index: number) => {
    if (loading === index || next?.index === index) return
    loading = index
    try {
      const view = await make(programme[index], back)
      if (gone) { view.dispose(); return }
      view.root.setEnabled(false)
      next?.view.dispose()
      next = { index, view }
    } catch (error) { console.warn(`Circus act ${programme[index]} is late.`, error) } finally { loading = -1 }
  }
  const swap = () => {
    now.view.dispose()
    now = next!
    next = null
    now.view.root.setEnabled(true)
    stage.setHues(now.view.hues); stage.setTint(now.view.tint ?? [1, 1, 1]); stage.setWidth(now.view.width, now.view.lower)
    for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  }
  /** What the act of the moment is to see. */
  const tell = (show: Show) => {
    const act = show.act as Gala, old = now.index !== act.index, done = old || act.stage === 'cheer'
    sub.act = old ? act.last ?? act.inner : act.inner
    sub.phase = show.phase === 'fall' ? 'fall' : done ? 'won' : 'play'
    sub.at = show.phase !== 'play' ? show.at : done ? act.clock - act.since + (old ? 1.5 : 0) : 0
    sub.falls = show.falls; sub.fallsHere = show.fallsHere; sub.beat = show.beat; sub.beats = show.beats
    return sub
  }
  return {
    who, root,
    get hues() { return now.view.hues }, get tint() { return now.view.tint }, get width() { return now.view.width }, get lower() { return now.view.lower },
    inside(show) { return { id: programme[now.index], view: now.view, show: tell(show) } },
    rewind: () => load(0),
    draw(show, seconds) {
      const act = show.act as Gala, want = act.stage === 'cheer' ? Math.min(act.index + 1, programme.length - 1) : act.index
      who.root.setEnabled(false)
      if (want !== now.index) void load(want)
      if (act.index !== now.index && next?.index === act.index) {
        // The very beginning, played again: the velvet is shut already.
        if (act.clock === 0) swap()
        else if (!stage.passing) stage.through('ring', swap, () => {})
      }
      if (act.index === now.index && !stage.passing) act.staged = act.index
      now.view.draw(tell(show), seconds)
      // At the end flowers rain into the ring.
      const won = show.phase === 'won'
      flowers.forEach((mesh, i) => {
        const fall = show.at * (0.9 + (i % 5) * 0.12) - i * 0.09, y = 7 - fall * 1.9, a = i * 2.4
        mesh.setEnabled(won && fall > 0)
        mesh.position.set(Math.sin(a) * (0.9 + (i % 7) * 0.36) + Math.sin(show.at * 2 + i) * 0.12 * Math.min(1, Math.max(0, y)), Math.max(0.07, y), 1 + Math.cos(a) * 0.9)
        mesh.rotation.set(y > 0.07 ? show.at * 2 + i : -Math.PI / 2 + 0.3, y > 0.07 ? show.at * 1.5 : 0, i)
      })
    },
    dispose() { gone = true; next?.view.dispose(); now.view.dispose(); who.dispose(); root.dispose() },
  }
}
