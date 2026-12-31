// The bamboo of map 10 as it falls. Runs every frame, so nothing here may allocate.
import { culmFalls, culmHurts, culms, culmStuns, gustEvery, gustFirst, gustOrder, gustWarn, underCulm, upright } from './culms.ts'
import { news, tiredAt, type Foe, type Guard } from './guard.ts'

type Hurt = (g: Guard, foe: Foe, amount: number) => void
function land(g: Guard, i: number, hurt: Hurt) {
  for (let k = 0; k < g.foes.length; k++) {
    const foe = g.foes[k]
    if (!foe.on || foe.safe || foe.hp <= 0 || !underCulm(i, foe.x, foe.z)) continue
    hurt(g, foe, culmHurts)
    foe.still = Math.max(foe.still, culmStuns)
  }
  // Guardians under it nod off until the rush is over.
  for (let k = 0; k < g.posts.length; k++) {
    const post = g.posts[k]
    if (!post.on || post.safe > 0 || !underCulm(i, post.x, post.z)) continue
    post.hits = tiredAt(post)
    post.asleep = true
    g.news |= news.bite
  }
}

export function stepCulms(g: Guard, dt: number, hurt: Hurt) {
  if (!g.culms.length) return
  if (g.level.windy) {
    const before = Math.floor((g.blown - gustFirst - gustWarn) / gustEvery)
    g.blown += dt
    const nth = Math.floor((g.blown - gustFirst - gustWarn) / gustEvery)
    if (nth !== before && nth >= 0 && nth < gustOrder.length && g.culms[gustOrder[nth]] === upright) g.culms[gustOrder[nth]] = 0
  }
  for (let i = 0; i < g.culms.length; i++) {
    if (g.culms[i] === upright) continue
    const was = g.culms[i]
    g.culms[i] += dt
    if (was < culmFalls && g.culms[i] >= culmFalls) land(g, i, hurt)
  }
}

/** Whether somebody has to climb over one that lies there. */
export function overCulm(g: Guard, x: number, z: number): boolean {
  for (let i = 0; i < g.culms.length; i++) if (g.culms[i] >= culmFalls && Math.abs(culms[i].x - x) + Math.abs(culms[i].z - z) < 12 && underCulm(i, x, z)) return true
  return false
}
