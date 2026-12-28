import { useEffect, useRef, useState } from 'react'
import { starGoals } from '../gameplay/fishing.hot'
import { pondStages } from '../modes/pond/pond.hot'
import { bakeCoast } from '../rendering/art/voyageArt'
import type { Locale } from '../i18n/fishingI18n'
import type { DiscoveredFish } from './fishingHudState'

export function ResultPoints({ score, reduced, locale = 'en' }: { score: number; reduced: boolean; locale?: Locale }) {
  const [points, setPoints] = useState(reduced ? score : 0)
  useEffect(() => {
    if (reduced || !score) return
    const start = performance.now()
    const timer = window.setInterval(() => {
      const fraction = Math.min(1, (performance.now() - start) / 500)
      setPoints(Math.round(score * fraction))
      if (fraction === 1) clearInterval(timer)
    }, 30)
    return () => clearInterval(timer)
  }, [score, reduced])
  return <strong className="catch-total" aria-label={score + (locale === 'vi' ? ' điểm' : ' points')}>{points} {locale === 'vi' ? 'điểm' : 'pts'}</strong>
}

export function CoastPortrait({ id }: { id: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const image = bakeCoast({ coast: pondStages[id - 1].coast! })
    if (image) ref.current?.getContext('2d')?.drawImage(image, 0, 0, 128, 96, 0, 0, 64, 48)
  }, [id])
  return <canvas ref={ref} width="64" height="48" aria-hidden="true" />
}

export function SpeciesDiscovery({ discovered, title, reduced }: { discovered: DiscoveredFish; title: string; reduced: boolean }) {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    if (reduced || discovered.frames.length < 2) return
    const id = window.setInterval(() => setFrame(current => (current + 1) % discovered.frames.length), 320)
    return () => window.clearInterval(id)
  }, [reduced, discovered.frames])
  const src = discovered.frames[frame % Math.max(1, discovered.frames.length)]
  return (
    <div className="species-discovery" data-kind={discovered.kind} role="status">
      <small>{title}</small>
      <div className="species-discovery-row">
        {src ? <img className="species-sprite" src={src} alt="" />
          : discovered.kind ? <i className="catch-icon species-sprite-icon" aria-hidden="true" />
          : null}
        <strong>{discovered.name}</strong>
      </div>
    </div>
  )
}

export function StarRow({ stars, uiLang }: { stars: number; uiLang: Locale }) {
  return (
    <span className="catch-stars" aria-label={uiLang === 'vi' ? stars + ' trên 3 sao' : stars + ' of 3 stars'}>
      {starGoals.map((goal, i) => <span key={goal} data-earned={i < stars}>★</span>)}
    </span>
  )
}
