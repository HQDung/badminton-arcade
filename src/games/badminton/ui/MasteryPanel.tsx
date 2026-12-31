import type { Copy } from '../../../i18n'
import { masteryStyles, type MasteryProgress, type MasteryStyle } from '../app/mastery'

export function MasteryPanel({ progress, selected, onSelect, text }: {
  progress: MasteryProgress
  selected?: MasteryStyle
  onSelect: (style: MasteryStyle) => void
  text: Copy
}) {
  return <section className="mastery-panel" aria-label={text.mastery.title}>
    <strong>{text.mastery.title}</strong>
    <p>{text.mastery.summary(masteryStyles.filter(style => progress[style]).length)}</p>
    {masteryStyles.map(style => <button key={style} type="button" className="mode-secondary mastery-choice"
      data-style={style} disabled={!progress[style]} aria-pressed={selected === style} onClick={() => onSelect(style)}>
      <span>{text.mastery[style]}</span><small>{!progress[style] ? text.mastery.locked : selected === style ? text.mastery.selected : text.mastery.select}</small>
    </button>)}
  </section>
}
