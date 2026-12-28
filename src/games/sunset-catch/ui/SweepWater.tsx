import { useEffect, useRef, useState } from 'react'
import fishUrl from '../../../assets/fishing/flat/fish.webp?no-inline'
import { fishingWidth } from '../gameplay/fishing.hot'
import { shallowMs, sweepCenter, sweepDiveMs, sweepLayer, sweepPositions, sweepRadius, sweepSchool, type SweepTrial } from '../modes/pond/sweepTrial'
import { paintFish, paintSpot } from '../rendering/art/fishingFishArt.hot'

export const sweepReelMs = 360
const surface = 38
const shallow = 100
const deep = 196
const height = 242
const pond = { spot: 'pond', event: null, stage: 1 } as const
const hookX = fishingWidth * sweepCenter / 100

export type SweepCatch = { time: number; fish: number; blocked: boolean; hook: number }

export function sweepHookDepth(trial: SweepTrial) {
  if (trial.castAt === null) return surface
  const elapsed = trial.time - trial.castAt
  if (elapsed <= shallowMs) return surface + (shallow - surface) * Math.max(0, elapsed) / shallowMs
  return shallow + (deep - shallow) * Math.min(1, (elapsed - shallowMs) / (sweepDiveMs - shallowMs))
}

export function SweepWater({ trial, catchResult, reduced, shallowLabel, deepLabel, resultLabel }: {
  trial: SweepTrial; catchResult?: SweepCatch; reduced: boolean; shallowLabel: string; deepLabel: string; resultLabel: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const measure = () => {
      const bounds = target.getBoundingClientRect()
      setSize({ width: bounds.width, height: bounds.height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  const [fallback, setFallback] = useState(false)
  const [sprite, setSprite] = useState<HTMLImageElement>()
  useEffect(() => {
    if (typeof Image === 'undefined') return
    const image = new Image()
    image.onload = () => setSprite(image)
    image.src = fishUrl
    return () => { image.onload = null }
  }, [])
  useEffect(() => {
    const target = canvas.current
    if (!target || !size.width || !size.height) return
    const ctx = target.getContext('2d')
    if (!ctx) { setFallback(true); return }
    const dpr = window.devicePixelRatio || 1
    const widthPx = Math.round(size.width * dpr)
    const heightPx = Math.round(size.height * dpr)
    if (target.width !== widthPx) target.width = widthPx
    if (target.height !== heightPx) target.height = heightPx
    const xScale = size.width / fishingWidth
    const yScale = size.height / height
    const unit = Math.min(xScale, yScale)
    const fx = unit / xScale
    const fy = unit / yScale
    ctx.setTransform(widthPx / fishingWidth, 0, 0, heightPx / height, 0, 0)
    ctx.clearRect(0, 0, fishingWidth, height)
    const time = trial.time + trial.phaseOffset
    const positions = sweepPositions(time)
    const ahead = sweepPositions(time + 20)
    const school = sweepSchool(time)
    paintSpot(ctx, pond, surface, height - surface, reduced ? 0 : time / 1000)
    const frame = reduced ? 0 : Math.floor(time / 140) % 2
    const drawFish = (kind: 'minnow' | 'gold' | 'boot', pct: number, y: number, direction: number, size: number) => {
      ctx.save()
      ctx.translate(fishingWidth * pct / 100, y)
      ctx.scale(fx, fy)
      paintFish(ctx, { kind, direction }, 0, 0, sprite ?? null, size, frame)
      ctx.restore()
    }

    if (trial.shallowSchool !== school) drawFish('minnow', positions.shallow, shallow, Math.sign(ahead.shallow - positions.shallow) || 1, 1.45)
    if (trial.deepSchool !== school) {
      const direction = Math.sign(ahead.deep - positions.deep) || 1
      drawFish('gold', positions.deep + 2.2 * direction, deep + 9, direction, 1.35)
      drawFish('gold', positions.deep - 2.2 * direction, deep - 9, direction, 1.2)
    }
    drawFish('boot', positions.obstacle, deep + 16, 1, 1.55)

    const reel = catchResult ? Math.max(0, (trial.time - catchResult.time) / sweepReelMs) : 1
    const reeling = catchResult && reel < 1 && !reduced
    if (trial.castAt === null && !reeling) return
    const hook = trial.castAt !== null ? sweepHookDepth(trial) : surface + ((reeling ? catchResult.hook : surface) - surface) * (1 - reel)
    ctx.beginPath()
    ctx.moveTo(hookX, 0)
    ctx.lineTo(hookX, hook)
    ctx.strokeStyle = '#fff7d3'
    ctx.lineWidth = 3 * fx
    ctx.stroke()
    ctx.save()
    ctx.translate(hookX, hook)
    ctx.scale(fx, fy)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(0, 12, 9, 10)
    ctx.lineTo(13, 5)
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#ffb681'
    ctx.beginPath()
    ctx.ellipse(hookX, surface, 7 * fx, 4 * fy, 0, 0, 2 * Math.PI)
    ctx.fill()
    if (trial.castAt === null && catchResult?.fish) {
      for (let i = 0; i < catchResult.fish; i++) {
        drawFish(i === 0 ? 'minnow' : 'gold', sweepCenter + (i - 1) * 3, hook + 9 + i * 7, 1, 0.9)
      }
    }
  }, [trial, catchResult, reduced, sprite, size])

  const time = trial.time + trial.phaseOffset
  const positions = sweepPositions(time)
  const school = sweepSchool(time)

  const layer = trial.castAt === null ? undefined : sweepLayer(trial)
  const showResult = catchResult && trial.time - catchResult.time < 600

  return <div className="sweep-water" data-casting={trial.castAt !== null} aria-hidden="true">
    {(trial.preview || trial.castAt !== null) && <div className="sweep-lane" style={{ left: sweepCenter - sweepRadius + '%', width: sweepRadius * 2 + '%' }} />}
    <canvas ref={canvas} width={fishingWidth} height={height} />
    {fallback && <>
      {trial.shallowSchool !== school && <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" data-kind="minnow" className="sweep-marker" style={{ left: positions.shallow + '%', top: shallow / height * 100 + '%' }}><circle cx="8" cy="8" r="4" /></svg>}
      {trial.deepSchool !== school && <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" data-kind="gold" className="sweep-marker" style={{ left: positions.deep + '%', top: deep / height * 100 + '%' }}><circle cx="4" cy="8" r="3" /><circle cx="12" cy="8" r="3" /></svg>}
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="sweep-marker" style={{ left: positions.obstacle + '%', top: (deep + 16) / height * 100 + '%' }}><path d="M8 2 14 8 8 14 2 8Z" /></svg>
      {trial.castAt !== null && <span className="sweep-fallback-line" style={{ height: sweepHookDepth(trial) / height * 100 + '%' }} />}
    </>}
    <span className="sweep-layer" data-active={layer === 'shallow'}>{shallowLabel}</span>
    <span className="sweep-layer sweep-layer-deep" data-active={layer === 'deep'}>{deepLabel}</span>
    {showResult && <span className="sweep-reel-result" data-caught={catchResult.fish > 0}
      style={{ top: catchResult.hook / height * 100 + '%' }}>{resultLabel}</span>}
  </div>
}
