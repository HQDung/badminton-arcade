import type { ReactNode, RefObject } from 'react'
import { Sheet } from './Sheet'
import type { Copy } from './i18n'

// One frame for the three kinds of online room (court 1v1, Skyline Duel /
// Shared City, Club room). The room logic stays with each owner; the header
// (title + code badge), the centred Sheet frame and the room widgets (typed
// code field, big code box, live status) are shared, so every "Phòng" looks
// and closes the same way. The court and Arcade rooms live inside MenuSheet,
// which uses `roomHeading` for the same header on its Sheet.
export type RoomKind = 'court' | 'duel' | 'city' | 'club'

export function roomKindLabel(kind: RoomKind, text: Copy) {
  return kind === 'club' ? text.club.room : kind === 'court' ? text.pvp.title : kind === 'city' ? text.arcade.sharedCity : text.arcade.duel
}

/** Title, close label and live-code badge shared by every room Sheet. */
export function roomHeading(kind: RoomKind, text: Copy, code?: string, count?: string) {
  return {
    title: roomKindLabel(kind, text),
    closeLabel: kind === 'club' ? text.club.close : text.arcade.close,
    badge: code ? <RoomBadge kind={kind} code={code} count={count} /> : undefined,
  }
}

export type RoomSheetProps = {
  kind: RoomKind
  /** The live room code, shown as the header badge once there is a room. */
  code?: string
  onClose: () => void
  onCancel?: () => void
  initialFocus?: RefObject<HTMLElement | null>
  /** False keeps a backdrop click from throwing away a typed form. */
  dismissible?: boolean
  /** Count beside the code badge (e.g. "3/8" for a club room). */
  count?: string
  className?: string
  text: Copy
  children: ReactNode
}

export function RoomSheet({ kind, code, count, className = '', text, children, ...sheet }: RoomSheetProps) {
  const heading = roomHeading(kind, text, code, count)
  return (
    <Sheet
      {...sheet}
      placement="center"
      className={`room-sheet${className ? ` ${className}` : ''}`}
      title={heading.title}
      closeLabel={heading.closeLabel}
      badge={heading.badge}
    >
      {children}
    </Sheet>
  )
}

export function RoomBadge({ kind, code, count }: { kind: RoomKind; code: string; count?: string }) {
  return (
    <span className="room-badge" data-kind={kind}>
      <span className="room-badge-dot" aria-hidden="true" />
      <b>{code}</b>
      {count && <span>{count}</span>}
    </span>
  )
}

/** 4-character code entry used by the court and Arcade room forms. */
export function RoomCodeField({ value, onChange, label, placeholder, codeAria, id, className = '' }: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
  codeAria?: string
  id?: string
  className?: string
}) {
  return (
    <label className={`room-field${className ? ` ${className}` : ''}`}>
      <span>{label}</span>
      <input
        id={id}
        className="room-code-input"
        type="text"
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        maxLength={4}
        aria-label={codeAria}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

/** The live room code with its copy/invite button (court 1v1 box, Arcade rooms). */
export function RoomCodeBox({ code, label, codeAria, copyLabel, onCopy, disabled }: {
  code: string
  label?: string
  codeAria?: string
  copyLabel?: string
  onCopy?: () => void
  disabled?: boolean
}) {
  return (
    <div className="room-code-box">
      {label && <p className="room-code-label">{label}</p>}
      <div className="room-code-value" aria-label={codeAria}>{code}</div>
      {onCopy && copyLabel && (
        <button className="mode-secondary room-copy" type="button" onClick={onCopy} disabled={disabled}>{copyLabel}</button>
      )}
    </div>
  )
}
