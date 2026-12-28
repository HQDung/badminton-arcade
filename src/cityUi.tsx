import { PhoLevelPicker } from './PhoLevelPicker'
import type { PhoLevel } from './phoLevels'
import { isPhoConfirmKey } from './phoInput'
import { useEffect, useRef, useState } from 'react'
import { tellPlayed } from './plays'
import { CheckIcon, CloseIcon, CoinIcon, DotIcon, KiteIcon, NoodleBowlIcon, PlayIcon, StampIcon } from './icons'
import { ActionIcon, stopAction, type ActionKind } from './actionIcons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  groceryItems, itemName, npcLine, phoMenu,
  questRewardXu, questSteps, randomWish, stampIds, stampsComplete,
  type NpcId, type Owned, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type StampBook, type StampId, type Wallet,
} from './cityGame'
import { shopStops, activityStops, npcStops } from './cityStops'

type CityUiProps = {
  stop: CityStop | null
  wallet: Wallet
  owned: Owned
  quest: QuestState
  onBuy: (item: ShopItem) => void
  onPho: (choice: PhoChoice, price: number) => void
  onPhoShift?: (level: PhoLevel | null) => void
  phoStars?: readonly number[]
  phoScores?: readonly number[]
  initialPhoLevels?: boolean
  onAdvance: (step: QuestStepId) => void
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
  /** The one top toast (App owns it so stamps, quests and stops share it). */
  onToast?: (text: string) => void
  onStamp?: (id: StampId) => void
  /** A bowl of pho was eaten (stamp 'eat'). */
  onEat?: () => void
  onStamps?: () => void
  stamps?: StampBook
  desktop?: boolean
}

const goodsArt: Record<string, ActionKind> = { 'nuoc-cam': 'juice', 'banh-mi': 'bread', grip: 'grip', 'keo-ba': 'candy' }

export function CityUi({
  stop, wallet, owned, quest, onBuy, onPho, onPhoShift, phoStars = [], phoScores = [], initialPhoLevels = false, onAdvance, onWish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale], onToast, onStamp, onEat, onStamps, stamps, desktop = false,
}: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [greet, setGreet] = useState(0)
  const [choosingPhoLevel, setChoosingPhoLevel] = useState(initialPhoLevels)
  const phoStartButton = useRef<HTMLButtonElement>(null)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const [talkTo, setTalkTo] = useState<NpcId | null>(null)
  const [talkTurn, setTalkTurn] = useState(0)
  const toastSeq = useRef(0)
  function notify(message: string) {
    if (onToast) onToast(message)
    else { toastSeq.current += 1; setLocalToast({ text: message, id: toastSeq.current }) }
  }
  const [localToast, setLocalToast] = useState<{ text: string; id: number } | null>(null)
  const [kite, setKite] = useState(false)
  const [wishText, setWishText] = useState<string | null>(null)
  const dialogueRef = useRef<HTMLDivElement>(null)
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
    setTalkTo(null)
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

  // The dialogue card stays out of the modal stack; it takes focus when it
  // appears and Esc closes it like any sheet.
  useEffect(() => {
    if (!chrome) return
    if (talkTo) dialogueRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [talkTo, chrome])
  useEffect(() => {
    if (!chrome) return
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      const phoDialogue = talkTo === 'co-ba' && !document.querySelector('dialog[open]')
      if ((stop === 'pho' && overlay === 'shop') || phoDialogue) {
        if (event.key === 'Enter') event.preventDefault()
        if (isPhoConfirmKey(event.code) && !event.isComposing
          && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
          event.preventDefault()
          if (!event.repeat) {
            const focused = event.target instanceof HTMLElement ? event.target.closest('button') : null
            if (focused) focused.click()
            else if (phoDialogue) setTalkTurn(turn => turn + 1)
            else phoStartButton.current?.click()
          }
          return
        }
      }
      if (event.key !== 'Escape') return
      if (document.querySelector('dialog[open]')) return
      if (talkTo) { event.preventDefault(); setTalkTo(null) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [chrome, stop, overlay, talkTo])

  const npcStopMap: Partial<Record<CityStop, NpcId>> = {
    'ba-sau': 'ba-sau', 'ong-tu': 'ong-tu', bin: 'bin', 'chi-che': 'chi-che', 'co-lan': 'co-lan', 'chu-bay': 'chu-bay',
    'cu-an': 'cu-an', 'cu-tap': 'cu-tap', 'cu-che': 'cu-che',
  }
  function wish() {
    if (wallet.xu < 1) { setWishText(text.city.wishCost); return }
    onWish(); setWishText(randomWish(Date.now(), text))
  }

  const stampBook = stamps
  const boardSheet = (
    <Sheet open={overlay === 'board'} onClose={() => onOverlay(null)} title={text.city.board} closeLabel={text.city.close}
      badge={<span className="city-xu"><CoinIcon />{wallet.xu}</span>}>
      <h3 className="city-sheet-heading">{text.city.questIdle}</h3>
      <ol className="city-quest-list">
        {questSteps.map((step, index) => (
          <li key={step.id} data-state={index < quest.step ? 'done' : index === quest.step ? 'active' : 'todo'}>
            <span className="city-quest-mark" aria-hidden="true">
              {index < quest.step ? <CheckIcon /> : index === quest.step ? <PlayIcon /> : <DotIcon />}
            </span>
            <span>{text.city.quests[step.id]}</span>
          </li>
        ))}
      </ol>
      {quest.done && <p className="city-quest-done">{text.city.questDone} · +{questRewardXu} Xu</p>}
      <div className="city-board-actions">
        <button className="city-wish mode-secondary" type="button" onClick={wish}>{text.city.wish}</button>
        {stampBook && onStamps && (
          <button className="city-stamps-link mode-secondary" type="button" onClick={onStamps} data-complete={stampsComplete(stampBook) || undefined}>
            <StampIcon />
            <span>{text.city.stamps.entry}</span>
            <b>{text.city.stamps.count(stampBook.collected.length, stampIds.length)}</b>
          </button>
        )}
      </div>
      {wishText && <p className="city-npc-line" aria-live="polite">{wishText}</p>}
    </Sheet>
  )
  // The cemetery and the safari's desk have their own layers.
  if (!visible || stop === 'nghia-trang' || stop === 'safari') return null
  if (!stop) return boardSheet
  const info = text.city.stops[stop]
  const npcId = npcStopMap[stop]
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
  const npc = talkTo ? text.city.npc[talkTo] : undefined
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
      onAdvance('kite'); setKite(true); onStamp?.('kite'); tellPlayed(); notify(text.city.toast.kite)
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

  return (
    <>
      {chrome && !onToast && localToast && <div className="city-toast" role="status" key={localToast.id}>{localToast.text}</div>}
      <div id="city-place-banner" className="city-place-banner" data-visible={chrome && banner && overlay === null} aria-hidden={!chrome || !banner || overlay !== null}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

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

      {pillOpen && npcId && !talkTo && (
        <button id="city-action-pill" className="action-pill gta-prompt" data-zone={zone} type="button" title={text.city.talk}
          onClick={() => { setTalkTo(npcId); setTalkTurn((turn) => turn + 1) }}>
          <span className="gta-prompt-main">
            <span className="city-action-verb">{text.city.talk}</span>
            <span className="city-action-place">{info.label}</span>
          </span>
          <span className="gta-keycap" aria-hidden="true"><ActionIcon kind={stopAction[stop] ?? 'talk'} />{desktop && <kbd>{text.gta.interactKey}</kbd>}</span>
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
              {text.city.npc['anh-ti'].name}: {text.city.greeting.anhTi[greet % text.city.greeting.anhTi.length]}
            </p>
            <button className="city-talk" type="button" onClick={() => { onOverlay(null); setTalkTo('anh-ti'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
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
              <button className="primary city-eat" type="button" onClick={() => { setPhoAte(true); onEat?.() }}>{text.city.eat}</button>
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

        {stop === 'pho' && (
          <button className="city-talk" type="button" onClick={() => { onOverlay(null); setTalkTo('co-ba'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
        )}

        </>}
      </Sheet>

      {chrome && npc && talkTo && (
        <div id="city-dialogue-card" ref={dialogueRef} className="city-dialogue" role="dialog" aria-modal="false" aria-label={text.city.dialogue(npc.name)}>
          <strong>{npc.name}</strong>
          <p>{npcLine(talkTo, talkTurn, text)}</p>
          <div className="city-dialogue-actions">
            {talkTo === 'ba-sau' && !quest.done && questSteps[quest.step]?.id === 'deliver' && (
              <button className="primary" type="button" onClick={() => {
                onAdvance('deliver')
                notify(text.city.toast.thanks)
                setTalkTo(null)
              }}>{text.city.giveBread}</button>
            )}
            <button className="primary" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>{text.city.next}{talkTo === 'co-ba' && <> <kbd>{text.phoShift.keys.confirm}</kbd></>}</button>
            {npc?.action && (
              <button className="city-talk" type="button" onClick={() => {
                notify(npc.after ?? '')
                setTalkTurn((turn) => turn + 1)
              }}>{npc.action}</button>
            )}
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setTalkTo(null)}><CloseIcon /></button>
          </div>
        </div>
      )}
      {boardSheet}
    </>
  )
}
