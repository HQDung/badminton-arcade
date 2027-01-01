// Everyone who can be taken through the door: who is with you and how strong, and
// where the others live. The missing ones are black shapes without a name.
import { useState } from 'react'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import { friendPictures } from './friendPictures'
import { chapterEnds, chapterOfFriend, friends, heartsOf, mapFriends, parkPlantIds, plantFriend, plantStep, type Friend, type FriendId, type FriendsSave } from './friends'
import { friendStop, type FriendStop } from './friendPlaces'
import { levels } from './games/zombie-door/gameplay/levels'
import type { Copy, Locale } from './i18n'
import { animalKinds, type AnimalId } from './safariKinds'
import { safariOpen } from './safariLand'
import { Sheet } from './Sheet'

const chapters = mapFriends.map((_, i) => i + 1)
const Lock = () => <svg className="friend-lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 7V5a3 3 0 0 1 6 0v2h1v7H4V7zm1.5 0h3V5a1.5 1.5 0 0 0-3 0z" fill="currentColor" /></svg>

const Picture = ({ id }: { id: Friend['id'] }) => <img src={friendPictures[id]} alt="" width="160" height="160" draggable={false} decoding="async" />
const Hearts = ({ have, of = 3 }: { have: number; of?: number }) => (
  <span className="friend-hearts" aria-hidden="true">
    {Array.from({ length: of }, (_, i) => <svg key={i} viewBox="0 0 24 24" data-on={i < have || undefined}><path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 8-10 13Z" /></svg>)}
  </span>
)

export function FriendBook({ save, locale, text, start, onGo, onClose }: {
  save: FriendsSave
  locale: Locale
  text: Copy
  /** Opens on this friend; Back then leaves the book. */
  start?: FriendId
  /** To the park, the cemetery or the safari, and on to where that friend is. Missing beyond the gate: one press would throw the level away. */
  onGo?: (place: FriendStop, friend: FriendId) => void
  onClose: () => void
}) {
  const [picked, setPicked] = useState<Friend | null>(() => friends.find((friend) => friend.id === start) ?? null)
  const t = text.friends, copy = locale === 'vi' ? friendCopyVi : friendCopyEn
  // A map past the last level there is cannot be opened yet, whatever is beaten.
  const opensAt = (chapter: number) => chapterEnds[chapter - 2] <= levels.length ? t.locked(chapterEnds[chapter - 2]) : t.later
  const have = friends.filter((friend) => heartsOf(save, friend.id) > 0).length

  if (picked) {
    const { id, home, kind } = picked, hearts = heartsOf(save, id), words = copy[id], plant = parkPlantIds.find((one) => plantFriend(one) === id)
    const step = plant && plantStep(save, plant), ghost = id.startsWith('ghost:') ? id.slice(6) : ''
    // Nobody can be befriended before level 1 is won, so there is nothing to run to yet.
    const later = chapterOfFriend(picked) > save.chapter, shut = !hearts && (later || !save.open)
    const ticket = !shut && friendStop(home) === 'safari' && !safariOpen()
    // A park plant has its own steps; everyone else is befriended with the one button.
    const next = shut ? later ? opensAt(chapterOfFriend(picked)) : t.locked(1)
      : plant ? step === 'please' ? t.please[plant] : step === 'shake' || step === 'water' || step === 'wait' ? t[step] : ''
      : hearts === 3 ? '' : hearts ? t.again
        : ghost ? `${(text.city.ghostBook.places as Record<string, string>)[ghost] ?? text.city.ghostBook.how} ${t.meet.ghost}` : t.meet[kind === 'animal' ? animalKinds[id.slice(7) as AnimalId].fierce ? 'fierce' : 'gentle' : 'plant']
    return (
      <Sheet key="one" open onClose={onClose} onBack={() => start ? onClose() : setPicked(null)} title={hearts ? words.name : '? ? ?'} closeLabel={text.city.close} backLabel={text.menu.back}
        placement="center" className="friend-sheet" footer={!shut && onGo && <button type="button" className="primary" data-way onClick={() => onGo(friendStop(home), id)}>{t.run}</button>}>
        <div className="friend-one" data-missing={!hearts || undefined}>
          <Picture id={id} />
          <span role="img" aria-label={t.hearts(hearts)}><Hearts have={hearts} /></span>
          {hearts > 0 ? <>
            <strong>{words.skill}</strong>
            <p>{words.effect}</p>
            <ol>{words.levels.map((level, i) => <li key={level} data-level={i + 1} data-on={i < hearts || undefined}><Hearts have={i + 1} of={i + 1} /><span>{level}</span></li>)}</ol>
          </> : <strong>{t.homes[home]}</strong>}
          {next && <p className="friend-next">{next}</p>}
          {ticket && <p className="friend-next" data-ticket>{t.ticket}</p>}
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet key="all" open onClose={onClose} title={t.title} closeLabel={text.city.close} placement="center" className="friend-sheet"
      badge={<span className="sheet-coins" aria-label={t.count(have, friends.length)}>{have}/{friends.length}</span>}>
      <div className="friend-bar" aria-hidden="true"><i style={{ width: `${have / friends.length * 100}%` }} /></div>
      {chapters.map((chapter) => {
        const open = chapter <= save.chapter, all = friends.filter((friend) => chapterOfFriend(friend) === chapter)
        // Shut, it shows only whoever was befriended before there were locks.
        const shown = open ? all : all.filter((friend) => heartsOf(save, friend.id) > 0)
        return (
          <section key={chapter}>
            {open
              ? <h3 className="friend-chapter">{t.chapter(chapter)}<span>{all.filter((friend) => heartsOf(save, friend.id) > 0).length}/{all.length}</span></h3>
              : <h3 className="friend-chapter" data-locked={chapter}><Lock />{t.chapter(chapter)}<span>{opensAt(chapter)}</span></h3>}
            {shown.length > 0 && <div className="friend-grid">
              {shown.map((friend) => {
                const hearts = heartsOf(save, friend.id)
                return (
                  <button key={friend.id} type="button" data-friend={friend.id} data-missing={!hearts || undefined}
                    aria-label={hearts ? `${copy[friend.id].name}, ${t.hearts(hearts)}` : t.unknown} onClick={() => setPicked(friend)}>
                    <Picture id={friend.id} />
                    {hearts > 0 && <Hearts have={hearts} />}
                    {hearts > 0 && <small>{copy[friend.id].skill}</small>}
                  </button>
                )
              })}
            </div>}
          </section>
        )
      })}
    </Sheet>
  )
}
