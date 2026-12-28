// How to play, on one page: three steps, what each ring on the ground means and what each button
// does, drawn with the very pictures and colours one sees in the game.
import type { ReactNode } from 'react'
import { friendPictures } from '../../../friendPictures'
import type { Copy } from '../../../i18n'
import { Sheet } from '../../../Sheet'
import { dropLight, heldLight } from '../gameplay/guard'
import { Art, Light } from './houseArt'

/** A ring as it lies on the ground; the ones to hold have a dome over them. */
const Ground = ({ hex, dome }: { hex: string; dome?: boolean }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {dome && <path d="M6 34a18 24 0 0 1 36 0" fill={hex} fillOpacity=".25" />}
    <ellipse cx="24" cy="34" rx="18" ry="7" fill={hex} fillOpacity=".2" stroke={hex} strokeWidth="4" />
  </svg>
)
const Lamp = () => <svg viewBox="0 0 24 28" aria-hidden="true"><path d="M3 27V12a9 9 0 0 1 18 0v15Z" fill="#ffcf7a" /></svg>
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="#fff" /></svg>

export function GuardHelp({ text, onClose, onTour }: { text: Copy; onClose: () => void; /** Shows the map once more; missing while a wave is on. */ onTour?: () => void }) {
  const copy = text.house.help
  const list = (title: string, lines: readonly string[], pictures: readonly ReactNode[], coral?: number) => (
    <section>
      <h3>{title}</h3>
      <ul className="house-help">
        {lines.map((line, i) => <li key={line}><span data-coral={i === coral || undefined}>{pictures[i]}</span>{line}</li>)}
      </ul>
    </section>
  )
  return (
    <Sheet open onClose={onClose} className="house-sheet" title={copy.title} closeLabel={text.house.close}
      footer={onTour && <button type="button" data-book onClick={onTour}><Play />{copy.again}</button>}>
      {list(copy.play, copy.steps, [<Art kind="friends" />, <Ground hex="#9fe08a" />, <Play />], 2)}
      {list(copy.signs, copy.rings, [<Ground hex="#ffd45c" dome />, <Ground hex="#ff5a47" dome />, <Ground hex="#9fe08a" />, <Lamp />, <Light />])}
      {list(copy.buttons, copy.does, [<Art kind="swing" />, <Art kind="lift" />, <Art kind="pull" />, <Art kind="table" />], 0)}
    </Sheet>
  )
}

/** The ways to more light, the best first: these are the rules of guard.hot.ts. A few other friends make some too, as the book says. */
export function LightHelp({ text, onClose, onFind }: { text: Copy; onClose: () => void; /** Shows where the lotus is; missing for whoever has one. */ onFind?: () => void }) {
  const copy = text.house.more
  return (
    <Sheet open onClose={onClose} className="house-sheet" title={copy.title} closeLabel={text.house.close}
      footer={onFind && <button type="button" data-book onClick={onFind}><Art kind="book" />{copy.find}</button>}>
      <ul className="house-help">
        <li><span><Art kind="swing" /></span>{copy.beaten(dropLight)}</li>
        <li><span><img src={friendPictures['plant:sen']} alt="" draggable={false} /></span>{copy.lotus}</li>
        <li><span><Ground hex="#ffd45c" dome /></span>{copy.held(heldLight)}</li>
        <li><span><Art kind="pull" /></span>{copy.pull}</li>
      </ul>
    </Sheet>
  )
}
