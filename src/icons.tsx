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
