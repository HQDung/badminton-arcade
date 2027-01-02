// How to play, on one page: three steps, what each ring on the ground means and what each button
// does, drawn with the very pictures and colours one sees in the game.
import type { ReactNode } from 'react'
import { friendPictures } from '../../../friendPictures'
import type { Copy } from '../../../i18n'
import { Sheet } from '../../../Sheet'
import { heldLight } from '../gameplay/guard'
import { Art, Leave, Light, People } from './houseArt'

/** A ring as it lies on the ground; the ones to hold have a dome over them. */
const Ground = ({ hex, dome }: { hex: string; dome?: boolean }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {dome && <path d="M6 34a18 24 0 0 1 36 0" fill={hex} fillOpacity=".25" />}
    <ellipse cx="24" cy="34" rx="18" ry="7" fill={hex} fillOpacity=".2" stroke={hex} strokeWidth="4" />
  </svg>
)
const Wave = () => <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="19" width="42" height="10" rx="5" fill="#1d2b4a" /><rect x="3" y="19" width="20" height="10" rx="5" fill="#ffcf4d" /><circle cx="23" cy="24" r="10" fill="#e2573f" /><path d="M18 20l4 4M22 20l-4 4M24 20l4 4M28 20l-4 4M18 30q5-4 10 0" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></svg>
const Bigger = () => <svg viewBox="0 0 48 48" aria-hidden="true">{[[9, 34, 5], [21, 31, 7.5], [37, 26, 10]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y}) scale(${r / 10})`}><circle r="10" fill="#7fae6a" /><path d="M-6-4l4 4M-2-4l-4 4M2-4l4 4M6-4L2 0M-5 6q5-4 10 0" fill="none" stroke="#1d2b4a" strokeWidth="1.8" strokeLinecap="round" /></g>)}</svg>
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="#fff" /></svg>

export function GuardHelp({ text, onClose, onTour, onDemo }: { text: Copy; onClose: () => void; /** Plays the lesson again; missing while a round is on. */ onDemo?: () => void; /** Shows the map once more; missing while a round is on. */ onTour?: () => void }) {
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
      footer={(onDemo || onTour) && <>
        {onDemo && <button type="button" className="primary" data-demo onClick={onDemo}>{text.house.demo.play}</button>}
        {onTour && <button type="button" className="mode-secondary" data-tour onClick={onTour}>{copy.again}</button>}
      </>}>
      {list(copy.play, copy.steps, [<Art kind="friends" />, <Ground hex="#9fe08a" />, <Play />], 2)}
      {list(copy.signs, copy.rings, [<Ground hex="#ffd45c" dome />, <Ground hex="#ff5a47" dome />, <Ground hex="#9fe08a" />, <Ground hex="#7a1f2a" dome />, <Wave />, <Light />, <Ground hex="#c6ff5a" />, <Wave />, <Ground hex="#8fdcec" />, <Art kind="fell" />, <Ground hex="#c6ff5a" />, <Art kind="takeLamp" />, <Bigger />])}
      {list(copy.buttons, copy.does, [<Art kind="swing" />, <Art kind="lift" />, <Art kind="pull" />, <Art kind="table" />, <Art kind="beam" />, <span className="house-gold"><Art kind="transform" /></span>, <Art kind="shot" />, <Art kind="shots" />, <People />, <Leave />], 0)}
    </Sheet>
  )
}

/** The ways to more light, the best first: these are the rules of guard.hot.ts. A few other friends make some too, as the book says. */
export function LightHelp({ text, drop, onClose, onFind }: { text: Copy; /** Light in one drop on this level. */ drop: number; onClose: () => void; /** Shows where the lotus is; missing for whoever has one. */ onFind?: () => void }) {
  const copy = text.house.more
  return (
    <Sheet open onClose={onClose} className="house-sheet" title={copy.title} closeLabel={text.house.close}
      footer={onFind && <button type="button" data-book onClick={onFind}><Art kind="book" />{copy.find}</button>}>
      <ul className="house-help">
        <li><span><Art kind="swing" /></span>{copy.beaten(drop)}</li>
        <li><span><img src={friendPictures['plant:sen']} alt="" draggable={false} /></span>{copy.lotus}</li>
        <li><span><Ground hex="#ffd45c" dome /></span>{copy.held(heldLight)}</li>
        <li><span><Art kind="pull" /></span>{copy.pull}</li>
      </ul>
    </Sheet>
  )
}

/** The end of the lesson, which nobody can hold: what it means, what helps, and on to the game. */
export function DemoEnd({ text, onReal, onAgain }: { text: Copy; onReal: () => void; onAgain: () => void }) {
  const copy = text.house.demo
  return (
    <Sheet open onClose={onReal} className="house-sheet" title={copy.lost} closeLabel={text.house.close}
      footer={<>
        <button type="button" className="primary" data-real onClick={onReal}>{copy.real}</button>
        <button type="button" className="mode-secondary" data-again onClick={onAgain}>{copy.again}</button>
      </>}>
      <p className="house-why">{copy.why}</p>
      <section>
        <h3>{copy.tips}</h3>
        <ul className="house-help">
          {copy.tip.map((line, i) => <li key={line}><span>{[<Art kind="friends" />, <Light />, <Ground hex="#ff5a47" dome />][i]}</span>{line}</li>)}
        </ul>
      </section>
    </Sheet>
  )
}
