import { useEffect, useState } from 'react'
import { cityStops, cityZones, type CityStop } from './walkmap'
import {
  anhTiGreetings, cafeMenu, fishRingProgress, fishTap, foodGreetings, foodItems, groceryItems, groupStopsForMap,
  beatTap, harvestAllowed, marketGreetings, marketItems, npcLine, npcRoster, phoMenu, smashTap, stageBeats, vegetableReward,
  questChipText, questSteps, randomWish, stampCount, stampLabels, stampOrder,
  type NpcId, type Owned, type Passport, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type StampId, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cafe', 'cho', 'am-thuc']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square', 'river', 'bus', 'ho-ca', 'ben-tau', 'the-thao', 'vuon-rau']
const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che', 'co-lan', 'chu-bay'])

type CityUiProps = {
  stop: CityStop | null
  wallet: Wallet
  owned: Owned
  quest: QuestState
  passport: Passport
  onBuy: (item: ShopItem) => void
  onPho: (choice: PhoChoice, price: number) => void
  onCafe: (item: ShopItem) => void
  onAdvance: (step: QuestStepId) => void
  onStamp: (id: StampId) => void
  onWish: () => void
  onFish: (xu: number) => void
  onNavigate: (stop: CityStop) => boolean
  hideChrome?: boolean
}

export function CityUi({ stop, wallet, owned, quest, passport, onBuy, onPho, onCafe, onAdvance, onStamp, onWish, onFish, onNavigate, hideChrome }: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [openSheet, setOpenSheet] = useState(false)
  const [greet, setGreet] = useState(0)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const [cafeSipped, setCafeSipped] = useState(false)
  const [awake, setAwake] = useState(false)
  const [talkTo, setTalkTo] = useState<NpcId | null>(null)
  const [talkTurn, setTalkTurn] = useState(0)
  const [boardOpen, setBoardOpen] = useState(false)
  const [passportOpen, setPassportOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [kite, setKite] = useState(false)
  const [wishText, setWishText] = useState<string | null>(null)
  const [fishing, setFishing] = useState(false)
  const [fishProgress, setFishProgress] = useState(0)
  const [fishResult, setFishResult] = useState<string | null>(null)
  const [fishRound, setFishRound] = useState(0)
  const [shoeCaught, setShoeCaught] = useState(false)
  const [busLine, setBusLine] = useState<string | null>(null)
  const [entry, setEntry] = useState(false)
  const [fishPlace, setFishPlace] = useState('Bờ sông')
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
  const [fishSessionXu, setFishSessionXu] = useState(0)
  const [fishDone, setFishDone] = useState<number | null>(null)

  useEffect(() => {
    if (!stop || npcStops.has(stop)) { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 2000)
    return () => window.clearTimeout(id)
  }, [stop])

  useEffect(() => {
    setOpenSheet(false); setPhoChosen(null); setPhoAte(false); setCafeSipped(false)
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

  // Fishing: the marker sweeps once per round; tapping inside the green zone catches.
  useEffect(() => {
    if (!fishing) return
    const startedAt = performance.now()
    const id = window.setInterval(() => setFishProgress(fishRingProgress(performance.now() - startedAt)), 50)
    return () => window.clearInterval(id)
  }, [fishing, fishRound])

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
  // The quest chip and passport button must stay reachable while just walking.
  const passportUi = (
    <>
      {!hideChrome && !quest.done && (
        <button className="city-quest-chip" type="button" title="Đi tới nơi làm nhiệm vụ" onClick={() => {
          if (questTarget && !onNavigate(questTarget)) setToast('Chưa có đường tới đó')
        }}>{questChipText(quest)} →</button>
      )}
      {!hideChrome && (
        <>
          <button className="city-passport-button" type="button" onClick={() => setPassportOpen(true)} aria-label="Mở sổ Bình Minh">
            📖 {stampCount(passport)}/8
          </button>
          <button className="city-map-button" type="button" onClick={() => { setMapError(null); setMapOpen(true) }} aria-label="Mở bản đồ Bình Minh">
            🗺️
          </button>
        </>
      )}
      {mapOpen && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label="Bản đồ Bình Minh">
          <div id="city-map-sheet" className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>Bản đồ Bình Minh</h2>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setMapOpen(false)}>✕</button>
            </header>
            {groupStopsForMap(cityStops, cityZones).map((group) => (
              <section key={group.zone} className="city-map-group">
                <h3><span className="city-zone-dot" data-zone={group.zone} aria-hidden="true" />{group.label}</h3>
                {group.stops.map(({ id, stop: place }) => (
                  <button key={id} className="city-map-row" type="button" onClick={() => {
                    const ok = onNavigate(id as CityStop)
                    if (ok) setMapOpen(false)
                    else setMapError('Chưa có đường tới đó')
                  }}>
                    <span className="city-map-name">{place.label}</span>
                    <span className="city-map-tag">{place.tagline}</span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
              </section>
            ))}
            {mapError && <p className="city-npc-line" role="status">{mapError}</p>}
          </div>
        </div>
      )}
      {passportOpen && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label="Sổ Bình Minh">
          <div id="city-passport-sheet" className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>Sổ Bình Minh</h2>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setPassportOpen(false)}>✕</button>
            </header>
            <div className="city-passport-grid">
              {stampOrder.map((id) => {
                const on = passport.stamps.includes(id)
                return <div key={id} className="city-stamp" data-on={on}>{on ? '✓' : '○'}<span>{stampLabels[id]}</span></div>
              })}
            </div>
            <p className="city-npc-line">{stampCount(passport)}/8 tem · sưu tầm đủ nhé.</p>
          </div>
        </div>
      )}
    </>
  )
  if (!stop) return passportUi
  const info = cityStops[stop]
  const npcId = npcStopMap[stop]
  const zone = cityZones[stop]
  const isShop = shopStops.includes(stop)
  const isActivity = activityStops.includes(stop)
  const close = () => setOpenSheet(false)
  const npc = talkTo ? npcRoster.find((entry) => entry.id === talkTo) : undefined

  const productList = (items: readonly ShopItem[]) => (
    <div className="city-product-list">
      {items.map((item) => {
        const afford = wallet.xu >= item.price
        return (
          <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
            onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
            <span className="city-product-name">{item.name}</span>
            <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
            <span className="city-product-price" data-short={!afford}>{afford ? `${item.price} Xu` : 'Thiếu Xu'}</span>
          </button>
        )
      })}
    </div>
  )

  function openStop() {
    if (stop === 'garden') {
      onAdvance('flower'); onStamp('flower'); setToast('Hái được 1 hoa')
    } else if (stop === 'park') {
      onAdvance('kite'); onStamp('park'); setKite(true); setToast('Diều bay cao!')
      window.setTimeout(() => setKite(false), 3200)
    } else if (stop === 'square') {
      setBoardOpen(true)
    } else if (stop === 'river' || stop === 'ho-ca' || stop === 'ben-tau') {
      setEntry(true)
    } else if (stop === 'bus') {
      setBusLine('Chờ xe...')
      window.setTimeout(() => setBusLine('Xe buýt chạy ngang... rồi dừng. Lên thôi!'), 3000)
    } else if (stop === 'san-khau') {
      setStageHits(0); setStageEarned(0); setStageBeatsDone(0); setStageLine(null); setStageProgress(0); setStage(true)
    } else if (stop === 'the-thao') {
      setSmashLine(null); setSmashProgress(0); setSmash(true)
    } else if (stop === 'vuon-rau') {
      if (!harvestAllowed(lastHarvest, Date.now())) { setToast('Chờ chút nhé'); return }
      setLastHarvest(Date.now())
      onFish(vegetableReward)
      setToast(`Hái được rau +${vegetableReward} Xu`)
    } else {
      setOpenSheet(true)
    }
  }

  function smashNow() {
    const result = smashTap(smashProgress, Date.now())
    setSmashLine(result.line)
    if (result.hit) onFish(2)
    setSmashRound((round) => round + 1)
  }

  function stageNow() {
    const result = beatTap(stageProgress, stageHits, Date.now())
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
      setToast(`Sân khấu: ${hits}/${stageBeats} nhịp · +${earned} Xu`)
    }
  }

  function castLine() {
    const fish = fishTap(fishProgress, !shoeCaught, Date.now())
    if (!fish) {
      setFishResult('Splash! Trượt rồi.')
    } else {
      setFishResult(`${fish.name}: ${fish.line} +${fish.xu} Xu`)
      if (fish.id === 'shoe') setShoeCaught(true)
      setFishSessionXu((value) => value + fish.xu)
      onFish(fish.xu)
    }
    setFishRound((round) => round + 1)
  }

  function wish() {
    if (wallet.xu < 1) { setWishText('Cần 1 Xu để thả xuống hồ.'); return }
    onWish(); onStamp('wish'); setWishText(randomWish(Date.now()))
  }

  return (
    <>
      <div id="city-place-banner" className="city-place-banner" data-visible={banner} aria-hidden={!banner}>
        <strong><span className="city-zone-dot" data-zone={zone} aria-hidden="true" />{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {!fishing && !smash && !stage && passportUi}
      {awake && <div className="city-awake-pill" role="status">Tỉnh táo</div>}
      {toast && <div className="city-toast" role="status">{toast}</div>}
      {kite && <div className="city-kite" aria-hidden="true">🪁</div>}
      {busLine && <div className="city-bus-line" role="status">{busLine}</div>}
      {fishing && <div className="city-session-title" data-game="fishing">{fishPlace}</div>}
      {smash && <div className="city-session-title" data-game="sport">Khu thể thao</div>}
      {stage && <div className="city-session-title" data-game="stage">Sân khấu Bình Minh</div>}
      {fishing && (
        <div className="city-fish-overlay" role="dialog" aria-label="Câu cá">
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(fishProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{fishResult ?? 'Bấm khi vòng vào vùng xanh'}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={castLine}>Câu!</button>
            <button className="city-talk" type="button" onClick={() => { setFishing(false); setFishDone(fishSessionXu) }}>Xong</button>
            <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => { setFishing(false); setFishDone(fishSessionXu) }}>✕</button>
          </div>
        </div>
      )}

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
          <span className="city-action-verb">Nói chuyện</span>
          <span className="city-action-place">{info.label}</span>
        </button>
      )}

      {isShop && openSheet && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label={info.label}>
          <div id="city-shop-sheet" className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>{info.label}</h2>
              <span className="city-xu" aria-label={`Số Xu ${wallet.xu}`}>{wallet.xu} Xu</span>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={close}>✕</button>
            </header>

            {stop === 'grocery' && (
              <>
                <div className="city-product-list">
                  {groceryItems.map((item) => {
                    const afford = wallet.xu >= item.price
                    return (
                      <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                        onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
                        <span className="city-product-name">{item.name}</span>
                        <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
                        <span className="city-product-price" data-short={!afford}>{afford ? `${item.price} Xu` : 'Thiếu Xu'}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="city-npc-line">Anh Tí: {anhTiGreetings[greet % anhTiGreetings.length]}</p>
                <button className="city-talk" type="button" onClick={() => { setTalkTo('anh-ti'); setTalkTurn((turn) => turn + 1) }}>Nói chuyện</button>
              </>
            )}

            {stop === 'pho' && (phoChosen === null ? (
              <div className="city-product-list">
                {phoMenu.map((item) => {
                  const afford = wallet.xu >= item.price
                  return (
                    <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                      onClick={() => { if (!afford) return; onPho(item.id, item.price); setPhoChosen(item.id) }}>
                      <span className="city-product-name">{item.name}</span>
                      <span className="city-product-price" data-short={!afford}>{afford ? `${item.price} Xu` : 'Thiếu Xu'}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="city-bowl" aria-live="polite">
                <span className="city-bowl-art" aria-hidden="true">🍜</span>
                <strong>{phoMenu.find((item) => item.id === phoChosen)?.name}</strong>
                {phoAte ? (
                  <p className="city-npc-line">Ngon! {phoMenu.find((item) => item.id === phoChosen)?.gossip}</p>
                ) : (
                  <button className="city-action-pill" type="button" onClick={() => setPhoAte(true)}>Ăn</button>
                )}
              </div>
            ))}

            {stop === 'pho' && (
              <button className="city-talk" type="button" onClick={() => { setTalkTo('co-ba'); setTalkTurn((turn) => turn + 1) }}>Nói chuyện</button>
            )}

            {stop === 'cafe' && (
              <>
                <div className="city-product-list">
                  {cafeMenu.map((item) => {
                    const afford = wallet.xu >= item.price
                    return (
                      <button key={item.id} className="city-product" type="button" disabled={!afford} aria-disabled={!afford}
                        onClick={() => { if (!afford) return; onCafe(item); setCafeSipped(false) }}>
                        <span className="city-product-name">{item.name}</span>
                        <span className="city-product-price" data-short={!afford}>{afford ? `${item.price} Xu` : 'Thiếu Xu'}</span>
                      </button>
                    )
                  })}
                </div>
                <button className="city-action-pill" type="button" onClick={() => { setCafeSipped(true); setAwake(true) }}>
                  {cafeSipped ? 'Nhấp thêm' : 'Nhấp một ngụm'}
                </button>
                <p className="city-npc-line">Mây: ngồi chơi, mèo Sóng lon ton theo bạn đó.</p>
                <button className="city-talk" type="button" onClick={() => { setTalkTo('may'); setTalkTurn((turn) => turn + 1) }}>Nói chuyện</button>
              </>
            )}

            {stop === 'cho' && (
              <>
                {productList(marketItems)}
                <p className="city-npc-line">{marketGreetings[greet % marketGreetings.length]}</p>
              </>
            )}

            {stop === 'am-thuc' && (
              <>
                {productList(foodItems)}
                <p className="city-npc-line">{foodGreetings[greet % foodGreetings.length]}</p>
              </>
            )}
          </div>
        </div>
      )}

      {boardOpen && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label="Bảng tin">
          <div className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>Bảng tin</h2>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setBoardOpen(false)}>✕</button>
            </header>
            <ol className="city-quest-list">
              {questSteps.map((step, index) => (
                <li key={step.id} data-state={index < quest.step ? 'done' : index === quest.step ? 'active' : 'todo'}>
                  {index < quest.step ? '✓' : index === quest.step ? '▶' : '○'} {step.title}
                </li>
              ))}
            </ol>
            <button className="city-action-pill" type="button" onClick={wish}>Ước nguyện (1 Xu)</button>
            {wishText && <p className="city-npc-line" aria-live="polite">{wishText}</p>}
          </div>
        </div>
      )}

      {smash && (
        <div className="city-fish-overlay" role="dialog" aria-label="Tập đập cầu">
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(smashProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{smashLine ?? 'Bấm khi vòng vào vùng xanh'}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={smashNow}>Đập!</button>
            <button className="city-talk" type="button" onClick={() => { setTalkTo('keeper'); setTalkTurn((turn) => turn + 1) }}>Nói chuyện</button>
            <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setSmash(false)}>✕</button>
          </div>
        </div>
      )}

      {stage && (
        <div className="city-fish-overlay" role="dialog" aria-label="Sân khấu Bình Minh">
          <div className="city-fish-track" aria-hidden="true">
            <span className="city-fish-zone" />
            <span className="city-fish-marker" style={{ left: `${Math.round(stageProgress * 100)}%` }} />
          </div>
          <p className="city-npc-line">{stageLine ?? `Nhịp ${stageBeatsDone + 1}/${stageBeats} · bấm đúng vùng xanh`}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={stageNow}>Theo nhịp</button>
            <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setStage(false)}>✕</button>
          </div>
        </div>
      )}

      {entry && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label="Câu cá ở bờ sông">
          <div id="city-entry-card" className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>Câu cá ở bờ sông</h2>
              <span className="city-xu">🪙 {wallet.xu} Xu</span>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setEntry(false)}>✕</button>
            </header>
            <p className="city-npc-line">Mục tiêu: câu được cá trong vùng xanh.</p>
            <p className="city-npc-line">Điều khiển: Bấm khi vòng nằm trong vùng xanh.</p>
            <p className="city-npc-line">Thưởng: 2-5 Xu mỗi con cá.</p>
            <div className="city-dialogue-actions">
              <button className="city-action-pill" type="button" onClick={() => {
                setFishPlace(info.label)
                setEntry(false); setFishResult(null); setFishProgress(0); setFishSessionXu(0); setFishDone(null); setFishing(true)
              }}>Chơi</button>
              <button className="city-talk" type="button" onClick={() => setEntry(false)}>Để sau</button>
            </div>
          </div>
        </div>
      )}

      {fishDone !== null && (
        <div className="city-sheet-overlay" role="dialog" aria-modal="true" aria-label="Kết quả câu cá">
          <div className="city-shop-sheet">
            <header className="city-sheet-head">
              <h2>Hết buổi câu</h2>
              <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setFishDone(null)}>✕</button>
            </header>
            <p className="city-npc-line">Bạn câu được +{fishDone} Xu.</p>
            <div className="city-dialogue-actions">
              <button className="city-action-pill" type="button" onClick={() => {
                setFishDone(null); setFishResult(null); setFishProgress(0); setFishSessionXu(0); setFishing(true)
              }}>Chơi lại</button>
              <button className="city-talk" type="button" onClick={() => setFishDone(null)}>Về phố</button>
            </div>
          </div>
        </div>
      )}

      {npc && (
        <div id="city-dialogue-card" className="city-dialogue" role="dialog" aria-modal="false" aria-label={`Nói chuyện với ${npc.name}`}>
          <strong>{npc.name}</strong>
          <p>{npcLine(npc, talkTurn)}</p>
          <div className="city-dialogue-actions">
            {npc.id === 'ba-sau' && !quest.done && questSteps[quest.step]?.id === 'deliver' && (
              <button className="city-action-pill" type="button" onClick={() => {
                onAdvance('deliver')
                onStamp('visit')
                setToast('Bà Sáu cảm ơn bánh mì của cháu')
                setTalkTo(null)
              }}>Đưa bánh mì cho bà</button>
            )}
            <button className="city-action-pill" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>Tiếp</button>
            <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setTalkTo(null)}>✕</button>
          </div>
        </div>
      )}
    </>
  )
}
