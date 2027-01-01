// The small drawings of the house's HUD.
import type { ReactNode } from 'react'
import type { GuardAct } from '../app/houseGuard'

const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ring = <ellipse cx="24" cy="38" rx="16" ry="5" fill="none" stroke="#ffe9a8" strokeWidth="3.5" />
const art: Record<GuardAct | 'friends' | 'close' | 'pull' | 'beam' | 'transform', ReactNode> = {
  swing: <><ellipse cx="17" cy="16" rx="10" ry="12.5" transform="rotate(-38 17 16)" fill="#ffffff33" stroke="#fff" strokeWidth="3" /><path d="M11 10l13 13M9 16l11 11M16 7l10 10M24 9L10 23M27 14L15 26" stroke="#fff" strokeWidth="1.2" /><path d="M25 26l15 16" stroke="#fff" strokeWidth="5" {...round} /><path d="M34 8q8 6 7 17" fill="none" stroke="#ffe9a8" strokeWidth="3" {...round} /></>,
  transform: <path d="M27 4L10 27h11l-2 17 19-25H26z" fill="#3b2a00" />,
  beam: <><path d="M20 15h24v18H20z" fill="#5cc8ff" opacity=".55" /><path d="M20 19h24v10H20z" fill="#d8f4ff" /><circle cx="17" cy="24" r="12" fill="#5cc8ff" /><circle cx="17" cy="24" r="7" fill="#fff" /></>,
  put: <><path d="M24 5v22M14 18l10 10 10-10" fill="none" stroke="#fff" strokeWidth="5" {...round} />{ring}</>,
  lift: <><path d="M24 30V8M14 17L24 7l10 10" fill="none" stroke="#fff" strokeWidth="5" {...round} />{ring}</>,
  table: <><path d="M5 42V32h12V24h12v-8h14v26Z" fill="#ffe9a8" stroke="#ffe9a8" strokeWidth="3" strokeLinejoin="round" /><path d="M17 42V32M29 42V24" stroke="#d8a452" strokeWidth="2" /><path d="M14 5l2.700 5.500 6 .900-4.300 4.200 1 6-5.400-2.800-5.400 2.800 1-6L5.300 11.400l6-.900Z" fill="#ff8a5c" /></>,
  book: <><path d="M24 12C18 8 11 7 5 8v29c6-1 13 0 19 4 6-4 13-5 19-4V8c-6-1-13 0-19 4z" fill="#fff" /><path d="M24 12v28" stroke="#ff6b4a" strokeWidth="3" {...round} /><path d="M33 26s-6-4-6-7.500c0-3.500 4.500-4.500 6-1.500 1.500-3 6-2 6 1.500 0 3.500-6 7.500-6 7.500z" fill="#ff6b4a" /></>,
  pad: <><path d="M24 26 40 16a20 13 0 1 1-12-3Z" fill="#6fb55c" /><circle cx="17" cy="24" r="4" fill="#f8aec6" /><path d="M6 42q10-5 20 0t18-1" fill="none" stroke="#7cc3cc" strokeWidth="4" {...round} /></>,
  kindle: <><path d="M14 20h20l-10-12Z M19 22h10v10H19Z M21 32h6v8h-6Z M15 40h18v5H15Z" fill="#c9c4d4" /><circle cx="24" cy="27" r="3.5" fill="#ffd45c" /></>,
  pour: <><path d="M10 14l24-8 6 18q-2 9-12 11t-14-6Z" fill="#dfe5ee" /><path d="M10 14q10 4 24-8" fill="none" stroke="#8b96a8" strokeWidth="3" {...round} /><path d="M10 15q-7 6-5 17" fill="none" stroke="#ffc56b" strokeWidth="6" {...round} /><path d="M3 42q10-6 21 0t21-1" fill="none" stroke="#ffc56b" strokeWidth="5" {...round} /></>,
  fell: <><path d="M10 41V25M16 41V29" stroke="#c3d96a" strokeWidth="5" {...round} /><path d="M12 24L41 12M17 28l26-8" stroke="#a4c95a" strokeWidth="5" {...round} /><path d="M20 21l1 3M30 17l1 3M28 25l1 3" stroke="#5f8a35" strokeWidth="2" {...round} /><path d="M25 7q9-3 14 1M40 36l-7 4 1-8" fill="none" stroke="#fff" strokeWidth="3" {...round} /></>,
  takeLamp: <><path d="M17 15a7 7 0 0 1 14 0" fill="none" stroke="#c9c4d4" strokeWidth="3" {...round} /><path d="M13 19h22l-3-5H16ZM15 37h18v4H15Z" fill="#c9c4d4" /><path d="M17 19h14v18H17Z" fill="#ffffff33" stroke="#c9c4d4" strokeWidth="2.5" /><circle cx="24" cy="29" r="5" fill="#ffd45c" /><path d="M42 30V12M37 17l5-5 5 5" fill="none" stroke="#fff" strokeWidth="3" {...round} /></>,
  setLamp: <><path d="M17 15a7 7 0 0 1 14 0" fill="none" stroke="#c9c4d4" strokeWidth="3" {...round} /><path d="M13 19h22l-3-5H16ZM15 37h18v4H15Z" fill="#c9c4d4" /><path d="M17 19h14v18H17Z" fill="#ffffff33" stroke="#c9c4d4" strokeWidth="2.5" /><circle cx="24" cy="29" r="5" fill="#ffd45c" /><path d="M42 12v18M37 25l5 5 5-5" fill="none" stroke="#fff" strokeWidth="3" {...round} /></>,
  friends: <><path d="M24 42V22" stroke="#7fc06a" strokeWidth="4" {...round} /><path d="M24 30q-14 1-15-11 14-1 15 11ZM24 25q0-12 14-13 1 13-14 13Z" fill="#7fc06a" /><circle cx="24" cy="11" r="6" fill="#ffd45c" /></>,
  pull: <><path d="M12 20a13 13 0 1 1-1 9" fill="none" stroke="#fff" strokeWidth="4.5" {...round} /><path d="M6 12l5 10 10-4" fill="none" stroke="#fff" strokeWidth="4.5" {...round} /><path d="M24 17q7 9 7 12a7 7 0 0 1-14 0q0-3 7-12Z" fill="#ffd45c" /></>,
  close: <path d="M13 13l22 22M35 13L13 35" stroke="#fff" strokeWidth="5" {...round} />,
}
export const Art = ({ kind }: { kind: keyof typeof art }) => <svg viewBox="0 0 48 48" aria-hidden="true">{art[kind]}</svg>
export const Light = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2q8 10 8 14a8 7 0 0 1-16 0q0-4 8-14Z" fill="#ffd45c" /></svg>
export const Stars = ({ count }: { count: number }) => (
  <span className="house-stars" aria-hidden="true">
    {[1, 2, 3].map((n) => <svg key={n} className="house-star" viewBox="0 0 24 24" data-on={n <= count || undefined}><path d="M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9z" /></svg>)}
  </span>
)
export const Hearts = ({ count }: { count: number }) => (
  <span className="house-hearts" aria-hidden="true">
    {[1, 2, 3].map((n) => <svg key={n} viewBox="0 0 32 32" data-heart data-on={n <= count || undefined}><path d="M16 28C5 20 3 14 3 10a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 4-2 10-13 18z" /></svg>)}
  </span>
)

/** A room to play in together, and the way out of it. */
export const People = () => <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="8.500" cy="8" r="3.500" /><circle cx="16.500" cy="9" r="2.800" /><path d="M2 19.500c0-4 2.700-6.500 6.500-6.500s6.500 2.500 6.500 6.500zM16.500 19.500H22c0-3.600-2-6-5.500-6-.9 0-1.700.2-2.400.5 1.600 1.300 2.400 3.200 2.400 5.500z" /></g></svg>
export const Leave = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
