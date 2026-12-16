import { useEffect, useRef, useState } from 'react'
import { CheckIcon, CloseIcon, CoinIcon, DotIcon, PlayIcon, StampIcon } from './icons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  cemeteryCourage, cemeteryLine, cemeteryReward, cemeteryRites, cemeteryRingProgress, cemeteryWhisper,
  faceSoul, lightIncense, newCemeteryState, type CemeteryState,
} from './cemetery'
import {
  fishRingProgress, foodItems, groceryItems,
  beatTap, harvestAllowed, itemName, marketItems, npcLine, phoMenu, smashTap, stageBeats, vegetableReward,
  questRewardXu, questSteps, randomWish, stampIds, stampsComplete,
  type NpcId, type Owned, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type StampBook, type StampId, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cho', 'am-thuc']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus', 'the-thao', 'vuon-rau', 'san-khau', 'nghia-trang']
const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay'])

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
}

export function CityUi({
  stop, wallet, owned, quest, onBuy, onPho, onAdvance, onWish, onFish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale], onToast, onStamp, onEat, onStamps, stamps,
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
  const [cemetery, setCemetery] = useState<CemeteryState | null>(null)
  const [cemeteryProgress, setCemeteryProgress] = useState(0)
  const [cemeteryRound, setCemeteryRound] = useState(0)
  const [cemeteryLineText, setCemeteryLineText] = useState<string | null>(null)
  const [whisperSeed, setWhisperSeed] = useState(0)
  const [cemeteryJolt, setCemeteryJolt] = useState(false)
  const cemeteryJoltTimer = useRef<number | undefined>(undefined)
  const dialogueRef = useRef<HTMLDivElement>(null)
  const smashRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const cemeteryRef = useRef<HTMLDivElement>(null)

  // Brief full-screen jolt (face flash + red edge) when the plot first
  // grabs you, when a scare beat is missed, and when you are driven out.
  function joltCemetery(ms = 750) {
    setCemeteryJolt(true)
    window.clearTimeout(cemeteryJoltTimer.current)
    cemeteryJoltTimer.current = window.setTimeout(() => setCemeteryJolt(false), ms)
  }

  useEffect(() => () => window.clearTimeout(cemeteryJoltTimer.current), [])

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
    setCemetery(null)
    setCemeteryLineText(null)
    setCemeteryJolt(false)
  }, [stop])

  // Whispers drift through the plot while you are inside the fence; the
  // first step in earns a short face-flash jolt.
  useEffect(() => {
    if (!chrome || stop !== 'nghia-trang') return
    setWhisperSeed(Date.now())
    joltCemetery(700)
    const id = window.setInterval(() => setWhisperSeed(Date.now()), 5600)
    return () => window.clearInterval(id)
  }, [stop, chrome])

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

  useEffect(() => {
    if (!cemetery || (cemetery.phase !== 'lighting' && cemetery.phase !== 'scare')) return
    const startedAt = performance.now()
    const id = window.setInterval(() => setCemeteryProgress(cemeteryRingProgress(performance.now() - startedAt)), 50)
    return () => window.clearInterval(id)
  }, [cemetery, cemeteryRound])

  // The dialogue card and the two mini-games stay out of the modal stack;
  // they take focus when they appear and Esc closes them like any sheet.
  useEffect(() => {
    if (!chrome) return
    if (talkTo && !smash && !stage && !cemetery) dialogueRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [talkTo, chrome, smash, stage, cemetery])
  useEffect(() => {
    if (chrome && smash && !stage && !cemetery) smashRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [smash, chrome, stage, cemetery])
  useEffect(() => {
    if (chrome && stage && !cemetery) stageRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [stage, chrome, cemetery])
  useEffect(() => {
    if (chrome && cemetery) cemeteryRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [cemetery, chrome])
  useEffect(() => {
    if (!chrome) return
    function key(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('dialog[open]')) return
      if (cemetery) { event.preventDefault(); setCemetery(null) }
      else if (stage) { event.preventDefault(); setStage(false) }
      else if (smash) { event.preventDefault(); setSmash(false) }
      else if (talkTo) { event.preventDefault(); setTalkTo(null) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [chrome, stage, smash, talkTo, cemetery])

  const npcStopMap: Partial<Record<CityStop, NpcId>> = {
    'ba-sau': 'ba-sau', 'ong-tu': 'ong-tu', bin: 'bin', 'chi-che': 'chi-che', 'co-lan': 'co-lan', 'chu-bay': 'chu-bay',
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
    } else if (stop === 'nghia-trang') {
      setCemetery(newCemeteryState()); setCemeteryProgress(0); setCemeteryRound(0)
      setCemeteryLineText(text.city.cemetery.startHint)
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

  function smashNow() {
    const result = smashTap(smashProgress, Date.now(), text)
    setSmashLine(result.line)
    if (result.hit) { onAdvance('sport'); onFish(2) }
    setSmashRound((round) => round + 1)
  }

  function cemeteryNow() {
    if (!cemetery) return
    const seed = Date.now()
    if (cemetery.phase === 'lighting') {
      const beat = lightIncense(cemetery, cemeteryProgress)
      setCemetery(beat.state)
      setCemeteryLineText(cemeteryLine(beat.hit ? 'lit' : 'miss', seed, text))
      if (!beat.hit) joltCemetery(650)
    } else if (cemetery.phase === 'scare') {
      const beat = faceSoul(cemetery, cemeteryProgress)
      const next = beat.state
      if (next.phase === 'fled') {
        setCemeteryLineText(text.city.cemetery.fledLine)
        joltCemetery(1200)
      } else if (next.phase === 'done') {
        const reward = cemeteryReward(next)
        onAdvance('cemetery'); onFish(reward); onStamp?.('ghost')
        setCemeteryLineText(text.city.cemetery.doneLine(reward))
      } else {
        setCemeteryLineText(cemeteryLine(beat.hit ? 'calm' : 'scareMiss', seed, text))
        if (!beat.hit) joltCemetery(900)
      }
      setCemetery(next)
    }
    setCemeteryRound((round) => round + 1)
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

  const pillOpen = chrome && !suppressPill && !openSheet && !boardOpen && !smash && !stage && !cemetery
  const cemeteryScare = cemetery?.phase === 'scare'
  const showCemeteryFace = cemeteryScare || cemeteryJolt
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
      {chrome && cemetery && <div className="city-session-title" data-game="cemetery">{text.city.sessionCemetery}</div>}

      {chrome && stop === 'nghia-trang' && (
        <>
          <div className="cemetery-haunt" data-scare={cemeteryScare || undefined} aria-hidden="true">
            <span className="cemetery-scratch cemetery-scratch-a" />
            <span className="cemetery-scratch cemetery-scratch-b" />
            <span className="cemetery-scratch cemetery-scratch-c" />
          </div>
          {showCemeteryFace && (
            <div className="cemetery-face" aria-hidden="true">
              <span className="cemetery-eye cemetery-eye-left" />
              <span className="cemetery-eye cemetery-eye-right" />
              <span className="cemetery-mouth" />
            </div>
          )}
          {cemeteryJolt && <div className="cemetery-jolt" data-strong={cemetery?.phase === 'fled' || undefined} aria-hidden="true" />}
          <div key={whisperSeed} className="city-whisper" data-variant={whisperVariant} aria-hidden="true">{cemeteryWhisper(whisperSeed, text)}</div>
        </>
      )}

      {pillOpen && (isShop || isActivity) && (
        <button id="city-action-pill" className={`action-pill${stop === 'nghia-trang' ? ' city-cemetery-pill' : ''}`} data-zone={zone} type="button" onClick={openStop}>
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

      {chrome && cemetery && (
        <div ref={cemeteryRef} className="city-fish-overlay city-cemetery-overlay" data-scare={cemetery.phase === 'scare' || undefined} data-phase={cemetery.phase} role="dialog" aria-label={text.city.cemetery.title}>
          <ol className="city-quest-list city-cemetery-objectives">
            <li data-state={cemetery.lit >= cemeteryRites ? 'done' : 'active'}>
              <span>{text.city.cemetery.objectiveLight(Math.min(cemetery.lit, cemeteryRites), cemeteryRites)}</span>
            </li>
            <li data-state={cemetery.phase === 'done' ? 'done' : cemetery.lit >= cemeteryRites ? 'active' : 'todo'}>
              <span>{text.city.cemetery.objectiveGhost}</span>
            </li>
          </ol>
          <span className="city-cemetery-courage" role="img" aria-label={text.city.cemetery.courage(cemetery.courage)}>
            {Array.from({ length: cemeteryCourage }, (_, index) => (
              <span key={index} className="cemetery-candle" data-lit={index < cemetery.courage ? 'true' : 'false'} aria-hidden="true" />
            ))}
          </span>
          {cemetery.phase === 'scare' && <strong className="city-cemetery-scare" data-text={text.city.cemetery.scareTitle}>{text.city.cemetery.scareTitle}</strong>}
          {(cemetery.phase === 'lighting' || cemetery.phase === 'scare') && (
            <div className="city-fish-track" aria-hidden="true">
              <span className="city-fish-zone" />
              <span className="city-fish-marker" style={{ left: `${Math.round(cemeteryProgress * 100)}%` }} />
            </div>
          )}
          <p className="city-npc-line city-cemetery-line" aria-live="polite">
            {cemeteryLineText ?? (cemetery.phase === 'scare' ? text.city.cemetery.scareHint : text.city.cemetery.lightHint(Math.min(cemetery.lit, cemeteryRites), cemeteryRites))}
          </p>
          <div className="city-dialogue-actions">
            {(cemetery.phase === 'lighting' || cemetery.phase === 'scare') && (
              <button className="primary city-cemetery-go" type="button" onClick={cemeteryNow}>
                {cemetery.phase === 'scare' ? text.city.cemetery.calmGo : text.city.cemetery.lightGo}
              </button>
            )}
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setCemetery(null)}><CloseIcon /></button>
          </div>
        </div>
      )}

      {chrome && npc && talkTo && !smash && !stage && !cemetery && (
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
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setTalkTo(null)}><CloseIcon /></button>
          </div>
        </div>
      )}
      {boardSheet}
    </>
  )
}
