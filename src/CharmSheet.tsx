import { canPlay, rewardStages, slotStages, stageNumber } from './adventure'
import { useEffect, useRef, useState } from 'react'
import { autoEquip, charmScore, charmCell, charms, gear, pairs, type Gear, type Loadout } from './fishingCharms'
import { pondStages } from './pond.hot'

export function CharmIcon({ id, atlas, gold, rodCell }: { rodCell?: number, id: number, atlas: string, gold?: boolean }) {
  const i = rodCell ?? charmCell(id)
  return <i aria-hidden="true" className="charm-icon" data-gold={gold}
    style={atlas ? { backgroundImage: 'url(' + atlas + ')', backgroundPosition: (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 100 / 7 + '%' } : {}}>
    {!atlas && (charms[id-1]?.[0][0] ?? '✦')}
  </i>
}

export function CharmSheet({ equipped, atlas, stage, close, apply }: {
  equipped: Gear, atlas: string, stage: number, close(): void, apply(ids: Loadout): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [slot, select] = useState(0)
  const [ids, set] = useState(equipped.ids)
  const draft = gear(equipped.ranks, ids, equipped.tuning, equipped.disabledPair)
  const selected = ids[slot]
  const partner = selected && pairs.find(([a,b,label]) => label !== equipped.disabledPair && (a === selected || b === selected))
  const other = partner && (partner[0] === selected ? partner[1] : partner[0])
  function replace(id: number | null) {
    set(ids.map((old, index) => index === slot ? id : old))
  }
  useEffect(() => {
    const opener = document.activeElement
    const node = dialog.current!
    node.showModal()
    return () => {
      node.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  const icon = (id: number) => <CharmIcon id={id} atlas={atlas} gold={equipped.ranks[id - 1] === 3}/>
  return <dialog className="charm-sheet" ref={dialog} onCancel={close} aria-label="Adventure charms">
    <header><b>Equip Charms</b><small>Stage {stageNumber(stage)}</small>
      <button onClick={close}>{draft.count ? 'Cancel' : 'Close'}</button></header>
    {!draft.count ? <>
      <strong>{icon(1)} Golden Scale</strong>
      <small>Clear Stage 3 to unlock your first charm. New slots open at Stages 10 and 21.</small>
    </> : <>
      <header><b><CharmIcon id={0} rodCell={draft.rodCell} atlas={atlas}/>{draft.rod}</b>
        <button className="gear-auto" onClick={() => { set(autoEquip(equipped, stage)); select(0) }}>✦ Auto Equip</button>
      </header>
      <div className="gear-slots">{slotStages.map((unlock,i) => {
        const id = ids[i]
        return <button key={unlock} aria-label={'Slot ' + (i + 1) + (id ? ' · ' + charms[id-1][0] : '')}
          aria-pressed={slot === i} disabled={i >= ids.length} onClick={() => select(i)}>
          {id ? icon(id) : i < ids.length ? 'Empty' : '🔒 Stage ' + unlock}
        </button>
      })}</div>
      <header><b>Collection</b><small>{draft.owned.length} / {charms.length}</small></header>
      <div className="gear-choices">{draft.owned.map(id =>
        <button key={id} aria-label={charms[id-1][0]} title={charms[id-1][0]}
          aria-pressed={ids.includes(id)} data-inactive={!charmScore(id, stage, ids, equipped.disabledPair)}
          onClick={() => ids.includes(id) ? select(ids.indexOf(id)) : replace(id)}>{icon(id)}</button>
      )}</div>
      <div className="gear-detail" aria-live="polite">
        {selected ? <>
          <strong>{charms[selected-1][0]}{!charmScore(selected, stage, ids, equipped.disabledPair) && ' · Inactive here'}</strong>
          <small>{charms[selected-1][1]}</small>
          {partner && other && <small>{draft.pair === partner ? '✓ ' + partner[2] + ' · ' + partner[3] :
            '+ ' + charms[other-1][0] + ' · ' + partner[2] + (draft.owned.includes(other) ? '' : ' · Stage ' + stageNumber(rewardStages[other-1]))}</small>}
        </> : <small>Choose a charm for slot {slot + 1}</small>}
      </div>
      <footer><button disabled={!selected} onClick={() => replace(null)}>Remove</button>
        <button className="primary" onClick={() => apply(draft.ids)}>Apply</button></footer>
    </>}
  </dialog>
}

export function CharmBook({ equipped, pond, atlas, play }: {
  equipped: Gear, pond: number[], atlas: string, play(stage: number): void
}) {
  const gold = equipped.owned.filter(id => equipped.ranks[id-1] === 3)
  const unlocked = pairs.filter(([a,b]) => equipped.owned.includes(a) && equipped.owned.includes(b))
  return <section className="charm-book">
    <h3>{equipped.rod} · {equipped.count}/25 charms</h3>
    <p>{gold.length}/25 gold · {unlocked.length}/12 pairs</p>
    {equipped.owned.length === 0 && <p>Clear Stage 3 to unlock your first charm.</p>}
    {equipped.owned.map(id => <button key={id} disabled={!canPlay(pond, rewardStages[id-1])} onClick={() => play(rewardStages[id-1])}>
      <CharmIcon id={id} atlas={atlas} gold={gold.includes(id)}/>
      <span><b>{charms[id-1][0]}{gold.includes(id) && ' · Gold'}</b>{charms[id-1][1]}
        <small>Stage {stageNumber(rewardStages[id-1])} · {pondStages[rewardStages[id-1]-1].name} ›</small></span>
    </button>)}
    {unlocked.map(([a,b,name,description]) => <p key={name}><b>{name}</b> · {charms[a-1][0]} + {charms[b-1][0]}<br/>{description}</p>)}
  </section>
}
