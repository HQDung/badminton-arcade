import { useEffect, useState } from 'react'
import { cityStops, type CityStop } from './walkmap'
import { anhTiGreetings, cafeMenu, groceryItems, phoMenu, type Owned, type PhoChoice, type ShopItem, type Wallet } from './cityGame'

const shopStops: readonly CityStop[] = ['grocery', 'pho', 'cafe']

type CityUiProps = {
  stop: CityStop | null
  wallet: Wallet
  owned: Owned
  onBuy: (item: ShopItem) => void
  onPho: (choice: PhoChoice, price: number) => void
  onCafe: (item: ShopItem) => void
}

export function CityUi({ stop, wallet, owned, onBuy, onPho, onCafe }: CityUiProps) {
  const [banner, setBanner] = useState(false)
  const [openSheet, setOpenSheet] = useState(false)
  const [greet, setGreet] = useState(0)
  const [phoChosen, setPhoChosen] = useState<PhoChoice | null>(null)
  const [phoAte, setPhoAte] = useState(false)
  const [cafeSipped, setCafeSipped] = useState(false)
  const [awake, setAwake] = useState(false)

  // Banner fades after 2s; the sheet resets whenever the player leaves the stop.
  useEffect(() => {
    if (!stop) { setBanner(false); return }
    setBanner(true)
    const id = window.setTimeout(() => setBanner(false), 2000)
    return () => window.clearTimeout(id)
  }, [stop])

  useEffect(() => {
    setOpenSheet(false)
    setPhoChosen(null)
    setPhoAte(false)
    setCafeSipped(false)
  }, [stop])

  useEffect(() => {
    if (!awake) return
    const id = window.setTimeout(() => setAwake(false), 180_000)
    return () => window.clearTimeout(id)
  }, [awake])

  if (!stop) return null
  const info = cityStops[stop]
  const isShop = shopStops.includes(stop)
  const close = () => setOpenSheet(false)

  return (
    <>
      <div id="city-place-banner" className="city-place-banner" data-visible={banner} aria-hidden={!banner}>
        <strong>{info.label}</strong>
        <span>{info.tagline}</span>
      </div>

      {awake && <div className="city-awake-pill" role="status">Tỉnh táo</div>}

      {isShop && !openSheet && (
        <button id="city-action-pill" className="city-action-pill" type="button" onClick={() => setOpenSheet(true)}>
          {info.pill}
        </button>
      )}

      {openSheet && isShop && (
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
                      <button key={item.id} className="city-product" type="button" disabled={!afford}
                        aria-disabled={!afford}
                        onClick={() => { if (!afford) return; onBuy(item); setGreet((value) => value + 1) }}>
                        <span className="city-product-name">{item.name}</span>
                        <span className="city-product-owned">×{owned[item.id] ?? 0}</span>
                        <span className="city-product-price" data-short={!afford}>{afford ? `${item.price} Xu` : 'Thiếu Xu'}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="city-npc-line">Anh Tí: {anhTiGreetings[greet % anhTiGreetings.length]}</p>
              </>
            )}

            {stop === 'pho' && (phoChosen === null ? (
              <div className="city-product-list">
                {phoMenu.map((item) => {
                  const afford = wallet.xu >= item.price
                  return (
                    <button key={item.id} className="city-product" type="button" disabled={!afford}
                      aria-disabled={!afford}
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

            {stop === 'cafe' && (
              <>
                <div className="city-product-list">
                  {cafeMenu.map((item) => {
                    const afford = wallet.xu >= item.price
                    return (
                      <button key={item.id} className="city-product" type="button" disabled={!afford}
                        aria-disabled={!afford}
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
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
