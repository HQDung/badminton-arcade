import { Sheet } from './Sheet'
import { StampIcon } from './icons'
import type { Copy } from './i18n'
import { hasStamp, stampIds, stampRewardXu, stampsComplete, type StampBook } from './cityGame'

// "Sổ Bình Minh": 8 stamps, one per thing you tried in town. Opened from the
// Phố tab or the notice board. The grid order is fixed; a stamp pops in once
// when it is new and the full book pays its reward a single time (App owns the
// wallet and claims the reward the moment the eighth stamp lands).
export function StampsSheet({ book, text, onClose }: { book: StampBook; text: Copy; onClose: () => void }) {
  const t = text.city.stamps
  const have = book.collected.length
  const total = stampIds.length
  const complete = stampsComplete(book)
  return (
    <Sheet open onClose={onClose} title={t.title} closeLabel={text.city.close} placement="center" className="stamps-sheet">
      <p className="stamps-count" data-complete={complete || undefined}>{t.count(have, total)}</p>
      <p className="stamps-hint">{complete ? t.rewarded(stampRewardXu) : t.hint}</p>
      <div className="stamp-grid">
        {stampIds.map((id) => {
          const got = hasStamp(book, id)
          const name = t.names[id]
          return (
            <div key={id} className="stamp-slot" data-got={got || undefined} role="img" aria-label={t.slotAria(name, got)}>
              <span className="stamp-mark" aria-hidden="true"><StampIcon /></span>
              <span className="stamp-name">{name}</span>
            </div>
          )
        })}
      </div>
      <p className="stamps-reward" data-claimed={complete || undefined}>{complete ? t.rewarded(stampRewardXu) : t.reward(stampRewardXu)}</p>
    </Sheet>
  )
}
