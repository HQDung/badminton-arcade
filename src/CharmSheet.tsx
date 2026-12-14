import { useEffect, useRef, useState } from 'react'
import { charmCell, charms, gear, pairs, type Gear, type Loadout } from './fishingCharms'
import { pondStages } from './pond.hot'

export function CharmIcon({ id, atlas, gold, rodCell }: { rodCell?: number, id: number, atlas: string, gold?: boolean }) {
  const i = rodCell ?? charmCell(id)
  return <i aria-hidden="true" className="charm-icon" data-gold={gold}
    style={atlas ? { backgroundImage: 'url(' + atlas + ')', backgroundPosition: (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 100 / 7 + '%' } : {}}>
    {!atlas && (charms[id-1]?.[0][0] ?? '✦')}
  </i>
}

export function CharmSheet({ pond, equipped, atlas, stage, close, apply }: {
  pond: number[], equipped: Gear, atlas: string, stage: number, close(): void, apply(ids: Loadout): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [slot, select] = useState(0)
  const [ids, set] = useState(equipped.ids)
  const draft = gear(pond, ids, equipped.tuning, equipped.disabledPair)
  const level = pondStages[stage - 1]
  const changed = ids.some((id,i) => id !== equipped.ids[i])
  const changes = ids.flatMap((id,i) => {
    const old = equipped.ids[i]
    return old === id ? [] : [(old ? charms[old-1][0] : 'Empty') + ' → ' + (id ? charms[id-1][0] : 'Empty')]
  })
  const groups = [
    ['Hook & aim', [1,7,15,17,19]], ['Reel & streak', [2,5,8,9,11,18,20,22]],
    ['Perfect & time', [4,6,10,12,21,25]], ['Boss', [3,13,14,16,23,24]],
  ] as const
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
  const icon = (id: number) => <CharmIcon id={id} atlas={atlas} gold={pond[id * 4 - 1] === 3}/>
  return <dialog className="charm-sheet" ref={dialog} onCancel={close} aria-label="Adventure charms">
    <header><b><CharmIcon id={0} rodCell={draft.rodCell} atlas={atlas}/> {draft.rod} · +{(draft.count * .4).toFixed(1)}% reel</b>
      <button onClick={close}>{draft.count ? 'Cancel' : 'Close'}</button></header>
    {draft.count === 0 ? <>
      <strong>Adventure upgrades</strong>
      <small>Beat Giant Koi in Stage 4 to upgrade your rod and unlock your first charm slot.</small>
      <b>{icon(1)} {charms[0][0]} · {charms[0][1]}</b>
      <small>Each new boss charm adds 0.4% reel speed. Unlock more slots at Stages 12 and 24.</small>
    </> : <>
    <small>Stage {stage} · {level.goal}{level.target > 1 && ' ×' + level.target} · {level.seconds}s {level.hazard && '· ' + level.hazard}</small>
    <div className="gear-slots">{[4,12,24].map((unlock,i) => {
      const id = ids[i]
      return <button key={unlock} aria-pressed={slot === i} disabled={i >= ids.length} onClick={() => select(i)}>
        {id ? <>{icon(id)}{charms[id-1][0]}</> : i < ids.length ? 'Empty' : '🔒 Stage ' + unlock}
      </button>
    })}</div>
    <strong aria-live="polite">{equipped.pair && equipped.pair !== draft.pair && 'Lose ' + equipped.pair[2] + ' · '}
      {draft.pair ? draft.pair[2] + ' · ' + draft.pair[3] : 'Select a slot, then a charm'}</strong>
    {changed && <small aria-live="polite">{changes.join(' · ')}</small>}
    <div className="gear-choices">{groups.map(([title, group]) => {
      const owned = group.filter(id => draft.owned.includes(id))
      if (!owned.length) return null
      return <section key={title}><h3>{title}</h3>{owned.map(id => {
          const [name, effect] = charms[id - 1]
          const pair = pairs.find(([a,b,label]) => equipped.disabledPair !== label && (a === id || b === id))
          const partner = pair && (pair[0] === id ? pair[1] : pair[0])
          const inactive = (title === 'Boss' && !level.boss) ||
            (id === 13 && !level.coast) || ([14,23].includes(id) && !level.coast?.rehook) ||
            (id === 19 && !level.tool) || (id === 20 && level.hazard !== 'bomb' && !(level.tool && ids.includes(19))) ||
            (id === 5 && level.hazard !== 'tire' && level.hazard !== 'can' && !(stage >= 41 && !level.boss && stage !== 59)) ||
            (level.boss && level.coast && ([2,4,6,8,9,11,12,21,22].includes(id) ||
              id === 7 && !level.coast.rehook || id === 17 && !ids.includes(18) || id === 15 && !ids.includes(24) || id === 1 && !ids.includes(3)))
          return <button key={id} data-match={!!partner && ids.includes(partner)} aria-pressed={ids.includes(id)} onClick={() => ids.includes(id) ? select(ids.indexOf(id)) : replace(id)}>
            {icon(id)}<span><b>{name}{inactive && ' · Inactive here'}</b>{effect}
              {partner && <small>+ {charms[partner - 1][0]} · {pair[2]}{!draft.owned.includes(partner) && ' · Stage ' + partner * 4}</small>}</span>
            {ids.includes(id) && '✓'}
          </button>
      })}</section>
    })}</div>
    <footer><button onClick={() => set(equipped.ids)}>Undo</button>
      <button onClick={() => replace(null)}>Remove</button>
      <button className="primary" onClick={() => apply(draft.ids)}>Equip</button></footer>
    </>}
  </dialog>
}

export function CharmBook({ equipped, pond, atlas, play }: {
  equipped: Gear, pond: number[], atlas: string, play(stage: number): void
}) {
  const gold = equipped.owned.filter(id => pond[id*4-1] === 3)
  const unlocked = pairs.filter(([a,b]) => equipped.owned.includes(a) && equipped.owned.includes(b))
  return <section className="charm-book">
    <h3>{equipped.rod} · {equipped.count}/25 charms</h3>
    <p>{gold.length}/25 gold · {unlocked.length}/12 pairs</p>
    {equipped.owned.length === 0 && <p>Land Giant Koi in Stage 4 to unlock your first charm.</p>}
    {equipped.owned.map(id => <button key={id} disabled={!pond[id*4-2]} onClick={() => play(id*4)}>
      <CharmIcon id={id} atlas={atlas} gold={gold.includes(id)}/>
      <span><b>{charms[id-1][0]}{gold.includes(id) && ' · Gold'}</b>{charms[id-1][1]}
        <small>Replay {id*4} · {pondStages[id*4-1].name} ›</small></span>
    </button>)}
    {unlocked.map(([a,b,name,description]) => <p key={name}><b>{name}</b> · {charms[a-1][0]} + {charms[b-1][0]}<br/>{description}</p>)}
  </section>
}
