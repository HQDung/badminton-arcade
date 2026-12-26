import { useEffect, useRef, useState } from 'react'
import type { Copy } from './i18n'
import { splashSlideMs, splashSlides, splashSlideIndex, splashTipIndex, type SplashSlide, type SplashStage } from './bootSplash'

export function SplashScreen({ text, stage, reduced }: {
  text: Copy
  stage: SplashStage
  reduced: boolean
}) {
  const tips = text.splash.hints
  const [shown, setShown] = useState({ slide: 0, tip: 0 })
  const [loadGallery, setLoadGallery] = useState(false)
  const self = useRef<HTMLDivElement>(null)

  // The screen this replaced was a <dialog>, so a screen reader entered the
  // boot through a named modal. Keep that: focus the splash once, so the status
  // line is announced instead of leaving the reader outside a covered page.
  useEffect(() => { self.current?.focus({ preventScroll: true }) }, [])

  useEffect(() => {
    if (reduced) return
    const started = performance.now()
    const tick = () => {
      const at = performance.now() - started
      if (at >= splashSlideMs / 2) setLoadGallery(true)
      const slide = splashSlideIndex(at)
      const tip = splashTipIndex(at, tips.length)
      // Same object back for an unchanged frame, so React skips the repaint
      // between two real changes.
      setShown((prev) => (prev.slide === slide && prev.tip === tip ? prev : { slide, tip }))
    }
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [reduced, tips.length])

  const [posters, setPosters] = useState<Partial<Record<SplashSlide, 'ready' | 'failed'>>>({})
  const candidates = reduced ? [splashSlides[0]] : splashSlides
  const slide = candidates.map((_, offset) =>
    candidates[(shown.slide - offset + candidates.length) % candidates.length]
  ).find(id => posters[id] === 'ready') ?? splashSlides[0]
  const caption = text.splash.slides[slide]
  const tip = tips[shown.tip] ?? ''

  return (
    <div className="gta-splash" data-stage={stage} ref={self} tabIndex={-1}
      role="dialog" aria-modal="true" aria-labelledby="splash-brand">
      <div className="splash-posters" aria-hidden="true">
        {splashSlides.map((id, index) => (
          <div key={id} className="splash-art" data-active={id === slide}>
            {(index === 0 || (!reduced && loadGallery)) && posters[id] !== 'failed' && (
              <img className="splash-poster" alt="" src={`${import.meta.env.BASE_URL}splash/${id}.webp`}
                style={{ visibility: posters[id] === 'ready' ? 'visible' : 'hidden' }}
                onLoad={() => setPosters(prev => ({ ...prev, [id]: 'ready' }))}
                onError={() => setPosters(prev => ({ ...prev, [id]: 'failed' }))}
                fetchPriority={index === 0 ? 'high' : 'low'} />
            )}
          </div>
        ))}
      </div>
      <div className="splash-vignette" aria-hidden="true" />
      <div className="splash-brand" id="splash-brand">
        <p className="splash-brand-name">{text.brand.name}</p>
        <p className="splash-brand-sub">{text.brand.subtitle}</p>
      </div>
      <div className="splash-caption" key={slide} aria-hidden="true">
        <span className="splash-kicker">{caption.kicker}</span>
        <span className="splash-title">{caption.title}</span>
      </div>
      <div className="splash-foot">
        <div className="splash-bar" aria-hidden="true">
          <span className="splash-bar-fill" />
        </div>
        <p className="splash-status" role="status">
          <span className="splash-label">{text.splash.loadingLabel}</span>
          <span className="splash-stage">{text.splash.stage[stage]}</span>
        </p>
        <p className="splash-tip">
          <span className="splash-tip-label">{text.splash.tipLabel}</span>
          {tip}
        </p>
      </div>
    </div>
  )
}
