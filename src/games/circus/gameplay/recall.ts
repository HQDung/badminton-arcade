// The acts to remember say whose turn it is: the act shows and one looks, or one does it after it.
import type { ActId } from '../save/circusSave'
import type { Hats } from './hats'
import type { Hoops } from './hoops'
import type { Mirror } from './mirror'
import type { Pairs } from './pairs'
import type { Seals } from './seals'
import type { Seesaw } from './seesaw'
import type { Act } from './show'

export type Recall = { /** The player's turn. */ doing: boolean; /** How long the pattern is, 0 where there is none to count. */ total: number; /** Shown so far, or done so far. */ done: number; /** It is given back from its end. */ back?: boolean }

export function recallOf(id: ActId, act: Act): Recall | null {
  if (id === 'hoops') { const { phase, song, done, way } = act as Hoops; return { doing: phase === 'play' || phase === 'rest', total: song.length, done, ...(way === 3 && phase !== 'show' && { back: true }) } }
  if (id === 'seals') { const { stage, order, at, way } = act as Seals; return way === 2 ? null : { doing: stage !== 'show', total: order.length, done: at } }
  if (id === 'hats') { const { stage } = act as Hats; return { doing: stage === 'choose' || stage === 'reveal', total: 0, done: 0 } }
  if (id === 'seesaw' && (act as Seesaw).way === 2) { const { phase, calls, done } = act as Seesaw; return calls.length ? { doing: phase === 'flight', total: calls.length, done } : null }
  if (id === 'mirror' && (act as Mirror).way === 2) return { doing: (act as Mirror).stage === 'dress' || (act as Mirror).stage === 'same', total: 0, done: 0 }
  if (id === 'pairs') return { doing: (act as Pairs).stage === 'pick', total: 0, done: 0 }
  return null
}
