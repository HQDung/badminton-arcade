import { previewRod } from './rodArt.hot'
import { stageNumber } from './adventure'
import { useEffect, useRef, useState } from 'react'
import { nextRod, rods, rodCells, rodPassiveInfo, rodRequirements, type Gear } from './fishingRods'

export function GearIcon({ cell: i, atlas, fallback }: { cell: number, atlas: string, fallback: string }) {
  return <i aria-hidden="true" className="gear-icon"
    style={atlas ? { backgroundImage: 'url(' + atlas + ')', backgroundPosition: (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 100 / 7 + '%' } : {}}>
    {!atlas && fallback}
  </i>
}

export function RodSheet({ badges, equipped, atlas, stage, close, apply, image, reduced, initialSkin }: {
  badges: readonly number[], equipped: Gear, atlas: string, stage: number, close(): void, apply(skin: number): void
  image?: HTMLCanvasElement, reduced: boolean, initialSkin?: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [skin, choose] = useState(initialSkin ?? equipped.rodId)
  const canvas = useRef<HTMLCanvasElement>(null)
  const lang = document.documentElement.lang === 'vi' ? 'vi' : 'en'
  const vi = lang === 'vi'
  const activeInfo = rodPassiveInfo(skin, lang)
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
  return <dialog className="rod-sheet" ref={dialog} onCancel={close} aria-label={vi ? 'Cần câu phiêu lưu' : 'Adventure rods'}>
    <header><b>{vi ? 'Cần câu' : 'Rods'}</b><small>{vi ? 'Màn' : 'Stage'} {stageNumber(stage) || 1}</small>
      <button onClick={close}>{vi ? 'Đóng' : 'Cancel'}</button></header>
    <div className="rod-display">
      {image ? <canvas width="600" height="416" ref={canvas} aria-label={rods[skin]}/> :
        <span aria-hidden="true" style={{ fontSize: 64 }}>{['🎣', '🏗️', '🖐️', '🐸', '🛸', '🕹️'][skin]}</span>}
      <strong>{rods[skin]}</strong>
      <span className="rod-passive-role">{activeInfo.role}</span>
      <small className="rod-passive-summary">{activeInfo.summary}</small>
    </div>
    <div className="rod-grid">{rods.map((name, i) => {
      const unlocked = equipped.count >= rodRequirements[i]
      const info = rodPassiveInfo(i, lang)
      return <button key={name} aria-pressed={skin === i} disabled={!unlocked}
        aria-label={!unlocked ? (vi ? 'Chưa mở khóa cần ' : 'Locked rod ') + (i + 1) : `${name} · ${info.role}`} onClick={() => choose(i)}>
        <GearIcon fallback={name[0]} cell={rodCells[i]} atlas={atlas}/>
        {unlocked && <><span>{name}</span><small className="rod-grid-short">{info.short}</small></>}
      </button>
    })}</div>
    <footer>
      <small>{activeInfo.role} · {nextRod(badges, equipped.count)}</small>
      <button className="primary" onClick={() => apply(skin)}>{vi ? 'Trang bị' : 'Equip'}</button>
    </footer>
  </dialog>
}
