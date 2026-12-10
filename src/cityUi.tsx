import { useEffect, useState } from 'react'
import { cityStops, type CityStop } from './walkmap'
import {
  anhTiGreetings, cafeMenu, groceryItems, npcLine, npcRoster, phoMenu, questChipText, questSteps,
  randomWish, stampCount, stampLabels, stampOrder,
  type NpcId, type Owned, type Passport, type PhoChoice, type QuestState, type QuestStepId,
  type ShopItem, type StampId, type Wallet,
} from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cafe']
const activityStops: readonly CityStop[] = ['garden', 'park', 'square']
const npcStops = new Set<CityStop>(['ba-sau', 'ong-tu', 'bin', 'chi-che'])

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
}

export function CityUi({ stop, wallet, owned, quest, passport, onBuy, onPho, onCafe, onAdvance, onStamp, onWish }: CityUiProps) {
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
  const [toast, setToast] = useState<string | null>(null)
  const [kite, setKite] = useState(false)
  const [wishText, setWishText] = useState<string | null>(null)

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

  const npcStopMap: Partial<Record<CityStop, NpcId>> = { 'ba-sau': 'ba-sau', 'ong-tu': 'ong-tu', bin: 'bin', 'chi-che': 'chi-che' }
  // The quest chip and passport button must stay reachable while just walking.
  const passportUi = (
    <>
      {!quest.done && <div className="city-quest-chip" role="status">{questChipText(quest)}</div>}
      <button className="city-passport-button" type="button" onClick={() => setPassportOpen(true)} aria-label="Mở sổ Bình Minh">
        📖 {stampCount(passport)}/8
      </button>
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
  const isShop = shopStops.includes(stop)
  const isActivity = activityStops.includes(stop)
  const close = () => setOpenSheet(false)
  const npc = talkTo ? npcRoster.find((entry) => entry.id === talkTo) : undefined

  function openStop() {
    if (stop === 'garden') {
      onAdvance('flower'); onStamp('flower'); setToast('Hái được 1 hoa')
    } else if (stop === 'park') {
      onAdvance('kite'); onStamp('park'); setKite(true); setToast('Diều bay cao!')
      window.setTimeout(() => setKite(false), 3200)
    } else if (stop === 'square') {
      setBoardOpen(true)
    } else {
      setOpenSheet(true)
    }
  }

  function wish() {
    if (wallet.xu < 1) { setWishText('Cần 1 Xu để thả xuống hồ.'); return }
    onWish(); onStamp('wish'); setWishText(randomWish(Date.now()))
  }

  return (
    <>
      <div id="city-place-banner" className="city-place-banner" data-visible={banner} aria-hidden={!banner}>
        <strong>{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {passportUi}
      {awake && <div className="city-awake-pill" role="status">Tỉnh táo</div>}
      {toast && <div className="city-toast" role="status">{toast}</div>}
      {kite && <div className="city-kite" aria-hidden="true">🪁</div>}

      {isShop || isActivity ? (
        !openSheet && !boardOpen && (
          <button id="city-action-pill" className="city-action-pill" type="button" onClick={openStop}>{info.pill}</button>
        )
      ) : null}

      {npcId && !talkTo && (
        <button id="city-action-pill" className="city-action-pill" type="button"
          onClick={() => { setTalkTo(npcId); setTalkTurn((turn) => turn + 1) }}>Nói chuyện</button>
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

      {npc && (
        <div id="city-dialogue-card" className="city-dialogue" role="dialog" aria-modal="false" aria-label={`Nói chuyện với ${npc.name}`}>
          <strong>{npc.name}</strong>
          <p>{npcLine(npc, talkTurn)}</p>
          <div className="city-dialogue-actions">
            <button className="city-action-pill" type="button" onClick={() => setTalkTurn((turn) => turn + 1)}>Tiếp</button>
            <button className="city-sheet-close" type="button" aria-label="Đóng" onClick={() => setTalkTo(null)}>✕</button>
          </div>
        </div>
      )}
    </>
  )
}
