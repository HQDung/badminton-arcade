// After a lost level: nothing at all over the film but a word after the lesson, while the zombies flood the city, nor any way past it,
// then how to help whoever was bitten.
import { useEffect, useRef } from 'react'
import type { Copy } from '../../../i18n'
import { doorPictures, fruitPictures } from './doorPictures'
import { DemoEnd } from './GuardHelp'
import './guardHud.css'
import './raidScreen.css'

type RaidScreenProps = { text: Copy; film: boolean; /** The film after the lesson: nobody is bitten for good, and it says so. */ trial?: boolean; onGo: () => void; onAgain: () => void; /** Opens a room for the lost level; missing where friends are of no use or cannot come. */ onFriends?: () => void }
const Arrow = () => <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12h30M23 3l11 9-11 9" fill="none" stroke="#ffd45c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>

export default function RaidScreen({ text, film, trial, onGo, onAgain, onFriends }: RaidScreenProps) {
  const copy = text.door, leave = useRef<() => void>(onGo)
  leave.current = film ? () => {} : onGo
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      leave.current()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const { real } = text.house.demo.film
  if (film) return (
    <div className="door-overlay door-film" role="dialog" aria-label={copy.flood}>
      {trial && <p className="door-trial" role="status"><small>{text.house.demo.film.now}</small>{real[0]}<strong>{real[1]}</strong></p>}
    </div>
  )
  if (trial) return <DemoEnd text={text} onReal={onGo} onAgain={onAgain} />
  return (
    <div className="door-overlay door-film" role="dialog" aria-modal="true" aria-label={copy.help}>
      <div className="door-plum door-guide">
        <div className="door-cure" aria-hidden="true">
          <img className="door-thrown" src={fruitPictures.duaHau} alt="" />
          <img src={doorPictures.bitten} alt="" /><Arrow /><img src={doorPictures.cured} alt="" />
        </div>
        <p>{copy.help}</p>
        <button type="button" className="door-go" data-go autoFocus onClick={onGo}>{copy.cure}</button>
        <button type="button" className="door-word" data-retry onClick={onAgain}>{copy.retry}</button>
        {onFriends && <button type="button" className="door-word" data-friends onClick={onFriends}>{text.houseRoom.ask}</button>}
      </div>
    </div>
  )
}
