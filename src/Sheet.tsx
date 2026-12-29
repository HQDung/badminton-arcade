import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { BackIcon, CloseIcon } from './icons'

// One modal frame for every sheet in the game: a native <dialog> so the top
// layer, the inert background, the focus trap, Esc and focus return to the
// opener all come from the browser. It has no box: it fills the screen, the
// scene behind goes soft, and the content lies on it (hud.css, section 7).
export type SheetProps = {
  open?: boolean
  /** Called for a backdrop click and the close (✕) button. */
  onClose: () => void
  /** Called for Esc; defaults to `onBack ?? onClose`. */
  onCancel?: () => void
  /** A child layer replaces ✕ with Back; Esc then also goes back unless `onCancel` is set. */
  onBack?: () => void
  title: ReactNode
  badge?: ReactNode
  closeLabel: string
  backLabel?: string
  /** Force the centred card even on a phone; otherwise CSS picks the shape. */
  placement?: 'bottom' | 'center'
  className?: string
  /** Disable ✕ and stop the backdrop/Esc from dismissing a committed round. */
  closeDisabled?: boolean
  /** False hides the ✕ button (a result that only offers its own actions). */
  closable?: boolean
  /** False ignores backdrop clicks while there is an unsaved change to protect. */
  dismissible?: boolean
  /** Element focused right after the dialog opens (e.g. a room's name field). */
  initialFocus?: RefObject<HTMLElement | null>
  /** Stays put under the scrolling part: the tabs, or the one main button. */
  footer?: ReactNode
  children: ReactNode
}

export function Sheet({
  open = true, onClose, onCancel, onBack, title, badge, closeLabel, backLabel,
  placement = 'bottom', className = '', closeDisabled = false, closable = true, dismissible = true, initialFocus, footer, children,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closing = useRef<number>(0)
  const titleId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const backRef = useRef(onBack)
  backRef.current = onBack
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel
  const dismissRef = useRef(dismissible)
  dismissRef.current = dismissible
  const focusRef = useRef(initialFocus)
  focusRef.current = initialFocus

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (open && !element.open) {
      const active = document.activeElement
      opener.current = active instanceof HTMLElement && !element.contains(active) ? active : null
      try {
        element.showModal()
      } catch {
        element.setAttribute('open', '')
      }
      focusRef.current?.current?.focus({ preventScroll: true })
    } else if (!open && element.open) element.close()
  }, [open])

  // Esc (the dialog's native `cancel` event): a direct listener on the
  // dialog, so it also works for sheets that do not pass `onCancel`, and so
  // Back in a child layer wins over closing.
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const onCancel = (event: Event) => {
      event.preventDefault()
      if (!dismissRef.current) return
      ;(cancelRef.current ?? backRef.current ?? closeRef.current)()
    }
    element.addEventListener('cancel', onCancel)
    return () => element.removeEventListener('cancel', onCancel)
  }, [])

  useEffect(() => {
    const element = ref.current
    return () => {
      cancelAnimationFrame(closing.current)
      window.clearTimeout(closing.current)
      if (element?.open) element.close()
      const target = opener.current
      opener.current = null
      if (!target || !target.isConnected) return
      // Return focus to the control that opened the sheet, unless another
      // sheet has already taken over the screen or focus has moved on by
      // itself. Closing a native dialog resets focus to <body> a moment
      // later, so keep settling it for a short while (wall-clock, not frame
      // count: slow frames must not stretch or shorten the window).
      let until = 0
      const restore = () => {
        if (!target.isConnected || document.querySelector('dialog[open]')) { until = 0; return }
        const active = document.activeElement
        if (active && active !== document.body && active !== target) { until = 0; return }
        if (active !== target) target.focus({ preventScroll: true })
      }
      restore()
      until = performance.now() + 700
      const tick = () => {
        restore()
        if (until && performance.now() < until) closing.current = window.requestAnimationFrame(tick)
      }
      closing.current = window.requestAnimationFrame(tick)
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={`sheet${className ? ` ${className}` : ''}`}
      data-placement={placement}
      role={open ? 'dialog' : undefined}
      aria-modal={open || undefined}
      aria-labelledby={typeof title === 'string' ? undefined : titleId}
      aria-label={typeof title === 'string' ? title : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget && dismissRef.current) closeRef.current()
      }}
    >
      <div className="sheet-frame">
        <span className="sheet-grip" aria-hidden="true" />
        <header className="sheet-top">
          {onBack ? (
            <button type="button" className="sheet-back" aria-label={backLabel ?? closeLabel} onClick={onBack}>
              <BackIcon />
            </button>
          ) : null}
          {typeof title === 'string' ? <h2 className="sheet-name">{title}</h2> : <h2 id={titleId} className="sheet-name">{title}</h2>}
          {badge != null && <div className="sheet-badge">{badge}</div>}
          {!onBack && closable ? (
            <button type="button" className="sheet-x" aria-label={closeLabel} disabled={closeDisabled} onClick={() => closeRef.current()}>
              <CloseIcon />
            </button>
          ) : null}
        </header>
        <div className="sheet-scroll">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </dialog>
  )
}
