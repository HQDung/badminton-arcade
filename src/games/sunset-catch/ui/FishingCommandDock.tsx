import type { PointerEventHandler, RefObject } from 'react'
import type { FishingRun } from '../gameplay/fishing.hot'
import { eligibleSlotPower, powers, type Power } from '../gameplay/fishingPowers.hot'
import type { AdventureHudSnapshot } from '../gameplay/fishingPrompt'
import { landscapePanelCopy, type Locale } from '../i18n/fishingI18n'
import { endlessCopy } from '../i18n/fishingI18n'
import { sunsetPower } from '../i18n/sunsetLocale'
import type { EndlessRestChoice, EndlessSession } from '../modes/endless/endless'
import { GearIcon } from './RodSheet'
import type { HudState } from './fishingHudState'

type CommandRefs = {
  cmdBoxRef: RefObject<HTMLDivElement | null>
  cmdSubRef: RefObject<HTMLDivElement | null>
  cmdHotRef: RefObject<HTMLSpanElement | null>
  cmdSubTextRef: RefObject<HTMLSpanElement | null>
  cmdMainRef: RefObject<HTMLDivElement | null>
  cmdIconRef: RefObject<HTMLSpanElement | null>
  cmdActionRef: RefObject<HTMLElement | null>
  cmdFillRef: RefObject<HTMLDivElement | null>
  cmdSlipRef: RefObject<HTMLDivElement | null>
  cmdNotchRef: RefObject<HTMLSpanElement | null>
}

export function EndlessRestDock({
  endlessState,
  te,
  recoverOpen,
  refillOpen,
  refillPower,
  onChoice,
}: {
  endlessState: EndlessSession
  te: ReturnType<typeof endlessCopy>
  recoverOpen: boolean
  refillOpen: boolean
  refillPower: Power | null
  onChoice: (choice: EndlessRestChoice) => void
}) {
  return (
    <div className="endless-rest-dock" role="region" aria-label={te.phaseNames.rest}>
      <div className="endless-rest-timer">
        <span>{te.restCountdown((endlessState.restLeftMs / 1000).toFixed(1))}</span>
        <progress value={endlessState.restLeftMs} max={endlessState.restDurationMs} aria-label={te.phaseNames.rest} />
      </div>
      <div className="endless-rest-actions">
        <button
          type="button"
          className="primary endless-rest-btn"
          disabled={!recoverOpen || endlessState.restChoiceMade}
          onClick={() => onChoice('recover')}
        >
          ♥ {te.recoverChoice} {!recoverOpen && <small>({te.fullChoice})</small>}
        </button>
        <button
          type="button"
          className="view-button endless-rest-btn"
          disabled={!refillOpen || endlessState.restChoiceMade}
          onClick={() => onChoice('refill')}
        >
          {refillPower ? powers[refillPower].icon : '◇'} {te.refillChoice} {!refillOpen && <small>({te.fullChoice})</small>}
        </button>
      </div>
    </div>
  )
}

function CommandBar({
  adv,
  refs,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
}: {
  adv: AdventureHudSnapshot
  refs: CommandRefs
  onPointerDown: PointerEventHandler<HTMLElement>
  onPointerUp: PointerEventHandler<HTMLElement>
  onPointerCancel: PointerEventHandler<HTMLElement>
  onLostPointerCapture: PointerEventHandler<HTMLElement>
}) {
  return (
    <div ref={refs.cmdBoxRef} className="catch-command" data-tone={adv.tone} data-valid={adv.inValidZone} role="status" aria-live="polite">
      <div ref={refs.cmdSubRef} className="catch-command-sub" data-subtone={adv.secondaryTone}>
        <span ref={refs.cmdHotRef} className="catch-hot-icon" aria-hidden="true" hidden={!adv.hot}>{adv.hot ? '🌡️' : ''}</span>
        <span ref={refs.cmdSubTextRef}>{adv.subText}</span>
      </div>
      <div ref={refs.cmdMainRef} className="catch-command-main" data-tone={adv.tone}
        data-rehook={adv.rehook !== 0} data-can-act={adv.canAct}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}>
        <span ref={refs.cmdIconRef} className="catch-cmd-icon" aria-hidden="true">{adv.icon}</span>
        <strong ref={refs.cmdActionRef}>{adv.action}</strong>
        <div className="catch-command-bar" aria-hidden="true">
          <div ref={refs.cmdFillRef} className="catch-command-fill" style={{ width: adv.meterPercent + '%' }} />
          <div ref={refs.cmdSlipRef} className="catch-command-slip" hidden={adv.slippedPercent <= 0}
            style={{ left: adv.meterPercent + '%', width: adv.slippedPercent + '%' }} />
          <span ref={refs.cmdNotchRef} className="catch-command-notch" hidden={adv.meterMarkerPercent <= 0}
            style={{ left: adv.meterMarkerPercent + '%' }} />
        </div>
      </div>
    </div>
  )
}

export function PortraitCommandDock({
  view,
  run,
  activeLocale,
  uiLang,
  isEndless,
  endlessState,
  atlas,
  adv,
  refs,
  onUsePower,
  onCommandPointerDown,
  onPointerRelease,
}: {
  view: HudState
  run: FishingRun
  activeLocale: Locale
  uiLang: Locale
  isEndless: boolean
  endlessState: EndlessSession | null
  atlas: string
  adv: AdventureHudSnapshot
  refs: CommandRefs
  onUsePower: (index: 0 | 1) => void
  onCommandPointerDown: PointerEventHandler<HTMLElement>
  onPointerRelease: PointerEventHandler<HTMLElement>
}) {
  return (
    <div className="catch-dock" data-pending-power={view.pendingPower ?? ''}>
      {view.pendingPower && <span className="catch-pending-badge"
        aria-label={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}
        title={uiLang === 'vi' ? '1 vật phẩm chờ nạp vào ô trống' : '1 power-up queued for next empty slot'}>+1</span>}
      {([0, 1] as const).map(index => {
        const key = index ? view.right : view.left
        const item = key && { ...powers[key], ...sunsetPower(key, activeLocale) }
        const phaseEligible = !key || !run.endless || eligibleSlotPower(run, key)
        const slotDisabled = !item || !phaseEligible || Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0))
        return <button key={index} type="button" className="catch-item-slot" data-slot={index} data-empty={!item || undefined} data-locked-phase={Boolean(item && !phaseEligible) || undefined} disabled={slotDisabled}
          aria-label={item ? (uiLang === 'vi' ? 'Dùng ' + item.name : 'Use ' + item.name + ' · ' + item.hint) : (uiLang === 'vi' ? 'Ô trống ' + (index + 1) : 'Empty slot ' + (index + 1))}
          onClick={() => onUsePower(index)}>
          {item ? <GearIcon cell={item.cell} atlas={atlas} fallback={item.icon} /> : <span aria-hidden="true">◇</span>}
        </button>
      })}
      <CommandBar adv={adv} refs={refs} onPointerDown={onCommandPointerDown} onPointerUp={onPointerRelease} onPointerCancel={onPointerRelease} onLostPointerCapture={onPointerRelease} />
    </div>
  )
}

export function SideItemsGroup({
  view,
  run,
  activeLocale,
  uiLang,
  isEndless,
  endlessState,
  atlas,
  panelCopy,
  onUsePower,
}: {
  view: HudState
  run: FishingRun
  activeLocale: Locale
  uiLang: Locale
  isEndless: boolean
  endlessState: EndlessSession | null
  atlas: string
  panelCopy: ReturnType<typeof landscapePanelCopy>
  onUsePower: (index: 0 | 1) => void
}) {
  return (
    <div className="catch-items-group" data-pending-power={view.pendingPower ?? ''}>
      {view.pendingPower && <span className="catch-pending-badge"
        aria-label={panelCopy.pendingHint}
        title={panelCopy.pendingHint}>+1</span>}
      <div className="catch-items-grid">
        {([0, 1] as const).map(index => {
          const key = index ? view.right : view.left
          const item = key && { ...powers[key], ...sunsetPower(key, activeLocale) }
          const phaseEligible = !key || !run.endless || eligibleSlotPower(run, key)
          const slotDisabled = !item || !phaseEligible || Boolean(isEndless && endlessState && (endlessState.transitionMs > 0 || endlessState.resumeDelayMs > 0))
          const statusText = !item ? panelCopy.slotItem : !phaseEligible ? panelCopy.slotLocked : panelCopy.slotReady
          return <button key={index} type="button" className="catch-item-slot catch-item-slot-wide" data-slot={index} data-empty={!item || undefined} data-locked-phase={Boolean(item && !phaseEligible) || undefined} disabled={slotDisabled}
            aria-label={item ? (uiLang === 'vi' ? 'Dùng ' + item.name : 'Use ' + item.name + ' · ' + item.hint) : (uiLang === 'vi' ? 'Ô trống ' + (index + 1) : 'Empty slot ' + (index + 1))}
            onClick={() => onUsePower(index)}>
            <span className="catch-item-key" aria-hidden="true">[{index + 1}]</span>
            {item ? <GearIcon cell={item.cell} atlas={atlas} fallback={item.icon} /> : (
              <svg className="catch-empty-bag" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8h12l1.2 12H4.8L6 8z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            )}
            <span className="catch-item-copy">
              <strong>{item ? item.name : panelCopy.emptySlot}</strong>
              {item && <small>{statusText}</small>}
            </span>
          </button>
        })}
      </div>
      <div className="catch-key-strip" aria-hidden="true">
        <span><kbd>Space</kbd> {panelCopy.shortcutCast}</span>
        <span><kbd>1</kbd> <kbd>2</kbd> {panelCopy.shortcutUse}</span>
      </div>
    </div>
  )
}

export function SideCommandFooter({
  adv,
  refs,
  onCommandPointerDown,
  onPointerRelease,
}: {
  adv: AdventureHudSnapshot
  refs: CommandRefs
  onCommandPointerDown: PointerEventHandler<HTMLElement>
  onPointerRelease: PointerEventHandler<HTMLElement>
}) {
  return (
    <div className="catch-side-footer">
      <CommandBar adv={adv} refs={refs} onPointerDown={onCommandPointerDown} onPointerUp={onPointerRelease} onPointerCancel={onPointerRelease} onLostPointerCapture={onPointerRelease} />
    </div>
  )
}
