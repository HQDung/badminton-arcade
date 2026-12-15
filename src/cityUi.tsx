import { useEffect, useState } from 'react'
import { QuestIcon } from './icons'
import { arcadeGames, type ArcadeGame } from './ArcadeHub'
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  fishRingProgress, foodItems, groceryItems,
  beatTap, harvestAllowed, itemName, marketItems, npcLine, phoMenu, smashTap, stageBeats, vegetableReward,
  questChipText, questSteps, randomWish,
  type NpcId, type Owned, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cho', 'am-thuc']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'bus', 'the-thao', 'vuon-rau', 'san-khau']
const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay'])

type CityUiProps = {
  stop: CityStop | null
  wallet: Wallet
  owned: Owned
  quest: QuestState
  onPlay?: (mode: ArcadeGame) => void
  onBuy: (item: ShopItem) => void
  onPho: (choice: PhoChoice, price: number) => void
  onAdvance: (step: QuestStepId) => void
  onWish: () => void
  onFish: (xu: number) => void
  onNavigate: (stop: CityStop) => boolean
  hideChrome?: boolean
  text?: Copy
}

export function CityUi({
  stop, wallet, owned, quest, onPlay, onBuy, onPho, onAdvance, onWish, onFish, onNavigate, hideChrome,
  text = copyFor[defaultLocale],
}: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [openSheet, setOpenSheet] = useState(false)
  const [greet, setGreet] = useState(0)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const [awake, setAwake] = useState(false)
  const [talkTo, setTalkTo] = useState<NpcId | null>(null)
  const [talkTurn, setTalkTurn] = useState(0)
  const [boardOpen, setBoardOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [kite, setKite] = useState(false)
  const [wishText, setWishText] = useState<string | null>(null)
  const [busLine, setBusLine] = useState<string | null>(null)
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

  useEffect(() => {
    if (!stop || npcStops.has(stop)) { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 2000)
    return () => window.clearTimeout(id)
  }, [stop])

  useEffect(() => {
    setOpenSheet(false); setPhoChosen(null); setPhoAte(false)
    setTalkTo(null); setBoardOpen(false)
  }, [stop])

  useEffect(() => {
    if (!awake) return
    const id = window.setTimeout(() => setAwake(false), 180_000)
    return () => window.clearTimeout(id)
  }, [awake])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2200)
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

  const npcStopMap: Partial<Record<CityStop, NpcId>> = {
    'ba-sau': 'ba-sau', 'ong-tu': 'ong-tu', bin: 'bin', 'chi-che': 'chi-che', 'co-lan': 'co-lan', 'chu-bay': 'chu-bay',
  }
  // Where the current quest step happens; the chip walks there on click.
  const questTarget = quest.done ? undefined : questSteps[Math.min(quest.step, questSteps.length - 1)].place as CityStop
  // The quest chip must stay reachable while just walking.
  const topUi = (
    <>
      {!hideChrome && !quest.done && (
        <button className="city-quest-chip" type="button" title={text.city.chipTitle} onClick={() => {
          if (questTarget && !onNavigate(questTarget)) setToast(text.city.noPath)
        }}><QuestIcon />{questChipText(quest, text)} →</button>
      )}
    </>
  )
  if (!stop) return topUi
  const info = text.city.stops[stop]
  const npcId = npcStopMap[stop]
  const zone = cityZones[stop]
  const isShop = shopStops.includes(stop)
  const isActivity = activityStops.includes(stop)
  const close = () => setOpenSheet(false)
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
      setBoardOpen(true)
    } else if (stop === 'bus') {
      setBusLine(text.city.toast.busWait)
      window.setTimeout(() => setBusLine(text.city.toast.busArrived), 3000)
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
      setOpenSheet(true)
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

  function wish() {
    if (wallet.xu < 1) { setWishText(text.city.wishCost); return }
    onWish(); setWishText(randomWish(Date.now(), text))
  }

  return (
    <>
      <div id="city-place-banner" className="city-place-banner" data-visible={banner} aria-hidden={!banner}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {!smash && !stage && topUi}
      {awake && <div className="city-awake-pill" role="status">{text.city.awake}</div>}
      {toast && <div className="city-toast" role="status">{toast}</div>}
      {kite && <div className="city-kite" aria-hidden="true">🪁</div>}
      {busLine && <div className="city-bus-line" role="status">{busLine}</div>}
      {smash && <div className="city-session-title" data-game="sport">{text.city.sessionSport}</div>}
      {stage && <div className="city-session-title" data-game="stage">{text.city.sessionStage}</div>}
      {isShop || isActivity ? (
        !openSheet && !boardOpen && (
          <button id="city-action-pill" className="city-action-bar" data-zone={zone} type="button" onClick={openStop}>
            <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
            <span className="city-action-verb">{info.pill}</span>
            <span className="city-action-place">{info.label}</span>
          </button>
        )
      ) : null}

      {npcId && !talkTo && (
        <button id="city-action-pill" className="city-action-bar" data-zone={zone} type="button"
          onClick={() => { setTalkTo(npcId); setTalkTurn((turn) => turn + 1) }}>
          <span className="city-zone-dot" data-zone={zone} aria-hidden="true" />
          <span className="city-action-verb">{text.city.talk}</span>
          <span className="city-action-place">{info.label}</span>
        </button>
      )}

      {isShop && openSheet && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label={info.label}>
          <div id="city-shop-sheet" className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>{info.label}</h2>
              <span className="city-xu" aria-label={text.city.xuBalance(wallet.xu)}>{wallet.xu} Xu</span>
              <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={close}>✕</button>
            </header>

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
                <button className="city-talk" type="button" onClick={() => { setTalkTo('anh-ti'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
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
                  <button className="city-action-pill" type="button" onClick={() => setPhoAte(true)}>{text.city.eat}</button>
                )}
              </div>
            ))}

            {stop === 'pho' && (
              <button className="city-talk" type="button" onClick={() => { setTalkTo('co-ba'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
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
          </div>
        </div>
      )}

      {boardOpen && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label={text.city.board}>
          <div className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>{text.city.board}</h2>
              <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setBoardOpen(false)}>✕</button>
            </header>
            <ol className="city-quest-list">
              {questSteps.map((step, index) => (
                <li key={step.id} data-state={index < quest.step ? 'done' : index === quest.step ? 'active' : 'todo'}>
                  {index < quest.step ? '✓' : index === quest.step ? '▶' : '○'} {text.city.quests[step.id]}
                </li>
              ))}
            </ol>
            <button className="city-action-pill" type="button" onClick={wish}>{text.city.wish}</button>
            {wishText && <p className="city-npc-line" aria-live="polite">{wishText}</p>}
            {onPlay && (
              <section aria-label={text.city.arcadeAria}>
                <h3>{text.city.arcadeTitle}</h3>
                <div className="city-product-list">
                  {arcadeGames.map(({ mode }) => (
                    <button key={mode} className="city-product" type="button" onClick={() => {
                      setBoardOpen(false)
                      onPlay(mode)
                    }}>
                      <span className="city-product-name">{text.arcade.games[mode]}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {smash && (
        <div className="city-fish-overlay" role="dialog" aria-label={text.city.smashTitle}>
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(smashProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{smashLine ?? text.city.smashHint}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={smashNow}>{text.city.smashGo}</button>
            <button className="city-talk" type="button" onClick={() => { setTalkTo('keeper'); setTalkTurn((turn) => turn + 1) }}>{text.city.talk}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setSmash(false)}>✕</button>
          </div>
        </div>
      )}

      {stage && (
        <div className="city-fish-overlay" role="dialog" aria-label={text.city.stageTitle}>
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(stageProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{stageLine ?? text.city.stageHint(stageBeatsDone + 1, stageBeats)}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={stageNow}>{text.city.stageGo}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setStage(false)}>✕</button>
          </div>
        </div>
      )}

      {npc && talkTo && (
        <div id="city-dialogue-card" className="city-dialogue" role="dialog" aria-modal="false" aria-label={text.city.dialogue(npc.name)}>
          <strong>{npc.name}</strong>
          <p>{npcLine(talkTo, talkTurn, text)}</p>
          <div className="city-dialogue-actions">
            {talkTo === 'ba-sau' && !quest.done && questSteps[quest.step]?.id === 'deliver' && (
              <button className="city-action-pill" type="button" onClick={() => {
                onAdvance('deliver')
                setToast(text.city.toast.thanks)
                setTalkTo(null)
              }}>{text.city.giveBread}</button>
            )}
            <button className="city-action-pill" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>{text.city.next}</button>
            <button className="city-sheet-close" type="button" aria-label={text.city.close} onClick={() => setTalkTo(null)}>✕</button>
          </div>
        </div>
      )}
    </>
  )
}
