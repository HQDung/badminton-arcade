// The ghosts met so far, in the corner of the cemetery: the ones not yet met
// are black shapes. Any of them opens to where it is met;
// its name and its trick stay hidden until it has been met.
import { CloseIcon } from '../../../icons'
import { useState } from 'react'
import { ghostIds, type GhostId } from '../gameplay/cemeteryGhosts'
import { spiritIds, type SpiritId } from '../gameplay/cemeterySpirits'
import type { Copy } from '../../../i18n'

export type MetId = GhostId | SpiritId
const allIds: readonly MetId[] = [...ghostIds, ...spiritIds]
const isSpirit = (id: MetId): id is SpiritId => (spiritIds as readonly string[]).includes(id)

// Taken from the models themselves with scripts/model-pictures, and written out per file so the bundler sees them.
export const ghostPictures: Record<MetId, string> = {
  phong: new URL('../../../assets/cemetery/book/phong.webp', import.meta.url).href,
  dinh: new URL('../../../assets/cemetery/book/dinh.webp', import.meta.url).href,
  nhai: new URL('../../../assets/cemetery/book/nhai.webp', import.meta.url).href,
  luoi: new URL('../../../assets/cemetery/book/luoi.webp', import.meta.url).href,
  chui: new URL('../../../assets/cemetery/book/chui.webp', import.meta.url).href,
  den: new URL('../../../assets/cemetery/book/den.webp', import.meta.url).href,
  do: new URL('../../../assets/cemetery/book/do.webp', import.meta.url).href,
  chuong: new URL('../../../assets/cemetery/book/chuong.webp', import.meta.url).href,
  giay: new URL('../../../assets/cemetery/book/giay.webp', import.meta.url).href,
  non: new URL('../../../assets/cemetery/book/non.webp', import.meta.url).href,
  gieng: new URL('../../../assets/cemetery/book/gieng.webp', import.meta.url).href,
  domdom: new URL('../../../assets/cemetery/book/domdom.webp', import.meta.url).href,
  trang: new URL('../../../assets/cemetery/book/trang.webp', import.meta.url).href,
  bong: new URL('../../../assets/cemetery/book/bong.webp', import.meta.url).href,
  em: new URL('../../../assets/cemetery/book/em.webp', import.meta.url).href,
  nhang: new URL('../../../assets/cemetery/book/nhang.webp', import.meta.url).href,
  thay: new URL('../../../assets/cemetery/book/thay.webp', import.meta.url).href,
  ruoc: new URL('../../../assets/cemetery/book/ruoc.webp', import.meta.url).href,
}
const Picture = ({ id }: { id: MetId }) => <img src={ghostPictures[id]} alt="" width="160" height="160" draggable={false} decoding="async" />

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
        <button type="button" className="ghost-book-close" aria-label={book.close} onClick={() => onOpen(false)}><CloseIcon /></button>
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
