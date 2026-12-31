// Inline SVG instead of emoji: newer emoji (the coin is Unicode 13) show as
// an empty box on phones whose font predates them.
export function CoinIcon() {
  return (
    <svg className="ui-icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7.4" fill="#e8982a" />
      <circle cx="7.8" cy="7.7" r="6.2" fill="#ffd45c" />
      <circle cx="7.9" cy="7.8" r="3.4" fill="none" stroke="#e8982a" strokeWidth="1.3" />
      <path d="M3.4 6.8Q4.2 4 6.8 3.2" fill="none" stroke="#fff3c4" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

export function QuestIcon() {
  return (
    <svg className="ui-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 1.5v13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M4 2.5h9.5L11 5.5l2.5 3H4z" fill="currentColor" />
    </svg>
  )
}

// Chrome icons: inline SVG so buttons never depend on an emoji font. They
// inherit `currentColor` and the `.ui-icon` size.
const chrome = { className: 'ui-icon', viewBox: '0 0 16 16', 'aria-hidden': true as const }

export function MenuIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
    </svg>
  )
}

export function BackIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.5 3L4.5 8l5 5" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.8 8.4l3.4 3.4 7-7.4" />
    </svg>
  )
}

export function PlayIcon() {
  return (
    <svg {...chrome} fill="currentColor">
      <path d="M4 2.6l9 5.4-9 5.4z" />
    </svg>
  )
}

export function DotIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="8" cy="8" r="4.5" />
    </svg>
  )
}

export function TargetIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="8" cy="8" r="5.6" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" />
      <path d="M8 1v2.4M8 12.6V15M1 8h2.4M12.6 8H15" />
    </svg>
  )
}

export function StampIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M5.2 9.6V6.2a2.8 2.8 0 015.6 0v3.4" />
      <path d="M2.6 13.4c0-1.7 1.4-2.6 3.2-2.6h4.4c1.8 0 3.2.9 3.2 2.6z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function MusicIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.8 11.8V4.2l7-1.7v7.6" />
      <path d="M5.8 6.4l7-1.7" />
      <ellipse cx="4.2" cy="12" rx="1.7" ry="1.35" fill="currentColor" />
      <ellipse cx="11.2" cy="10.3" rx="1.7" ry="1.35" fill="currentColor" />
    </svg>
  )
}

export function SpeakerIcon({ off }: { off: boolean }) {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6.2h2.4L8 3.2v9.6L4.4 9.8H2z" fill="currentColor" />
      <path d={off ? 'M10.6 6.2l3.6 3.6M14.2 6.2l-3.6 3.6' : 'M10.4 6q1.7 2 0 4M12.6 4.2q3.2 3.8 0 7.6'} />
    </svg>
  )
}

/** One life: full, or a pale shape once it is lost. */
export function HeartIcon({ lost }: { lost: boolean }) {
  return (
    <svg {...chrome} data-lost={lost}>
      <path d="M8 14C3.7 11 1.5 8.6 1.5 5.9 1.5 3.8 3 2.4 4.8 2.4 6.2 2.4 7.4 3.2 8 4.5 8.6 3.2 9.8 2.4 11.2 2.4 13 2.4 14.5 3.8 14.5 5.9 14.5 8.6 12.3 11 8 14Z"
        fill="currentColor" opacity={lost ? 0.22 : 1} />
      {!lost && <path d="M3.6 6Q3.6 4.5 5 4.2" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity="0.75" />}
    </svg>
  )
}

/** Which way to step on the court. */
export function MoveIcon({ side }: { side: 'left' | 'right' }) {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.4 8h11M9.2 3.8L13.4 8l-4.2 4.2" transform={side === 'left' ? 'matrix(-1 0 0 1 16 0)' : undefined} />
    </svg>
  )
}

/** A stroke that sweeps up to the left or to the right. */
export function SwingIcon({ side }: { side: 'left' | 'right' }) {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 13.2Q12.2 6.4 3.6 4.4M7 2.4L3.4 4.3 5.6 7.8" transform={side === 'right' ? 'matrix(-1 0 0 1 16 0)' : undefined} />
    </svg>
  )
}

export function StarIcon() {
  return (
    <svg {...chrome} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M8 2.2l1.75 3.6 3.95.55-2.85 2.8.68 3.95L8 11.2l-3.53 1.9.68-3.95-2.85-2.8 3.95-.55z" />
    </svg>
  )
}

export function TrophyIcon() {
  return (
    <svg {...chrome}>
      <path d="M4.4 3.6H2.2Q2 7.4 5.4 7.8M11.6 3.6h2.2Q14 7.4 10.6 7.8" fill="none" stroke="#e8982a" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M8 9v3" stroke="#e8982a" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M4 2.6Q4 2 4.6 2h6.8Q12 2 12 2.6 12.2 9.6 8 10 3.8 9.6 4 2.6Z" fill="#ffd45c" />
      <path d="M5.4 3.6Q5.4 6.4 6.6 7.8" fill="none" stroke="#fff3c4" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M4.8 13.8Q4.8 11.8 6.6 11.8h2.8q1.8 0 1.8 2z" fill="#a9603a" />
    </svg>
  )
}

export function KiteIcon() {
  return (
    <svg {...chrome}>
      <path d="M6.2 10.4Q3.4 11 4.2 12.8T2.2 15" fill="none" stroke="#3d8bfd" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M12.9 1.6Q13.8 1.4 13.7 2.4L12.6 8Q9.6 9.9 6.2 10.4 6.4 6.9 7.8 3.7Z" fill="#ff7a59" />
      <path d="M13.5 1.6L7.8 3.7Q6.4 6.9 6.2 10.4Z" fill="#ffc23d" />
      <path d="M13.4 1.8L6.2 10.4M7.8 3.7Q10.6 5.4 12.6 8" fill="none" stroke="#fff8ec" strokeWidth="0.6" strokeLinecap="round" />
      <path d="M4.4 11.4l-1.5-.3M4.4 11.4l.9 1.3" stroke="#22b07d" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
}

export function NoodleBowlIcon() {
  return (
    <svg {...chrome}>
      <path d="M9.4 6.4L13.6 1.2M11 6.6l4-4.4" stroke="#a9603a" strokeWidth="0.9" strokeLinecap="round" />
      <ellipse cx="8" cy="7.6" rx="6.6" ry="2.2" fill="#e8982a" />
      <path d="M3.4 7.6q1.2-1.3 2.4 0t2.4 0 2.4 0M4.6 8.5q1.2-1 2.4 0t2.4 0 2 0" fill="none" stroke="#fff3c4" strokeWidth="0.8" strokeLinecap="round" />
      <path d="M10.6 7q1-.9 2 0M5 6.7q.7-.6 1.4 0" fill="none" stroke="#22b07d" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M1.2 7.8Q8 11.4 14.8 7.8 14.6 12 11 13.8H5Q1.4 12 1.2 7.8Z" fill="#fff8ec" />
      <path d="M1.7 9.8Q8 13 14.3 9.8" fill="none" stroke="#3d8bfd" strokeWidth="0.8" strokeLinecap="round" />
      <path d="M5 13.8h6Q10.8 15 9.8 15H6.2Q5.2 15 5 13.8Z" fill="#e6d5b2" />
    </svg>
  )
}

export function PauseIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M5.2 3.700v8.600M10.800 3.700v8.600" />
    </svg>
  )
}

/** Three arrows that run the way to step or swipe. */
export function SwipeIcon({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className="swipe-icon" viewBox="0 0 60 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="5.500" strokeLinecap="round" strokeLinejoin="round">
      <g transform={side === 'left' ? 'matrix(-1 0 0 1 60 0)' : undefined}>
        <path d="M8 6l10 10L8 26" /><path d="M24 6l10 10-10 10" /><path d="M40 6l10 10-10 10" />
      </g>
    </svg>
  )
}

/** A shuttle of the run's goal: solid once earned. */
export function ShuttleIcon({ won }: { won: boolean }) {
  return (
    <svg {...chrome} data-won={won} opacity={won ? 1 : 0.45}>
      <path d="M5 10L2.700 3Q8 1 13.300 3L11 10Z" fill="#fff" />
      <path d="M6.300 9.500L5.400 2.700M8 9.500V2.300M9.700 9.500l.9-6.800" fill="none" stroke="#a9bfd6" strokeWidth="0.750" />
      <path d="M4.900 9.700h6.200Q11.300 14.300 8 14.300T4.900 9.700Z" fill="#ffb43d" />
    </svg>
  )
}

export function BrokenHeartIcon() {
  return (
    <svg {...chrome} fill="currentColor">
      <path d="M7.300 13.900C3.100 10.900 0.900 8.500 0.900 5.800 0.900 3.700 2.400 2.300 4.200 2.300 5.600 2.300 6.700 3 7.300 4.200L6.300 7l2.200 1.700z" />
      <path d="M8.900 13.700L10.200 8.500 7.900 6.700 8.800 4.100C9.400 3 10.500 2.300 11.800 2.300 13.600 2.300 15.100 3.700 15.100 5.800 15.100 8.500 12.900 10.900 8.900 13.700z" />
    </svg>
  )
}

export function SignalIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round">
      <path d="M2 6.300q6-5 12 0M4.200 8.900q3.800-3.200 7.600 0M6.300 11.300q1.700-1.400 3.400 0" /><circle cx="8" cy="13.300" r="0.600" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Look behind: a rear mirror. */
export function MirrorIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.600 5.200Q8 3.200 13.400 5.200 14.400 8 12.700 11 8 12.200 3.300 11 1.600 8 2.600 5.200z" /><path d="M8.800 9.600Q8.900 7.400 5.600 7.400M7 6L5.500 7.400 7 8.900" />
    </svg>
  )
}

export function WindIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round">
      <path d="M1.800 6h7.400a1.800 1.800 0 1 0-1.700-2.400M1.800 8.700h10.400a1.800 1.800 0 1 1-1.700 2.400M1.800 11.400h4.800" />
    </svg>
  )
}

// Casilô's map entry: the little die and the chevron that says "opens here".
export function DiceIcon() {
  return (
    <svg className="ui-icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.6" y="1.6" width="12.8" height="12.8" rx="3.4" fill="currentColor" />
      <circle cx="5.2" cy="5.2" r="1.25" fill="#1d2b4a" />
      <circle cx="10.8" cy="5.2" r="1.25" fill="#1d2b4a" />
      <circle cx="8" cy="8" r="1.25" fill="#1d2b4a" />
      <circle cx="5.2" cy="10.8" r="1.25" fill="#1d2b4a" />
      <circle cx="10.8" cy="10.8" r="1.25" fill="#1d2b4a" />
    </svg>
  )
}

export function ChevronIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3l5 5-5 5" />
    </svg>
  )
}

// Camera controls of a model viewer: orbit, tilt and reset, drawn as curves.
export function OrbitIcon({ kind }: { kind: 'left' | 'right' | 'up' | 'down' | 'reset' }) {
  if (kind === 'up') return <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3M4.6 6.4L8 3l3.4 3.4" /></svg>
  if (kind === 'down') return <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v10M4.6 9.6L8 13l3.4-3.4" /></svg>
  if (kind === 'reset') return <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.4 8a4.6 4.6 0 1 0 1.5-3.4M3 2.6v3.2h3.2" /></svg>
  // Orbit left or right: a curved arrow round a pivot dot.
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
      <path d={kind === 'left' ? 'M12.6 5.2A5.6 5.6 0 1 0 13.4 10M13.4 5.6V10h-4.2' : 'M3.4 5.2A5.6 5.6 0 1 1 2.6 10M2.6 5.6V10h4.2'} />
    </svg>
  )
}

// The two viewer tabs: the whole building and the ground-floor lobby.
export function VenueViewIcon({ view }: { view: 'exterior' | 'lobby' }) {
  if (view === 'lobby') return <svg {...chrome} fill="currentColor"><path d="M2.2 7.4L8 2.2l5.8 5.2h-1.4V14H9.3v-3.6H6.7V14H3.6V7.4z" /></svg>
  return (
    <svg {...chrome} fill="currentColor">
      <path d="M3.2 14V3.4l8-1.4v12zM5 6h3.4v1.6H5zm0 3.2h3.4v1.6H5zM11.8 5.6H13v8.4h-1.2z" />
    </svg>
  )
}

// One drawn mark for each Casilô room, in the same flat style as MenuIcon.
export function CasiloGameIcon({ game }: { game: string }) {
  const card = (suit: 'spade' | 'club' | 'diamond') => (
    <svg {...chrome}>
      <rect x="3" y="2" width="10" height="12" rx="1.8" fill="#fff" transform="rotate(-8 8 8)" />
      <rect x="4.6" y="3" width="8.8" height="11" rx="1.6" fill="#ffd45c" />
      {suit === 'spade' && <path d="M9 5.2c-1.5 1.8-3 2.4-3 4 0 1 .9 1.4 1.6 1.1L7.3 12h3.4l-.3-1.7c.7.3 1.6-.1 1.6-1.1 0-1.6-1.5-2.2-3-4z" fill="#1d2b4a" />}
      {suit === 'club' && <g fill="#1d2b4a"><circle cx="9" cy="6.4" r="1.35" /><circle cx="7.2" cy="8.9" r="1.35" /><circle cx="10.8" cy="8.9" r="1.35" /><path d="M8.4 8.8h1.2l.4 3H8z" /></g>}
      {suit === 'diamond' && <path d="M9 5.1l2.4 3.4L9 11.9 6.6 8.5z" fill="#c62f46" />}
    </svg>
  )
  if (game === 'xi-dach') return card('spade')
  if (game === 'holdem') return card('club')
  if (game === 'tien-len') return card('diamond')
  if (game === 'bowling') return (
    <svg {...chrome}>
      <circle cx="5.2" cy="9.6" r="3.4" fill="#1d2b4a" /><circle cx="4.4" cy="8.6" r=".9" fill="#fff" />
      <g fill="#fff"><path d="M11.4 2.4c1 0 1.4.7 1.1 1.8l-.5 2 .9.3.6-2.2c.4-1.6-.4-2.6-2.1-2.6zM12.3 7.2l-.3 1.5h1l.3-1.2zM13.6 9.3l-.2 1.2.9.2.3-1.2z" /></g>
    </svg>
  )
  if (game === 'chess') return (
    <svg {...chrome} fill="#fff">
      <path d="M8 2.2l1.6 1.5-1 1.3h2.2l-.6 1.5H5.8l-.6-1.5h2.2l-1-1.3zM5.2 7.2h5.6l.5 1.4H4.7zM4.8 9.4h6.4l.9 3.4H3.9z" />
    </svg>
  )
  if (game === 'xiangqi') return (
    <svg {...chrome}>
      <circle cx="8" cy="8" r="6" fill="#f6ebd1" /><circle cx="8" cy="8" r="5" fill="none" stroke="#c62f46" strokeWidth="1.1" />
      <path d="M6 5.4h4M8 5.4v5.2M6.2 8.6h3.6M6 10.6h4" stroke="#c62f46" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
  if (game === 'pool') return (
    <svg {...chrome}><circle cx="8" cy="8" r="6" fill="#15161d" /><circle cx="8" cy="8" r="2.1" fill="#fff" /></svg>
  )
  if (game === 'darts') return (
    <svg {...chrome}>
      <circle cx="7" cy="9" r="5.2" fill="#1d2b4a" /><circle cx="7" cy="9" r="3.5" fill="#c62f46" /><circle cx="7" cy="9" r="1.8" fill="#ffd45c" /><circle cx="7" cy="9" r=".8" fill="#1d2b4a" />
      <path d="M13.6 2.4l-5 5" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" /><path d="M13.8 2.2l-1.9.3M13.8 2.2l-.3 1.9" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  )
  if (game === 'dominoes') return (
    <svg {...chrome}>
      <rect x="2.4" y="4.4" width="5.2" height="9.2" rx="1.2" fill="#fff" /><rect x="8.4" y="2.4" width="5.2" height="9.2" rx="1.2" fill="#f6ebd1" />
      <g fill="#1d2b4a"><circle cx="4.2" cy="6.6" r=".8" /><circle cx="5.8" cy="11.4" r=".8" /><circle cx="10.2" cy="4.8" r=".8" /><circle cx="11.8" cy="9.2" r=".8" /></g>
    </svg>
  )
  if (game === 'carrom') return (
    <svg {...chrome}>
      <rect x="1.8" y="1.8" width="12.4" height="12.4" rx="2" fill="#a9704a" /><circle cx="8" cy="8" r="4.6" fill="#f6ebd1" />
      <circle cx="8" cy="8" r="1.5" fill="#c62f46" /><circle cx="8" cy="8" r=".6" fill="#ffd45c" />
    </svg>
  )
  // air hockey: a mallet and the puck.
  return (
    <svg {...chrome}>
      <ellipse cx="8" cy="10.4" rx="5.4" ry="3.4" fill="#8fd0ff" /><ellipse cx="8" cy="10.2" rx="4.2" ry="2.4" fill="#fff" />
      <circle cx="8" cy="11.4" r="1.4" fill="#1d2b4a" /><rect x="7.1" y="3.4" width="1.8" height="6.6" rx=".8" fill="#c62f46" />
    </svg>
  )
}

export function WarningIcon() {
  return (
    <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 22 21H2L12 3Zm0 6v5m0 3v1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
