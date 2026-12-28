import type { ReactNode } from 'react'

// Line drawings for the rows and tabs of the popups, all on one 24 grid.
export type MenuIconKind =
  | 'map' | 'play' | 'arcade' | 'settings' | 'shirt' | 'swipe' | 'music' | 'sound' | 'spark' | 'ghost'
  | 'full' | 'globe' | 'camera' | 'hand' | 'keys' | 'lock' | 'friends' | 'wheel' | 'target' | 'more' | 'blocks' | 'towers' | 'city' | 'book'

const art: Record<MenuIconKind, ReactNode> = {
  map: <><path d="M12 21q-7-7-7-11.400a7 7 0 0 1 14 0Q19 14 12 21z" /><circle cx="12" cy="9.600" r="2" /></>,
  play: <path d="M7 5l12 7-12 7z" fill="currentColor" />,
  arcade: <><circle cx="7" cy="7" r="2.500" /><circle cx="17" cy="7" r="2.500" /><circle cx="7" cy="17" r="2.500" /><circle cx="17" cy="17" r="2.500" /></>,
  settings: <><path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><circle cx="16" cy="8" r="2.600" /><circle cx="8" cy="16" r="2.600" /></>,
  shirt: <path d="M8 4L3 8l3 4 2-1v9h8v-9l2 1 3-4-5-4q-4 4-8 0z" />,
  swipe: <><path d="M4 7h13M13.500 3.500L17 7l-3.500 3.500" /><path d="M20 17H7M10.500 13.500L7 17l3.500 3.500" /></>,
  music: <><path d="M9 18V6l10-2v12" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="16.500" cy="16" r="2.500" /></>,
  sound: <path d="M4 10v4h3.500l4.500 4V6L7.500 10zM16 9q2.500 3 0 6M18.800 6.500q4.400 5.500 0 11" />,
  spark: <path d="M12 3.500q.9 7.600 8.500 8.500-7.600.9-8.500 8.500-.9-7.600-8.500-8.500 7.600-.9 8.500-8.500z" />,
  ghost: <><path d="M5 20V11a7 7 0 0 1 14 0v9l-2.300-2-2.400 2-2.300-2-2.300 2-2.400-2z" /><path d="M9.500 11v.5M14.500 11v.5" /></>,
  full: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  globe: <><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500q-7 8.500 0 17 7-8.500 0-17z" /></>,
  camera: <><path d="M4 12a8 8 0 1 1 2.500 5.800" /><path d="M3 7.500L4 12l4.500-1" /></>,
  hand: <><circle cx="12" cy="12" r="8.500" /><path d="M6 6l12 12" /></>,
  keys: <><rect x="3" y="6" width="18" height="12" rx="3.500" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></>,
  lock: <><rect x="5" y="11" width="14" height="9.500" rx="3" fill="currentColor" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  friends: <><circle cx="8.500" cy="8" r="3.500" /><path d="M2.500 20q0-6 6-6t6 6M15.500 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500q4 1 4 5.500" /></>,
  wheel: <><circle cx="12" cy="12" r="8.500" /><circle cx="12" cy="12" r="2" /><path d="M12 3.500V10M12 14v6.500M3.500 12H10M14 12h6.500" /></>,
  target: <><circle cx="12" cy="12" r="8.500" /><circle cx="12" cy="12" r="3.500" /></>,
  more: <path d="M7 10l5 5 5-5" />,
  blocks: <><circle cx="6" cy="6" r="2.200" fill="currentColor" /><circle cx="12" cy="6" r="2.200" /><circle cx="18" cy="6" r="2.200" /><circle cx="6" cy="12" r="2.200" /><circle cx="12" cy="12" r="2.200" fill="currentColor" /><circle cx="18" cy="12" r="2.200" /><circle cx="6" cy="18" r="2.200" /><circle cx="12" cy="18" r="2.200" /><circle cx="18" cy="18" r="2.200" fill="currentColor" /></>,
  book: <path d="M12 6.500Q8 3.500 3 5v13q5-1.500 9 1.500 4-3 9-1.500V5q-5-1.500-9 1.500zM12 6.500v13" />,
  towers: <path d="M4 20V9h6v11M10 20V4h6v16M16 20v-8h4v8M3 20h18" />,
  city: <><path d="M4 20V11l8-6 8 6v9z" /><path d="M10 20v-5h4v5" /></>,
}

export function MenuIcon({ kind }: { kind: MenuIconKind }) {
  return (
    <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
      {art[kind]}
    </svg>
  )
}
