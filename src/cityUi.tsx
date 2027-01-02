import { createPortal } from 'react-dom'
import { PhoLevelPicker } from './PhoLevelPicker'
import type { PhoLevel } from './phoLevels'
import { isPhoConfirmKey } from './phoInput'
import { useEffect, useRef, useState } from 'react'
import { tellPlayed } from './plays'
import { CloseIcon, CoinIcon, KiteIcon, NoodleBowlIcon } from './icons'
import { ActionIcon, stopAction, type ActionKind } from './actionIcons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  groceryItems, itemName, phoMenu, randomWish,
  type Owned, type PhoChoice, type ShopItem, type Wallet,
} from './cityGame'
import { shopStops, activityStops, npcStops } from './cityStops'

type CityUiProps = {
  stop: CityStop | null
  wallet: Wallet
  owned: Owned
  onBuy: (item: ShopItem) => void
  onPho: (choice: PhoChoice, price: number) => void
  onPhoShift?: (level: PhoLevel | null) => void
  phoStars?: readonly number[]
  phoScores?: readonly number[]
  initialPhoLevels?: boolean
  onWish: () => void
  /** Hide the stop pill while the App shows a travel pill instead. */
  suppressPill?: boolean
  /** Which city sheet App lets through the one-overlay rule; null means none. */
  overlay?: 'shop' | 'board' | null
  onOverlay?: (overlay: 'shop' | 'board' | null) => void
  /** Walking chrome (banner, toast, pill, minigame HUD) may show; hidden during a race or under a sheet. */
  chrome?: boolean
  /** The walking world is showing (no race); a race hides the city UI entirely. */
  visible?: boolean
  text?: Copy
  /** The one top toast (App owns it so stops and shops share it). */
  onToast?: (text: string) => void
  /** Where the names of places are said, in the column at the top (`.hud-words`). */
  words?: HTMLElement | null
  desktop?: boolean
}

const goodsArt: Record<string, ActionKind> = { 'nuoc-cam': 'juice', 'banh-mi': 'bread', grip: 'grip', 'keo-ba': 'candy' }

export function CityUi({
  stop, wallet, owned, onBuy, onPho, onPhoShift, phoStars = [], phoScores = [], initialPhoLevels = false, onWish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale], onToast, desktop = false, words,
}: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [greet, setGreet] = useState(0)
  const [choosingPhoLevel, setChoosingPhoLevel] = useState(initialPhoLevels)
  const phoStartButton = useRef<HTMLButtonElement>(null)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const toastSeq = useRef(0)
  function notify(message: string) {
    if (onToast) onToast(message)
    else { toastSeq.current += 1; setLocalToast({ text: message, id: toastSeq.current }) }
  }
  const [localToast, setLocalToast] = useState<{ text: string; id: number } | null>(null)
  const [kite, setKite] = useState(false)
  const [wishText, setWishText] = useState<string | null>(null)
  const kiteTimerRef = useRef<number | null>(null)
  const busTimerRef = useRef<number | null>(null)

  useEffect(() => {
    // No entry banner for the cemetery: the air itself is the greeting.
    if (!chrome || !stop || npcStops.has(stop) || stop === 'nghia-trang' || stop === 'safari') { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 1600)
    return () => window.clearTimeout(id)
  }, [stop, chrome])

  useEffect(() => {
    if (initialPhoLevels && stop === 'pho') return
    onOverlay(null)
    setChoosingPhoLevel(false)
    setPhoChosen(null); setPhoAte(false)
  }, [stop])

  useEffect(() => {
    if (initialPhoLevels && stop === 'pho') setChoosingPhoLevel(true)
  }, [initialPhoLevels, stop])

  useEffect(() => {
    if (!localToast) return
    const id = window.setTimeout(() => setLocalToast(null), 1800)
    return () => window.clearTimeout(id)
  }, [localToast])

  useEffect(() => {
    if (visible) return
    if (busTimerRef.current !== null) {
      window.clearTimeout(busTimerRef.current)
      busTimerRef.current = null
    }
    if (kiteTimerRef.current !== null) {
      window.clearTimeout(kiteTimerRef.current)
      kiteTimerRef.current = null
      setKite(false)
    }
  }, [visible])

  useEffect(() => () => {
    if (busTimerRef.current !== null) window.clearTimeout(busTimerRef.current)
    if (kiteTimerRef.current !== null) window.clearTimeout(kiteTimerRef.current)
  }, [])

  useEffect(() => {
    if (!chrome) return
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (stop === 'pho' && overlay === 'shop') {
        if (event.key === 'Enter') event.preventDefault()
        if (isPhoConfirmKey(event.code) && !event.isComposing
          && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
          event.preventDefault()
          if (!event.repeat) {
            const focused = event.target instanceof HTMLElement ? event.target.closest('button') : null
            if (focused) focused.click()
            else phoStartButton.current?.click()
          }
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [chrome, stop, overlay])

  function wish() {
    if (wallet.xu < 1) { setWishText(text.city.wishCost); return }
    onWish(); setWishText(randomWish(Date.now(), text))
  }

  const boardSheet = (
    <Sheet open={overlay === 'board'} onClose={() => onOverlay(null)} title={text.city.board} closeLabel={text.city.close}
      badge={<span className="city-xu"><CoinIcon />{wallet.xu}</span>}>
      <button className="city-wish mode-secondary" type="button" onClick={wish}>{text.city.wish}</button>
      {wishText && <p className="city-npc-line" aria-live="polite">{wishText}</p>}
    </Sheet>
  )
  // The cemetery and the safari's desk have their own layers.
  if (!visible || stop === 'nghia-trang' || stop === 'safari') return null
  if (!stop) return boardSheet
  const info = text.city.stops[stop]
  const zone = cityZones[stop]
  const isShop = shopStops.includes(stop)
  const isActivity = activityStops.includes(stop)
  const openSheet = overlay === 'shop'
  const boardOpen = overlay === 'board'
  const close = () => { setChoosingPhoLevel(false); onOverlay(null) }
  const pickPhoLevel = stop === 'pho' && choosingPhoLevel && !!onPhoShift
  function backToPhoMenu() {
    setChoosingPhoLevel(false)
    requestAnimationFrame(() => phoStartButton.current?.focus({ preventScroll: true }))
  }
  const pho = phoChosen ? text.city.pho[phoChosen] : undefined

  const productList = (items: readonly ShopItem[]) => (
    <div className="city-product-list">
      {items.map((item) => {
        const afford = wallet.xu >= item.price
        return (
          <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
            onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
            <ActionIcon kind={goodsArt[item.id] ?? 'basket'} /><span className="city-product-name">{itemName(item, text)}</span>
            <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
            <span className="city-product-price" data-short={!afford}><CoinIcon />{item.price}</span>
          </button>
        )
      })}
    </div>
  )

  function openStop() {
    if (stop === 'garden') {
      notify(text.city.toast.garden)
    } else if (stop === 'park') {
      setKite(true); tellPlayed(); notify(text.city.toast.kite)
      if (kiteTimerRef.current !== null) window.clearTimeout(kiteTimerRef.current)
      kiteTimerRef.current = window.setTimeout(() => { kiteTimerRef.current = null; setKite(false) }, 3200)
    } else if (stop === 'square') {
      onOverlay('board')
    } else if (stop === 'bus') {
      notify(text.city.toast.busWait)
      if (busTimerRef.current !== null) window.clearTimeout(busTimerRef.current)
      busTimerRef.current = window.setTimeout(() => { busTimerRef.current = null; notify(text.city.toast.busArrived) }, 3000)
    } else {
      onOverlay('shop')
    }
  }

  const pillOpen = chrome && !suppressPill && !openSheet && !boardOpen
  const placeName = (
    <div id="city-place-banner" className="city-place-banner" data-visible={chrome && banner && overlay === null} aria-hidden={!chrome || !banner || overlay !== null}>
      <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
      <span>{info.tagline}</span>
    </div>
  )

  return (
    <>
      {chrome && !onToast && localToast && <div className="city-toast" role="status" key={localToast.id}>{localToast.text}</div>}
      {words ? createPortal(placeName, words) : placeName}

      {chrome && kite && <div className="city-kite" aria-hidden="true"><KiteIcon /></div>}

      {pillOpen && (isShop || isActivity) && (
        <button id="city-action-pill" className="action-pill gta-prompt" data-zone={zone} data-pho-entry={stop === 'pho' || undefined} type="button" title={info.pill} onClick={openStop}
          onKeyDown={(event) => { if (stop === 'pho' && event.key === 'Enter') event.preventDefault() }}>
          <span className="gta-prompt-main">
            <span className="city-action-verb">{info.pill}</span>
            <span className="city-action-place">{info.label}</span>
          </span>
          <span className="gta-keycap" aria-hidden="true"><ActionIcon kind={stopAction[stop] ?? 'talk'} />{desktop && <kbd>{stop === 'pho' ? text.phoShift.keys.context : text.gta.interactKey}</kbd>}</span>
        </button>
      )}

      <Sheet open={isShop && openSheet} onClose={close} onBack={pickPhoLevel ? backToPhoMenu : undefined}
        title={pickPhoLevel ? text.phoShift.chooseLevel : info.label} closeLabel={text.city.close} backLabel={text.phoShift.levelBack}
        initialFocus={stop === 'pho' && onPhoShift ? phoStartButton : undefined}
        badge={<span className="city-xu" aria-label={text.city.xuBalance(wallet.xu)}><CoinIcon />{wallet.xu}</span>}>
        {pickPhoLevel && onPhoShift
          ? <PhoLevelPicker copy={text.phoShift} stars={phoStars} scores={phoScores} onStart={onPhoShift} />
          : <>
        {stop === 'grocery' && (
          <>
            <div className="city-product-list">
              {groceryItems.map((item) => {
                const afford = wallet.xu >= item.price
                return (
                  <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                    onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
                    <ActionIcon kind={goodsArt[item.id] ?? 'basket'} /><span className="city-product-name">{itemName(item, text)}</span>
                    <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
                    <span className="city-product-price" data-short={!afford}><CoinIcon />{item.price}</span>
                  </button>
                )
              })}
            </div>
            <p className="city-npc-line">
              {text.city.shopkeeper}: {text.city.greeting.anhTi[greet % text.city.greeting.anhTi.length]}
            </p>
          </>
        )}

        {stop === 'pho' && (phoChosen === null ? (
          <div className="city-product-list">
            {phoMenu.map((item) => {
              const afford = wallet.xu >= item.price
              return (
                <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                  onClick={() => { if (!afford) return; onPho(item.id, item.price); setPhoChosen(item.id) }}>
                  <ActionIcon kind="noodles" /><span className="city-product-name">{text.city.pho[item.id].name}</span>
                  <span className="city-product-price" data-short={!afford}><CoinIcon />{item.price}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="city-bowl" aria-live="polite">
            <span className="city-bowl-art" aria-hidden="true"><NoodleBowlIcon /></span>
            <strong>{pho?.name}</strong>
            {phoAte ? (
              <p className="city-npc-line">{pho?.gossip}</p>
            ) : (
              <button className="primary city-eat" type="button" onClick={() => setPhoAte(true)}>{text.city.eat}</button>
            )}
          </div>
        ))}

          {stop === 'pho' && onPhoShift && (
            <div className="pho-entry">
              <p>{text.phoShift.intro}</p>
              <button ref={phoStartButton} className="primary" type="button" onClick={() => setChoosingPhoLevel(true)}>
                <span>{text.phoShift.chooseLevel}</span>
                <kbd aria-hidden="true">{text.phoShift.keys.confirm}</kbd>
              </button>
            </div>
          )}

        </>}
      </Sheet>

      {boardSheet}
    </>
  )
}
