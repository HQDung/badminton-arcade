import { previewRod } from '../rendering/art/rodArt.hot'
import { rewardStages, stageNumber } from '../modes/pond/adventure'
import { fishingCopy, type Locale } from '../i18n/fishingI18n'
import { useEffect, useRef, useState } from 'react'
import { gearAtlasRows } from '../rendering/gearAtlas'
import { nextRod, nextRodIndex, rodUnlockOrder, rodUnlockStage, rods, rodCells, rodPassiveInfo, rodRequirements, type Gear } from '../gameplay/fishingRods'

export function GearIcon({ cell: i, atlas, fallback }: { cell: number, atlas: string, fallback: string }) {
  return <i aria-hidden="true" className="gear-icon"
    style={atlas ? {
      backgroundImage: 'url(' + atlas + ')',
      backgroundPosition: (i % 4 * 100 / 3) + '% ' + Math.floor(i / 4) * 100 / (gearAtlasRows - 1) + '%',
      ...(i === 26 ? { transform: 'translateX(11.7%)' } : {}),
    } : {}}>
    {!atlas && fallback}
  </i>
}

export function RodSheet({ badges, equipped, atlas, stage, close, apply, image, reduced, initialSkin, locale = 'en' }: {
  badges: readonly number[], equipped: Gear, atlas: string, stage: number, close(): void, apply(skin: number): void
  image?: HTMLCanvasElement, reduced: boolean, initialSkin?: number, locale?: Locale
}) {
  const copy = fishingCopy(locale)
  const dialog = useRef<HTMLDialogElement>(null)
  const [skin, choose] = useState(initialSkin ?? equipped.rodId)
  const canvas = useRef<HTMLCanvasElement>(null)
  const activeInfo = rodPassiveInfo(skin, locale)
  const nextIdx = nextRodIndex(equipped.count)
  const nextStage = nextIdx >= 0 ? rodUnlockStage(badges, equipped.count, nextIdx) : 0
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
  return <dialog className="rod-sheet" ref={dialog} onCancel={close} aria-label={copy.rods.dialogAria}>
    <header>
      <b>{copy.rods.title}</b>
      <small>{copy.rods.stage(stageNumber(stage) || 1)}</small>
      <button onClick={close}>{copy.buttons.cancel}</button>
    </header>
    <div className="rod-display">
      {image ? <canvas width="600" height="416" ref={canvas} aria-label={rods[skin]}/> :
        <span aria-hidden="true" style={{ fontSize: 64 }}>{['🎣', '🏗️', '🖐️', '🐸', '🛸', '🕹️', '💣', '🕊️'][skin] ?? rods[skin][0]}</span>}
      <strong>{rods[skin]}</strong>
      <span className="rod-passive-role">{activeInfo.role}</span>
      <small className="rod-passive-summary">{activeInfo.summary}</small>
    </div>
    <div className="rod-grid">{rodUnlockOrder().map(i => {
      const name = rods[i]
      const unlocked = equipped.count >= rodRequirements[i]
      const unlockStage = i > 0 ? rodUnlockStage(badges, equipped.count, i) : 1
      const info = rodPassiveInfo(i, locale)
      return <button key={name} aria-pressed={skin === i} disabled={!unlocked}
        aria-label={!unlocked ? copy.rods.lockedAria(i + 1, unlockStage) : `${name} · ${info.role}`} onClick={() => choose(i)}>
        <GearIcon fallback={name[0]} cell={rodCells[i]} atlas={atlas}/>
        <span>{name}</span>
        {unlocked
          ? <small className="rod-grid-short">{info.short}</small>
          : <small>{copy.rods.unlockAtStage(unlockStage)}</small>}
      </button>
    })}</div>
    <small className="rod-unlock-note">
      {nextIdx >= 0 ? copy.rods.nextUnlock(rods[nextIdx], nextStage) : copy.rods.allUnlocked}
    </small>
    <footer>
      <small>{activeInfo.role} · {nextRod(badges, equipped.count, locale)}</small>
      <button className="primary" onClick={() => apply(skin)}>{copy.buttons.equip}</button>
    </footer>
  </dialog>
}
