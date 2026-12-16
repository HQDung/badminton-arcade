import { useEffect, useRef, useState } from 'react'
import { CheckIcon, CloseIcon, CoinIcon, DotIcon, PlayIcon, StampIcon } from './icons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop, type Point } from './walkmap'
import {
  cemeteryCatchLine, cemeteryFloatMax, cemeteryFloatNear, cemeteryGraveAt, cemeteryIncenseMask, cemeteryLine,
  cemeteryReward, cemeteryRites, cemeteryRitualGraves, cemeteryWhisper, floatsAfloat, floatsWait, lightIncense,
  newCemeteryFloats, newCemeteryState, plantIncense, releaseFloat, takeIncense, type CemeteryFloats, type CemeteryState,
} from './cemetery'
import {
  fishRingProgress, foodItems, groceryItems,
  beatTap, harvestAllowed, itemName, marketItems, npcLine, phoMenu, smashTap, stageBeats, vegetableReward,
  questRewardXu, questSteps, randomWish, stampIds, stampsComplete,
  type NpcId, type Owned, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type StampBook, type StampId, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cho', 'am-thuc']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus', 'the-thao', 'vuon-rau', 'san-khau']
const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay', 'cu-an', 'cu-tap', 'cu-che'])

// True when this stop's own action pill is supplied by CityUi; everywhere else
// (nursing home, race track, the stroll-by neighbourhood stop, open street)
// App renders the one context pill.
export function cityStopHasAction(stop: CityStop | null): boolean {
  return stop !== null && (shopStops.includes(stop) || activityStops.includes(stop) || npcStops.has(stop))
}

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
  onStamp?: (id: StampId) => void
  /** A bowl of pho was eaten (stamp 'eat'). */
  onEat?: () => void
  onStamps?: () => void
  stamps?: StampBook
  /** Player position on the walk map; the grave portrait keys off it. */
  player?: () => Point
  /** Planted incense graves as a bit mask, for the 3D smoke plumes. */
  onIncense?: (mask: number) => void
  /** Bumped when the wandering soul catches the walker and drags them to the gate. */
  soulCaught?: number
  /** A paper lantern is let go from the cemetery bridge head into the channel. */
  onFloat?: () => void
}

export function CityUi({
  stop, wallet, owned, quest, onBuy, onPho, onAdvance, onWish, onFish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale], onToast, onStamp, onEat, onStamps, stamps, player, onIncense, soulCaught = 0, onFloat,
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
  const [whisperSeed, setWhisperSeed] = useState(0)
  const [cemetery, setCemetery] = useState<CemeteryState | null>(null)
  const [cemeteryLineText, setCemeteryLineText] = useState<string | null>(null)
  const [graveAt, setGraveAt] = useState(-1)
  const [soulFace, setSoulFace] = useState(false)
  const [caught, setCaught] = useState(false)
  const [floats, setFloats] = useState<CemeteryFloats>(newCemeteryFloats)
  const [floatReady, setFloatReady] = useState(true)
  const [floatAfloat, setFloatAfloat] = useState(0)
  const [floatNear, setFloatNear] = useState(false)
  const soulFaceTimer = useRef<number | undefined>(undefined)
  const caughtTimer = useRef<number | undefined>(undefined)
  const caughtSeen = useRef(soulCaught)
  const playerRef = useRef(player)
  playerRef.current = player
  const onIncenseRef = useRef(onIncense)
  onIncenseRef.current = onIncense
  const onFloatRef = useRef(onFloat)
  onFloatRef.current = onFloat
  const dialogueRef = useRef<HTMLDivElement>(null)
  const smashRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!chrome || !stop || npcStops.has(stop)) { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 1600)
    return () => window.clearTimeout(id)
  }, [stop, chrome])

  useEffect(() => {
    onOverlay(null)
    setPhoChosen(null); setPhoAte(false)
    setTalkTo(null)
    setCemetery(stop === 'nghia-trang' ? newCemeteryState() : null)
    setCemeteryLineText(null)
    setGraveAt(-1)
    setSoulFace(false)
    setCaught(false)
    setFloats(newCemeteryFloats())
    setFloatReady(true)
    setFloatAfloat(0)
    setFloatNear(false)
  }, [stop])

  // The wandering soul caught the walker: the fog shakes the screen for a beat
  // and the pale face fills it while the mist sets them down at the gate.
  useEffect(() => {
    if (soulCaught === caughtSeen.current) return
    caughtSeen.current = soulCaught
    if (!chrome || stop !== 'nghia-trang') return
    setCemeteryLineText(cemeteryCatchLine(soulCaught, text))
    setSoulFace(true)
    setCaught(true)
    window.clearTimeout(soulFaceTimer.current)
    soulFaceTimer.current = window.setTimeout(() => setSoulFace(false), 2400)
    window.clearTimeout(caughtTimer.current)
    caughtTimer.current = window.setTimeout(() => setCaught(false), 1200)
  }, [soulCaught, chrome, stop, text])

  // Whispers drift through the fog while you are inside the fence.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang') return
    setWhisperSeed(Date.now())
    const id = window.setInterval(() => setWhisperSeed(Date.now()), 5600)
    return () => window.clearInterval(id)
  }, [stop, chrome])

  // In front of a marked grave the face looks out; the plant step only offers
  // itself there. At the bridge head the lantern button shows and lights up
  // whenever the last one has drifted clear.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang' || !cemetery) {
      setGraveAt(-1)
      setFloatNear(false)
      return
    }
    const look = () => {
      const at = playerRef.current?.()
      if (!at) { setGraveAt(-1); setFloatNear(false); return }
      setGraveAt(cemeteryGraveAt(at.x, at.z, cemetery.planted))
      setFloatNear(cemeteryFloatNear(at.x, at.z))
      const now = Date.now()
      const afloat = floatsAfloat(floats, now)
      setFloatAfloat(afloat)
      setFloatReady(floatsWait(floats, now) <= 0 && afloat < cemeteryFloatMax)
    }
    look()
    const id = window.setInterval(look, 250)
    return () => window.clearInterval(id)
  }, [stop, chrome, cemetery, floats])

  // The 3D smoke rises from the graves that hold a planted stick.
  useEffect(() => {
    onIncenseRef.current?.(cemetery ? cemeteryIncenseMask(cemetery.planted) : 0)
  }, [cemetery])

  useEffect(() => () => {
    window.clearTimeout(soulFaceTimer.current)
    window.clearTimeout(caughtTimer.current)
  }, [])

  useEffect(() => {
    if (!localToast) return
    const id = window.setTimeout(() => setLocalToast(null), 1800)
    return () => window.clearTimeout(id)
  }, [localToast])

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
      window.setTimeout(() => setKite(false), 3200)
    } else if (stop === 'square') {
      onOverlay('board')
    } else if (stop === 'bus') {
      notify(text.city.toast.busWait)
      window.setTimeout(() => notify(text.city.toast.busArrived), 3000)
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

  function takeNow() {
    if (!cemetery) return
    const next = takeIncense(cemetery)
    if (next === cemetery) return
    setCemetery(next)
    setCemeteryLineText(cemeteryLine('take', Date.now(), text))
  }

  function lightNow() {
    if (!cemetery) return
    const next = lightIncense(cemetery)
    if (next === cemetery) return
    setCemetery(next)
    setCemeteryLineText(cemeteryLine('light', Date.now(), text))
  }

  function plantNow() {
    if (!cemetery || graveAt < 0) return
    const beat = plantIncense(cemetery, graveAt)
    if (!beat.planted) return
    const next = beat.state
    setCemetery(next)
    if (next.phase === 'done') {
      const reward = cemeteryReward(next)
      const line = text.city.cemetery.doneLine(reward)
      onAdvance('cemetery'); onFish(reward); onStamp?.('ghost')
      setCemeteryLineText(line)
      notify(line)
      setSoulFace(true)
      window.clearTimeout(soulFaceTimer.current)
      soulFaceTimer.current = window.setTimeout(() => setSoulFace(false), 2400)
    } else {
      setCemeteryLineText(cemeteryLine('plant', Date.now(), text))
    }
    setGraveAt(-1)
  }

  function floatNow() {
    const now = Date.now()
    const beat = releaseFloat(floats, now)
    if (!beat.released) return
    setFloats(beat.state)
    setFloatAfloat(floatsAfloat(beat.state, now))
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
  const whisperVariant = Math.abs(Math.floor(whisperSeed)) % 3

  return (
    <>
      {chrome && !onToast && localToast && <div className="city-toast" role="status" key={localToast.id}>{localToast.text}</div>}
      <div id="city-place-banner" className={`city-place-banner${stop === 'nghia-trang' ? ' city-cemetery-banner' : ''}`} data-visible={chrome && banner && overlay === null} aria-hidden={!chrome || !banner || overlay !== null}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {chrome && kite && <div className="city-kite" aria-hidden="true">🪁</div>}
      {chrome && smash && <div className="city-session-title" data-game="sport">{text.city.sessionSport}</div>}
      {chrome && stage && <div className="city-session-title" data-game="stage">{text.city.sessionStage}</div>}
      {chrome && stop === 'nghia-trang' && (
        <>
          <div className="city-session-title" data-game="cemetery">{text.city.sessionCemetery}</div>
          {(graveAt >= 0 || soulFace) && (
            <div className="cemetery-portrait" data-soul={soulFace || undefined} role="img" aria-label={text.city.cemetery.faceAria}>
              <span className="cemetery-portrait-eye cemetery-portrait-eye-left" />
              <span className="cemetery-portrait-eye cemetery-portrait-eye-right" />
              <span className="cemetery-portrait-mouth" />
            </div>
          )}
          {cemetery && cemetery.phase !== 'done' && (
            <div className="city-incense" role="group" aria-label={text.city.cemetery.aria}>
              <strong className="city-incense-count">{text.city.cemetery.count(cemetery.lit, cemeteryRites)}</strong>
              <ol className="city-incense-sticks">
                {cemeteryRitualGraves.map((_, index) => {
                  const state = index < cemetery.lit ? 'planted'
                    : index === cemetery.lit ? (cemetery.phase === 'light' ? 'taken' : cemetery.phase === 'plant' ? 'lit' : 'empty')
                      : 'empty'
                  return <li key={index}><span className="cemetery-stick" data-state={state} aria-hidden="true" /></li>
                })}
              </ol>
              <p className="city-incense-line" aria-live="polite">
                {cemeteryLineText ?? (cemetery.phase === 'take' ? text.city.cemetery.hintTake
                  : cemetery.phase === 'light' ? text.city.cemetery.hintLight
                    : graveAt >= 0 ? text.city.cemetery.hintPlant : text.city.cemetery.hintGrave)}
              </p>
              <div className="city-incense-actions">
                <button type="button" className="city-incense-go" disabled={cemetery.phase !== 'take'} onClick={takeNow}>{text.city.cemetery.take}</button>
                <button type="button" className="city-incense-go" disabled={cemetery.phase !== 'light'} onClick={lightNow}>{text.city.cemetery.light}</button>
                <button type="button" className="city-incense-go" data-next={cemetery.phase === 'plant' && graveAt >= 0 || undefined}
                  disabled={cemetery.phase !== 'plant' || graveAt < 0} onClick={plantNow}>{text.city.cemetery.plant}</button>
              </div>
            </div>
          )}
          {caught && <div className="cemetery-caught" aria-hidden="true" />}
          <div className="cemetery-haunt" aria-hidden="true">
            <span className="cemetery-mist cemetery-mist-a" />
            <span className="cemetery-mist cemetery-mist-b" />
            <span className="cemetery-mist cemetery-mist-c" />
            <span className="cemetery-scratch cemetery-scratch-a" />
            <span className="cemetery-scratch cemetery-scratch-b" />
            <span className="cemetery-scratch cemetery-scratch-c" />
          </div>
          <div key={whisperSeed} className="city-whisper" data-variant={whisperVariant} aria-hidden="true">{cemeteryWhisper(whisperSeed, text)}</div>
          {floatNear && (
            <div className="city-float">
              <button type="button" className="city-float-go" disabled={!floatReady} onClick={floatNow}>{text.city.cemetery.float}</button>
              {floatAfloat > 0 && <span className="city-float-count">{text.city.cemetery.floatCount(floatAfloat)}</span>}
            </div>
          )}
        </>
      )}

      {pillOpen && (isShop || isActivity) && (
        <button id="city-action-pill" className="action-pill" data-zone={zone} type="button" onClick={openStop}>
          <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
          <span className="city-action-verb">{info.pill}</span>
          <span className="city-action-place">{info.label}</span>
        </button>
      )}

      {pillOpen && npcId && !talkTo && (
        <button id="city-action-pill" className="action-pill" data-zone={zone} type="button"
          onClick={() => { setTalkTo(npcId); setTalkTurn((turn) => turn + 1) }}>
          <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
          <span className="city-action-verb">{text.city.talk}</span>
          <span className="city-action-place">{info.label}</span>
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
