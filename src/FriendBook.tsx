// Everyone who can be taken through the door: who is with you and how strong, and
// where the others live. The missing ones are black shapes without a name.
import { useState } from 'react'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import { friendPictures } from './friendPictures'
import { friends, heartsOf, parkPlantIds, plantFriend, plantStep, type Friend, type FriendKind, type FriendsSave } from './friends'
import type { Copy, Locale } from './i18n'
import { Sheet } from './Sheet'

const kinds: readonly FriendKind[] = ['plant', 'animal', 'ghost']
const faces: Record<FriendKind, Friend['id']> = { plant: 'plant:ot', animal: 'animal:voi', ghost: 'ghost:phong' }
const filters = ['all', 'have', 'missing'] as const

const Picture = ({ id }: { id: Friend['id'] }) => <img src={friendPictures[id]} alt="" width="160" height="160" draggable={false} decoding="async" />
const Hearts = ({ have, of = 3 }: { have: number; of?: number }) => (
  <span className="friend-hearts" aria-hidden="true">
    {Array.from({ length: of }, (_, i) => <svg key={i} viewBox="0 0 24 24" data-on={i < have || undefined}><path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13Z" /></svg>)}
  </span>
)

export function FriendBook({ save, locale, text, onGo, onClose }: {
  save: FriendsSave
  locale: Locale
  text: Copy
  onGo: (place: 'park') => void
  onClose: () => void
}) {
  const [kind, setKind] = useState<FriendKind>('plant')
  const [filter, setFilter] = useState<typeof filters[number]>('all')
  const [picked, setPicked] = useState<Friend | null>(null)
  const t = text.friends, copy = locale === 'vi' ? friendCopyVi : friendCopyEn
  const have = (of?: FriendKind) => friends.filter((friend) => (!of || friend.kind === of) && heartsOf(save, friend.id) > 0).length

  if (picked) {
    const { id, home } = picked, hearts = heartsOf(save, id), words = copy[id], plant = parkPlantIds.find((one) => plantFriend(one) === id)
    const step = plant && plantStep(save, plant), ghost = id.startsWith('ghost:') ? id.slice(6) : ''
    const next = step === 'please' ? t.please[plant!] : step === 'shake' || step === 'water' || step === 'wait' ? t[step]
      : ghost && !hearts ? (text.city.ghostBook.places as Record<string, string>)[ghost] ?? text.city.ghostBook.how : ''
    return (
      <Sheet key="one" open onClose={onClose} onBack={() => setPicked(null)} title={hearts ? words.name : '? ? ?'} closeLabel={text.city.close} backLabel={text.menu.back}
        placement="center" className="friend-sheet" footer={plant && <button type="button" className="primary" data-way onClick={() => onGo('park')}>{t.way}</button>}>
        <div className="friend-one" data-missing={!hearts || undefined}>
          <Picture id={id} />
          <span role="img" aria-label={t.hearts(hearts)}><Hearts have={hearts} /></span>
          {hearts > 0 ? <>
            <strong>{words.skill}</strong>
            <p>{words.effect}</p>
            <ol>{words.levels.map((level, i) => <li key={level} data-level={i + 1} data-on={i < hearts || undefined}><Hearts have={i + 1} of={i + 1} /><span>{level}</span></li>)}</ol>
          </> : <strong>{t.homes[home]}</strong>}
          {next && <p className="friend-next">{next}</p>}
        </div>
      </Sheet>
    )
  }

  const shown = friends.filter((friend) => friend.kind === kind && (filter === 'all' || (filter === 'have') === heartsOf(save, friend.id) > 0))
  const homes = [...new Set(shown.map((friend) => friend.home))]
  return (
    <Sheet key="all" open onClose={onClose} title={t.title} closeLabel={text.city.close} placement="center" className="friend-sheet"
      badge={<span className="sheet-coins" aria-label={t.count(have(), friends.length)}>{have()}/{friends.length}</span>}
      footer={<div className="friend-kinds" role="tablist" aria-label={t.title}>
        {kinds.map((one) => (
          <button key={one} type="button" role="tab" data-kin={one} aria-selected={kind === one} onClick={() => setKind(one)}>
            <Picture id={faces[one]} />
            <span>{t.kinds[one]} {have(one)}/{friends.filter((friend) => friend.kind === one).length}</span>
          </button>
        ))}
      </div>}>
      <div className="friend-bar" aria-hidden="true"><i style={{ width: `${have() / friends.length * 100}%` }} /></div>
      <div className="friend-filters" role="group" aria-label={t.filterAria}>
        {filters.map((one) => <button key={one} type="button" data-filter={one} aria-pressed={filter === one} onClick={() => setFilter(one)}>{t.filters[one]}</button>)}
      </div>
      {homes.length === 0 && <p className="friend-none">{t.none}</p>}
      {homes.map((home) => (
        <section key={home}>
          <h3>{t.homes[home]}</h3>
          <div className="friend-grid">
            {shown.filter((friend) => friend.home === home).map((friend) => {
              const hearts = heartsOf(save, friend.id)
              return (
                <button key={friend.id} type="button" data-friend={friend.id} data-missing={!hearts || undefined}
                  aria-label={hearts ? `${copy[friend.id].name}, ${t.hearts(hearts)}` : t.unknown} onClick={() => setPicked(friend)}>
                  <Picture id={friend.id} />
                  {hearts > 0 && <Hearts have={hearts} />}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </Sheet>
  )
}
