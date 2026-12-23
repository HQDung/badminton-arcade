import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { Copy } from './i18n'
import { splashSlides, splashSlideIndex, splashTipIndex, type SplashStage } from './bootSplash'

// The boot screen that holds the first paint while the 3D world builds up.
// GTA V's shape: full-bleed poster art that crossfades, a dark strip along the
// bottom with a sliding load bar, and a tip that changes under it.
//
// The posters are drawn with shapes, not shipped as images: this screen is the
// first bytes a phone paints, so it must cost markup and CSS but no requests.

function PlazaPoster(): ReactElement {
  return (
    <svg className="splash-poster" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="splash-plaza-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#080f1f" />
          <stop offset="0.34" stopColor="#2c2a4d" />
          <stop offset="0.62" stopColor="#7b4046" />
          <stop offset="0.86" stopColor="#d4783f" />
          <stop offset="1" stopColor="#f3b96a" />
        </linearGradient>
        <radialGradient id="splash-plaza-halo">
          <stop offset="0" stopColor="#ffb45e" stopOpacity="0.4" />
          <stop offset="0.55" stopColor="#ff9d54" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ff9d54" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="splash-plaza-lamp">
          <stop offset="0" stopColor="#ffd88a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="splash-plaza-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2b33" />
          <stop offset="0.35" stopColor="#161d28" />
          <stop offset="1" stopColor="#0d131c" />
        </linearGradient>
      </defs>
      <rect width="390" height="844" fill="url(#splash-plaza-sky)" />
      <g fill="#f4f6f8" opacity="0.4">
        <circle cx="72" cy="92" r="1.6" />
        <circle cx="148" cy="58" r="1.2" />
        <circle cx="236" cy="104" r="1.4" />
        <circle cx="318" cy="66" r="1.8" />
        <circle cx="42" cy="188" r="1.2" />
        <circle cx="352" cy="176" r="1.3" />
      </g>
      <circle cx="286" cy="474" r="168" fill="url(#splash-plaza-halo)" />
      <circle cx="286" cy="474" r="80" fill="#ffd07a" opacity="0.9" />
      <g fill="#182a44">
        <rect x="0" y="452" width="46" height="108" />
        <rect x="50" y="487" width="32" height="73" />
        <rect x="86" y="430" width="50" height="130" />
        <rect x="140" y="472" width="28" height="88" />
        <rect x="172" y="502" width="40" height="58" />
        <rect x="216" y="462" width="26" height="98" />
        <rect x="246" y="494" width="36" height="66" />
        <rect x="286" y="444" width="42" height="116" />
        <rect x="332" y="478" width="58" height="82" />
      </g>
      <g fill="#f0c048" opacity="0.55">
        <rect x="96" y="446" width="6" height="6" />
        <rect x="110" y="468" width="6" height="6" />
        <rect x="124" y="446" width="6" height="6" />
        <rect x="96" y="492" width="6" height="6" />
        <rect x="296" y="460" width="6" height="6" />
        <rect x="312" y="478" width="6" height="6" />
        <rect x="296" y="500" width="6" height="6" />
        <rect x="224" y="476" width="5" height="6" />
        <rect x="224" y="498" width="5" height="6" />
        <rect x="338" y="502" width="6" height="6" />
        <rect x="356" y="522" width="6" height="6" />
        <rect x="58" y="502" width="5" height="6" />
      </g>
      <rect y="560" width="390" height="284" fill="url(#splash-plaza-floor)" />
      <ellipse cx="286" cy="566" rx="180" ry="34" fill="#ffb45e" opacity="0.1" />
      <g stroke="#2f3f52" strokeWidth="1.4">
        <path d="M0 604H390" />
        <path d="M0 672H390" />
        <path d="M0 762H390" />
      </g>
      <g stroke="#1c2735" strokeWidth="1.2">
        <path d="M96 560L64 844" />
        <path d="M196 560L188 844" />
        <path d="M296 560L322 844" />
      </g>
      <path d="M62 562C58 504 52 446 56 392" fill="none" stroke="#0a1119" strokeWidth="8" strokeLinecap="round" />
      <g fill="#0a1119">
        <path d="M58 394c-26-6-38-24-40-40 20 4 34 16 40 26z" />
        <path d="M58 394c24-8 34-26 34-42-18 6-30 18-34 30z" />
        <path d="M58 394c-6-22-2-42 6-52 2 20 0 38-2 48z" />
        <path d="M56 396c-22 4-36 16-42 28 18-2 32-10 42-20z" />
        <path d="M56 396c22 2 36 14 42 26-18-2-32-8-42-18z" />
      </g>
      <rect x="196" y="486" width="140" height="18" fill="#c9533f" />
      <g fill="#f4f6f8" opacity="0.8">
        <rect x="208" y="486" width="13" height="18" />
        <rect x="240" y="486" width="13" height="18" />
        <rect x="272" y="486" width="13" height="18" />
        <rect x="304" y="486" width="13" height="18" />
      </g>
      <rect x="206" y="504" width="120" height="56" fill="#1b2735" />
      <rect x="220" y="516" width="42" height="26" fill="#0d151f" />
      <rect x="220" y="516" width="42" height="26" fill="#f0c048" opacity="0.3" />
      <g fill="#0a1119">
        <circle cx="132" cy="520" r="8" />
        <rect x="123" y="529" width="18" height="31" rx="5" />
        <circle cx="172" cy="532" r="7" />
        <rect x="164" y="540" width="16" height="20" rx="4" />
      </g>
      <circle cx="352" cy="330" r="46" fill="url(#splash-plaza-lamp)" />
      <rect x="349" y="332" width="5" height="228" fill="#0a1119" />
      <circle cx="352" cy="326" r="9" fill="#ffe0a3" />
    </svg>
  )
}

function PierPoster(): ReactElement {
  return (
    <svg className="splash-poster" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="splash-pier-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f1b31" />
          <stop offset="0.44" stopColor="#5c3a4d" />
          <stop offset="0.78" stopColor="#cf6f3f" />
          <stop offset="1" stopColor="#f6c477" />
        </linearGradient>
        <linearGradient id="splash-pier-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a4a5c" />
          <stop offset="1" stopColor="#0a1a24" />
        </linearGradient>
        <radialGradient id="splash-pier-halo">
          <stop offset="0" stopColor="#ff9d54" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#ff8a45" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ff8a45" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="splash-pier-lantern">
          <stop offset="0" stopColor="#ffd88a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="url(#splash-pier-sky)" />
      <g fill="#f4f6f8" opacity="0.4">
        <circle cx="60" cy="88" r="1.5" />
        <circle cx="128" cy="150" r="1.1" />
        <circle cx="292" cy="86" r="1.4" />
        <circle cx="340" cy="170" r="1.2" />
        <circle cx="206" cy="60" r="1.3" />
      </g>
      <circle cx="252" cy="452" r="170" fill="url(#splash-pier-halo)" />
      <circle cx="252" cy="452" r="78" fill="#ffcf85" />
      <path d="M0 512h128l-24-18H0z" fill="#1a2030" opacity="0.9" />
      <rect y="510" width="390" height="130" fill="url(#splash-pier-sea)" />
      <g fill="#ffd88a" opacity="0.4">
        <rect x="214" y="516" width="72" height="4" />
        <rect x="226" y="534" width="48" height="4" />
        <rect x="236" y="552" width="28" height="3" />
        <rect x="204" y="574" width="88" height="3" opacity="0.6" />
        <rect x="216" y="600" width="62" height="3" opacity="0.4" />
      </g>
      <g fill="#101a26">
        <path d="M248 566h126l-18 24h-90z" />
        <rect x="306" y="508" width="4" height="60" />
        <path d="M310 512l36 42h-36z" />
      </g>
      <rect y="640" width="390" height="204" fill="#141c27" />
      <path d="M0 640h390" stroke="#33465c" strokeWidth="3" />
      <g fill="#0b1119">
        <rect x="44" y="642" width="9" height="202" />
        <rect x="150" y="642" width="9" height="202" />
        <rect x="256" y="642" width="9" height="202" />
        <rect x="356" y="642" width="9" height="202" />
      </g>
      <g stroke="#1d2a3a" strokeWidth="1.4">
        <path d="M0 700H390" />
        <path d="M0 768H390" />
      </g>
      <g>
        <circle cx="92" cy="480" r="42" fill="url(#splash-pier-lantern)" />
        <rect x="90" y="482" width="5" height="158" fill="#0b1119" />
        <circle cx="92" cy="478" r="8" fill="#ffe0a3" />
        <circle cx="198" cy="512" r="34" fill="url(#splash-pier-lantern)" />
        <rect x="196" y="514" width="5" height="126" fill="#0b1119" />
        <circle cx="198" cy="510" r="7" fill="#ffe0a3" />
      </g>
      <g fill="#080d15">
        <circle cx="300" cy="598" r="10" />
        <rect x="290" y="608" width="20" height="32" rx="5" />
        <path d="M296 620l-40-24" stroke="#080d15" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
      <path d="M256 596c-30 6-52 20-66 44" stroke="#f4f6f8" strokeWidth="1.2" fill="none" opacity="0.35" />
    </svg>
  )
}

function CourtPoster(): ReactElement {
  return (
    <svg className="splash-poster" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="splash-court-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05101a" />
          <stop offset="1" stopColor="#123240" />
        </linearGradient>
        <radialGradient id="splash-court-shaft">
          <stop offset="0" stopColor="#ffd88a" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="390" height="844" fill="url(#splash-court-wall)" />
      <g fill="#4fa8e8" opacity="0.22">
        <circle cx="58" cy="120" r="16" />
        <circle cx="128" cy="120" r="16" />
        <circle cx="198" cy="120" r="16" />
        <circle cx="268" cy="120" r="16" />
        <circle cx="338" cy="120" r="16" />
      </g>
      <g fill="none" stroke="#5a7684" strokeWidth="2" opacity="0.45">
        <circle cx="58" cy="120" r="16" />
        <circle cx="128" cy="120" r="16" />
        <circle cx="198" cy="120" r="16" />
        <circle cx="268" cy="120" r="16" />
        <circle cx="338" cy="120" r="16" />
      </g>
      <circle cx="168" cy="320" r="180" fill="url(#splash-court-shaft)" />
      <rect y="420" width="390" height="424" fill="#123240" />
      <path d="M0 420h390" stroke="#f0c048" strokeWidth="3" opacity="0.55" />
      <g stroke="#2a5866" strokeWidth="1.6">
        <path d="M0 536H390" />
        <path d="M0 620H390" />
        <path d="M0 724H390" />
      </g>
      <g stroke="#dff0f6" strokeWidth="2" opacity="0.22" fill="none">
        <path d="M128 420L52 844" />
        <path d="M272 420l66 424" />
        <path d="M0 470h390" />
      </g>
      <g>
        <rect x="186" y="356" width="28" height="114" fill="#0a141c" opacity="0.55" />
        <path d="M186 372h28M186 388h28M186 404h28M186 420h28M186 436h28M186 452h28" stroke="#dfeaf1" strokeWidth="1" opacity="0.4" />
        <path d="M200 356v114" stroke="#dfeaf1" strokeWidth="1" opacity="0.3" />
        <rect x="184" y="352" width="32" height="5" fill="#f4f6f8" opacity="0.9" />
        <rect x="184" y="468" width="32" height="4" fill="#f4f6f8" opacity="0.45" />
      </g>
      <g fill="#05090f">
        <circle cx="120" cy="372" r="12" />
        <rect x="105" y="384" width="31" height="40" rx="9" />
        <rect x="110" y="424" width="11" height="42" rx="4" />
        <rect x="125" y="424" width="11" height="42" rx="4" />
        <rect x="133" y="386" width="10" height="36" rx="5" transform="rotate(-30 138 404)" />
        <circle cx="286" cy="332" r="14" />
        <rect x="268" y="346" width="36" height="54" rx="10" />
        <rect x="272" y="400" width="13" height="56" rx="4" transform="rotate(14 278 428)" />
        <rect x="291" y="400" width="13" height="56" rx="4" transform="rotate(-8 297 428)" />
        <rect x="256" y="354" width="11" height="42" rx="5" transform="rotate(34 261 375)" />
      </g>
      <g fill="none" strokeWidth="2.5">
        <ellipse cx="162" cy="360" rx="12" ry="16" transform="rotate(-20 162 360)" stroke="#f4f6f8" opacity="0.72" />
        <ellipse cx="248" cy="320" rx="14" ry="18" transform="rotate(16 248 320)" stroke="#f0c048" opacity="0.9" />
      </g>
      <g>
        <circle cx="216" cy="286" r="5" fill="#f4f6f8" />
        <path d="M216 286l-10-5 3 10z" fill="#dfe8ef" />
        <circle cx="192" cy="300" r="3" fill="#f4f6f8" opacity="0.45" />
        <circle cx="174" cy="314" r="2" fill="#f4f6f8" opacity="0.3" />
      </g>
    </svg>
  )
}

const posters: Record<(typeof splashSlides)[number], () => ReactElement> = {
  plaza: PlazaPoster,
  pier: PierPoster,
  court: CourtPoster,
}

export function SplashScreen({ text, stage, reduced }: {
  text: Copy
  stage: SplashStage
  reduced: boolean
}) {
  const tips = text.splash.hints
  const [shown, setShown] = useState({ slide: 0, tip: 0 })
  const self = useRef<HTMLDialogElement>(null)

  // A native modal dialog, the same frame every other sheet in the game uses:
  // the top layer, the inert background and the focus trap come from the
  // browser instead of being implied by aria-modal. Boot cannot be cancelled,
  // so Esc is swallowed rather than closing the screen, and focus is not
  // returned anywhere on the way out because the lobby takes over.
  useEffect(() => {
    const element = self.current
    if (!element) return
    if (!element.open) {
      try {
        element.showModal()
      } catch {
        element.setAttribute('open', '')
      }
    }
    element.focus({ preventScroll: true })
    const onCancel = (event: Event) => event.preventDefault()
    element.addEventListener('cancel', onCancel)
    return () => {
      element.removeEventListener('cancel', onCancel)
      if (element.open) element.close()
    }
  }, [])

  useEffect(() => {
    if (reduced) return
    const started = performance.now()
    const tick = () => {
      const at = performance.now() - started
      const slide = splashSlideIndex(at)
      const tip = splashTipIndex(at, tips.length)
      // Same object back for an unchanged frame, so React skips the repaint
      // between two real changes.
      setShown((prev) => (prev.slide === slide && prev.tip === tip ? prev : { slide, tip }))
    }
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [reduced, tips.length])

  const slide = splashSlides[reduced ? 0 : shown.slide]
  const caption = text.splash.slides[slide]
  const tip = tips[shown.tip] ?? ''

  return (
    <dialog className="gta-splash" data-stage={stage} ref={self} tabIndex={-1}
      role="dialog" aria-modal="true" aria-labelledby="splash-brand">
      <div className="splash-posters" aria-hidden="true">
        {splashSlides.map((id) => {
          const Poster = posters[id]
          return (
            <div key={id} className="splash-art" data-active={id === slide}>
              <Poster />
            </div>
          )
        })}
      </div>
      <div className="splash-grain" aria-hidden="true" />
      <div className="splash-vignette" aria-hidden="true" />
      <div className="splash-frame" aria-hidden="true" />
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
    </dialog>
  )
}
