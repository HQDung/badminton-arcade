import { useEffect, useRef, useState } from 'react'
import { CoinIcon } from './icons'
import { Sheet } from './Sheet'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  fishRingProgress, foodItems, groceryItems,
  beatTap, harvestAllowed, itemName, marketItems, npcLine, phoMenu, smashTap, stageBeats, vegetableReward,
  questSteps, randomWish,
  type NpcId, type Owned, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cho', 'am-thuc']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus', 'the-thao', 'vuon-rau', 'san-khau']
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
}

export function CityUi({
  stop, wallet, owned, quest, onBuy, onPho, onAdvance, onWish, onFish,
  suppressPill = false,
  overlay = null, onOverlay = () => {}, chrome = true, visible = true,
  text = copyFor[defaultLocale],
}: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [greet, setGreet] = useState(0)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const [talkTo, setTalkTo] = useState<NpcId | null>(null)
  const [talkTurn, setTalkTurn] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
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
  }, [stop])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(id)
  }, [toast])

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
  }, [talkTo, chrome])
  useEffect(() => {
    if (chrome && smash && !stage) smashRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }, [smash, chrome])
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
  }
  function wish() {
    if (wallet.xu < 1) { setWishText(text.city.wishCost); return }
    onWish(); setWishText(randomWish(Date.now(), text))
  }

  const boardSheet = (
    <Sheet open={overlay === 'board'} onClose={() => onOverlay(null)} title={text.city.board} closeLabel={text.city.close}
      badge={<span className="city-xu"><CoinIcon /> {wallet.xu} Xu</span>}>
      <ol className="city-quest-list">
        {questSteps.map((step, index) => (
          <li key={step.id} data-state={index < quest.step ? 'done' : index === quest.step ? 'active' : 'todo'}>
            {index < quest.step ? '✓' : index === quest.step ? '▶' : '○'} {text.city.quests[step.id]}
          </li>
        ))}
      </ol>
      <button className="primary city-wish" type="button" onClick={wish}>{text.city.wish}</button>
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
      setToast(text.city.toast.garden)
    } else if (stop === 'park') {
      onAdvance('kite'); setKite(true); setToast(text.city.toast.kite)
      window.setTimeout(() => setKite(false), 3200)
    } else if (stop === 'square') {
      onOverlay('board')
    } else if (stop === 'bus') {
      setToast(text.city.toast.busWait)
      window.setTimeout(() => setToast(text.city.toast.busArrived), 3000)
    } else if (stop === 'san-khau') {
      setStageHits(0); setStageEarned(0); setStageBeatsDone(0); setStageLine(null); setStageProgress(0); setStage(true)
    } else if (stop === 'the-thao') {
      setSmashLine(null); setSmashProgress(0); setSmash(true)
    } else if (stop === 'vuon-rau') {
      if (!harvestAllowed(lastHarvest, Date.now())) { setToast(text.city.toast.cooldown); return }
      setLastHarvest(Date.now())
      onAdvance('harvest')
      onFish(vegetableReward)
      setToast(text.city.toast.harvest(vegetableReward))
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
      setToast(text.city.toast.stage(hits, stageBeats, earned))
    }
  }

  const pillOpen = chrome && !suppressPill && !openSheet && !boardOpen && !smash && !stage

  return (
    <>
      <div id="city-place-banner" className="city-place-banner" data-visible={chrome && banner && overlay === null} aria-hidden={!chrome || !banner || overlay !== null}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {chrome && toast && <div className="city-toast" role="status">{toast}</div>}
      {chrome && kite && <div className="city-kite" aria-hidden="true">🪁</div>}
      {chrome && smash && <div className="city-session-title" data-game="sport">{text.city.sessionSport}</div>}
      {chrome && stage && <div className="city-session-title" data-game="stage">{text.city.sessionStage}</div>}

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
              <button className="primary city-eat" type="button" onClick={() => setPhoAte(true)}>{text.city.eat}</button>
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
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setSmash(false)}>✕</button>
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
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setStage(false)}>✕</button>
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
                setToast(text.city.toast.thanks)
                setTalkTo(null)
              }}>{text.city.giveBread}</button>
            )}
            <button className="primary" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>{text.city.next}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setTalkTo(null)}>✕</button>
          </div>
        </div>
      )}
      {boardSheet}
    </>
  )
}
