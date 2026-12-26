// After a lost level: nothing but a way past the film while the zombies flood the city,
// then how to help whoever was bitten.
import { useEffect, useRef } from 'react'
import type { Copy } from '../../../i18n'
import { doorPictures, fruitPictures } from './doorPictures'
import './doorOverlay.css'

type RaidScreenProps = { text: Copy; film: boolean; onSkip: () => void; onGo: () => void; onAgain: () => void }
const Arrow = () => <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12h30M23 3l11 9-11 9" fill="none" stroke="#ffd45c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>

export default function RaidScreen({ text, film, onSkip, onGo, onAgain }: RaidScreenProps) {
  const copy = text.door, leave = useRef(onSkip)
  leave.current = film ? onSkip : onGo
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      leave.current()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  if (film) return (
    <div className="door-overlay door-film" role="dialog" aria-label={copy.flood}>
      <button type="button" className="door-skip" onClick={onSkip}>{copy.skip}</button>
    </div>
  )
  return (
    <div className="door-overlay door-film" role="dialog" aria-modal="true" aria-label={copy.help}>
      <div className="door-plum door-guide">
        <div className="door-cure" aria-hidden="true">
          <img className="door-thrown" src={fruitPictures.duaHau} alt="" />
          <img src={doorPictures.bitten} alt="" /><Arrow /><img src={doorPictures.cured} alt="" />
        </div>
        <p>{copy.help}</p>
        <button type="button" className="door-go" data-go autoFocus onClick={onGo}>{copy.cure}</button>
        <button type="button" className="door-word" onClick={onAgain}>{copy.retry}</button>
      </div>
    </div>
  )
}
