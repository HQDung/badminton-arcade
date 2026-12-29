import { useEffect, useRef, type KeyboardEvent } from 'react'
import { StarIcon } from './icons'
import type { Copy } from './i18n'
import { phoMenuIntent } from './phoInput'
import { phoLevels, phoLevelUnlocked, type PhoLevel } from './phoLevels'

export function navigatePhoMenu(event: KeyboardEvent<HTMLElement>) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-pho-option]:not(:disabled)'))
  const focused = buttons.findIndex((button) => button === document.activeElement)
  const intent = phoMenuIntent(event.code, event.repeat, focused, buttons.length)
  if (!intent) return
  event.preventDefault()
  if (intent.kind === 'focus') buttons[intent.index]?.focus()
  if (intent.kind === 'activate') buttons[intent.index]?.click()
}

export function PhoStars({ count, label }: { count: number; label: string }) {
  return <span role="img" aria-label={label} className="pho-star-mark">{[0, 1, 2].map((star) => <span key={star} data-earned={star < count}><StarIcon /></span>)}</span>
}

export function PhoLevelPicker({ copy, stars, scores, onStart }: {
  copy: Copy['phoShift']; stars: readonly number[]; scores: readonly number[]; onStart: (level: PhoLevel | null) => void
}) {
  const preferred = useRef<HTMLButtonElement>(null)
  const lastUnlocked = phoLevels.filter(({ id }) => phoLevelUnlocked(id, stars)).at(-1)?.id
  useEffect(() => {
    const frame = requestAnimationFrame(() => preferred.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <ol className="pho-levels" onKeyDown={navigatePhoMenu}>
      <li><button type="button" className="pho-level-card" data-pho-option onClick={() => onStart(null)}>
        <strong>{copy.tutorial}</strong><span>{copy.tutorialDetails}</span>
      </button></li>
      {phoLevels.map((level) => {
        const unlocked = phoLevelUnlocked(level.id, stars)
        const best = stars[level.id - 1] ?? 0
        const score = scores[level.id - 1] ?? 0
        return (
          <li key={level.id}>
            <button type="button" className="pho-level-card" data-pho-option disabled={!unlocked}
              aria-current={level.id === lastUnlocked ? 'step' : undefined}
              ref={level.id === lastUnlocked ? preferred : undefined} onClick={() => onStart(level)}>
              <strong>{copy.namedLevel(level.id, copy.levelNames[level.id - 1])}</strong>
              <span className="pho-level-state">{unlocked ? (best ? <PhoStars count={best} label={copy.stars(best)} /> : copy.available) : copy.locked}</span>
              <span>{copy.modes[level.mode]} · {level.mode === 'rush' ? copy.rushGoals(...level.thresholds) : copy.serveGoal(level.target)}
                {level.durationMs !== null && ' · ' + copy.limitTime(level.durationMs / 1000)}</span>
              <small>{best ? copy.bonusClaimed(level.bonus) : copy.firstBonus(level.bonus)}</small>
              {level.impatienceLimit && <span>{copy.impatienceGoal(level.impatienceLimit)}</span>}
              {score > 0 && <small className="pho-best-score">{copy.bestServed(score)}</small>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
