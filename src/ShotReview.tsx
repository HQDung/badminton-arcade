import { copyFor, defaultLocale, type Copy } from './i18n'
import { missReason } from './rally'
import type { MissReplay, MissReason } from './rally'

export function reasonLabel(reason: MissReason, text: Copy = copyFor[defaultLocale]) {
  return text.review.reason[reason]
}

export function missTip(reason: MissReason, text: Copy = copyFor[defaultLocale]) {
  return text.review.tip[reason]
}

export function MissFeedback({ replay, text = copyFor[defaultLocale] }: { replay: MissReplay; text?: Copy }) {
  const reason = missReason(replay.drop)
  return <><strong>{reasonLabel(reason, text)}</strong> · {missTip(reason, text)}</>
}
