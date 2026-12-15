import { useEffect, useRef, type ReactNode } from 'react'
import { BackIcon, CloseIcon } from './icons'

// One modal frame for every sheet in the game: a native <dialog> so the top
// layer, the inert background, the focus trap, Esc and focus return to the
// opener all come from the browser. A bottom sheet on phones, a centred card
// on wide or landscape screens (see the dialog.sheet rules in style.css).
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
  children: ReactNode
}

export function Sheet({
  open = true, onClose, onCancel, onBack, title, badge, closeLabel, backLabel,
  placement = 'bottom', className = '', children,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const backRef = useRef(onBack)
  backRef.current = onBack
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel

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
    } else if (!open && element.open) element.close()
  }, [open])

  useEffect(() => {
    const element = ref.current
    return () => {
      if (element?.open) element.close()
      const target = opener.current
      opener.current = null
      if (!target || !target.isConnected) return
      // Return focus to the button that opened the sheet, unless another sheet
      // has already taken over the screen.
      requestAnimationFrame(() => {
        if (target.isConnected && !document.querySelector('dialog[open]')) target.focus({ preventScroll: true })
      })
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={`sheet${className ? ` ${className}` : ''}`}
      data-placement={placement}
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : undefined}
      onCancel={(event) => {
        event.preventDefault()
        ;(cancelRef.current ?? backRef.current ?? closeRef.current)()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeRef.current()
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
          <h2 className="sheet-name">{title}</h2>
          {badge != null && <div className="sheet-badge">{badge}</div>}
          {!onBack ? (
            <button type="button" className="sheet-x" aria-label={closeLabel} onClick={() => closeRef.current()}>
              <CloseIcon />
            </button>
          ) : null}
        </header>
        <div className="sheet-scroll">{children}</div>
      </div>
    </dialog>
  )
}
