// A chặng has just opened: who can now be befriended, as shadows, and then where on the
// map to find them.
import { useState } from 'react'
import { CityAtlas, type Find } from './CityAtlas'
import type { QuestState } from './cityGame'
import { friendPictures } from './friendPictures'
import { chapterOfFriend, friends, heartsOf, parkPlantIds, plantFriend, type Chapter, type FriendsSave } from './friends'
import type { Copy } from './i18n'
import { Sheet } from './Sheet'
import type { CityStop, Point } from './walkmap'

/** The park is the one place where a friend can be made so far. */
function finds(save: FriendsSave, chapter: Chapter): Find[] {
  const here = parkPlantIds.map(plantFriend).filter((id) => chapterOfFriend({ id }) === chapter)
  return here.length ? [{ place: 'park', face: friendPictures[here[0]], got: here.filter((id) => heartsOf(save, id) > 0).length, of: here.length }] : []
}

export function ChapterSheet({ chapter, stay = false, save, player, quest, text, onGo, onClose }: {
  chapter: Chapter
  /** On the zombie side: read and play on, with no map of the city in between. The book tells the way to each friend. */
  stay?: boolean
  save: FriendsSave
  player: Point
  quest: QuestState
  text: Copy
  onGo: (place: CityStop | 'gate') => void
  onClose: () => void
}) {
  const [map, setMap] = useState(false)
  const t = text.friends
  return (
    <Sheet open onClose={onClose} title={t.opened(chapter)} closeLabel={text.city.close} placement="center" className={map ? 'friend-sheet chapter-map' : 'friend-sheet chapter-news'}
      footer={stay ? <button type="button" className="primary" data-stay onClick={onClose}>{text.door.next}</button> : !map && <button type="button" className="primary" data-see onClick={() => setMap(true)}>{t.seeMap}</button>}>
      {map
        ? <CityAtlas player={player} quest={quest} text={text} start="park" finds={finds(save, chapter)} onGo={onGo} onCourt={onClose} onShip={onClose} onFish={onClose} />
        : <>
          <b className="chapter-mark" aria-hidden="true">{chapter}</b>
          <div className="friend-grid">
            {friends.filter((friend) => chapterOfFriend(friend) === chapter).map(({ id }) => <span key={id} data-new data-missing><img src={friendPictures[id]} alt="" width="72" height="72" /></span>)}
          </div>
        </>}
    </Sheet>
  )
}
