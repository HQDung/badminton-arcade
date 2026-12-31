import type { Copy } from '../../../i18n'
import type { CareerProgress } from '../app/career'
import { brunoUnlockScore, brunoUnlockStreak } from '../gameplay/rally'

export function CareerJourney({ progress, brunoOpen, text }: { progress: CareerProgress; brunoOpen: boolean; text: Copy }) {
  const kikiWon = progress.kiki.wins > 0
  const brunoWon = progress.bruno.wins > 0
  const next = !kikiWon ? text.career.nextKiki
    : !brunoWon && !brunoOpen ? text.career.nextUnlock(brunoUnlockStreak, brunoUnlockScore)
      : !brunoWon ? text.career.nextBruno : text.career.complete
  return <section className="career-journey" aria-label={text.career.title}>
    <strong>{text.career.title}</strong>
    <ol className="career-steps">
      <li data-done="true">{text.career.rookie} · {text.career.done}</li>
      <li data-done={kikiWon}>{text.career.beatKiki}{kikiWon && ` · ${text.career.done}`}</li>
      <li data-done={brunoWon}>{text.career.beatBruno}{brunoWon ? ` · ${text.career.done}` : !brunoOpen ? ` · ${text.career.locked}` : ''}</li>
    </ol>
    <p>{next}</p>
    <p>{text.career.kikiStyle} {text.career.record(progress.kiki.matches, progress.kiki.wins)}</p>
    <p>{text.career.brunoStyle} {text.career.record(progress.bruno.matches, progress.bruno.wins)}</p>
  </section>
}
