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

/** The arrow on the round action button. */
export function GoIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3l5 5-5 5" />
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
