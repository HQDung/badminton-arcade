// The ghosts met so far, in the corner of the cemetery: the ones not yet met
// are black shapes; a met one opens to its name and its trick.
import { useState } from 'react'
import { ghostArt, ghostViewBox } from './cemeteryGhostArt'
import { ghostIds, type GhostId } from './cemeteryGhosts'
import type { Copy } from './i18n'

function Picture({ id }: { id: GhostId }) {
  return <svg viewBox={ghostViewBox(id)} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ghostArt(id) }} />
}

export function GhostBook({ met, open, onOpen, text }: {
  met: readonly GhostId[]
  open: boolean
  onOpen: (open: boolean) => void
  text: Copy
}) {
  const [picked, setPicked] = useState<GhostId | null>(null)
  const book = text.city.ghostBook
  const count = `${met.length}/${ghostIds.length}`
  if (!open) {
    return (
      <button type="button" className="ghost-book-tab" aria-label={`${book.title} ${count}`} aria-haspopup="dialog"
        onClick={() => { setPicked(null); onOpen(true) }}>
        <Picture id="phong" />
        <span aria-hidden="true">{count}</span>
      </button>
    )
  }
  return (
    <div className="ghost-book" role="dialog" aria-label={book.title}>
      <header>
        <strong>{book.title} {count}</strong>
        <button type="button" className="ghost-book-close" aria-label={book.close} onClick={() => onOpen(false)}>×</button>
      </header>
      <ul>
        {ghostIds.map((id) => {
          const known = met.includes(id)
          return (
            <li key={id}>
              <button type="button" data-ghost={id} data-met={known || undefined} disabled={!known} aria-pressed={picked === id}
                aria-label={known ? book.ghosts[id].name : book.unknown} onClick={() => setPicked(id)}>
                <Picture id={id} />
              </button>
            </li>
          )
        })}
      </ul>
      {picked && (
        <div className="ghost-book-detail" aria-live="polite">
          <strong>{book.ghosts[picked].name}</strong>
          <p>{book.ghosts[picked].trick}</p>
          <p>{book.how}</p>
        </div>
      )}
    </div>
  )
}
