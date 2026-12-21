import { useEffect, useRef, useState } from 'react'
import { CheckIcon, CloseIcon, CoinIcon, DotIcon, PlayIcon, StampIcon } from './icons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import type { NightSound } from './audio'
import { cemeteryKeeper, cemeteryKeeperSpot, cemeteryLand, cityStops, cityZones, type CityStop, type Point } from './walkmap'
import {
  cemeteryAtShrine, cemeteryFloatMax, cemeteryFloatNear, floatsAfloat, floatsWait,
  newCemeteryFloats, releaseFloat, type CemeteryFloats,
} from './cemetery'
import {
  abandonPrayer, acceptJob, cemeteryNightGraves, keeperItems, startNight, lightGrave, newNight, nightEmber, nightGraveAt, nightKeep, nightReward,
  nightSmoke, prayGrave, takeNightIncense, tickNight, touchByGhost, useTalisman, wipeGrave, type NightState,
} from './cemeteryNight'
import {
  fishRingProgress, foodItems, groceryItems,
  beatTap, harvestAllowed, itemName, marketItems, npcLine, phoMenu, smashTap, stageBeats, vegetableReward,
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
  onAdvance: (step: QuestStepId) => void
  onWish: () => void
  onFish: (xu: number) => void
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
  onStamp?: (id: StampId, options?: { silent?: boolean }) => void
  /** A bowl of pho was eaten (stamp 'eat'). */
  onEat?: () => void
  onStamps?: () => void
  stamps?: StampBook
  /** Player position on the walk map; the grave portrait keys off it. */
  player?: () => Point
  /** Planted incense graves as a bit mask, for the 3D smoke plumes. */
  onIncense?: (mask: number) => void
  /** A paper lantern is let go from the cemetery bridge head into the channel. */
  onFloat?: () => void
  /** The night's ember (1 → 0), ghost heat, per-grave steps and whether it is on, for the 3D scene. */
  onNight?: (fx: { ember: number; hurt: number; steps: readonly number[]; active: boolean; charm: boolean; phase: string; wrongSeq: number; wrongGrave: number }) => void
  /** Registers the scene's "a ghost lunged at the visitor" listener. */
  onTouch?: (fn: ((grave: number) => void) | undefined) => void
  /** Puts the walker back on the map (the bridge foot after a lost or abandoned night). */
  onPlace?: (spot: Point) => void
  /** A bought item was used up as the night began. */
  onUse?: (itemId: string) => void
  /** Plays one of the night's sound cues. */
  onSound?: (event: NightSound) => void
  /** One-tap walk to the keeper for the cemetery night. */
  onQuickPlay?: () => void
  desktop?: boolean
}

export function CityUi({
  stop, wallet, owned, quest, onBuy, onPho, onAdvance, onWish, onFish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale], onToast, onStamp, onEat, onStamps, stamps, player, onIncense, onFloat, onNight, onTouch, onPlace, onSound, onUse, onQuickPlay, desktop = false,
}: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [greet, setGreet] = useState(0)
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
  const [smash, setSmash] = useState(false)
  const [smashProgress, setSmashProgress] = useState(0)
  const [smashLine, setSmashLine] = useState<string | null>(null)
  const [smashRound, setSmashRound] = useState(0)
  const [lastHarvest, setLastHarvest] = useState(0)
  const [stage, setStage] = useState(false)
  const [stageProgress, setStageProgress] = useState(0)
  const [stageHits, setStageHits] = useState(0)
  const [stageEarned, setStageEarned] = useState(0)
  const [stageBeatsDone, setStageBeatsDone] = useState(0)
  const [stageLine, setStageLine] = useState<string | null>(null)
  const [stageRound, setStageRound] = useState(0)
  const [night, setNight] = useState<NightState | null>(null)
  const nightRef = useRef<NightState | null>(null)
  nightRef.current = night
  // Released graves carry over between nights this session only; a win clears them.
  const keptRef = useRef<number[]>([])
  const [graveAt, setGraveAt] = useState(-1)
  const [atShrine, setAtShrine] = useState(false)
  const [atKeeper, setAtKeeper] = useState(false)
  const [keeperOpen, setKeeperOpen] = useState(false)
  const [inSmoke, setInSmoke] = useState(false)
  const [charmHold, setCharmHold] = useState(0)
  const [bite, setBite] = useState(0)
  const biteRef = useRef(0)
  // Declared with the other hooks, above the early returns below: a hook after them
  // changes the hook count when `stop` goes from null to a stop and crashes React.
  const charmTimer = useRef(0)
  // A prayer is held, not tapped: letting go early (or walking off) angers the soul.
  const prayTimer = useRef(0)
  const [prayHold, setPrayHold] = useState(0)
  const wrongRef = useRef({ seq: 0, grave: -1 })
  // The keeper speaks once per approach: re-armed after the visitor walks away from him.
  const keeperArmed = useRef(true)
  // The night starts by itself at the gate. Once it has started (or just ended
  // inside the plot) it stays off until the visitor walks back out to the bridge,
  // so a win or a loss never restarts on the spot.
  const autoNightOff = useRef(false)
  const ownedRef = useRef(owned)
  ownedRef.current = owned
  const onUseRef = useRef(onUse)
  onUseRef.current = onUse
  biteRef.current = bite
  const onNightRef = useRef(onNight)
  onNightRef.current = onNight
  const onPlaceRef = useRef(onPlace)
  onPlaceRef.current = onPlace
  const onSoundRef = useRef(onSound)
  onSoundRef.current = onSound
  const [floats, setFloats] = useState<CemeteryFloats>(newCemeteryFloats)
  const [floatReady, setFloatReady] = useState(true)
  const [floatNear, setFloatNear] = useState(false)
  const playerRef = useRef(player)
  playerRef.current = player
  const onIncenseRef = useRef(onIncense)
  onIncenseRef.current = onIncense
  const onFloatRef = useRef(onFloat)
  onFloatRef.current = onFloat
  // One lantern per approach to the bridge head: walking away and back lets
  // another go, but standing there does not pump them out.
  const floatArmed = useRef(true)
  const dialogueRef = useRef<HTMLDivElement>(null)
  const smashRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const kiteTimerRef = useRef<number | null>(null)
  const busTimerRef = useRef<number | null>(null)

  useEffect(() => {
    // The cemetery has no entry banner: its distant cloud mantle and the
    // changing air are the greeting. The banner stays for the streets and shops.
    if (!chrome || !stop || npcStops.has(stop) || stop === 'nghia-trang') { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 1600)
    return () => window.clearTimeout(id)
  }, [stop, chrome])

  useEffect(() => {
    // Walking off the island mid-night counts as leaving: the freed graves stay freed.
    const unfinished = nightRef.current
    if (unfinished && unfinished.phase === 'night') keptRef.current = nightKeep(unfinished)
    onOverlay(null)
    setPhoChosen(null); setPhoAte(false)
    setTalkTo(null)
    setNight(stop === 'nghia-trang' ? newNight(keptRef.current) : null)
    setKeeperOpen(false)
    setBite(0)
    setGraveAt(-1)
    setAtShrine(false)
    setAtKeeper(false)
    setFloats(newCemeteryFloats())
    setFloatReady(true)
    setFloatNear(false)
  }, [stop])

  // The night clock and the prompt both read where the visitor stands: the
  // keeper, the bowl, a grave, the bridge head. Nothing here is modal.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang') {
      setGraveAt(-1); setAtShrine(false); setAtKeeper(false); setFloatNear(false)
      return
    }
    let last = Date.now()
    const look = () => {
      const now = Date.now()
      const dt = Math.min(1, (now - last) / 1000)
      last = now
      const at = playerRef.current?.()
      if (!at) return
      const current = nightRef.current
      if (current && current.phase === 'night') {
        const ticked = tickNight(current, dt)
        if (ticked !== current) { nightRef.current = ticked; setNight(ticked) }
      }
      const live = nightRef.current
      // Crossing the gate starts the night by itself: no card, no question.
      // It stays off until the visitor walks back out to the bridge, so a win
      // or a loss inside the plot never restarts on the spot.
      if (at.z > cemeteryLand.z1 + 0.5) autoNightOff.current = false
      else if (live && live.phase === 'idle' && !autoNightOff.current && at.z <= cemeteryLand.z1 - 0.4) {
        autoNightOff.current = true
        const begun = startNight(live, ownedRef.current)
        if (begun.state !== live) {
          commitNight(begun.state)
          for (const id of begun.used) onUseRef.current?.(id)
          setKeeperOpen(false)
        }
      }
      setGraveAt(live ? nightGraveAt(live, at.x, at.z) : -1)
      setAtShrine(cemeteryAtShrine(at.x, at.z))
      setAtKeeper(Math.hypot(at.x - cemeteryKeeper.x, at.z - cemeteryKeeper.z) <= 3.2)
      setInSmoke(live ? nightSmoke(live, at.x, at.z) : false)
      setFloatNear(cemeteryFloatNear(at.x, at.z))
      const afloat = floatsAfloat(floats, now)
      setFloatReady(floatsWait(floats, now) <= 0 && afloat < cemeteryFloatMax)
    }
    look()
    const id = window.setInterval(look, 250)
    return () => window.clearInterval(id)
  }, [stop, chrome, floats])

  // The scene reads the night as bits: 0-5 graves freed, 6 a stick in hand, 7 night on.
  useEffect(() => {
    let mask = 0
    if (night) {
      night.steps.forEach((step, index) => { if (step === 3) mask |= 1 << index })
      if (night.incense) mask |= 1 << 6
      if (night.phase === 'night') mask |= 1 << 7
    }
    onIncenseRef.current?.(mask)
    onNightRef.current?.({
      ember: night ? nightEmber(night) : 1, hurt: night?.hurt ?? 0,
      steps: night ? night.steps : [], active: night?.phase === 'night', charm: (night?.talisman ?? 0) > 0, phase: night?.phase ?? 'idle',
      wrongSeq: wrongRef.current.seq, wrongGrave: wrongRef.current.grave,
    })
  }, [night])

  // A ghost lunging at the visitor: the charm may break the bite, otherwise
  // the night burns faster. Smoke from a freed grave keeps the ghosts off.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang') { onTouch?.(undefined); return }
    onTouch?.(() => {
      const current = nightRef.current
      if (!current || current.phase !== 'night') return
      setBite(Date.now() + 900)
      onSoundRef.current?.('bite')
      window.setTimeout(() => {
        if (biteRef.current === 0) return
        const live = nightRef.current
        const at = playerRef.current?.()
        if (!live || live.phase !== 'night' || Date.now() < biteRef.current - 20) return
        setBite(0)
        const next = touchByGhost(live, at ? nightSmoke(live, at.x, at.z) : false)
        nightRef.current = next
        setNight(next)
      }, 900)
    })
    return () => onTouch?.(undefined)
  }, [chrome, stop])

  // Won, lost or left: say it once in a toast, pay the reward, keep or clear
  // the freed graves, and walk the visitor back to the bridge foot.
  useEffect(() => {
    if (!night || night.phase === 'idle' || night.phase === 'night') return
    keptRef.current = nightKeep(night)
    if (night.phase === 'won') {
      const xu = nightReward(night)
      onAdvance('cemetery'); onFish(xu); onStamp?.('ghost', { silent: true })
      notify(text.city.cemetery.night.won(xu))
      onSoundRef.current?.('dawn')
    } else {
      notify(night.phase === 'lost' ? text.city.cemetery.night.lost : text.city.cemetery.night.left)
      onSoundRef.current?.(night.phase === 'lost' ? 'dusk' : 'charm')
    }
    const delay = night.phase === 'lost' ? 1300 : 600
    const id = window.setTimeout(() => {
      if (night.phase !== 'won') onPlaceRef.current?.(cemeteryKeeperSpot)
      setNight(newNight(keptRef.current))
    }, delay)
    return () => window.clearTimeout(id)
  }, [night?.phase])

  // The bridge head still lets one lantern go per approach.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang') return
    if (floatNear && floatReady && floatArmed.current) {
      floatArmed.current = false
      floatNow()
    }
    if (!floatNear) floatArmed.current = true
  }, [chrome, stop, floatNear, floatReady])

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
    if (!smash) return
    const startedAt = performance.now()
    const id = window.setInterval(() => setSmashProgress(fishRingProgress(performance.now() - startedAt)), 50)
    return () => window.clearInterval(id)
  }, [smash, smashRound])

  useEffect(() => {
    if (!stage) return
    const startedAt = performance.now()
    const id = window.setInterval(() => setStageProgress(fishRingProgress(performance.now() - startedAt)), 50)
    return () => window.clearInterval(id)
  }, [stage, stageRound])

  // The dialogue card and the two mini-games stay out of the modal stack;
  // they take focus when they appear and Esc closes them like any sheet.
  useEffect(() => {
    if (!chrome) return
    if (talkTo && !smash && !stage) dialogueRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [talkTo, chrome, smash, stage])
  useEffect(() => {
    if (chrome && smash && !stage) smashRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [smash, chrome, stage])
  useEffect(() => {
    if (chrome && stage) stageRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [stage, chrome])
  useEffect(() => {
    if (!chrome) return
    function key(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('dialog[open]')) return
      if (stage) { event.preventDefault(); setStage(false) }
      else if (smash) { event.preventDefault(); setSmash(false) }
      else if (talkTo) { event.preventDefault(); setTalkTo(null) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [chrome, stage, smash, talkTo])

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
      badge={<span className="city-xu"><CoinIcon /> {wallet.xu} Xu</span>}>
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
  if (!visible) return null
  if (!stop) return boardSheet
  const info = text.city.stops[stop]
  const npcId = npcStopMap[stop]
  const zone = cityZones[stop]
  const isShop = shopStops.includes(stop)
  const isActivity = activityStops.includes(stop)
  const openSheet = overlay === 'shop'
  const boardOpen = overlay === 'board'
  const close = () => onOverlay(null)
  const npc = talkTo ? text.city.npc[talkTo] : undefined
  const pho = phoChosen ? text.city.pho[phoChosen] : undefined

  const productList = (items: readonly ShopItem[]) => (
    <div className="city-product-list">
      {items.map((item) => {
        const afford = wallet.xu >= item.price
        return (
          <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
            onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
            <span className="city-product-name">{itemName(item, text)}</span>
            <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
            <span className="city-product-price" data-short={!afford}>{afford ? text.city.price(item.price) : text.city.notEnough}</span>
          </button>
        )
      })}
    </div>
  )

  function openStop() {
    if (stop === 'garden') {
      notify(text.city.toast.garden)
    } else if (stop === 'park') {
      onAdvance('kite'); setKite(true); onStamp?.('kite'); notify(text.city.toast.kite)
      if (kiteTimerRef.current !== null) window.clearTimeout(kiteTimerRef.current)
      kiteTimerRef.current = window.setTimeout(() => { kiteTimerRef.current = null; setKite(false) }, 3200)
    } else if (stop === 'square') {
      onOverlay('board')
    } else if (stop === 'bus') {
      notify(text.city.toast.busWait)
      if (busTimerRef.current !== null) window.clearTimeout(busTimerRef.current)
      busTimerRef.current = window.setTimeout(() => { busTimerRef.current = null; notify(text.city.toast.busArrived) }, 3000)
    } else if (stop === 'san-khau') {
      setStageHits(0); setStageEarned(0); setStageBeatsDone(0); setStageLine(null); setStageProgress(0); setStage(true)
    } else if (stop === 'the-thao') {
      setSmashLine(null); setSmashProgress(0); setSmash(true)
    } else if (stop === 'vuon-rau') {
      if (!harvestAllowed(lastHarvest, Date.now())) { notify(text.city.toast.cooldown); return }
      setLastHarvest(Date.now())
      onAdvance('harvest')
      onFish(vegetableReward)
      onStamp?.('flower')
      notify(text.city.toast.harvest(vegetableReward))
    } else {
      onOverlay('shop')
    }
  }

  function commitNight(next: NightState) {
    const before = nightRef.current
    if (next === before) return
    if (before) {
      const cue = !before.incense && next.incense ? 'take'
        : next.steps.some((step, index) => step === 1 && before.steps[index] === 0) ? 'wipe'
          : next.steps.some((step, index) => step === 2 && before.steps[index] === 1) ? 'plant'
            : next.steps.some((step, index) => step === 3 && before.steps[index] === 2) ? 'pray'
              : next.talisman < before.talisman ? 'charm' : undefined
      if (cue) onSoundRef.current?.(cue)
      if (before.phase === 'idle' && next.phase === 'night') onSoundRef.current?.('begin')
    }
    nightRef.current = next
    setNight(next)
  }

  function acceptNow() {
    const live = nightRef.current
    if (!live) return
    const begun = startNight(live, owned)
    if (begun.state === live) return
    commitNight(begun.state)
    for (const id of begun.used) onUse?.(id)
    setKeeperOpen(false)
    keeperArmed.current = false
  }

  // The one action pill: its verb follows whatever the visitor stands at.
  function nightAction(): { label: string; run: () => void; disabled?: boolean; hold?: boolean } | null {
    const live = night
    if (!live || live.phase !== 'night') return null
    if (graveAt >= 0) {
      const step = live.steps[graveAt]
      if (step === 0) return { label: text.city.cemetery.night.wipe, run: () => commitNight(wipeGrave(live, graveAt)) }
      if (step === 1) return live.incense
        ? { label: text.city.cemetery.night.plant, run: () => commitNight(lightGrave(live, graveAt)) }
        : { label: text.city.cemetery.night.needIncense, run: () => {}, disabled: true }
      if (step === 2) return { label: text.city.cemetery.night.pray, run: () => commitNight(prayGrave(live, graveAt)), hold: true }
    }
    if (atShrine && !live.incense) return { label: text.city.cemetery.night.take, run: () => commitNight(takeNightIncense(live)) }
    return null
  }

  // Hold the pill ~1.1 s to finish a prayer. Letting go early, or stepping more
  // than 3.4 m from the grave, is a wrong rite: the soul is angered and the
  // chaser comes to that grave.
  function prayDown(grave: number) {
    if (prayTimer.current || grave < 0) return
    const startedAt = performance.now()
    setPrayHold(0.001)
    const id = window.setInterval(() => {
      const live = nightRef.current
      const at = playerRef.current?.()
      const progress = (performance.now() - startedAt) / 1100
      const near = at ? Math.hypot(at.x - cemeteryNightGraves[grave].x, at.z - cemeteryNightGraves[grave].z) <= 3.4 : true
      if (!live || live.phase !== 'night' || live.steps[grave] !== 2) { stopPray(); return }
      if (!near) { stopPray(true, grave); return }
      if (progress >= 1) { stopPray(); commitNight(prayGrave(live, grave)); return }
      setPrayHold(progress)
    }, 40)
    prayTimer.current = id
  }
  function stopPray(angered = false, grave = -1) {
    if (prayTimer.current) { window.clearInterval(prayTimer.current); prayTimer.current = 0 }
    setPrayHold(0)
    const live = nightRef.current
    if (angered && live && live.phase === 'night') {
      wrongRef.current = { seq: wrongRef.current.seq + 1, grave }
      onSoundRef.current?.('bite')
      commitNight(abandonPrayer(live))
    }
  }
  function prayUp() {
    if (!prayTimer.current) return
    stopPray(true, graveAt)
  }

  // The charm: a tap breaks a bite while a ghost lunges, a held press leaves the night.
  function charmDown() {
    if (!night || night.phase !== 'night' || night.talisman === 0) return
    if (biteRef.current > Date.now()) {
      setBite(0)
      commitNight(useTalisman(night, 'break'))
      return
    }
    const startedAt = performance.now()
    setCharmHold(0.001)
    const id = window.setInterval(() => {
      const held = (performance.now() - startedAt) / 600
      if (held >= 1) {
        window.clearInterval(id)
        charmTimer.current = 0
        setCharmHold(0)
        const live = nightRef.current
        if (live) commitNight(useTalisman(live, 'leave'))
      } else setCharmHold(held)
    }, 40)
    charmTimer.current = id
  }
  function charmUp() {
    if (charmTimer.current) { window.clearInterval(charmTimer.current); charmTimer.current = 0 }
    setCharmHold(0)
  }

  function floatNow() {
    const now = Date.now()
    const beat = releaseFloat(floats, now)
    if (!beat.released) return
    setFloats(beat.state)
    setFloatReady(false)
    onFloatRef.current?.()
  }

  function smashNow() {
    const result = smashTap(smashProgress, Date.now(), text)
    setSmashLine(result.line)
    if (result.hit) { onAdvance('sport'); onFish(2) }
    setSmashRound((round) => round + 1)
  }

  function stageNow() {
    const result = beatTap(stageProgress, stageHits, Date.now(), text)
    const hits = stageHits + (result.hit ? 1 : 0)
    const earned = stageEarned + result.reward
    setStageLine(result.line)
    setStageHits(hits)
    setStageEarned(earned)
    if (result.reward) onFish(result.reward)
    const beats = stageBeatsDone + 1
    setStageBeatsDone(beats)
    setStageRound((round) => round + 1)
    if (beats >= stageBeats) {
      setStage(false)
      onAdvance('stage')
      notify(text.city.toast.stage(hits, stageBeats, earned))
    }
  }

  const pillOpen = chrome && !suppressPill && !openSheet && !boardOpen && !smash && !stage

  return (
    <>
      {chrome && !onToast && localToast && <div className="city-toast" role="status" key={localToast.id}>{localToast.text}</div>}
      <div id="city-place-banner" className="city-place-banner" data-visible={chrome && banner && overlay === null} aria-hidden={!chrome || !banner || overlay !== null}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {chrome && kite && <div className="city-kite" aria-hidden="true">🪁</div>}
      {chrome && smash && <div className="city-session-title" data-game="sport">{text.city.sessionSport}</div>}
      {chrome && stage && <div className="city-session-title" data-game="stage">{text.city.sessionStage}</div>}

      {chrome && stop === 'nghia-trang' && night && night.phase === 'night' && (
        <>
          <div className="night-vignette" aria-hidden="true"
            style={{ opacity: Math.min(0.85, night.hurt * 0.22 + (1 - nightEmber(night)) * 0.35) }} />
          <div className="night-ember" role="progressbar" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={Math.round(nightEmber(night) * 100)}
            aria-label={text.city.cemetery.night.souls(night.steps.filter((step) => step === 3).length, cemeteryNightGraves.length)}
            data-danger={nightEmber(night) < 0.25 || undefined}>
            <span style={{ width: `${nightEmber(night) * 100}%` }} />
            <em>{text.city.cemetery.night.souls(night.steps.filter((step) => step === 3).length, cemeteryNightGraves.length)}</em>
          </div>
          {night.talisman > 0 && (
            <button className="night-charm" type="button" data-bite={bite > Date.now() || undefined}
              aria-label={bite > Date.now() ? text.city.cemetery.night.charmBreak : text.city.cemetery.night.charmLeave}
              onPointerDown={charmDown} onPointerUp={charmUp} onPointerLeave={charmUp} onPointerCancel={charmUp}
              style={{ ['--hold' as string]: charmHold }}>
              <span aria-hidden="true">符</span>
            </button>
          )}
        </>
      )}
      {pillOpen && stop === 'nghia-trang' && night && night.phase === 'idle' && atKeeper && !keeperOpen && (
        <button id="city-action-pill" className="action-pill" data-zone={zone} type="button"
          onClick={() => setKeeperOpen(true)}>
          <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
          <span className="city-action-verb">{text.city.cemetery.night.talk}</span>
        </button>
      )}
      {pillOpen && stop === 'nghia-trang' && (() => {
        const action = nightAction()
        if (action) {
          return (
            <button id="city-action-pill" className="action-pill" data-zone={zone} type="button"
              data-hold={action.hold ? '' : undefined} style={action.hold ? { ['--hold' as string]: prayHold } : undefined}
              disabled={action.disabled} aria-disabled={action.disabled}
              onPointerDown={action.hold ? () => prayDown(graveAt) : undefined}
              onPointerUp={action.hold ? prayUp : undefined}
              onPointerLeave={action.hold ? prayUp : undefined}
              onPointerCancel={action.hold ? prayUp : undefined}
              onClick={(event) => {
                // Keyboard activation (no pointer) completes the prayer at once, so it stays reachable.
                if (!action.hold || event.detail === 0) action.run()
              }}>
              <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
              <span className="city-action-verb">{action.label}</span>
            </button>
          )
        }
        // Quick Play between the graves: one tap walks to the keeper so the
        // night can start without hunting for the bridge.
        return night && night.phase === 'idle' && !atKeeper && !keeperOpen && onQuickPlay && (
          <button id="city-action-pill" className="action-pill" data-zone={zone} type="button" onClick={onQuickPlay}>
            <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
            <span className="city-action-verb">{text.lobby.cemeteryPlay}</span>
          </button>
        )
      })()}
      {chrome && stop === 'nghia-trang' && keeperOpen && night && night.phase === 'idle' && (
        <div id="city-dialogue-card" className="city-dialogue" role="dialog" aria-modal="false" aria-label={text.city.dialogue(text.city.cemetery.night.keeper)}>
          <strong>{text.city.cemetery.night.keeper}</strong>
          <ul className="night-guide">
            {text.city.cemetery.night.guide.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <div className="night-shop" role="group" aria-label={text.city.cemetery.night.keeper}>
            {keeperItems.map((item) => {
              const afford = wallet.xu >= item.price
              return (
                <button key={item.id} className="night-item" type="button" disabled={!afford} aria-disabled={!afford}
                  onClick={() => onBuy(item)}>
                  <span>{itemName(item, text)}{(owned[item.id] ?? 0) > 0 && <b> {text.city.cemetery.night.stock(owned[item.id])}</b>}</span>
                  <small>{afford ? text.city.price(item.price) : text.city.notEnough}</small>
                  <small>{text.city.cemetery.night.perks[item.id]}</small>
                </button>
              )
            })}
          </div>
          <p className="night-hint">{text.city.cemetery.night.shopHint}</p>
          <div className="city-dialogue-actions">
            <button className="primary" type="button" onClick={acceptNow}>{text.city.cemetery.night.begin}</button>
            <button className="city-talk" type="button" onClick={() => setKeeperOpen(false)}>{text.city.cemetery.night.later}</button>
          </div>
        </div>
      )}

      {pillOpen && (isShop || isActivity) && (
        <button id="city-action-pill" className="action-pill gta-prompt" data-zone={zone} type="button" onClick={openStop}>
          <span className="gta-prompt-main">
            <span className="city-action-verb">{info.pill}</span>
            <span className="city-action-place">{info.label}</span>
          </span>
          <span className="gta-keycap" aria-hidden="true">{desktop ? text.gta.interactKey : '›'}</span>
        </button>
      )}

      {pillOpen && npcId && !talkTo && (
        <button id="city-action-pill" className="action-pill gta-prompt" data-zone={zone} type="button"
          onClick={() => { setTalkTo(npcId); setTalkTurn((turn) => turn + 1) }}>
          <span className="gta-prompt-main">
            <span className="city-action-verb">{text.city.talk}</span>
            <span className="city-action-place">{info.label}</span>
          </span>
          <span className="gta-keycap" aria-hidden="true">{desktop ? text.gta.interactKey : '›'}</span>
        </button>
      )}

      <Sheet open={isShop && openSheet} onClose={close} title={info.label} closeLabel={text.city.close}
        badge={<span className="city-xu" aria-label={text.city.xuBalance(wallet.xu)}><CoinIcon /> {wallet.xu} Xu</span>}>
        {stop === 'grocery' && (
          <>
            <div className="city-product-list">
              {groceryItems.map((item) => {
                const afford = wallet.xu >= item.price
                return (
                  <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                    onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
                    <span className="city-product-name">{itemName(item, text)}</span>
                    <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
                    <span className="city-product-price" data-short={!afford}>{afford ? text.city.price(item.price) : text.city.notEnough}</span>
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
                  <span className="city-product-name">{text.city.pho[item.id].name}</span>
                  <span className="city-product-price" data-short={!afford}>{afford ? text.city.price(item.price) : text.city.notEnough}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="city-bowl" aria-live="polite">
            <span className="city-bowl-art" aria-hidden="true">🍜</span>
            <strong>{pho?.name}</strong>
            {phoAte ? (
              <p className="city-npc-line">{pho?.gossip}</p>
            ) : (
              <button className="primary city-eat" type="button" onClick={() => { setPhoAte(true); onEat?.() }}>{text.city.eat}</button>
            )}
          </div>
        ))}

        {stop === 'pho' && (
          <button className="city-talk" type="button" onClick={() => { onOverlay(null); setTalkTo('co-ba'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
        )}

        {stop === 'cho' && (
          <>
            {productList(marketItems)}
            <p className="city-npc-line">{text.city.greeting.market[greet % text.city.greeting.market.length]}</p>
          </>
        )}

        {stop === 'am-thuc' && (
          <>
            {productList(foodItems)}
            <p className="city-npc-line">{text.city.greeting.food[greet % text.city.greeting.food.length]}</p>
          </>
        )}
      </Sheet>

      {chrome && smash && (
        <div ref={smashRef} className="city-fish-overlay" role="dialog" aria-label={text.city.smashTitle}>
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(smashProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{smashLine ?? text.city.smashHint}</p>
          <div className="city-dialogue-actions">
            <button className="primary" type="button" onClick={smashNow}>{text.city.smashGo}</button>
            <button className="city-talk" type="button" onClick={() => { setSmash(false); setTalkTo('keeper'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setSmash(false)}><CloseIcon /></button>
          </div>
        </div>
      )}

      {chrome && stage && (
        <div ref={stageRef} className="city-fish-overlay" role="dialog" aria-label={text.city.stageTitle}>
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(stageProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{stageLine ?? text.city.stageHint(stageBeatsDone + 1, stageBeats)}</p>
          <div className="city-dialogue-actions">
            <button className="primary" type="button" onClick={stageNow}>{text.city.stageGo}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setStage(false)}><CloseIcon /></button>
          </div>
        </div>
      )}

      {chrome && npc && talkTo && !smash && !stage && (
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
            <button className="primary" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>{text.city.next}</button>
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
