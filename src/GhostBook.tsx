// The ghosts met so far, in the corner of the cemetery: the ones not yet met
// are black shapes. Any of them opens to where it is met;
// its name and its trick stay hidden until it has been met.
import { useState } from 'react'
import { ghostArt, ghostViewBox, spiritArt, spiritViewBox } from './cemeteryGhostArt'
import { ghostIds, type GhostId } from './cemeteryGhosts'
import { spiritIds, type SpiritId } from './cemeterySpirits'
import type { Copy } from './i18n'

export type MetId = GhostId | SpiritId
const allIds: readonly MetId[] = [...ghostIds, ...spiritIds]
const isSpirit = (id: MetId): id is SpiritId => (spiritIds as readonly string[]).includes(id)

function Picture({ id }: { id: MetId }) {
  const spirit = isSpirit(id)
  return <svg viewBox={spirit ? spiritViewBox(id) : ghostViewBox(id)} aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: spirit ? spiritArt(id) : ghostArt(id) }} />
}

export function GhostBook({ met, open, onOpen, text }: {
  met: readonly MetId[]
  open: boolean
  onOpen: (open: boolean) => void
  text: Copy
}) {
  const [picked, setPicked] = useState<MetId | null>(null)
  const book = text.city.ghostBook
  const count = `${met.length}/${allIds.length}`
  if (!open) {
    return (
      <button type="button" className="ghost-book-tab" aria-label={`${book.title} ${count}`} aria-haspopup="dialog"
        onClick={() => { setPicked(null); onOpen(true) }}>
        <Picture id="phong" />
        <span aria-hidden="true">{count}</span>
      </button>
    )
  }
  const known = picked !== null && met.includes(picked)
  return (
    <div className="ghost-book" role="dialog" aria-label={book.title}>
      <header>
        <strong>{book.title} {count}</strong>
        <button type="button" className="ghost-book-close" aria-label={book.close} onClick={() => onOpen(false)}>×</button>
      </header>
      {picked && (
        <div className="ghost-book-detail" aria-live="polite">
          <strong>{known ? book.ghosts[picked].name : book.unknown}</strong>
          {known && <p>{book.ghosts[picked].trick}</p>}
          <p>{isSpirit(picked) ? book.places[picked] : book.how}</p>
        </div>
      )}
      <ul>
        {allIds.map((id) => {
          const seen = met.includes(id)
          return (
            <li key={id}>
              <button type="button" data-ghost={id} data-met={seen || undefined} aria-pressed={picked === id}
                aria-label={seen ? book.ghosts[id].name : book.unknown} onClick={() => setPicked(id)}>
                <Picture id={id} />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
