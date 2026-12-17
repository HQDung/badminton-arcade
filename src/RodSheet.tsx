import { previewRod } from './rodArt.hot'
import { stageNumber } from './adventure'
import { useEffect, useRef, useState } from 'react'
import { nextRod, rods, rodCells, rodRequirements, type Gear } from './fishingRods'

export function GearIcon({ cell: i, atlas, fallback }: { cell: number, atlas: string, fallback: string }) {
  return <i aria-hidden="true" className="gear-icon"
    style={atlas ? { backgroundImage: 'url(' + atlas + ')', backgroundPosition: (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 100 / 7 + '%' } : {}}>
    {!atlas && fallback}
  </i>
}

export function RodSheet({ badges, equipped, atlas, stage, close, apply, image, reduced }: {
  badges: readonly number[], equipped: Gear, atlas: string, stage: number, close(): void, apply(skin: number): void
  image?: HTMLCanvasElement, reduced: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [skin, choose] = useState(equipped.rodId)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !image) return
    let frame = 0
    const start = performance.now()
    function paint(now: number) {
      previewRod(ctx!, image!, skin, reduced ? 0 : Math.max(0, now - start) / 1000)
      if (!reduced) frame = requestAnimationFrame(paint)
    }
    paint(start)
    return () => cancelAnimationFrame(frame)
  }, [image, reduced, skin])
  useEffect(() => {
    const opener = document.activeElement
    const node = dialog.current!
    node.showModal()
    return () => {
      node.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return <dialog className="rod-sheet" ref={dialog} onCancel={close} aria-label="Adventure rods">
    <header><b>Rods</b><small>Stage {stageNumber(stage)}</small>
      <button onClick={close}>Cancel</button></header>
    <div className="rod-display">
      {image ? <canvas width="600" height="416" ref={canvas} aria-label={rods[skin]}/> :
        <span aria-hidden="true" style={{ fontSize: 64 }}>{['🎣', '🏗️', '🖐️', '🐸', '🛸', '🕹️'][skin]}</span>}
      <strong>{rods[skin]}</strong>
    </div>
    <div className="rod-grid">{rods.map((name, i) =>
      <button key={name} aria-pressed={skin === i} disabled={equipped.count < rodRequirements[i]}
        aria-label={equipped.count < rodRequirements[i] ? 'Locked rod ' + (i + 1) : undefined} onClick={() => choose(i)}>
        <GearIcon fallback={name[0]} cell={rodCells[i]} atlas={atlas}/>
        {equipped.count >= rodRequirements[i] && name}
      </button>)}</div>
    <footer>
      <small>Style only · {nextRod(badges, equipped.count)}</small>
      <button className="primary" onClick={() => apply(skin)}>Equip</button>
    </footer>
  </dialog>
}
