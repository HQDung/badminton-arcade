// Inline SVG instead of emoji: newer emoji (the coin is Unicode 13) show as
// an empty box on phones whose font predates them.
export function CoinIcon() {
  return (
    <svg className="ui-icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="#ffd45c" stroke="#a86b12" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="3.6" fill="none" stroke="#a86b12" strokeWidth="1.2" />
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

export function WheelIcon() {
  return (
    <svg {...chrome} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6.3" />
      <path d="M8 8V1.7A6.3 6.3 0 0 1 14.3 8z" fill="currentColor" stroke="none" />
      <path d="M8 8v6.3M8 8H1.7" />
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
