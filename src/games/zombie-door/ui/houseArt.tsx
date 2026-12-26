// The small drawings of the house's HUD.
import type { ReactNode } from 'react'
import type { GuardAct } from '../app/houseGuard'

const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ring = <ellipse cx="24" cy="38" rx="16" ry="5" fill="none" stroke="#ffe9a8" strokeWidth="3.5" />
const art: Record<GuardAct | 'friends' | 'close', ReactNode> = {
  swing: <><ellipse cx="17" cy="16" rx="10" ry="12.5" transform="rotate(-38 17 16)" fill="#ffffff33" stroke="#fff" strokeWidth="3" /><path d="M11 10l13 13M9 16l11 11M16 7l10 10M24 9L10 23M27 14L15 26" stroke="#fff" strokeWidth="1.2" /><path d="M25 26l15 16" stroke="#fff" strokeWidth="5" {...round} /><path d="M34 8q8 6 7 17" fill="none" stroke="#ffe9a8" strokeWidth="3" {...round} /></>,
  ring: <><path d="M24 6q11 1 12 14 0 9 5 13H7q5-4 5-13Q13 7 24 6Z" fill="#ffd45c" /><circle cx="24" cy="38" r="4.5" fill="#fff" /><path d="M5 12q-3 6-1 12M43 12q3 6 1 12" fill="none" stroke="#fff" strokeWidth="3" {...round} /></>,
  put: <><path d="M24 5v22M14 18l10 10 10-10" fill="none" stroke="#fff" strokeWidth="5" {...round} />{ring}</>,
  lift: <><path d="M24 30V8M14 17L24 7l10 10" fill="none" stroke="#fff" strokeWidth="5" {...round} />{ring}</>,
  table: <><path d="M5 42V32h12V24h12v-8h14v26Z" fill="#ffe9a8" stroke="#ffe9a8" strokeWidth="3" strokeLinejoin="round" /><path d="M17 42V32M29 42V24" stroke="#d8a452" strokeWidth="2" /><path d="M14 5l2.700 5.500 6 .900-4.300 4.200 1 6-5.400-2.800-5.400 2.800 1-6L5.300 11.400l6-.900Z" fill="#ff8a5c" /></>,
  book: <><path d="M24 12C18 8 11 7 5 8v29c6-1 13 0 19 4 6-4 13-5 19-4V8c-6-1-13 0-19 4z" fill="#fff" /><path d="M24 12v28" stroke="#ff6b4a" strokeWidth="3" {...round} /><path d="M33 26s-6-4-6-7.500c0-3.500 4.500-4.500 6-1.500 1.500-3 6-2 6 1.500 0 3.500-6 7.500-6 7.500z" fill="#ff6b4a" /></>,
  friends: <><path d="M24 42V22" stroke="#7fc06a" strokeWidth="4" {...round} /><path d="M24 30q-14 1-15-11 14-1 15 11ZM24 25q0-12 14-13 1 13-14 13Z" fill="#7fc06a" /><circle cx="24" cy="11" r="6" fill="#ffd45c" /></>,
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
/** A house of the grey street; its windows are lit once its level is held. */
export const StreetHouse = ({ lit }: { lit: boolean }) => (
  <svg className="house-home" viewBox="0 0 120 96" aria-hidden="true">
    <path d="M20 42h80v46H20z" fill={lit ? '#e8dcc6' : '#667286'} />
    <path d="M8 44L28 16h64l20 28z" fill={lit ? '#a24b3c' : '#46505f'} strokeLinejoin="round" />
    <path d="M52 88V60a8 8 0 0 1 16 0v28z" fill={lit ? '#7a4a35' : '#3a4252'} />
    <path d="M28 54h16v15H28zM76 54h16v15H76z" fill={lit ? '#ffd45c' : '#313a4b'} />
  </svg>
)
